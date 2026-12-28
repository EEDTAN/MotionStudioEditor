import {memo, useEffect, useRef, useState} from 'react';
import {listKode} from '../model/files';
import {kodeSkema, type Skema} from './kode';
import {nilaiDi, perluPilihKey, toggleKey, ubahNilai, type KSel} from '../model/ops';
import {BLENDS, isNull, PROPS, TYPE, valueAt, type Layer, type Project, type Prop, type AnyProp} from '../model/project';
import {CurvePanel, NumField, type Seg} from './CurvePanel';
import {FontPicker} from './FontPicker';
import {FxPanel} from './FxPanel';
import {SuaraLatar} from './SuaraLatar';
import {IsiOtomatis} from './IsiOtomatis';
import {Jog} from './Jog';
import {Icon, type IconName} from './icons';
import {dragWin} from './Timeline';

type Update = (m: (p: Project) => void, undoable?: boolean) => void;
type Props = {slug: string | null; project: Project; selId: string | null; frame: number; update: Update; onDelete: () => void; kSel: KSel | null; setKSel: (s: KSel | null) => void; toast: (m: string) => void; seek: (f: number) => void; bukaEfek?: () => void};
type PanelKey = 'move' | 'color' | 'border' | 'fx' | 'blend' | 'mask' | 'audio';
type ToolKey = 'move' | 'rotate' | 'scale' | 'skew';

const descendants = (p: Project, id: string): string[] => p.layers.filter((l) => l.parent === id).flatMap((c) => [c.id, ...descendants(p, c.id)]);
const round = (v: number) => Math.round(v * 100) / 100;
/** grup terluar yang memuat layer ini (null kalau layer tidak berada di dalam grup) */
const grupTerluar = (p: Project, l: Layer): Layer | null => {
	let hasil: Layer | null = null;
	let c = l;
	let par = p.layers.find((x) => x.id === c.parent);
	while (par) { if (par.type === 'grup') hasil = par; c = par; par = p.layers.find((x) => x.id === c.parent); }
	return hasil;
};

const PANELS: [PanelKey, IconName, string][] = [
	['move', 'move', 'Pindah & Transformasi'],
	['color', 'color', 'Warna & Isi'],
	['border', 'border', 'Border & Bayangan'],
	['fx', 'fx', 'Efek'],
	['blend', 'blend', 'Blending & Opasitas'],
	['mask', 'mask', 'Mask'],
	['audio', 'audio', 'Suara'],
];

type BagianKey = PanelKey | 'isi';
const URUTAN0: BagianKey[] = ['move', 'isi', 'color', 'border', 'fx', 'blend', 'mask', 'audio'];
const simpan = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* penyimpanan penuh: abaikan */ } };
const baca = <T,>(k: string, awal: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? awal; } catch { return awal; } };
/** Urutan dan buka-tutup tiap bagian panel kanan, diingat di browser ini. */
function useBagian() {
	const [urutan, setUrutan] = useState<BagianKey[]>(() => { const u = baca<BagianKey[]>('rpUrutan', URUTAN0); return [...u.filter((k) => URUTAN0.includes(k)), ...URUTAN0.filter((k) => !u.includes(k))]; });
	const [bukaB, setBukaB] = useState<Record<string, boolean>>(() => baca('rpBuka', {move: true, isi: true}));
	const [seret, setSeret] = useState<BagianKey | null>(null);
	const setBuka = (k: BagianKey, v: boolean) => setBukaB((b) => { const n = {...b, [k]: v}; simpan('rpBuka', n); return n; });
	const pindahBagian = (dari: BagianKey, ke: BagianKey) => setUrutan((u) => {
		if (dari === ke) return u;
		const n = u.filter((k) => k !== dari);
		n.splice(n.indexOf(ke) + (u.indexOf(dari) < u.indexOf(ke) ? 1 : 0), 0, dari);
		simpan('rpUrutan', n);
		return n;
	});
	return {urutan, bukaB, setBuka, ubahBuka: (k: BagianKey) => setBuka(k, !bukaB[k]), seret, setSeret, pindahBagian};
}

/** Satu bagian panel kanan: kepala (pegangan seret ⠿, judul, panah lipat) + isi. Tiap bagian bisa dilipat dan diseret mandiri. */
function Seksi({id, judul, ikon, terbuka, ubahBuka, seret, setSeret, pindah, children}: {id: BagianKey; judul: string; ikon: IconName | null; terbuka: boolean; ubahBuka: () => void; seret: BagianKey | null; setSeret: (k: BagianKey | null) => void; pindah: (dari: BagianKey, ke: BagianKey) => void; children?: React.ReactNode}) {
	return (
		<section className={'seksi' + (seret === id ? ' diseret' : '')} onDragOver={(e) => { if (seret && seret !== id) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (seret) pindah(seret, id); setSeret(null); }}>
			<header>
				<span className="pegang" draggable title="Seret untuk memindah urutan bagian" aria-label={'Seret bagian ' + judul} onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); setSeret(id); }} onDragEnd={() => setSeret(null)}>⠿</span>
				<button type="button" className="judul" aria-expanded={terbuka} onClick={ubahBuka}>{ikon && <Icon name={ikon} />}<span>{judul}</span><small>{terbuka ? '▾' : '▸'}</small></button>
			</header>
			{terbuka && <div className="isi">{children}</div>}
		</section>
	);
}

