import {E, easeAt, type Ease} from './ease';

/** Satu file proyek = semua ini. Disimpan sebagai proyek.json di D:\MotionStudioEditor\proyek\<nama>\. */
export type LayerType = 'null' | 'bentuk' | 'teks' | 'gambar' | 'audio' | 'grup' | 'kode' | 'efek';
export type Prop = 'x' | 'y' | 'z' | 'scale' | 'rot' | 'rx' | 'ry' | 'skx' | 'sky' | 'op' | 'mx' | 'my' | 'mw' | 'mh' | 'w' | 'h';
/** Gradasi warna bentuk. Warna boleh CSS apa saja (#hex, rgba). p = posisi 0-100 %. Radial: at = bentuk & letak (CSS), mis. "circle at 50% 30%". */
export type Grad = {type: 'linear' | 'radial'; angle: number; at?: string; stops: {c: string; p: number}[]};
export const gradCss = (g: Grad) => `${g.type}-gradient(${g.type === 'linear' ? g.angle + 'deg' : g.at || 'circle'}, ${g.stops.map((s) => `${s.c} ${s.p}%`).join(', ')})`;
/** Pengaturan angka sebuah efek: "<id efek>.<pengaturan>", misalnya "f1.sudutY". Nilainya disimpan di base/keys layer seperti properti lain, jadi bisa diberi ◆ dan kurva. */
export type FxProp = `f${number}.${string}`;
export type AnyProp = Prop | FxProp;
export type Key = {f: number; v: number; ease: Ease};
/** Efek: angka ada di base/keys layer (FxProp), pilihan/warna/saklar di `set`. `val` = format lama (satu angka), diubah saat proyek dibuka. */
export type Effect = {id: string; type: string; on: boolean; set?: Record<string, string | boolean>; val?: number};
export type Layer = {
	id: string;
	type: LayerType;
	/** isi khusus contoh adegan Cuaca (langit, bintang, cuaca, widget) */
	kind?: 'langit' | 'bintang' | 'cuaca' | 'widget';
	name: string;
	parent: string | null;
	w: number;
	h: number;
	base: Partial<Record<AnyProp, number>>;
	keys: Partial<Record<AnyProp, Key[]>>;
	fill: string;
	text: string;
	fontSize: number;
	radius: number;
	/** dalam = di dalam kotak (seperti CSS border); kosong = garis di luar kotak */
	border: {w: number; color: string; dalam?: boolean};
	/** bentuk: gradasi di atas warna isi (paling atas = pertama) */
	grad?: Grad[];
	/** gambar: isi penuh kotak (dipotong), bukan muat utuh */
	fit?: 'cover';
	/** potong anak-anak layer yang keluar dari kotak (kosong = dipotong kalau sudut membulat) */
	clip?: boolean;
	shadow: {on: boolean; blur: number; dist: number};
	effects: Effect[];
	blend: string;
	visible: boolean;
	locked: boolean;
	start: number;
	end: number;
	/** Null: batangnya punya awal/akhir sendiri, ◆ boleh di luar batang (tetap berlaku). Tanpa ini (proyek lama/terminal):
	 *  batang = ◆ pertama..terakhir; normalizeProject mengubahnya jadi batang sendiri sepanjang itu. */
	batang?: boolean;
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
	/** audio: suara latar, kerasnya ikut dikali Project.volumeLatar */
	latar?: boolean;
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
	/** grup: isinya digambar rata seperti satu kartu (tidak ada kedalaman di dalamnya) — ringan dan tanpa tumpang tindih 3D */
	datar?: boolean;
};
/** Edit satu item pustaka adegan (Elemen / Teks / Gambar): geser (px), putar (derajat), skala (%), teks atau foto pengganti. */
export type ItemEdit = {x?: number; y?: number; z?: number; r?: number; s?: number; teks?: string; src?: string};
/** Satu baris lirik: teks, waktu (frame proyek) mulai tiap bagian yang dinyanyikan, dan frame akhir slot baris ini. Kata disebar sepanjang `waktu`. */
export type BarisLirik = {teks: string; waktu: number[]; akhir: number};
export type Project = {name: string; width: number; height: number; fps: number; duration: number; uid: number; layers: Layer[]; /** keras semua layer audio bertanda `latar`, % (kosong = 100) */ volumeLatar?: number; /** edit item adegan, dikunci dengan id item */ isi?: Record<string, ItemEdit>; /** hanya saat rekam gerak (tidak disimpan): id item yang posisinya dicatat tiap frame lewat console */ rekam?: string[]; /** hanya saat membuat daftar isi seluruh video (tidak disimpan) */ catatIsi?: boolean; /** lirik berwaktu: teksnya diedit di panel (isi['lirik/<i>'].teks), dibaca adegan lewat useLirik() */ lirik?: BarisLirik[]; /** hanya saat ekspor (tidak disimpan): batas jumlah sampel Motion Blur */ sampelMaks?: number};

