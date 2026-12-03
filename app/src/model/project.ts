import {E, easeAt, type Ease} from './ease';

/** Satu file proyek = semua ini. Disimpan sebagai proyek.json di D:\MotionStudioEditor\proyek\<nama>\. */
export type LayerType = 'null' | 'bentuk' | 'teks' | 'gambar' | 'audio' | 'grup' | 'kode';
export type Prop = 'x' | 'y' | 'z' | 'scale' | 'rot' | 'rx' | 'ry' | 'skx' | 'sky' | 'op' | 'mx' | 'my' | 'mw' | 'mh';
export type Key = {f: number; v: number; ease: Ease};
export type Effect = {type: string; val: number; on: boolean};
export type Layer = {
	id: string;
	type: LayerType;
	/** isi khusus contoh adegan Cuaca (langit, bintang, cuaca, widget) */
	kind?: 'langit' | 'bintang' | 'cuaca' | 'widget';
	name: string;
	parent: string | null;
	w: number;
	h: number;
	base: Partial<Record<Prop, number>>;
	keys: Partial<Record<Prop, Key[]>>;
	fill: string;
	text: string;
	fontSize: number;
	radius: number;
	border: {w: number; color: string};
	shadow: {on: boolean; blur: number; dist: number};
	effects: Effect[];
	blend: string;
	visible: boolean;
	locked: boolean;
	start: number;
	end: number;
	src?: string;
	/** gambar & video: file video, bukan gambar diam */
	video?: boolean;
	/** mask: hanya bagian di dalam bentuk ini yang terlihat (Balik = bagian dalam yang disembunyikan). Posisi & ukuran = properti mx, my, mw, mh (bisa diberi ◆). */
	mask?: {on: boolean; shape: 'kotak' | 'bulat'; radius: number; feather: number; invert: boolean};
	/** teks: huruf dan tata letak. Kosong = Segoe UI, tebal 600, tegak, rata tengah, jarak huruf 0, jarak baris 1,2 */
	font?: string;
	weight?: number;
	italic?: boolean;
	align?: 'left' | 'center' | 'right';
	spacing?: number;
	lineHeight?: number;
	/** audio & video: volume % (100 = asli) dan fade dalam detik */
	volume?: number;
	fadeIn?: number;
	fadeOut?: number;
	/** audio & video: berapa frame awal file yang dilewati (bertambah saat dipotong kiri) */
	offset?: number;
	/** adegan kode: props untuk komponen di file src (kode/<nama>.tsx) */
	props?: Record<string, unknown>;
	/** adegan kode: bungkus semua layer di bawahnya (efek seluruh layar, mis. lensa) selama batangnya */
	bungkus?: boolean;
	/** grup: ruang 3D sendiri (kamera Null di dalamnya tidak bercampur kedalaman dengan layer di luar grup) */
	ruang3d?: boolean;
};
export type Project = {name: string; width: number; height: number; fps: number; duration: number; uid: number; layers: Layer[]};

export const TYPE: Record<LayerType, {label: string; color: string}> = {
	null: {label: 'Null', color: 'var(--c-null)'},
	bentuk: {label: 'Bentuk', color: 'var(--c-bentuk)'},
	teks: {label: 'Teks', color: 'var(--c-teks)'},
	gambar: {label: 'Gambar & Video', color: 'var(--c-gambar)'},
	audio: {label: 'Audio', color: 'var(--c-audio)'},
	grup: {label: 'Grup', color: 'var(--c-grup)'},
	kode: {label: 'Adegan Kode', color: 'var(--c-kode)'},
};

export const PROPS: Record<Prop, [string, number]> = {
	x: ['X', 0], y: ['Y', 0], z: ['Z (maju/mundur)', 0], scale: ['Skala %', 100], rot: ['Rotasi °', 0],
	rx: ['Flip 3D X °', 0], ry: ['Flip 3D Y °', 0], skx: ['Miring X °', 0], sky: ['Miring Y °', 0], op: ['Opasitas %', 100],
	mx: ['Mask X', 0], my: ['Mask Y', 0], mw: ['Mask Lebar %', 100], mh: ['Mask Tinggi %', 100],
};