/** "#rrggbb" / "rgb()" / "rgba()" → [#rrggbb, alfa 0-100] untuk kotak warna + kotak persen */
const splitColor = (c: string): [string, number] => {
	const m = c.match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/);
	if (!m) return [c.slice(0, 7), 100];
	const hex = '#' + [m[1], m[2], m[3]].map((x) => Math.round(+x).toString(16).padStart(2, '0')).join('');
	return [hex, m[4] === undefined ? 100 : Math.round(+m[4] * 1000) / 10];
};
const joinColor = (hex: string, a: number) => {
	if (a >= 100) return hex;
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.max(0, a) / 100})`;
};

/** Gradasi bentuk: jenis, sudut, dan titik-titik warna (warna + kekuatan + posisi). */
function GradBody({l, lock, edit, live, arm}: {l: Layer; lock: boolean; edit: (m: (x: Layer) => void) => void; live: (m: (x: Layer) => void) => void; arm: () => void}) {
	const gs = l.grad ?? [];
	const on = gs.length > 0;
	return (
		<div className="sect"><h3>Gradasi</h3>
			<label className="switch"><input type="checkbox" checked={on} disabled={lock} onChange={(e) => edit((x) => {
				x.grad = e.target.checked ? [{type: 'linear', angle: 180, stops: [{c: x.fill, p: 0}, {c: '#000000', p: 100}]}] : undefined;
			})} />Pakai gradasi</label>
			{gs.map((g, gi) => (
				<div key={gi} className="grad">
					<div className="choice" role="group" aria-label="Jenis gradasi">
						{([['linear', 'Lurus'], ['radial', 'Melingkar']] as const).map(([v, n]) => (
							<button key={v} aria-pressed={g.type === v} disabled={lock} onClick={() => edit((x) => { x.grad![gi].type = v; })}>{n}</button>
						))}
					</div>
					{g.type === 'linear' ? (
						<div className="rowp"><label>Arah (°)</label><NumField label="Arah gradasi" value={g.angle} disabled={lock} onCommit={(v) => edit((x) => { x.grad![gi].angle = v; })} /></div>
					) : (
						<div className="rowp"><label>Bentuk & letak</label><input value={g.at ?? 'circle'} aria-label="Bentuk dan letak gradasi" disabled={lock} onFocus={arm} onChange={(e) => live((x) => { x.grad![gi].at = e.target.value; })} /></div>
					)}
					{g.stops.map((s, si) => {
						const [hex, a] = splitColor(s.c);
						return (
							<div key={si} className="stop">
								<input type="color" value={hex} aria-label={`Warna ${si + 1}`} disabled={lock} onFocus={arm} onPointerDown={arm} onChange={(e) => live((x) => { x.grad![gi].stops[si].c = joinColor(e.target.value, a); })} />
								<label>Kuat %<NumField label={`Kekuatan warna ${si + 1}`} value={a} min={0} max={100} disabled={lock} onCommit={(v) => edit((x) => { x.grad![gi].stops[si].c = joinColor(hex, v); })} /></label>
								<label>Posisi %<NumField label={`Posisi warna ${si + 1}`} value={s.p} disabled={lock} onCommit={(v) => edit((x) => { x.grad![gi].stops[si].p = v; x.grad![gi].stops.sort((p, q) => p.p - q.p); })} /></label>
								<button title="Hapus warna ini" aria-label={`Hapus warna ${si + 1}`} disabled={lock || g.stops.length <= 2} onClick={() => edit((x) => { x.grad![gi].stops.splice(si, 1); })}>✕</button>
							</div>
						);
					})}
					<button style={{width: '100%'}} disabled={lock} onClick={() => edit((x) => { const st = x.grad![gi].stops; st.push({c: st[st.length - 1].c, p: 100}); })}>+ Tambah warna</button>
				</div>
			))}
		</div>
	);
}

/** Isi adegan kode: file komponen dan props-nya (JSON). Kodenya sendiri diubah lewat terminal. */
function KodeBody({l, slug, edit}: {l: Layer; slug: string | null; edit: (m: (x: Layer) => void) => void}) {
	const [files, setFiles] = useState<string[]>([]);
	const [txt, setTxt] = useState(() => JSON.stringify(l.props ?? {}, null, 2));
	const [bad, setBad] = useState(false);
	useEffect(() => { if (slug) listKode(slug).then(setFiles, () => {}); }, [slug]);
	// skema props: adegan yang menulis `export const skema` mendapat kolom isian sendiri (angka, teks, centang, warna, pilihan)
	const [skema, setSkema] = useState<Skema | null>(null);
	useEffect(() => { setSkema(null); if (slug && l.src) kodeSkema(slug, l.src).then(setSkema, () => setSkema(null)); }, [slug, l.src]);
	useEffect(() => { setTxt(JSON.stringify(l.props ?? {}, null, 2)); }, [l.props]);
	const setProp = (k: string, v: unknown, asli: unknown) => edit((x) => {
		const p = {...(x.props ?? {})};
		if (v === asli) delete p[k]; else p[k] = v;
		x.props = p;
	});
	const save = () => {
		try { const v = JSON.parse(txt.trim() || '{}'); setBad(false); edit((x) => { x.props = v; }); } catch { setBad(true); }
	};
	return (
		<div>
			<div className="rowp"><label>File adegan</label>
				<select value={l.src ?? ''} aria-label="File adegan" onChange={(e) => edit((x) => { x.src = e.target.value; })}>
					{[...new Set([l.src ?? '', ...files])].filter(Boolean).map((f) => <option key={f} value={f}>{f}</option>)}
				</select>
			</div>
			{skema ? (
				<>
					<div className="sublab">Pengaturan adegan</div>
					{Object.entries(skema).map(([k, d]) => {
						const v = (l.props ?? {})[k] ?? d.nilai, nama = d.label ?? k;
						return (
							<div className="rowp" key={k}><label>{nama}</label>
								{d.jenis === 'angka' ? <NumField label={nama} value={Number(v)} min={d.min} max={d.max} onCommit={(n) => setProp(k, n, d.nilai)} />
									: d.jenis === 'centang' ? <input type="checkbox" aria-label={nama} checked={!!v} onChange={(e) => setProp(k, e.target.checked, d.nilai)} />
									: d.jenis === 'warna' ? <input type="color" aria-label={nama} value={String(v)} onChange={(e) => setProp(k, e.target.value, d.nilai)} />
									: d.jenis === 'pilih' ? <select aria-label={nama} value={String(v)} onChange={(e) => setProp(k, e.target.value, d.nilai)}>{d.pilihan.map((o) => <option key={o} value={o}>{o}</option>)}</select>
									: <input type="text" aria-label={nama} defaultValue={String(v)} key={String(v)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={(e) => { if (e.target.value !== String(v)) setProp(k, e.target.value, d.nilai); }} />}
							</div>
						);
					})}
				</>
			) : null}
			<div className="sublab">Props (JSON)</div>
			<textarea rows={6} value={txt} aria-label="Props adegan" spellCheck={false} onChange={(e) => setTxt(e.target.value)} onBlur={save} />
			{bad && <p className="note">Penulisan JSON belum benar, jadi belum disimpan.</p>}
			<label className="switch" style={{marginTop: 12}}><input type="checkbox" checked={!!l.bungkus} onChange={(e) => edit((x) => { x.bungkus = e.target.checked; })} />Bungkus layer di bawahnya</label>
			<p className="note">Untuk efek seluruh layar (misalnya lensa): selama batangnya, semua layer di bawahnya ikut digambar di dalam adegan ini.</p>
			<p className="note">Adegan ini digambar oleh kode di folder proyek (kode/). Kodenya diubah lewat terminal dan preview langsung ikut berubah. Waktu, potongan, kamera Null, efek, dan mask diatur di editor seperti layer lain.</p>
		</div>
	);
}

/** Alat di panel Pindah. Null (gerakan kamera) tidak punya Miring: itu diatur di layer isinya. */
const TOOLS: Record<ToolKey, {name: string; props: Prop[]; nullProps?: Prop[]; noNull?: boolean; drag: (dx: number, dy: number, n: boolean) => Partial<Record<Prop, number>>}> = {
	// X, Y, Z satu tempat; bantalan seret mengubah X dan Y, Z lewat kolom angkanya
	move: {name: 'Posisi', props: ['x', 'y', 'z'], drag: (dx, dy) => ({x: dx * 2, y: dy * 2})},
	rotate: {name: 'Putar', props: ['rot', 'rx', 'ry'], nullProps: ['rot', 'rx', 'ry'], drag: (dx, dy, n) => (n ? {rot: dx * 0.4} : {rot: dx * 0.4, rx: -dy * 0.3})},
	scale: {name: 'Skala', props: ['scale'], drag: (dx) => ({scale: dx * 0.5})},
	skew: {name: 'Miring', props: ['skx', 'sky'], noNull: true, drag: (dx, dy) => ({skx: dx * 0.3, sky: dy * 0.3})},
};
/** panel tempat sebuah pengaturan diatur */
const panelOf = (p: AnyProp): PanelKey => (p.includes('.') ? 'fx' : p === 'op' ? 'blend' : p.startsWith('m') && p.length === 2 ? 'mask' : 'move');
/** batas wajar nilai (lainnya tanpa batas, boleh minus) */
const LIMIT: Partial<Record<Prop, [number, number]>> = {op: [0, 100], mw: [0, Infinity], mh: [0, Infinity], w: [0, Infinity], h: [0, Infinity]};
let lastTool: ToolKey = 'move'; // alat terakhir tetap dipakai saat pindah layer

/** Digambar ulang hanya kalau datanya berubah (fungsi di props diabaikan): playhead yang sama = panel yang sama. */
export const RightPanel = memo(RightPanelBody, (a, b) => (Object.keys(a) as (keyof Props)[]).every((k) => typeof a[k] === 'function' || a[k] === b[k]));
function RightPanelBody({slug, project, selId, frame, update, onDelete, kSel, setKSel, toast, seek}: Props) {
	const {urutan, bukaB, ubahBuka, setBuka, seret, setSeret, pindahBagian} = useBagian();
	const [tool, setToolState] = useState<ToolKey>(lastTool);
	const [kurva, setKurva] = useState(false); // layar kurva untuk ◆ terpilih (tombol ikon kurva)
	const armed = useRef(false); // input berkelanjutan (warna, teks): hanya perubahan pertama yang jadi langkah undo
	const dot = useRef<HTMLDivElement>(null);
	// pilihan "Elemen ini" / "Seluruh grup": kalau Seluruh grup, panel mengatur grup induknya
	const [ubahGrup, setUbahGrup] = useState(false);
	const elemen = project.layers.find((x) => x.id === selId);
	const grupInduk = elemen ? grupTerluar(project, elemen) : null;
	const l = elemen && ubahGrup && grupInduk ? grupInduk : elemen;
	if (!l)
		return (
			<aside className="right" aria-label="Pengaturan layer">
				<div className="pbody">
					<div className="plist">
						<p className="note">Belum ada layer yang dipilih. Klik batang layer di timeline atau klik elemennya di preview.</p>
							<SuaraLatar project={project} frame={frame} update={update} seek={seek} />
							<IsiOtomatis slug={slug} project={project} frame={frame} update={update} seek={seek} />
					</div>
				</div>
			</aside>
		);
	const id = l.id, lock = l.locked;
	const edit = (m: (x: Layer) => void, undoable = true) => update((p) => m(p.layers.find((x) => x.id === id)!), undoable);
	/** Ubah nilai tanpa ◆ baru: di frame tanpa ◆, yang berubah ◆ terpilih (ops.ubahNilai). */
	const ks = kSel?.id === id ? kSel.keys : [];
	const setValue = (x: Layer, p: AnyProp, v: number, f: number) => { if (!ubahNilai(x, p, v, f, ks)) perluPilihKey(toast); };
	// tombol kurva (alat / efek): pilih ◆ awal ruas itu, panel Keyframe menampilkan kurvanya
	// tombol kurva: kalau ◆ pengaturan itu sudah terpilih, kurvanya untuk semua ◆ terpilih; kalau belum, pilih ◆ awal ruas di playhead
	const setSeg = (s: Seg) => {
		if (!(kSel?.id === l.id && kSel.keys.some((r) => r.p === s.p))) setKSel({id: s.id, keys: [{p: s.p, f: l.keys[s.p]![s.i].f}]});
		setKurva(true);
	};
	/** ruas ◆ (indeks ◆ awal) yang berisi playhead */
	const segAt = (p: AnyProp) => {
		const k = l.keys[p] ?? [];
		const i = k.findIndex((kk, j) => k[j + 1] && frame >= kk.f && frame < k[j + 1].f);
		return i < 0 ? (frame >= k[k.length - 1].f ? k.length - 2 : 0) : i;
	};
	const live = (m: (x: Layer) => void) => { edit(m, armed.current); armed.current = false; };
	const arm = () => { armed.current = true; };
	const setTool = (t: ToolKey) => { lastTool = t; setToolState(t); };
	const parents = project.layers.filter((p) => (isNull(p) || p.type === 'grup') && p.id !== l.id && !descendants(project, l.id).includes(p.id));
	const list = isNull(l) ? [PANELS[0]] : l.type === 'efek' ? [PANELS[3]] : l.type === 'audio' ? [] : l.type === 'grup' ? PANELS.filter(([k]) => k === 'move' || k === 'fx' || k === 'blend') : PANELS.filter(([k]) => k !== 'audio' || l.video);
	const ease = kSel?.id === l.id && kSel.keys.length > 0;
	if (kurva && !ease) setKurva(false);
	// ◆ terpilih: hanya pengaturan ◆ itu yang bisa diubah, lainnya abu-abu
	const aktif = ease ? new Set<string>(kSel!.keys.map((r) => r.p)) : null;
	const abu = (p: AnyProp) => !!aktif && !aktif.has(p);

	/** kotak nilai + tombol ◆ untuk satu properti */
	const valBox = (p: Prop) => {
		const k = l.keys[p] ?? [], on = k.some((kk) => kk.f === frame);
		return (
			<div className={'vb' + (abu(p) ? ' abu' : '')} key={p} inert={abu(p)}>
				<NumField label={PROPS[p][0]} value={nilaiDi(l, p, frame, ks)} disabled={lock} onCommit={(v) => edit((x) => setValue(x, p, v, frame))} />
				<Jog label={'Geser ' + PROPS[p][0]} value={nilaiDi(l, p, frame, ks)} min={LIMIT[p]?.[0]} max={LIMIT[p]?.[1]} disabled={lock} onDrag={(v, first) => edit((x) => setValue(x, p, v, frame), first)} />
				<div className="lab">
					<button className={'kf' + (on ? ' on' : k.length ? ' has' : '')} title="Tambah/hapus keyframe di frame ini" aria-label={'Keyframe ' + PROPS[p][0]} aria-pressed={on} disabled={lock}
						onClick={() => edit((x) => toggleKey(x, p, frame))}>{on || k.length ? '◆' : '◇'}</button>
					{PROPS[p][0]}
					{k.length > 1 && <button className="kf kc" title="Kurva gerak" aria-label={'Kurva ' + PROPS[p][0]} onClick={() => setSeg({id, p, i: segAt(p)})}><Icon name="curve" /></button>}
				</div>
			</div>
		);
	};

	/** volume + fade: layer audio dan video */
	const sound = (
		<div>
			<div className="rowp"><label>Volume (%)</label><NumField label="Volume" value={l.volume ?? 100} min={0} max={400} onCommit={(v) => edit((x) => { x.volume = v; })} /></div>
			<div className="rowp"><label>Fade masuk (detik)</label><NumField label="Fade masuk" value={l.fadeIn ?? 0} min={0} onCommit={(v) => edit((x) => { x.fadeIn = v; })} /></div>
			<div className="rowp"><label>Fade keluar (detik)</label><NumField label="Fade keluar" value={l.fadeOut ?? 0} min={0} onCommit={(v) => edit((x) => { x.fadeOut = v; })} /></div>
			<p className="note">100% = volume asli (0 = tanpa suara). Fade membuat suara naik pelan di awal batang dan turun pelan di akhir batang. Kalau batangnya dipotong, bagian kedua melanjutkan lagu dari titik potong.</p>
			{l.type === 'audio' && <label className="switch"><input type="checkbox" checked={!!l.latar} onChange={(e) => edit((x) => { x.latar = e.target.checked || undefined; })} />Ini suara latar</label>}
			{l.latar && <SuaraLatar project={project} frame={frame} update={update} seek={seek} />}
		</div>
	);

	const build = (open: PanelKey | null, kurva: boolean): {title: string; body: React.ReactNode} => {
	let body: React.ReactNode = null, title = '';
	if (kurva && ease) {
		// satu kurva untuk semua ◆ terpilih (◆ terakhir tidak punya kurva)
		title = 'Kurva Gerak';
		const segs = kSel!.keys.map((r) => ({p: r.p, i: l.keys[r.p]?.findIndex((k) => k.f === r.f) ?? -1})).filter((r) => r.i >= 0 && r.i < l.keys[r.p]!.length - 1);
		body = segs.length
			? <CurvePanel l={l} seg={{id: l.id, ...segs[0]}} semua={segs.slice(1)} frame={frame} update={update} toast={toast} setSeg={(s) => setKSel({id: l.id, keys: [{p: s.p, f: l.keys[s.p]![s.i].f}]})} />
			: <p className="note">◆ ini ◆ terakhir, jadi tidak punya kurva. Pilih ◆ sebelumnya.</p>;
	} else if (l.type === 'audio') {
		title = 'Audio';
		body = sound;
	} else if (open === 'audio') {
		title = 'Suara';
		body = sound;
	} else if (open === 'mask') {
		title = 'Mask';
		const m = l.mask ?? {on: false, shape: 'kotak' as const, radius: 0, feather: 0, invert: false};
		const setMask = (ch: Partial<typeof m>) => edit((x) => { x.mask = {...m, ...ch}; });
		body = (
			<div>
				<label className="switch"><input type="checkbox" checked={m.on} disabled={lock} onChange={(e) => setMask({on: e.target.checked})} />Pakai mask</label>
				{m.on ? (
					<>
						<div className="choice" role="group" aria-label="Bentuk mask">
							<button aria-pressed={m.shape === 'kotak'} onClick={() => setMask({shape: 'kotak'})}>Kotak</button>
							<button aria-pressed={m.shape === 'bulat'} onClick={() => setMask({shape: 'bulat'})}>Bulat</button>
						</div>
						<div className="bracket"><i /><i /><i /><i /><div className="vals">{(['mx', 'my', 'mw', 'mh'] as Prop[]).map(valBox)}</div></div>
						{m.shape === 'kotak' && <div className="rowp" style={{marginTop: 12}}><label>Sudut membulat</label><NumField label="Sudut mask" value={m.radius} min={0} onCommit={(v) => setMask({radius: v})} /></div>}
						<div className="rowp" style={m.shape === 'kotak' ? undefined : {marginTop: 12}}><label>Tepi lembut (px)</label><NumField label="Tepi lembut" value={m.feather} min={0} onCommit={(v) => setMask({feather: v})} /></div>
						<label className="switch"><input type="checkbox" checked={m.invert} onChange={(e) => setMask({invert: e.target.checked})} />Balik: sembunyikan bagian dalam</label>
						<p className="note">Hanya bagian di dalam mask yang terlihat. X dan Y diukur dari tengah layer, lebar dan tinggi dalam % ukuran layer. Pasang ◆ untuk menggerakkan mask, misalnya teks yang muncul dari samping.</p>
					</>
				) : <p className="note">Mask menampilkan sebagian layer saja, dengan bentuk kotak atau bulat.</p>}
			</div>
		);
	} else if (open === 'move') {
		title = isNull(l) ? 'Gerakan Kamera' : PANELS[0][2];
		const toolKeys = (Object.keys(TOOLS) as ToolKey[]).filter((k) => !(isNull(l) && TOOLS[k].noNull));
		const tk = toolKeys.includes(tool) ? tool : 'move', T = TOOLS[tk];
		const props = isNull(l) && T.nullProps ? T.nullProps : T.props;
		const hasKey = (p: Prop) => (l.keys[p] ?? []).some((kk) => kk.f === frame);
		const keyAll = () => {
			const allOn = props.every(hasKey);
			edit((x) => props.forEach((p) => { if (hasKey(p) === allOn) toggleKey(x, p, frame); }));
		};
		/** tombol kurva: buka ruas (antara dua ◆) yang berisi playhead, seperti tombol graph di Alight Motion */
		const openCurve = () => {
			for (const p of props) {
				const k = l.keys[p] ?? [];
				if (k.length < 2) continue;
				let i = k.findIndex((kk, j) => k[j + 1] && frame >= kk.f && frame < k[j + 1].f);
				if (i < 0) i = frame >= k[k.length - 1].f ? k.length - 2 : 0;
				return setSeg({id, p, i});
			}
			toast('Kurva butuh minimal dua ◆ pada alat ini. Tambah keyframe dulu.');
		};
		const padDown = (e: React.PointerEvent<HTMLDivElement>) => {
			if (lock) return;
			const pad = e.currentTarget, x0 = e.clientX, y0 = e.clientY, f = frame, n = isNull(l);
			let lx = x0, ly = y0, first = true;
			pad.classList.add('drag');
			dragWin(
				(m) => {
					const d = T.drag(m.clientX - lx, m.clientY - ly, n);
					lx = m.clientX; ly = m.clientY;
					edit((x) => { for (const [p, dv] of Object.entries(d) as [Prop, number][]) if (!abu(p)) setValue(x, p, round(nilaiDi(x, p, f, ks) + dv), f); }, first);
					first = false;
					dot.current!.style.transform = `translate(${Math.max(-120, Math.min(120, m.clientX - x0))}px,${Math.max(-55, Math.min(55, m.clientY - y0))}px)`;
				},
				() => { pad.classList.remove('drag'); dot.current!.style.transform = ''; },
			);
		};
		body = (
			<div>
				<div className="mt">
					<div className="side">
						<button className="tool" title="Keyframe semua nilai alat ini" aria-label="Keyframe semua nilai" disabled={lock || !!aktif} onClick={keyAll}>◆</button>
						<button className="tool" title="Kurva gerak (graph) untuk keyframe di playhead" aria-label="Buka kurva gerak" onClick={openCurve}><Icon name="curve" /></button>
					</div>
					<div>
						<div className="bracket"><i /><i /><i /><i /><div className="vals">{props.map(valBox)}</div></div>
						<div className={'pad' + (props.every(abu) ? ' abu' : '')} inert={props.every(abu)} aria-label={'Seret untuk mengubah ' + T.name} onPointerDown={padDown}><div className="dot" ref={dot} /><span>Seret di sini untuk mengubah {T.name.toLowerCase()}</span></div>
					</div>
					<div className="side">
						{toolKeys.map((k) => (
							<button key={k} className="tool" disabled={!!aktif && (isNull(l) && TOOLS[k].nullProps ? TOOLS[k].nullProps! : TOOLS[k].props).every(abu)} aria-pressed={k === tk} title={TOOLS[k].name} aria-label={'Alat ' + TOOLS[k].name} onClick={() => setTool(k)}><Icon name={k} /></button>
						))}
					</div>
				</div>
				{isNull(l) && <JagaSesudah />}
				{isNull(l) && <p className="note">Null ini satu gerakan kamera. Untuk mengatur kurvanya, klik tombol kurva di kiri (di bawah ◆) atau klik garis di antara dua ◆ di timeline.</p>}
				{l.type === 'teks' && <p className="note">Kotak teks otomatis pas dengan isinya. Ubah besarnya lewat Ukuran huruf di panel Warna & Isi, atau alat Skala.</p>}
				{l.type !== 'grup' && l.type !== 'teks' && !isNull(l) && (
					<div className="sect"><h3>Ukuran</h3>
						<div className="vals">{(['w', 'h'] as Prop[]).map(valBox)}</div>
						{l.type !== 'gambar' && <label className="switch" style={{marginTop: 10}}><input type="checkbox" checked={l.clip ?? !!l.radius} disabled={lock} onChange={(e) => edit((x) => { x.clip = e.target.checked; })} />Potong isi yang keluar dari kotak</label>}
					</div>
				)}
			</div>
		);
	} else if (open === 'color') {
		title = PANELS[1][2];
		body = l.type === 'kode' ? (
			<KodeBody l={l} slug={slug} edit={edit} />
		) : l.type === 'gambar' ? (
			<div>
				<label className="switch"><input type="checkbox" checked={l.fit === 'cover'} disabled={lock} onChange={(e) => edit((x) => { x.fit = e.target.checked ? 'cover' : undefined; })} />Isi penuh kotak (tepi gambar dipotong)</label>
				<div className="rowp" style={{marginTop: 8}}><label>Sudut membulat</label><NumField label="Sudut membulat" value={l.radius} min={0} onCommit={(v) => edit((x) => { x.radius = v; })} /></div>
				<p className="note">Layer gambar memakai warna aslinya. Untuk mengubah warnanya, pakai panel Efek (Kecerahan, Saturasi, Geser Warna).</p>
			</div>
		) : (
			<div>
				<div className="rowp"><label>{l.type === 'teks' ? 'Warna teks' : 'Warna isi'}</label>
					<input type="color" value={l.fill} aria-label="Warna" onFocus={arm} onPointerDown={arm} onChange={(e) => live((x) => { x.fill = e.target.value; })} /></div>
				{l.type === 'teks' && (
					<>
						<div className="rowp"><label>Ukuran huruf</label><NumField label="Ukuran huruf" value={l.fontSize} min={4} onCommit={(v) => edit((x) => { x.fontSize = v; })} /></div>
						<label className="sublab">Isi teks <small>(Enter = baris baru)</small></label>
						<textarea rows={3} value={l.text} aria-label="Isi teks" onFocus={arm} onChange={(e) => live((x) => { x.text = e.target.value; })} />
						<div className="sect"><h3>Huruf</h3>
							<FontPicker value={l.font ?? 'Segoe UI'} disabled={lock} onPick={(f) => edit((x) => { x.font = f; })} />
							<div className="rowp"><label>Tebal</label>
								<select value={l.weight ?? 600} aria-label="Tebal huruf" disabled={lock} onChange={(e) => edit((x) => { x.weight = +e.target.value; })}>
									{[[100, 'Sangat tipis'], [300, 'Tipis'], [400, 'Normal'], [500, 'Sedang'], [600, 'Agak tebal'], [700, 'Tebal'], [900, 'Sangat tebal']].map(([v, n]) => <option key={v} value={v}>{n}</option>)}
								</select>
							</div>
							<label className="switch"><input type="checkbox" checked={!!l.italic} disabled={lock} onChange={(e) => edit((x) => { x.italic = e.target.checked; })} />Miring (italic)</label>
							<div className="choice" role="group" aria-label="Rata teks">
								{([['left', 'Kiri'], ['center', 'Tengah'], ['right', 'Kanan']] as const).map(([v, n]) => (
									<button key={v} aria-pressed={(l.align ?? 'center') === v} disabled={lock} onClick={() => edit((x) => { x.align = v; })}>{n}</button>
								))}
							</div>
							<div className="rowp"><label>Jarak huruf (px)</label><NumField label="Jarak huruf" value={l.spacing ?? 0} disabled={lock} onCommit={(v) => edit((x) => { x.spacing = v; })} /></div>
							<div className="rowp"><label>Jarak baris (×)</label><NumField label="Jarak baris" value={l.lineHeight ?? 1.2} min={0.5} max={5} disabled={lock} onCommit={(v) => edit((x) => { x.lineHeight = v; })} /></div>
							<p className="note">Pakai huruf yang terpasang di komputer ini. Hasil ekspor MP4 memakai huruf yang sama.</p>
						</div>
					</>
				)}
				{l.type === 'bentuk' && <div className="rowp"><label>Sudut membulat</label><NumField label="Sudut membulat" value={l.radius} min={0} onCommit={(v) => edit((x) => { x.radius = v; })} /></div>}
				{l.type === 'bentuk' && <GradBody l={l} lock={lock} edit={edit} live={live} arm={arm} />}
			</div>
		);
	} else if (open === 'border') {
		title = PANELS[2][2];
		body = (
			<div>
				<h3 style={{margin: '0 0 8px', fontSize: 12, color: 'var(--dim)'}}>Border</h3>
				<div className="rowp"><label>Tebal</label><NumField label="Tebal border" value={l.border.w} min={0} onCommit={(v) => edit((x) => { x.border.w = v; })} /></div>
				<div className="rowp"><label>Warna</label><input type="color" value={l.border.color} aria-label="Warna border" onFocus={arm} onPointerDown={arm} onChange={(e) => live((x) => { x.border.color = e.target.value; })} /></div>
				<label className="switch"><input type="checkbox" checked={!!l.border.dalam} onChange={(e) => edit((x) => { x.border.dalam = e.target.checked || undefined; })} />Di dalam kotak</label>
				<div className="sect"><h3>Bayangan</h3>
					<label className="switch"><input type="checkbox" checked={l.shadow.on} onChange={(e) => edit((x) => { x.shadow.on = e.target.checked; })} />Pakai bayangan</label>
					<div className="rowp" style={{marginTop: 8}}><label>Lembut (blur)</label><NumField label="Blur bayangan" value={l.shadow.blur} min={0} onCommit={(v) => edit((x) => { x.shadow.blur = v; })} /></div>
					<div className="rowp"><label>Jarak</label><NumField label="Jarak bayangan" value={l.shadow.dist} onCommit={(v) => edit((x) => { x.shadow.dist = v; })} /></div>
				</div>
			</div>
		);
	} else if (open === 'fx') {
		title = PANELS[3][2];
		body = <FxPanel l={l} frame={frame} lock={lock} edit={edit} setSeg={setSeg} toast={toast} aktif={aktif} pilih={kSel?.id === l.id ? kSel.keys : []} />;
	} else if (open === 'blend') {
		title = PANELS[4][2];
		body = (
			<div>
				<div className="bracket"><i /><i /><i /><i /><div className="vals">{valBox('op')}</div></div>
				{l.type === 'grup' && (
					<>
						<label className="switch" style={{marginTop: 12}}><input type="checkbox" checked={!!l.ruang3d} onChange={(e) => edit((x) => { x.ruang3d = e.target.checked; })} />Ruang 3D sendiri</label>
						<label className="switch" style={{marginTop: 8}}><input type="checkbox" checked={!!l.datar} onChange={(e) => edit((x) => { x.datar = e.target.checked || undefined; })} />Isi rata seperti satu kartu</label>
						<p className="note">Nyalakan kalau grup ini berisi kamera Null sendiri: isinya tidak bercampur kedalaman dengan layer di luar grup, jadi urutan layer di timeline yang menentukan mana yang di depan.</p>
					</>
				)}
				<div className="rowp" style={{marginTop: 12, gridTemplateColumns: '1fr 170px'}}><label>Mode blending</label>
					<select value={l.blend} aria-label="Mode blending" onChange={(e) => edit((x) => { x.blend = e.target.value; })}>
						{BLENDS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
					</select>
				</div>
			</div>
		);
	}
	return {title, body};
	};

	// satu tampilan penuh untuk kurva dan layer audio; selain itu semua panel jadi bagian mandiri (lipat + geser urutan)
	const penuh = (kurva && ease) || l.type === 'audio';
	const tunggal = penuh ? build(null, kurva) : null;
	const back = () => setKurva(false);
	const daftar: BagianKey[] = urutan.filter((k) => (k === 'isi' ? l.type === 'kode' : list.some(([x]) => x === k)));
	const bagian = (k: BagianKey) => {
		const info = k === 'isi' ? null : PANELS.find(([x]) => x === k)!;
		const judul = k === 'isi' ? 'Isi Adegan' : isNull(l) ? 'Gerakan Kamera' : info![2];
		const terbuka = !!bukaB[k];
		return (
			<Seksi key={k} id={k} judul={judul} ikon={info ? info[1] : null} terbuka={terbuka} ubahBuka={() => ubahBuka(k)} seret={seret} setSeret={setSeret} pindah={pindahBagian}>
				{terbuka && (k === 'isi'
					? <IsiOtomatis slug={slug} project={project} frame={frame} update={update} seek={seek} />
					: build(k, false).body)}
			</Seksi>
		);
	};
	return (
		<aside className="right" aria-label="Pengaturan layer">
			<div className="lhead">
				{elemen && grupInduk && (
					<div className="choice" role="group" aria-label="Ubah elemen atau grup">
						<button aria-pressed={!ubahGrup} onClick={() => setUbahGrup(false)}>Elemen ini</button>
						<button aria-pressed={ubahGrup} onClick={() => setUbahGrup(true)}>Seluruh grup</button>
					</div>
				)}
				<div className="row1">
					<span className="chip" style={{background: TYPE[l.type].color}} />
					<input type="text" defaultValue={l.name} key={l.id + l.name} aria-label="Nama layer"
						onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== l.name) edit((x) => { x.name = v; }); }}
						onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
					<button title="Hapus layer (Delete)" aria-label="Hapus layer" onClick={onDelete}><Icon name="trash" /></button>
				</div>
				{l.type !== 'audio' && (
					<label>Induk
						<select value={l.parent ?? ''} onChange={(e) => edit((x) => { x.parent = e.target.value || null; })}>
							<option value="">(tanpa induk)</option>
							{parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
						</select>
					</label>
				)}
			</div>
			{tunggal ? (
				<>
					{tunggal.title && (
						<div className="phead">
							{l.type !== 'audio' && <button aria-label="Kembali" title="Kembali" onClick={back}>‹</button>}
							{tunggal.title}
						</div>
					)}
					<div className="pbody">{tunggal.body}</div>
				</>
			) : (
				<div className="pbody pstack">
					{isNull(l) && <p className="note">Null hanya untuk satu gerakan kamera. Efek, warna dan opasitas diatur di layer isinya.</p>}
					{daftar.map(bagian)}
				</div>
			)}
		</aside>
	);
}

/** Saklar "Jaga gerakan sesudahnya" (berlaku untuk semua Null, diingat di browser ini). Logikanya: jagaSesudah di ops.ts. */
function JagaSesudah() {
	const [on, setOn] = useState(() => localStorage.getItem('jagaSesudah') !== '0');
	return (
		<label className="switch" style={{marginTop: 12}} title="Mengubah nilai Null ini tidak menggeser Null sesudahnya: Null berikutnya diberi kebalikannya">
			<input type="checkbox" checked={on} onChange={(e) => { setOn(e.target.checked); localStorage.setItem('jagaSesudah', e.target.checked ? '1' : '0'); }} />
			Jaga gerakan sesudahnya
		</label>
	);
}