export const TYPE: Record<LayerType, {label: string; color: string}> = {
	null: {label: 'Null', color: 'var(--c-null)'},
	bentuk: {label: 'Bentuk', color: 'var(--c-bentuk)'},
	teks: {label: 'Teks', color: 'var(--c-teks)'},
	gambar: {label: 'Gambar & Video', color: 'var(--c-gambar)'},
	audio: {label: 'Audio', color: 'var(--c-audio)'},
	grup: {label: 'Grup', color: 'var(--c-grup)'},
	kode: {label: 'Adegan Kode', color: 'var(--c-kode)'},
	efek: {label: 'Layer Efek', color: 'var(--c-efek)'},
};

export const PROPS: Record<Prop, [string, number]> = {
	x: ['X', 0], y: ['Y', 0], z: ['Z (maju/mundur)', 0], scale: ['Skala %', 100], rot: ['Rotasi °', 0],
	rx: ['Putar 3D X °', 0], ry: ['Putar 3D Y °', 0], skx: ['Miring X °', 0], sky: ['Miring Y °', 0], op: ['Opasitas %', 100],
	mx: ['Mask X', 0], my: ['Mask Y', 0], mw: ['Mask Lebar %', 100], mh: ['Mask Tinggi %', 100], w: ['Lebar', 0], h: ['Tinggi', 0],
};

/** Satu pengaturan efek. angka/sudut/titik bisa diberi ◆ (titik = dua angka: <k>X dan <k>Y). */
export type FxParam = {k: string; name: string; show?: (set: FxSet) => boolean} & (
	| {kind: 'angka' | 'sudut'; def: number; unit: string; min?: number; max?: number; slider?: [number, number]}
	| {kind: 'titik'; def: [number, number]; unit: string}
	| {kind: 'warna'; def: string}
	| {kind: 'pilih'; def: string; opts: [string, string][]}
	| {kind: 'saklar'; def: boolean}
);
export type FxSet = Record<string, string | boolean>;
/** Nilai pengaturan efek pada satu frame: angka, teks (pilihan/warna), saklar. */
export type FxGet = {n: (k: string) => number; s: (k: string) => string; b: (k: string) => boolean};
export type FxDef = {
	name: string;
	cat: string;
	note?: string;
	params: FxParam[];
	/** pengaturan yang menerima angka format lama */
	main: string;
	/** filter CSS */
	css?: (g: FxGet, svgId: string) => string;
	/** filter SVG, untuk yang tidak bisa dengan CSS (blur satu arah) */
	svg?: (g: FxGet, svgId: string) => string | null;
	/** box-shadow (bayangan yang bisa diberi ◆) */
	box?: (g: FxGet) => string;
	/** teks: bagian yang tampil dan sisanya (sisa disembunyikan tapi tetap memakan tempat, kalau jaga posisi) */
	teks?: (g: FxGet, text: string) => [string, string];
	/** hanya untuk jenis layer ini */
	untuk?: LayerType[];
	/** hanya untuk Layer Efek (mengenai seluruh video di bawahnya); digambar oleh Scene (EfekWrap) */
	seluruh?: boolean;
};