export const FX: Record<string, {name: string; cat: string; unit: string; def: number; css: (v: number) => string}> = {
	blur: {name: 'Gaussian Blur', cat: 'Blur', unit: 'px', def: 6, css: (v) => `blur(${v}px)`},
	glow: {name: 'Glow', cat: 'Cahaya', unit: 'px', def: 18, css: (v) => `drop-shadow(0 0 ${v}px rgba(255,255,255,.75))`},
	bright: {name: 'Kecerahan', cat: 'Warna', unit: '%', def: 120, css: (v) => `brightness(${v}%)`},
	contrast: {name: 'Kontras', cat: 'Warna', unit: '%', def: 125, css: (v) => `contrast(${v}%)`},
	sat: {name: 'Saturasi', cat: 'Warna', unit: '%', def: 150, css: (v) => `saturate(${v}%)`},
	hue: {name: 'Geser Warna (Hue)', cat: 'Warna', unit: '°', def: 40, css: (v) => `hue-rotate(${v}deg)`},
};
export const BLENDS: [string, string][] = [['normal', 'Normal'], ['multiply', 'Kali (Multiply)'], ['screen', 'Layar (Screen)'], ['overlay', 'Overlay'], ['darken', 'Gelapkan'], ['lighten', 'Terangkan'], ['color-dodge', 'Color Dodge'], ['plus-lighter', 'Tambah (Add)']];

export const isNull = (l?: Layer | null) => !!l && l.type === 'null';
export const children = (p: Project, pid: string | null) => p.layers.filter((l) => l.parent === pid);
export const allKeyFrames = (l: Layer) => [...new Set(Object.values(l.keys).flat().map((k) => k!.f))].sort((a, b) => a - b);

/** Panjang batang: Null = dari ◆ pertama sampai ◆ terakhir (gerakannya sendiri); layer lain = start..end. */
export const spanOf = (l: Layer): [number, number] => {
	if (isNull(l)) {
		const f = allKeyFrames(l);
		if (f.length) return [f[0], Math.max(f[f.length - 1], f[0] + 1)];
	}
	return [l.start, l.end];
};

export const valueAt = (l: Layer, p: Prop, f: number) => {
	const k = l.keys[p];
	if (!k || !k.length) return l.base[p] ?? PROPS[p][1];
	if (f <= k[0].f) return k[0].v;
	const last = k[k.length - 1];
	if (f >= last.f) return last.v;
	let i = 0;
	while (!(f >= k[i].f && f < k[i + 1].f)) i++;
	const a = k[i], b = k[i + 1];
	return a.v + (b.v - a.v) * easeAt(a.ease, (f - a.f) / (b.f - a.f));
};

/**
 * Lengkapi proyek yang ditulis dari luar (terminal): kolom yang tidak ada diisi nilai bawaan,
 * ◆ diurutkan, ◆ tanpa kurva diberi Ease In-Out, uid tidak lebih kecil dari id layer terbesar.
 */
export function normalizeProject(p: Project): Project {
	const layers = (p.layers ?? []).map((l, i): Layer => ({
		parent: null, w: 0, h: 0, base: {}, fill: '#ffffff', text: '', fontSize: 64, radius: 0, border: {w: 0, color: '#ffffff'},
		shadow: {on: false, blur: 30, dist: 12}, effects: [], blend: 'normal', visible: true, locked: false, start: 0, end: p.duration - 1,
		...(l as Partial<Layer>),
		id: (l as Partial<Layer>).id ?? 'L' + (i + 1),
		type: (l as Partial<Layer>).type ?? 'bentuk',
		name: (l as Partial<Layer>).name ?? 'Layer ' + (i + 1),
		keys: Object.fromEntries(Object.entries(l.keys ?? {}).map(([k, ks]) => [k, [...ks!].sort((a, b) => a.f - b.f).map((kk) => ({...kk, ease: kk.ease ?? E()}))])),
	}));
	const top = Math.max(0, ...layers.map((l) => Number(l.id.replace(/[^0-9]/g, '')) || 0));
	return {...p, uid: Math.max(p.uid ?? 0, top), layers};
}

