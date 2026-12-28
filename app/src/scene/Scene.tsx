import {HtmlInCanvasMotionBlur} from '@remotion/motion-blur';
import {Suspense, type ComponentType} from 'react';
import type React from 'react';
import {AbsoluteFill, getRemotionEnvironment, Html5Audio, Html5Video, HtmlInCanvas, Internals, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {childrenCached, FX, fxGet, gradCss, isNull, spanOf, valueAt, type Layer, type Project, type Prop} from '../model/project';
import {Foto, IsiProvider, PemilikProvider} from '../adegan';
import {fisheye} from './fisheye';
import {pakaiFont} from './fonts';
import './scene.css';

/**
 * Komposisi Remotion: menggambar proyek pada frame sekarang.
 * Null = pembungkus yang hanya menggerakkan anak-anaknya (rantai Gerak 1 → 2 → 3), seperti di mockup.
 * Dipakai oleh Player di editor dan nanti oleh render MP4 (Langkah 7).
 */
export type SceneProps = {
	project: Project;
	/** hanya di editor: layer terpilih diberi garis, Null terpilih diberi bingkai */
	selId?: string | null;
	showAllNull?: boolean;
	/** editor: tekan pada elemen (untuk memilih dan menyeret); null = latar */
	onPick?: (id: string | null, e: React.PointerEvent) => void;
	/** editor: alamat folder proyek (media/x.png → /proyek-files/<nama>/media/x.png). Kosong = render MP4 (staticFile). */
	mediaBase?: string;
	/** komponen React dari file kode proyek ("kode/film.tsx" → export default). Editor dan render masing-masing memuatnya sendiri. */
	kode?: (src: string) => ComponentType<Record<string, unknown>> | null | undefined;
};

/** Alamat file media: path relatif di proyek.json ("media/foto.png") diubah sesuai tempat adegan dijalankan. */
const resolveSrc = (src: string, base?: string) => (/^(blob:|data:|https?:|\/)/.test(src) ? src : base !== undefined ? base + src.split('/').map(encodeURIComponent).join('/') : staticFile(src));

/** Volume per frame (f dihitung dari awal batang): volume % (x keras semua suara latar) dengan fade masuk/keluar dalam detik. */
const volumeOf = (l: Layer, fps: number, latar = 100) => (f: number) => {
	const len = l.end - l.start + 1, fi = (l.fadeIn ?? 0) * fps, fo = (l.fadeOut ?? 0) * fps;
	return ((l.volume ?? 100) / 100) * (l.latar ? latar / 100 : 1) * (fi > 0 ? Math.min(1, f / fi) : 1) * (fo > 0 ? Math.min(1, Math.max(0, (len - 1 - f) / fo)) : 1);
};

/** Gambar mask: SVG putih (terlihat) / hitam (tersembunyi), dipakai sebagai mask-image layer. */
function maskStyle(l: Layer, v: (p: Prop) => number): React.CSSProperties {
	const m = l.mask!, W = v('w'), H = v('h');
	const mw = Math.max(0, (W * v('mw')) / 100), mh = Math.max(0, (H * v('mh')) / 100), cx = W / 2 + v('mx'), cy = H / 2 + v('my');
	const fill = m.invert ? 'black' : 'white';
	const shape = m.shape === 'bulat'
		? `<ellipse cx='${cx}' cy='${cy}' rx='${mw / 2}' ry='${mh / 2}' fill='${fill}'/>`
		: `<rect x='${cx - mw / 2}' y='${cy - mh / 2}' width='${mw}' height='${mh}' rx='${Math.min(m.radius, mw / 2, mh / 2)}' fill='${fill}'/>`;
	const blur = m.feather > 0 ? `<filter id='f' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${m.feather / 2}'/></filter>` : '';
	const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'><defs>${blur}<mask id='m' maskUnits='userSpaceOnUse' x='-50%' y='-50%' width='200%' height='200%'>${m.invert ? `<rect x='-${W}' y='-${H}' width='${W * 3}' height='${H * 3}' fill='white'/>` : ''}<g${blur ? " filter='url(#f)'" : ''}>${shape}</g></mask></defs><rect width='${W}' height='${H}' fill='white' mask='url(#m)'/></svg>`;
	const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
	return {maskImage: url, WebkitMaskImage: url, maskSize: '100% 100%', WebkitMaskSize: '100% 100%', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat'};
}

/** Ruang kiri-kanan kotak teks: huruf miring dan tulisan tangan menjorok keluar dari lebar hurufnya. */
export const textPad = (l: Layer) => Math.round(l.fontSize * (l.italic ? 0.175 : 0.06));
/** Gaya huruf layer teks. Dipakai adegan dan pengukur ukuran kotak teks di editor, jadi keduanya selalu sama. */
export const textFont = (l: Layer): React.CSSProperties => ({
	fontFamily: `"${l.font ?? 'Segoe UI'}", "Segoe UI", sans-serif`, fontSize: l.fontSize, fontWeight: l.weight ?? 600, fontStyle: l.italic ? 'italic' : 'normal',
	letterSpacing: l.spacing || undefined, lineHeight: l.lineHeight ?? 1.2, textAlign: l.align ?? 'center', whiteSpace: 'pre',
});

const STARS = Array.from({length: 150}, (_, i) => [(i * 937) % 2600, (i * 577) % 2600, 1.5 + (i % 3)]);
const full: React.CSSProperties = {width: '100%', height: '100%'};

function Inner({l, src, fps, kode, tx}: {l: Layer; src?: string; fps: number; kode?: SceneProps['kode']; tx?: [string, string] | null}) {
	if (l.type === 'kode') {
		const C = l.src ? kode?.(l.src) : null;
		if (!C) return <div style={{...full, display: 'grid', placeItems: 'center', border: '4px dashed rgba(255,255,255,.4)', color: 'rgba(255,255,255,.6)', fontSize: 40}}>File kode tidak ditemukan: {l.src}</div>;
		// frame di dalam adegan = frame sejak awal batang + offset (bagian yang dilewati saat dipotong)
		const isi = <Suspense fallback={null}><PemilikProvider id={l.id} awal={l.start - (l.offset ?? 0)}><C {...l.props} /></PemilikProvider></Suspense>;
		return (
			<Sequence from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
				{l.offset ? <Sequence from={-l.offset} layout="none">{isi}</Sequence> : isi}
			</Sequence>
		);
	}
	if (l.kind === 'langit') return <div style={{...full, background: 'linear-gradient(180deg,#0b1430 0%,#1c2c5c 55%,#34487f 100%)'}} />;
	if (l.kind === 'bintang')
		return (
			<div style={{...full, position: 'relative'}}>
				{STARS.map(([x, y, r], i) => (
					<i key={i} style={{position: 'absolute', left: x, top: y, width: r * 2, height: r * 2, borderRadius: '50%', background: '#fff', opacity: 0.55}} />
				))}
			</div>
		);
	if (l.kind === 'cuaca')
		return (
			<div style={{...full, color: '#fff', textAlign: 'center', fontFamily: 'Segoe UI', paddingTop: 70}}>
				<div style={{fontSize: 26, letterSpacing: 1, opacity: 0.75}}>LOKASI SAYA</div>
				<div style={{fontSize: 64}}>Medan</div>
				<div style={{fontSize: 200, fontWeight: 200, lineHeight: 1}}>27°</div>
				<div style={{fontSize: 32, opacity: 0.8}}>Cerah Berawan · T:31° R:24°</div>
				<div style={{margin: '60px 40px 0', padding: '26px 10px', borderRadius: 36, background: 'rgba(20,32,74,.5)', border: '1.5px solid rgba(255,255,255,.12)', display: 'flex'}}>
					{['Skrg', '19', '20', '21', '22', '23'].map((t, i) => (
						<div key={t} style={{textAlign: 'center', flex: 1}}>
							<div style={{opacity: 0.7, fontSize: 24}}>{t}</div>
							<div style={{fontSize: 34, margin: '8px 0'}}>☾</div>
							<div style={{fontSize: 28}}>{27 - Math.floor(i / 2)}°</div>
						</div>
					))}
				</div>
			</div>
		);
	if (l.kind === 'widget')
		return (
			<div style={{...full, color: '#fff', fontFamily: 'Segoe UI', padding: '26px 30px', position: 'relative'}}>
				<div style={{fontSize: 30, fontWeight: 600}}>Medan</div>
				<div style={{fontSize: 96, fontWeight: 300, lineHeight: 1.05}}>27°</div>
				<div style={{position: 'absolute', left: 30, bottom: 26, fontSize: 26, opacity: 0.85}}>Cerah Berawan</div>
				<div style={{position: 'absolute', right: 28, top: 28, width: 64, height: 64, borderRadius: '50%', background: '#ffc93c', boxShadow: '0 0 28px rgba(255,201,60,.6)'}} />
			</div>
		);
	if (l.type === 'teks') {
		pakaiFont(l.font);
		// efek Ketik: sisa huruf tetap memakan tempat (tak terlihat), jadi teks tidak bergeser
		return <div style={textFont(l)}>{tx ? <>{tx[0]}{tx[1] && <span style={{visibility: 'hidden'}}>{tx[1]}</span>}</> : l.text}</div>;
	}
	if (l.type === 'gambar' && src && l.video)
		return (
			<Sequence from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
				<Html5Video src={src} trimBefore={l.offset || undefined} volume={volumeOf(l, fps)} style={{...full, objectFit: 'contain', display: 'block'}} />
			</Sequence>
		);
	if (l.type === 'gambar' && src) return <Foto src={src} alt="" draggable={false} style={{...full, objectFit: l.fit ?? 'contain', display: 'block'}} />;
	if (l.type === 'gambar') return <div style={{...full, display: 'grid', placeItems: 'center', border: '4px dashed rgba(255,255,255,.4)', color: 'rgba(255,255,255,.6)', fontSize: 40}}>Gambar</div>;
	return <div style={full} />;
}

function LayerNode({l, props, frame}: {l: Layer; props: SceneProps; frame: number}) {
	const {project, selId, onPick} = props;
	if (l.type === 'efek') return null; // Layer Efek hanya bekerja di tingkat paling luar (EfekWrap)
	const v = (p: Prop) => valueAt(l, p, frame);
	// efek: filter CSS/SVG (putar 3D ada di pengaturan Putar layer: Rotasi, Putar 3D X, Putar 3D Y)
	const filters: string[] = [], svgs: string[] = [], boxes: string[] = [];
	let tx: [string, string] | null = null;
	// di luar batangnya (atau disembunyikan): tidak digambar sama sekali, supaya preview ringan
	if (!isNull(l)) { const [s0, e0] = spanOf(l); if (!l.visible || frame < s0 || frame >= e0 + 1) return null; }
	if (!isNull(l))
		for (const x of l.effects) {
			const d = FX[x.type];
			if (!x.on || !d) continue;
			const g = fxGet(l, x, frame), sid = `fx-${l.id}-${x.id}`;
			if (d.css) filters.push(d.css(g, sid));
			const sv = d.svg?.(g, sid);
			if (sv) svgs.push(sv);
			if (d.box) boxes.push(d.box(g));
			if (d.teks) tx = d.teks(g, tx ? tx[0] + tx[1] : l.text);
		}
	const style: React.CSSProperties = {
		transform: `translate3d(${v('x')}px,${v('y')}px,${v('z')}px) rotateX(${v('rx')}deg) rotateY(${v('ry')}deg) rotateZ(${v('rot')}deg) skew(${v('skx')}deg,${v('sky')}deg) scale(${v('scale') / 100}) translate(-50%,-50%)`,
	};
	const defs = svgs.length ? <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden dangerouslySetInnerHTML={{__html: svgs.join('')}} /> : null;
	const kids = childrenCached(project, l.id).slice().reverse().filter((c) => c.type !== 'audio');
	const sub = kids.map((c) => <LayerNode key={c.id} l={c} props={props} frame={frame} />);

	if (isNull(l))
		return (
			<div className="L" data-id={l.id} style={style}>
				<div className={'nullbox' + (l.id === selId ? ' on' : '')}><b>{l.name}</b></div>
				{sub}
			</div>
		);

	if (l.shadow.on && l.type !== 'grup') filters.push(`drop-shadow(0 ${l.shadow.dist}px ${l.shadow.blur}px rgba(0,0,0,.6))`);
	Object.assign(style, {
		opacity: v('op') / 100,
		mixBlendMode: l.blend as React.CSSProperties['mixBlendMode'],
		filter: filters.join(' ') || undefined,
	} satisfies React.CSSProperties);
	// ruang 3D sendiri: anak-anaknya dilihat dengan perspektif sendiri lalu digambar rata, seperti satu layar
	if (l.type === 'grup') return <div className={'L' + (l.datar ? ' datar' : '')} data-id={l.id} style={l.ruang3d ? {...style, perspective: '1200px', transformStyle: 'flat'} : l.datar ? {...style, transformStyle: 'flat'} : style}>{defs}{sub}</div>;

	Object.assign(style, {
		// teks: kotak selalu pas dengan isinya, jadi tetap di tengah walau w/h di file belum diukur
		width: l.type === 'teks' ? 'max-content' : v('w'),
		height: l.type === 'teks' ? 'max-content' : v('h'),
		padding: l.type === 'teks' ? `0 ${textPad(l)}px` : undefined,
		borderRadius: l.radius || undefined,
		overflow: (l.clip ?? !!l.radius) ? 'hidden' : undefined,
		background: l.kind === 'widget' || (l.type === 'bentuk' && !l.kind) ? l.fill : undefined,
		backgroundImage: l.type === 'bentuk' && l.grad?.length ? l.grad.map(gradCss).join(', ') : undefined,
		color: l.type === 'teks' ? l.fill : undefined,
		fontSize: l.type === 'teks' ? l.fontSize : undefined,
		outline: l.border.w && !l.border.dalam ? `${l.border.w}px solid ${l.border.color}` : undefined,
		border: l.border.w && l.border.dalam ? `${l.border.w}px solid ${l.border.color}` : undefined,
		boxSizing: l.border.w && l.border.dalam ? 'border-box' : undefined,
		boxShadow: boxes.join(', ') || undefined,
	} satisfies React.CSSProperties);
	if (l.mask?.on && l.w > 0 && l.h > 0) Object.assign(style, maskStyle(l, v));
	return (
		<div
			className={'L content' + (l.id === selId ? ' sel-outline' : '')}
			data-id={l.id}
			style={style}
			onPointerDown={onPick ? (ev) => { ev.stopPropagation(); onPick(l.id, ev); } : undefined}
		>
			{defs}
			<Inner l={l} src={l.src && l.type !== 'kode' ? resolveSrc(l.src, props.mediaBase) : undefined} fps={project.fps} kode={props.kode} tx={tx} />
			{sub}
		</div>
	);
}

/** Layer-layer (urutan: depan dulu) dalam satu panggung 3D. */
function Stage({list, props}: {list: Layer[]; props: SceneProps}) {
	const frame = useCurrentFrame();
	const {project, showAllNull} = props;
	return (
		<div className="stage" style={{width: project.width, height: project.height}}>
			<div className={'root' + (showAllNull ? ' shownull' : '')} style={{left: project.width / 2, top: project.height / 2}}>
				{list.slice().reverse().map((l) => <LayerNode key={l.id} l={l} props={props} frame={frame} />)}
			</div>
		</div>
	);
}

/** Adegan kode "bungkus": selama batangnya, semua layer di bawahnya digambar di dalam komponen itu (efek seluruh layar). */
function Bungkus({l, props, children}: {l: Layer; props: SceneProps; children: React.ReactNode}) {
	const frame = useCurrentFrame();
	const C = l.src ? props.kode?.(l.src) : null;
	if (!C || frame < l.start || frame >= l.end + 1) return <>{children}</>;
	return (
		<Suspense fallback={children}>
			<AbsoluteFill><PemilikProvider id={l.id} awal={0}><C {...l.props}>{children}</C></PemilikProvider></AbsoluteFill>
		</Suspense>
	);
}

/** Ombang-ambing kamera (sama dengan film iOS): goyangan pelan beberapa gelombang sinus, f = frame × kecepatan. */
const swayAt = (f: number) => {
	const s = f / 60, w = (p: number, ph: number) => Math.sin((s / p) * Math.PI * 2 + ph);
	return {x: 9 * w(5.3, 0.3), y: 11 * w(4.1, 1.7), rz: 1.1 * w(6.2, 0.9) + 0.35 * w(2.9, 2.2), rx: 1.6 * w(4.7, 0.2), ry: 1.9 * w(5.9, 1.1)};
};

/**
 * Layer Efek: selama batangnya, semua layer di bawahnya digambar di dalam efek-efek ini.
 * Urutan tetap (seperti lensa kamera): motion blur → ombang-ambing → fisheye → filter warna/blur → vignette.
 * Di editor saat diputar, efek berat bisa dimatikan sementara (saklar "Tampil saat diputar"); ekspor MP4 selalu lengkap.
 */
function EfekWrap({l, props, children}: {l: Layer; props: SceneProps; children: React.ReactNode}) {
	const frame = useCurrentFrame();
	const playing = Internals.usePlaying() && getRemotionEnvironment().isPlayer;
	if (frame < l.start || frame >= l.end + 1) return <>{children}</>;
	const {width: W, height: H} = props.project;
	const on = l.effects.filter((e) => e.on && FX[e.type]);
	const get = (t: string) => { const e = on.find((x) => x.type === t); return e ? fxGet(l, e, frame) : null; };
	const ob = get('ombang'), fe = get('fisheye'), mb = get('mblur'), vg = get('vignette');
	const k = ob?.n('kuat') ?? 0, amount = fe?.n('kuat') ?? 0;
	let node = children;
	// di pratinjau (diputar maupun dijeda) hanya kalau saklarnya menyala: peramban bisa menumpuk sisa gambar antar salinan adegan yang rumit. Ekspor selalu memakainya
	if (mb && mb.n('sudut') > 0 && (!getRemotionEnvironment().isPlayer || mb.b('diputar')))
		node = <HtmlInCanvasMotionBlur width={W} height={H} samples={Math.round(Math.max(2, Math.min(props.project.sampelMaks ?? 16, mb.n('sampel'))))} shutterAngle={Math.min(360, mb.n('sudut'))}>{node}</HtmlInCanvasMotionBlur>;
	if (k || amount) {
		const sw = swayAt(frame * (ob?.n('cepat') ?? 1)), zoom = 1 + 0.075 * Math.max(Math.abs(k), Math.abs(amount));
		node = (
			<AbsoluteFill style={{perspective: 1600}}>
				<AbsoluteFill style={{transform: `translate(${sw.x * k}px, ${sw.y * k}px) rotateX(${sw.rx * k}deg) rotateY(${sw.ry * k}deg) rotateZ(${sw.rz * k}deg) scale(${zoom})`}}>{node}</AbsoluteFill>
			</AbsoluteFill>
		);
	}
	if (amount && (!playing || fe!.b('diputar'))) node = <HtmlInCanvas width={W} height={H} effects={[fisheye({amount})]}>{node}</HtmlInCanvas>;
	const filters: string[] = [], svgs: string[] = [];
	for (const e of on) {
		const d = FX[e.type];
		if (d.seluruh || !d.css) continue;
		const g = fxGet(l, e, frame), sid = `fx-${l.id}-${e.id}`;
		filters.push(d.css(g, sid));
		const sv = d.svg?.(g, sid);
		if (sv) svgs.push(sv);
	}
	return (
		<AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
			{svgs.length ? <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden dangerouslySetInnerHTML={{__html: svgs.join('')}} /> : null}
			<AbsoluteFill style={{filter: filters.join(' ') || undefined}}>{node}</AbsoluteFill>
			{vg && vg.n('kuat') > 0 ? (
				<AbsoluteFill style={{pointerEvents: 'none', background: `radial-gradient(ellipse at center, transparent ${vg.n('ukuran')}%, ${vg.s('warna')} 100%)`, opacity: vg.n('kuat') / 100}} />
			) : null}
		</AbsoluteFill>
	);
}

function Layers({list, props}: {list: Layer[]; props: SceneProps}) {
	const i = list.findIndex((l) => ((l.type === 'kode' && l.bungkus) || l.type === 'efek') && l.visible);

	if (i < 0) return <Stage list={list} props={props} />;
	return (
		<>
			{list[i].type === 'efek'
				? <EfekWrap l={list[i]} props={props}><Layers list={list.slice(i + 1)} props={props} /></EfekWrap>
				: <Bungkus l={list[i]} props={props}><Layers list={list.slice(i + 1)} props={props} /></Bungkus>}
			{i > 0 ? <Stage list={list.slice(0, i)} props={props} /> : null}
		</>
	);
}

export function Scene(props: SceneProps) {
	const {project, onPick} = props;
	const top = childrenCached(project, null).filter((l) => l.type !== 'audio');
	return (
		<AbsoluteFill style={{background: '#000'}} onPointerDown={onPick ? (e) => onPick(null, e) : undefined}>
			{project.layers.filter((l) => l.type === 'audio' && l.src && l.visible).map((l) => (
				<Sequence key={l.id} from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
					<Html5Audio src={resolveSrc(l.src!, props.mediaBase)} trimBefore={l.offset || undefined} volume={volumeOf(l, project.fps, project.volumeLatar)} />
				</Sequence>
			))}
			<IsiProvider isi={project.isi} lirik={project.lirik} rekam={project.rekam} catat={project.catatIsi} mediaBase={props.mediaBase}><Layers list={top} props={props} /></IsiProvider>
		</AbsoluteFill>
	);
}