const rgba = (hex: string, a: number) => {
	const n = parseInt(hex.replace('#', ''), 16);
	return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.max(0, Math.min(1, a))})`;
};

export const FX: Record<string, FxDef> = {
	blur: {
		name: 'Gaussian Blur', cat: 'Blur', main: 'kuat',
		params: [
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 6, unit: 'px', min: 0, slider: [0, 100]},
			{k: 'arah', name: 'Arah', kind: 'pilih', def: 'semua', opts: [['semua', 'Semua'], ['h', 'Mendatar'], ['v', 'Tegak']]},
		],
		css: (g, id) => (g.s('arah') === 'semua' ? `blur(${g.n('kuat')}px)` : `url(#${id})`),
		svg: (g, id) => (g.s('arah') === 'semua' ? null : `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${g.s('arah') === 'h' ? `${g.n('kuat')} 0` : `0 ${g.n('kuat')}`}"/></filter>`),
	},
	glow: {
		name: 'Glow', cat: 'Cahaya', main: 'ukuran',
		params: [
			{k: 'ukuran', name: 'Ukuran', kind: 'angka', def: 18, unit: 'px', min: 0, slider: [0, 120]},
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 75, unit: '%', min: 0, max: 200, slider: [0, 200]},
			{k: 'warna', name: 'Warna', kind: 'warna', def: '#ffffff'},
		],
		css: (g) => {
			const k = g.n('kuat') / 100, c = g.s('warna'), r = g.n('ukuran');
			return `drop-shadow(0 0 ${r}px ${rgba(c, k)})` + (k > 1 ? ` drop-shadow(0 0 ${r}px ${rgba(c, k - 1)})` : '');
		},
	},
	bright: {
		name: 'Kecerahan & Kontras', cat: 'Warna', main: 'terang',
		params: [
			{k: 'terang', name: 'Kecerahan', kind: 'angka', def: 120, unit: '%', min: 0, slider: [0, 300]},
			{k: 'kontras', name: 'Kontras', kind: 'angka', def: 100, unit: '%', min: 0, slider: [0, 300]},
		],
		css: (g) => `brightness(${g.n('terang')}%) contrast(${g.n('kontras')}%)`,
	},
	sat: {
		name: 'Saturasi', cat: 'Warna', main: 'sat',
		params: [
			{k: 'sat', name: 'Saturasi', kind: 'angka', def: 150, unit: '%', min: 0, slider: [0, 300]},
			{k: 'abu', name: 'Hitam putih', kind: 'angka', def: 0, unit: '%', min: 0, max: 100, slider: [0, 100]},
			{k: 'sepia', name: 'Sepia', kind: 'angka', def: 0, unit: '%', min: 0, max: 100, slider: [0, 100]},
		],
		css: (g) => `saturate(${g.n('sat')}%) grayscale(${g.n('abu')}%) sepia(${g.n('sepia')}%)`,
	},
	bayang: {
		name: 'Bayangan', cat: 'Cahaya', main: 'blur',
		note: 'Bayangan kotak. Semua angka dan kekuatannya bisa diberi ◆. Nyalakan "Di dalam" untuk cahaya di tepi dalam.',
		params: [
			{k: 'x', name: 'Geser X', kind: 'angka', def: 0, unit: 'px'},
			{k: 'y', name: 'Geser Y', kind: 'angka', def: 12, unit: 'px'},
			{k: 'blur', name: 'Lembut', kind: 'angka', def: 30, unit: 'px', min: 0},
			{k: 'sebar', name: 'Sebar', kind: 'angka', def: 0, unit: 'px'},
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 60, unit: '%', min: 0, max: 100},
			{k: 'warna', name: 'Warna', kind: 'warna', def: '#000000'},
			{k: 'dalam', name: 'Di dalam', kind: 'saklar', def: false},
		],
		box: (g) => `${g.b('dalam') ? 'inset ' : ''}${g.n('x')}px ${g.n('y')}px ${Math.max(0, g.n('blur'))}px ${g.n('sebar')}px ${rgba(g.s('warna'), g.n('kuat') / 100)}`,
	},
	ketik: {
		name: 'Ketik', cat: 'Teks', main: 'huruf', untuk: ['teks'],
		note: 'Huruf muncul satu per satu. Beri ◆ pada Jumlah huruf (mis. 0 lalu panjang teks). "Jaga posisi" = huruf yang belum muncul tetap memakan tempat, jadi teks tidak bergeser.',
		params: [
			{k: 'huruf', name: 'Jumlah huruf', kind: 'angka', def: 0, unit: '', min: 0},
			{k: 'tahan', name: 'Jaga posisi', kind: 'saklar', def: true},
		],
		teks: (g, t) => { const n = Math.max(0, Math.floor(g.n('huruf') + 1e-6)), a = [...t]; return [a.slice(0, n).join(''), g.b('tahan') ? a.slice(n).join('') : '']; },
	},
	ombang: {
		name: 'Ombang-ambing', cat: 'Seluruh video', main: 'kuat', seluruh: true,
		note: 'Kamera bergoyang pelan seperti dipegang tangan. 1 = goyangan film, 0 = diam, minus = arah sebaliknya. Gambar diperbesar sedikit supaya tepi layar tidak terlihat.',
		params: [
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 1, unit: '×'},
			{k: 'cepat', name: 'Kecepatan', kind: 'angka', def: 1, unit: '×'},
		],
	},
	fisheye: {
		name: 'Fisheye (lensa cembung)', cat: 'Seluruh video', main: 'kuat', seluruh: true,
		note: '1 = lensa film, minus = cekung. Digambar dengan GPU.',
		params: [
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 1, unit: '×'},
			{k: 'diputar', name: 'Tampil saat diputar di editor', kind: 'saklar', def: true},
		],
	},
	mblur: {
		name: 'Motion Blur', cat: 'Seluruh video', main: 'sudut', seluruh: true,
		note: 'Gerakan cepat jadi kabur seperti kamera asli. Berat: adegan digambar beberapa kali per frame. Ekspor MP4 selalu memakainya. Di editor hanya tampil kalau saklar di bawah menyala; pada adegan yang ramai gambarnya bisa berantakan di sana, hasil ekspornya tetap bersih.',
		params: [
			{k: 'sudut', name: 'Sudut rana', kind: 'angka', def: 180, unit: '°', min: 0, max: 360},
			{k: 'sampel', name: 'Jumlah sampel', kind: 'angka', def: 8, unit: '', min: 2, max: 16},
			{k: 'diputar', name: 'Tampil di pratinjau editor', kind: 'saklar', def: true},
		],
	},
	vignette: {
		name: 'Vignette', cat: 'Seluruh video', main: 'kuat', seluruh: true,
		note: 'Tepi layar digelapkan supaya mata tertuju ke tengah.',
		params: [
			{k: 'kuat', name: 'Kekuatan', kind: 'angka', def: 60, unit: '%', min: 0, max: 100},
			{k: 'ukuran', name: 'Lebar bagian terang', kind: 'angka', def: 55, unit: '%', min: 0, max: 100},
			{k: 'warna', name: 'Warna', kind: 'warna', def: '#000000'},
		],
	},
	hue: {
		name: 'Geser Warna (Hue)', cat: 'Warna', main: 'sudut',
		params: [
			{k: 'sudut', name: 'Geser', kind: 'sudut', def: 40, unit: '°'},
			{k: 'balik', name: 'Balik warna (negatif)', kind: 'angka', def: 0, unit: '%', min: 0, max: 100, slider: [0, 100]},
		],
		css: (g) => `hue-rotate(${g.n('sudut')}deg) invert(${g.n('balik')}%)`,
	},
};
/** Efek lama "Kontras" (satu angka) sekarang bagian dari Kecerahan & Kontras. */
const FX_LAMA: Record<string, [string, string]> = {contrast: ['bright', 'kontras']};