/** Urutan tampil di timeline: induk lalu anak-anaknya (kedalaman untuk tanda ↳). */
export const order = (p: Project) => {
	const out: [Layer, number][] = [];
	const walk = (pid: string | null, d: number) => children(p, pid).forEach((l) => { out.push([l, d]); walk(l.id, d + 1); });
	walk(null, 0);
	return out;
};

/** Contoh awal: adegan Cuaca dari film ios-ui-motion. Teks lirik hanya placeholder. */
export function sampleProject(): Project {
	const DUR = 108;
	let uid = 0;
	const key = (f: number, v: number, e: Ease = E()): Key => ({f, v, ease: structuredClone(e)});
	const mk = (o: Partial<Layer> & Pick<Layer, 'type' | 'name'>): Layer => ({
		id: 'L' + ++uid, parent: null, w: 0, h: 0, base: {}, keys: {}, fill: '#ffffff', text: '', fontSize: 64, radius: 0,
		border: {w: 0, color: '#ffffff'}, shadow: {on: false, blur: 30, dist: 12}, effects: [], blend: 'normal', visible: true, locked: false,
		start: 0, end: DUR - 1, ...o,
	});
	const g1 = mk({type: 'null', name: 'Gerak 1 · Masuk ke lirik', keys: {z: [key(0, 0, E('cubic', 4)), key(40, 380)], y: [key(0, 0, E('cubic', 4)), key(40, -260)]}});
	const g2 = mk({type: 'null', name: 'Gerak 2 · Geser ke widget', parent: g1.id, keys: {x: [key(45, 0, E('cubic', 4)), key(90, -230)], y: [key(45, 0, E('cubic', 4)), key(90, 300)]}});
	const g3 = mk({type: 'null', name: 'Gerak 3 · Zoom keluar', parent: g2.id, keys: {z: [key(95, 0, E('cubic', 2)), key(107, -520)], rot: [key(95, 0, E('cubic', 2)), key(107, -4)]}});
	const layers = [
		g1, g2, g3,
		mk({type: 'teks', name: 'Teks Lirik L1', parent: g3.id, text: 'Teks lirik baris 1', fontSize: 70, w: 640, h: 110, base: {x: 0, y: 330, z: 60}, keys: {op: [key(0, 0, E('cubic', 0)), key(18, 100)]}}),
		mk({type: 'bentuk', kind: 'widget', name: 'Widget Cuaca', parent: g3.id, w: 300, h: 300, radius: 56, fill: '#2b4a8c', base: {x: 250, y: -230, z: 0},
			keys: {ry: [key(55, 0), key(80, -25), key(107, 0)], rx: [key(55, 0), key(80, 14), key(107, 0)]}}),
		mk({type: 'gambar', kind: 'cuaca', name: 'Aplikasi Cuaca', parent: g3.id, w: 820, h: 980, base: {x: 0, y: -120, z: -260}}),
		mk({type: 'bentuk', kind: 'bintang', name: 'Bintang', parent: g3.id, w: 2600, h: 2600, base: {z: -780}}),
		mk({type: 'bentuk', kind: 'langit', name: 'Langit Malam', parent: g3.id, w: 3200, h: 3200, base: {z: -900}}),
		mk({type: 'audio', name: 'Lagu (song.mp3)'}),
	];
	return {name: 'Contoh · Adegan Cuaca', width: 1080, height: 1080, fps: 60, duration: DUR, uid, layers};
}
