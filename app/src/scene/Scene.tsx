import {Suspense, type ComponentType} from 'react';
import type React from 'react';
import {AbsoluteFill, Html5Audio, Html5Video, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {children, FX, fxGet, isNull, spanOf, valueAt, type Layer, type Project, type Prop} from '../model/project';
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

/** Volume per frame (f dihitung dari awal batang): volume % dengan fade masuk/keluar dalam detik. */
const volumeOf = (l: Layer, fps: number) => (f: number) => {
	const len = l.end - l.start + 1, fi = (l.fadeIn ?? 0) * fps, fo = (l.fadeOut ?? 0) * fps;
	return ((l.volume ?? 100) / 100) * (fi > 0 ? Math.min(1, f / fi) : 1) * (fo > 0 ? Math.min(1, Math.max(0, (len - 1 - f) / fo)) : 1);
};

/** Gambar mask: SVG putih (terlihat) / hitam (tersembunyi), dipakai sebagai mask-image layer. */
function maskStyle(l: Layer, v: (p: Prop) => number): React.CSSProperties {
	const m = l.mask!, W = l.w, H = l.h;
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

function Inner({l, src, fps, kode}: {l: Layer; src?: string; fps: number; kode?: SceneProps['kode']}) {
	if (l.type === 'kode') {
		const C = l.src ? kode?.(l.src) : null;
		if (!C) return <div style={{...full, display: 'grid', placeItems: 'center', border: '4px dashed rgba(255,255,255,.4)', color: 'rgba(255,255,255,.6)', fontSize: 40}}>File kode tidak ditemukan: {l.src}</div>;
		// frame di dalam adegan = frame sejak awal batang + offset (bagian yang dilewati saat dipotong)
		return (
			<Sequence from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
				<Sequence from={-(l.offset ?? 0)} layout="none">
					<Suspense fallback={null}><C {...l.props} /></Suspense>
				</Sequence>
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
	if (l.type === 'teks') return <div style={textFont(l)}>{l.text}</div>;
	if (l.type === 'gambar' && src && l.video)
		return (
			<Sequence from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
				<Html5Video src={src} trimBefore={l.offset || undefined} volume={volumeOf(l, fps)} style={{...full, objectFit: 'contain', display: 'block'}} />
			</Sequence>
		);
	if (l.type === 'gambar' && src) return <Img src={src} alt="" draggable={false} style={{...full, objectFit: 'contain', display: 'block'}} />;
	if (l.type === 'gambar') return <div style={{...full, display: 'grid', placeItems: 'center', border: '4px dashed rgba(255,255,255,.4)', color: 'rgba(255,255,255,.6)', fontSize: 40}}>Gambar</div>;
	return <div style={full} />;
}

function LayerNode({l, props, frame}: {l: Layer; props: SceneProps; frame: number}) {
	const {project, selId, onPick} = props;
	const v = (p: Prop) => valueAt(l, p, frame);
	// efek: filter CSS/SVG, dan Flip = transform tambahan di ruang layer (setelah skala, sebelum titik tengah)
	const filters: string[] = [], svgs: string[] = [];
	let flip = '', backHidden = false;
	if (!isNull(l))
		for (const x of l.effects) {
			const d = FX[x.type];
			if (!x.on || !d) continue;
			const g = fxGet(l, x, frame), sid = `fx-${l.id}-${x.id}`;
			if (d.css) filters.push(d.css(g, sid));
			const sv = d.svg?.(g, sid);
			if (sv) svgs.push(sv);
			if (d.tf) flip += ' ' + d.tf(g);
			if (d.backHidden?.(g)) backHidden = true;
		}
	const style: React.CSSProperties = {
		transform: `translate3d(${v('x')}px,${v('y')}px,${v('z')}px) rotateX(${v('rx')}deg) rotateY(${v('ry')}deg) rotateZ(${v('rot')}deg) skew(${v('skx')}deg,${v('sky')}deg) scale(${v('scale') / 100})${flip} translate(-50%,-50%)`,
		backfaceVisibility: backHidden ? 'hidden' : undefined,
	};
	const defs = svgs.length ? <svg width={0} height={0} style={{position: 'absolute'}} aria-hidden dangerouslySetInnerHTML={{__html: svgs.join('')}} /> : null;
	const kids = children(project, l.id).slice().reverse().filter((c) => c.type !== 'audio');
	const sub = kids.map((c) => <LayerNode key={c.id} l={c} props={props} frame={frame} />);

	if (isNull(l))
		return (
			<div className="L" data-id={l.id} style={style}>
				<div className={'nullbox' + (l.id === selId ? ' on' : '')}><b>{l.name}</b></div>
				{sub}
			</div>
		);

	const [s, e] = spanOf(l);
	if (l.shadow.on && l.type !== 'grup') filters.push(`drop-shadow(0 ${l.shadow.dist}px ${l.shadow.blur}px rgba(0,0,0,.6))`);
	Object.assign(style, {
		visibility: l.visible && frame >= s && frame < e + 1 ? undefined : 'hidden',
		opacity: v('op') / 100,
		mixBlendMode: l.blend as React.CSSProperties['mixBlendMode'],
		filter: filters.join(' ') || undefined,
	} satisfies React.CSSProperties);
	// ruang 3D sendiri: anak-anaknya dilihat dengan perspektif sendiri lalu digambar rata, seperti satu layar
	if (l.type === 'grup') return <div className="L" data-id={l.id} style={l.ruang3d ? {...style, perspective: '1200px', transformStyle: 'flat'} : style}>{defs}{sub}</div>;

	Object.assign(style, {
		// teks: kotak selalu pas dengan isinya, jadi tetap di tengah walau w/h di file belum diukur
		width: l.type === 'teks' ? 'max-content' : l.w,
		height: l.type === 'teks' ? 'max-content' : l.h,
		padding: l.type === 'teks' ? `0 ${textPad(l)}px` : undefined,
		borderRadius: l.radius || undefined,
		overflow: l.radius ? 'hidden' : undefined,
		background: l.kind === 'widget' || (l.type === 'bentuk' && !l.kind) ? l.fill : undefined,
		color: l.type === 'teks' ? l.fill : undefined,
		fontSize: l.type === 'teks' ? l.fontSize : undefined,
		outline: l.border.w ? `${l.border.w}px solid ${l.border.color}` : undefined,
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
			<Inner l={l} src={l.src && l.type !== 'kode' ? resolveSrc(l.src, props.mediaBase) : undefined} fps={project.fps} kode={props.kode} />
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
			<AbsoluteFill><C {...l.props}>{children}</C></AbsoluteFill>
		</Suspense>
	);
}

function Layers({list, props}: {list: Layer[]; props: SceneProps}) {
	const i = list.findIndex((l) => l.type === 'kode' && l.bungkus && l.visible);
	if (i < 0) return <Stage list={list} props={props} />;
	return (
		<>
			<Bungkus l={list[i]} props={props}><Layers list={list.slice(i + 1)} props={props} /></Bungkus>
			{i > 0 ? <Stage list={list.slice(0, i)} props={props} /> : null}
		</>
	);
}

export function Scene(props: SceneProps) {
	const {project, onPick} = props;
	const top = children(project, null).filter((l) => l.type !== 'audio');
	return (
		<AbsoluteFill style={{background: '#000'}} onPointerDown={onPick ? (e) => onPick(null, e) : undefined}>
			{project.layers.filter((l) => l.type === 'audio' && l.src && l.visible).map((l) => (
				<Sequence key={l.id} from={l.start} durationInFrames={l.end - l.start + 1} layout="none">
					<Html5Audio src={resolveSrc(l.src!, props.mediaBase)} trimBefore={l.offset || undefined} volume={volumeOf(l, project.fps)} />
				</Sequence>
			))}
			<Layers list={top} props={props} />
		</AbsoluteFill>
	);
}