const isFx = (p: string): p is FxProp => p.includes('.');
/** Angka-angka sebuah pengaturan (titik = dua angka). */
export const numKeys = (pr: FxParam) => (pr.kind === 'titik' ? [pr.k + 'X', pr.k + 'Y'] : pr.kind === 'angka' || pr.kind === 'sudut' ? [pr.k] : []);
const fxOf = (l: Layer, p: FxProp) => {
	const [id, k] = p.split('.');
	const e = l.effects.find((x) => x.id === id);
	const d = e ? FX[e.type] : undefined;
	return {d, pr: d?.params.find((q) => numKeys(q).includes(k)), k};
};
/** Nama properti untuk timeline dan panel kurva. */
export const propLabel = (l: Layer, p: AnyProp) => {
	if (!isFx(p)) return PROPS[p][0];
	const {d, pr, k} = fxOf(l, p);
	return d && pr ? `${d.name} · ${pr.name}${pr.kind === 'titik' ? ' ' + k.slice(-1) : ''}` : p;
};
function defOf(l: Layer, p: AnyProp): number {
	if (p === 'w' || p === 'h') return l[p];
	if (!isFx(p)) return PROPS[p][1];
	const {pr, k} = fxOf(l, p);
	if (!pr) return 0;
	if (pr.kind === 'titik') return pr.def[k.endsWith('X') ? 0 : 1];
	return pr.kind === 'angka' || pr.kind === 'sudut' ? pr.def : 0;
}
/** Semua properti layer yang punya ◆: transform dulu, lalu pengaturan efek menurut urutan efek. */
export const keyedProps = (l: Layer): AnyProp[] =>
	[...(Object.keys(PROPS) as AnyProp[]), ...l.effects.flatMap((e) => (FX[e.type]?.params ?? []).flatMap((pr) => numKeys(pr).map((k) => `${e.id}.${k}` as FxProp)))].filter(
		(p) => (l.keys[p]?.length ?? 0) > 0,
	);
/** Pembaca pengaturan efek e pada frame f. */
export const fxGet = (l: Layer, e: Effect, f: number): FxGet => {
	const par = (k: string) => FX[e.type].params.find((q) => q.k === k);
	return {
		n: (k) => valueAt(l, `${e.id}.${k}` as FxProp, f),
		s: (k) => String(e.set?.[k] ?? par(k)?.def ?? ''),
		b: (k) => Boolean(e.set?.[k] ?? par(k)?.def),
	};
};
/** Efek baru dengan id yang belum dipakai di layer ini. */
export const newEffect = (l: Layer, type: string): Effect => {
	let n = 1;
	while (l.effects.some((e) => e.id === 'f' + n)) n++;
	return {id: 'f' + n, type, on: true};
};
/** Format lama efek (tanpa id, satu angka `val`) → format sekarang. */
function fixEffects(l: Layer) {
	for (const e of l.effects) {
		const lama = FX_LAMA[e.type];
		if (!e.id) e.id = newEffect(l, e.type).id;
		if (lama && e.val !== undefined) l.base[`${e.id}.terang` as FxProp] = 100; // dulu hanya kontras: kecerahan tetap 100%
		if (lama) e.type = lama[0];
		if (e.val !== undefined) {
			l.base[`${e.id}.${lama ? lama[1] : FX[e.type]?.main}` as FxProp] = e.val;
			delete e.val;
		}
	}
	l.effects = l.effects.filter((e) => FX[e.type]);
	return l;
}
export const BLENDS: [string, string][] = [['normal', 'Normal'], ['multiply', 'Kali (Multiply)'], ['screen', 'Layar (Screen)'], ['overlay', 'Overlay'], ['darken', 'Gelapkan'], ['lighten', 'Terangkan'], ['color-dodge', 'Color Dodge'], ['plus-lighter', 'Tambah (Add)']];

export const isNull = (l?: Layer | null) => !!l && l.type === 'null';
export const children = (p: Project, pid: string | null) => p.layers.filter((l) => l.parent === pid);
const KIDS = new WeakMap<Layer[], Map<string | null, Layer[]>>();
/** children() untuk menggambar (adegan, timeline): daftar anak dibuat sekali per versi proyek. Jangan dipakai saat mengubah proyek. */
export const childrenCached = (p: Project, pid: string | null): readonly Layer[] => {
	let m = KIDS.get(p.layers);
	if (!m) {
		m = new Map();
		for (const l of p.layers) {
			const a = m.get(l.parent ?? null);
			if (a) a.push(l);
			else m.set(l.parent ?? null, [l]);
		}
		KIDS.set(p.layers, m);
	}
	return m.get(pid) ?? [];
};
export const allKeyFrames = (l: Layer) => [...new Set(Object.values(l.keys).flat().map((k) => k!.f))].sort((a, b) => a - b);

/** Panjang batang = start..end; Null lama tanpa `batang` = dari ◆ pertama sampai ◆ terakhir. */
export const spanOf = (l: Layer): [number, number] => {
	if (isNull(l) && !l.batang) {
		const f = allKeyFrames(l);
		if (f.length) return [f[0], Math.max(f[f.length - 1], f[0] + 1)];
	}
	return [l.start, l.end];
};

export const valueAt = (l: Layer, p: AnyProp, f: number): number => {
	const k = l.keys[p];
	if (!k || !k.length) return l.base[p] ?? defOf(l, p);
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
	const layers = (p.layers ?? []).map((l, i): Layer => fixEffects({
		parent: null, w: 0, h: 0, fill: '#ffffff', text: '', fontSize: 64, radius: 0, border: {w: 0, color: '#ffffff'},
		shadow: {on: false, blur: 30, dist: 12}, blend: 'normal', visible: true, locked: false, start: 0, end: p.duration - 1,
		...(l as Partial<Layer>),
		id: (l as Partial<Layer>).id ?? 'L' + (i + 1),
		type: (l as Partial<Layer>).type ?? 'bentuk',
		name: (l as Partial<Layer>).name ?? 'Layer ' + (i + 1),
		keys: Object.fromEntries(Object.entries(l.keys ?? {}).map(([k, ks]) => [k, [...ks!].sort((a, b) => a.f - b.f).map((kk) => ({...kk, ease: kk.ease ?? E()}))])),
		base: {...(l as Partial<Layer>).base},
		effects: structuredClone((l as Partial<Layer>).effects ?? []),
	}));
	for (const l of layers) if (isNull(l) && !l.batang) { [l.start, l.end] = spanOf(l); l.batang = true; }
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
