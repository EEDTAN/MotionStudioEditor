/**
 * Operasi layer (Langkah 2). Semua fungsi mengubah proyek yang diberikan (salinan dari store.update)
 * dan sama perilakunya dengan mockup yang disetujui.
 */
import {E, type Ease} from './ease';
import {allKeyFrames, children, isNull, newEffect, PROPS, spanOf, valueAt, type AnyProp, type Effect, type Key, type Layer, type LayerType, type Project, type Prop} from './project';

export const byId = (p: Project, id: string | null) => p.layers.find((l) => l.id === id);
const key = (f: number, v: number, e: Ease = E()): Key => ({f, v, ease: structuredClone(e)});

export const newLayer = (p: Project, o: Partial<Layer> & Pick<Layer, 'type' | 'name'>): Layer => ({
	id: 'L' + ++p.uid, parent: null, w: 0, h: 0, base: {}, keys: {}, fill: '#ffffff', text: '', fontSize: 64, radius: 0,
	border: {w: 0, color: '#ffffff'}, shadow: {on: false, blur: 30, dist: 12}, effects: [], blend: 'normal', visible: true, locked: false,
	start: 0, end: p.duration - 1, ...o,
});

/** Null paling ujung di rantai gerakan kamera (Gerak 1 → 2 → 3 …). */
export const chainEnd = (p: Project) => {
	let n = p.layers.find((l) => isNull(l) && !isNull(byId(p, l.parent)));
	while (n) {
		const next = children(p, n.id).find(isNull);
		if (!next) break;
		n = next;
	}
	return n ?? null;
};

/** Ubah nilai di frame f: kalau properti punya keyframe, ◆ di frame itu dibuat/diubah; kalau tidak, nilai dasarnya. */
export const setValue = (l: Layer, prop: AnyProp, v: number, f: number) => {
	const k = l.keys[prop];
	if (k?.length) {
		const at = k.find((kk) => kk.f === f);
		if (at) at.v = v;
		else { k.push(key(f, v)); k.sort((a, b) => a.f - b.f); }
	} else setBase(l, prop, v);
};
/** Nilai yang ditampilkan panel: tepat satu ◆ pengaturan ini terpilih = nilai ◆ itu; selain itu nilai di frame f. */
export const nilaiDi = (l: Layer, prop: AnyProp, f: number, pilih: KeyRef[] = []) => {
	const sel = (l.keys[prop] ?? []).filter((kk) => pilih.some((r) => r.p === prop && r.f === kk.f));
	return sel.length === 1 ? sel[0].v : valueAt(l, prop, f);
};
/**
 * Ubah nilai dari editor tanpa membuat ◆ baru. Ada ◆ terpilih di pengaturan ini = yang berubah hanya ◆ terpilih (satu ◆ =
 * jadi v; beberapa = digeser sebesar selisihnya), di mana pun playhead-nya. Tidak ada yang terpilih: ◆ di frame f, atau nilai
 * dasar kalau pengaturan ini belum punya ◆. false = tidak ada yang diubah (perlu memilih ◆ dulu). ◆ baru hanya lewat tombol ◆.
 */
export const ubahNilai = (l: Layer, prop: AnyProp, v: number, f: number, pilih: KeyRef[] = []) => {
	const k = l.keys[prop];
	if (!k?.length) { setBase(l, prop, v); return true; }
	const sel = k.filter((kk) => pilih.some((r) => r.p === prop && r.f === kk.f));
	if (sel.length) {
		const d = v - nilaiDi(l, prop, f, pilih);
		for (const kk of sel) kk.v += d;
		return true;
	}
	const at = k.find((kk) => kk.f === f);
	if (at) { at.v = v; return true; }
	return false;
};
let pesanTerakhir = 0;
/** Pesan "pilih ◆ dulu" (paling sering sekali per 3 detik, supaya seretan tidak memenuhi layar). */
export const perluPilihKey = (toast: (m: string) => void) => {
	if (Date.now() - pesanTerakhir < 3000) return;
	pesanTerakhir = Date.now();
	toast('Di frame ini belum ada ◆. Klik ◆ yang mau diubah dulu (playhead boleh tetap di sini), atau pasang ◆ baru dengan tombol ◆.');
};
/** Nilai tanpa ◆. Lebar/Tinggi disimpan di l.w / l.h (dipakai juga oleh panel Ukuran). */
const setBase = (l: Layer, prop: AnyProp, v: number) => {
	if (prop === 'w' || prop === 'h') { l[prop] = v; delete l.base[prop]; } else l.base[prop] = v;
};

const LABEL: Record<Exclude<LayerType, 'null'>, string> = {bentuk: 'Bentuk', teks: 'Teks', gambar: 'Gambar', audio: 'Audio', grup: 'Grup', kode: 'Adegan', efek: 'Layer Efek'};

/** Tambah layer. Null baru masuk di ujung rantai kamera dan mengambil alih layer yang tadinya ikut ujung rantai. */
export function addLayer(p: Project, type: LayerType, frame: number, extra: {name?: string; src?: string; video?: boolean} = {}) {
	const end = chainEnd(p);
	let l: Layer;
	if (type === 'null') {
		const n = p.layers.filter(isNull).length + 1;
		l = newLayer(p, {type, name: `Gerak ${n} · Gerakan baru`, parent: end?.id ?? null, start: frame, end: Math.min(p.duration - 1, frame + 30), batang: true});
		const movers = end ? children(p, end.id) : p.layers.filter((x) => !x.parent && x.type !== 'audio' && !isNull(x));
		for (const c of movers) c.parent = l.id;
		p.layers.splice(end ? p.layers.indexOf(end) + 1 : 0, 0, l);
		return l;
	}
	const pre = LABEL[type] + ' ';
	const used = p.layers.filter((x) => x.name.startsWith(pre)).map((x) => Number(x.name.slice(pre.length))).filter(Number.isInteger);
	const name = extra.name ?? `${LABEL[type]} ${Math.max(0, ...used) + 1}`;
	const base = {x: 0, y: 0, z: 100};
	if (type === 'bentuk') l = newLayer(p, {type, name, w: 260, h: 260, radius: 24, fill: '#3fc6b4', base});
	else if (type === 'teks') l = newLayer(p, {type, name, text: name, fontSize: 72, w: 520, h: 110, base});
	else if (type === 'grup') l = newLayer(p, {type, name});
	else if (type === 'gambar') l = newLayer(p, {type, name, src: extra.src, video: extra.video, w: 600, h: 600, base});
	else if (type === 'kode') l = newLayer(p, {type, name, src: extra.src, w: p.width, h: p.height, base: {x: 0, y: 0, z: 0}});
	else if (type === 'efek') l = newLayer(p, {type, name, w: p.width, h: p.height, start: 0, end: p.duration - 1});
	else l = newLayer(p, {type, name, src: extra.src});
	// Layer Efek selalu di luar rantai kamera dan paling atas, supaya mengenai semua layer di bawahnya
	if (type !== 'audio') l.parent = type === 'efek' ? null : end?.id ?? null;
	const first = p.layers.findIndex((x) => x.parent === l.parent);
	p.layers.splice(first < 0 ? p.layers.length : first, 0, l);
	return l;
}

/** Hapus layer; anak-anaknya pindah ke induk layer itu supaya tidak ikut hilang. */
export function removeLayer(p: Project, id: string) {
	const l = byId(p, id)!;
	for (const c of children(p, id)) c.parent = l.parent;
	p.layers = p.layers.filter((x) => x.id !== id);
}

export function dupLayer(p: Project, id: string) {
	const l = byId(p, id)!;
	const c = structuredClone(l);
	c.id = 'L' + ++p.uid;
	c.name = l.name + ' (salinan)';
	p.layers.splice(p.layers.indexOf(l), 0, c);
	return c;
}

/** Ubah urutan di antara saudara (n = naik/turun berapa baris). */
export function reorder(p: Project, id: string, n: number) {
	const l = byId(p, id)!;
	const sib = children(p, l.parent);
	const i = sib.indexOf(l), j = Math.max(0, Math.min(sib.length - 1, i + n));
	if (i === j) return false;
	const other = sib[j];
	p.layers.splice(p.layers.indexOf(l), 1);
	const at = p.layers.indexOf(other);
	p.layers.splice(n > 0 ? at + 1 : at, 0, l);
	return true;
}

/** Belah daftar keyframe di frame f. Ruas yang terbelah memakai potongan kurva aslinya, jadi gerakannya tetap sama persis. */
function splitKeys(k: Key[], f: number, v: number) {
	const at = k.find((kk) => kk.f === f);
	const pi = k.findIndex((kk, j) => kk.f < f && k[j + 1] && k[j + 1].f > f);
	const before = structuredClone(k.filter((kk) => kk.f < f)), after = structuredClone(k.filter((kk) => kk.f > f));
	let ez = at ? structuredClone(at.ease) : E();
	if (pi >= 0) {
		const a = k[pi], b = k[pi + 1], [r0, r1] = a.ease.r ?? [0, 1], tc = r0 + ((r1 - r0) * (f - a.f)) / (b.f - a.f);
		before[before.length - 1].ease.r = [r0, tc];
		ez = {...structuredClone(a.ease), r: [tc, r1]};
	}
	return {left: [...before, key(f, v, ez)], right: [key(f, v, ez), ...after], hasAfter: after.length > 0};
}
/** Nilai Null dibuat relatif dari titik potong: bagian setelahnya mulai dari posisi diam (0, skala 100). */
const relKeys = (prop: AnyProp, v: number, ks: Key[]) => ks.map((kk) => ({...kk, v: prop === 'scale' ? (v ? (kk.v / v) * 100 : 100) : kk.v - v}));
const propsOf = (l: Layer) => Object.keys(l.keys) as AnyProp[];

export type CutMode = 'belah' | 'kiri' | 'kanan';
/** Bisa dipotong di frame ini? (playhead harus di dalam batang) */
export function canCut(l: Layer, frame: number, mode: CutMode) {
	const [s, e] = spanOf(l);
	if (isNull(l)) return frame > s && frame < e;
	if (mode === 'kanan') return frame >= s && frame < e;
	return frame > s && frame <= e;
}

/** Potong (belah dua) di playhead. Null: bagian kedua jadi Null baru di rantai, nilainya relatif dari titik potong. Mengembalikan layer bagian kedua. */
export function cutLayer(p: Project, id: string, frame: number) {
	const A = byId(p, id)!, B = structuredClone(A);
	B.id = 'L' + ++p.uid;
	const base = A.name.replace(/ \(\d\)$/, '');
	A.name = base + ' (1)';
	B.name = base + ' (2)';
	for (const prop of propsOf(A)) {
		const v = valueAt(A, prop, frame), sp = splitKeys(A.keys[prop]!, frame, v);
		A.keys[prop] = sp.left;
		if (!isNull(A)) B.keys[prop] = sp.right;
		else if (sp.hasAfter) B.keys[prop] = relKeys(prop, v, sp.right);
		else delete B.keys[prop];
	}
	if (isNull(A)) {
		if (A.batang) { B.start = frame; A.end = frame; }
		B.base = {};
		for (const c of children(p, A.id)) c.parent = B.id;
		B.parent = A.id;
		p.layers.splice(p.layers.indexOf(A) + 1, 0, B);
	} else {
		const end = A.end;
		B.offset = (A.offset ?? 0) + frame - A.start; // audio/video bagian kedua lanjut dari titik potong
		A.end = frame - 1;
		B.start = frame;
		B.end = end;
		p.layers.splice(p.layers.indexOf(A), 0, B);
	}
	return B;
}

/** Potong Kiri: buang bagian kiri playhead. Null: sisa gerakannya mulai dari posisi diam (kamera tidak melompat). */
export function cutLeft(p: Project, id: string, frame: number) {
	const l = byId(p, id)!;
	if (!isNull(l)) { l.offset = (l.offset ?? 0) + frame - l.start; l.start = frame; return; }
	if (l.batang) l.start = frame;
	for (const prop of propsOf(l)) {
		const v = valueAt(l, prop, frame), sp = splitKeys(l.keys[prop]!, frame, v);
		if (sp.hasAfter) l.keys[prop] = relKeys(prop, v, sp.right);
		else { delete l.keys[prop]; delete l.base[prop]; }
	}
}

/** Potong Kanan: buang bagian kanan playhead. Null: gerakan berhenti di playhead dan kamera diam di posisi itu. */
export function cutRight(p: Project, id: string, frame: number) {
	const l = byId(p, id)!;
	if (!isNull(l)) { l.end = frame; return; }
	if (l.batang) l.end = frame;
	for (const prop of propsOf(l)) l.keys[prop] = splitKeys(l.keys[prop]!, frame, valueAt(l, prop, frame)).left;
}

/**
 * Seret batang di timeline, dihitung dari keadaan awal seretan (orig) supaya hasilnya tidak menumpuk.
 * mode 'geser' = pindah waktu (◆ ikut); 'l'/'r' = trim. Null: semua ◆ ikut diregangkan/dimampatkan proporsional bersama
 * batangnya; alt (Alt) = batang saja (◆ tetap, boleh di luar batang). Layer lain: trim batang saja.
 */
export function dragBar(p: Project, orig: Layer, mode: 'geser' | 'l' | 'r', d: number, alt = false) {
	const l = byId(p, orig.id)!, DUR = p.duration;
	const [a0, b0] = spanOf(orig);
	if (mode === 'geser') {
		const kf = allKeyFrames(orig), lo = Math.min(a0, kf[0] ?? a0), hi = Math.max(b0, kf[kf.length - 1] ?? b0);
		const dd = Math.max(-lo, Math.min(DUR - 1 - hi, d));
		for (const [prop, ks] of Object.entries(orig.keys)) l.keys[prop as AnyProp] = ks!.map((kk) => ({...structuredClone(kk), f: kk.f + dd}));
		l.start = orig.start + dd;
		l.end = orig.end + dd;
		return;
	}
	if (isNull(orig) && (!alt || !orig.batang) && allKeyFrames(orig).length) {
		const minLen = Math.max(1, allKeyFrames(orig).length - 1);
		const na = mode === 'l' ? Math.max(0, Math.min(b0 - minLen, a0 + d)) : a0;
		const nb = mode === 'r' ? Math.min(DUR - 1, Math.max(a0 + minLen, b0 + d)) : b0;
		for (const [prop, ks] of Object.entries(orig.keys)) {
			let prev = -1;
			l.keys[prop as AnyProp] = ks!.map((kk) => {
				let f = Math.round(na + ((kk.f - a0) * (nb - na)) / (b0 - a0));
				if (f <= prev) f = prev + 1;
				prev = f;
				return {...structuredClone(kk), f};
			});
		}
		if (orig.batang) { l.start = na; l.end = nb; }
	} else if (mode === 'l') {
		// audio/video tidak bisa ditarik lebih awal dari awal file-nya
		l.start = Math.max(0, orig.src ? orig.start - (orig.offset ?? 0) : 0, Math.min(orig.end - 1, orig.start + d));
		l.offset = Math.max(0, (orig.offset ?? 0) + l.start - orig.start);
	}
	else l.end = Math.min(DUR - 1, Math.max(orig.start + 1, orig.end + d));
}

/** Tombol ◆: pasang keyframe di frame ini, atau lepas kalau sudah ada (nilai terakhir jadi nilai dasar). */
export function toggleKey(l: Layer, prop: AnyProp, f: number) {
	const k = (l.keys[prop] ||= []);
	const i = k.findIndex((kk) => kk.f === f);
	if (i >= 0) {
		const v = valueAt(l, prop, f);
		k.splice(i, 1);
		if (!k.length) { delete l.keys[prop]; setBase(l, prop, v); }
	} else {
		k.push(key(f, valueAt(l, prop, f)));
		k.sort((a, b) => a.f - b.f);
	}
}

/** Pengaturan yang diberi ◆ oleh tombol Tambah keyframe: yang sudah punya ◆, atau Posisi X, Y, Z kalau belum ada sama sekali. */
export const keyTargets = (l: Layer): AnyProp[] => (Object.keys(l.keys).length ? (Object.keys(l.keys) as AnyProp[]) : ['x', 'y', 'z']);
/** Tambah keyframe: ◆ di frame f untuk keyTargets yang belum punya ◆ di frame itu. Hasilnya jumlah ◆ baru. */
export function addKeysAt(l: Layer, f: number) {
	const ps = keyTargets(l).filter((p) => !(l.keys[p] ?? []).some((k) => k.f === f));
	for (const p of ps) toggleKey(l, p, f);
	return ps.length;
}

/** Hapus keyframe: semua ◆ layer di frame f (nilai di frame itu jadi nilai dasar kalau ◆ terakhir). Hasilnya jumlah ◆ yang dihapus. */
export function removeKeysAt(l: Layer, f: number) {
	const ps = (Object.keys(l.keys) as AnyProp[]).filter((p) => l.keys[p]!.some((k) => k.f === f));
	for (const p of ps) toggleKey(l, p, f);
	return ps.length;
}

/** Salinan keyframe: semua ◆ satu layer (frame dihitung dari ◆ pertamanya) dan efek yang pengaturannya ber-◆. */
export type KeyClip = {keys: Layer['keys']; effects: Effect[]; f0: number; n: number; name: string};
export function copyKeys(l: Layer): KeyClip | null {
	const fs = allKeyFrames(l);
	if (!fs.length) return null;
	const ids = new Set(Object.keys(l.keys).filter((p) => p.includes('.')).map((p) => p.split('.')[0]));
	return structuredClone({keys: l.keys, effects: l.effects.filter((e) => ids.has(e.id)), f0: fs[0], n: Object.values(l.keys).reduce((t, k) => t + (k?.length ?? 0), 0), name: l.name});
}
/** Tempel keyframe mulai frame f: pengaturan yang ada di salinan diganti ◆-nya; efek yang belum ada di layer ini ikut ditambahkan. */
export function pasteKeys(l: Layer, c: KeyClip, f: number) {
	const id: Record<string, string> = {};
	for (const e of c.effects) {
		let t = l.effects.find((x) => x.type === e.type);
		if (!t) { t = {...structuredClone(e), id: newEffect(l, e.type).id}; l.effects.push(t); }
		id[e.id] = t.id;
	}
	for (const [p, ks] of Object.entries(c.keys)) {
		const [a, b] = p.split('.');
		const q = (b ? `${id[a]}.${b}` : p) as AnyProp;
		l.keys[q] = ks!.map((k) => ({...structuredClone(k), f: k.f - c.f0 + f}));
		delete l.base[q];
	}
}

/**
 * Jaga gerakan sesudahnya. Null kamera saling menumpuk, jadi mengubah nilai akhir satu Null menggeser semua Null
 * sesudahnya. Di sini selisihnya diberikan terbalik ke Null berikutnya di rantai yang bergerak di arah yang sama
 * (geser/putar: dikurangi selisihnya, skala: dibagi perbandingannya), sehingga mulai akhir Null itu semuanya kembali
 * di tempat semula. Kalau tidak ada yang bergerak di arah itu, Null tepat berikutnya diberi ◆ di awal dan akhirnya.
 */
const KAMERA: Prop[] = ['x', 'y', 'z', 'scale', 'rot', 'rx', 'ry'];
const AKHIR = 1e9;
export const nilaiAkhirNull = (p: Project) => new Map(p.layers.filter(isNull).map((l) => [l.id, KAMERA.map((q) => valueAt(l, q, AKHIR))]));
/** Semua Null satu rantai kamera dengan l (naik lewat induk, turun lewat anak Null). */
const rantai = (p: Project, l: Layer) => {
	let atas = l;
	for (let x = byId(p, l.parent); x && isNull(x); x = byId(p, x.parent)) atas = x;
	const r: Layer[] = [];
	for (let x: Layer | undefined = atas; x; x = children(p, x.id).find(isNull)) r.push(x);
	return r;
};
export function jagaSesudah(p: Project, lama: Map<string, number[]>): string[] {
	const ubah: [Layer, Prop, number, number][] = [];
	for (const l of p.layers) {
		const a = lama.get(l.id);
		if (a) KAMERA.forEach((q, i) => { const b = valueAt(l, q, AKHIR); if (Math.abs(b - a[i]) > 1e-6) ubah.push([l, q, a[i], b]); });
	}
	const pesan: string[] = [];
	for (const [l, q, a, b] of ubah) {
		if (q === 'scale' && (!a || !b)) continue;
		// gerakan SESUDAHNYA menurut waktu di rantai yang sama (urutan anak-induk rantai bisa terbalik dari urutan waktu):
		// yang selesai paling cepat sesudah Null ini selesai; utamakan yang sudah bergerak di arah q
		const akhirL = Math.max(...allKeyFrames(l)), sesudah = rantai(p, l).filter((x) => x !== l && allKeyFrames(x).length >= 2 && Math.max(...allKeyFrames(x)) > akhirL);
		const urut = (xs: Layer[]) => xs.sort((x, y) => Math.max(...allKeyFrames(x)) - Math.max(...allKeyFrames(y)))[0];
		const g = urut(sesudah.filter((x) => (x.keys[q]?.length ?? 0) >= 2)) ?? urut(sesudah);
		if (!g) continue;
		let k = g.keys[q];
		if (!k || k.length < 2) {
			const fs = allKeyFrames(g);
			if (fs.length < 2) continue;
			const v = valueAt(g, q, 0);
			k = g.keys[q] = [key(fs[0], v), key(fs[fs.length - 1], v)];
		}
		const akhir = k[k.length - 1], dulu = akhir.v;
		akhir.v = Math.round((q === 'scale' ? (akhir.v * a) / b : akhir.v - (b - a)) * 1000) / 1000;
		const d = Math.round((akhir.v - dulu) * 100) / 100;
		pesan.push(`${g.name} disesuaikan ${PROPS[q][0].split(' ')[0]} ${d > 0 ? '+' : ''}${d}`);
	}
	return pesan;
}

/** ◆ terpilih di timeline: pengaturan + frame (frame unik per pengaturan). */
export type KeyRef = {p: AnyProp; f: number};
export type KSel = {id: string; keys: KeyRef[]};
/** Berapa jauh ◆ terpilih boleh digeser bersama [paling kiri, paling kanan]: tidak melewati ◆ lain yang tidak terpilih. */
export function keyRange(l: Layer, refs: KeyRef[], dur: number): [number, number] {
	let lo = -Infinity, hi = Infinity;
	for (const r of refs) {
		const k = l.keys[r.p] ?? [], sel = new Set(refs.filter((x) => x.p === r.p).map((x) => x.f)), i = k.findIndex((kk) => kk.f === r.f);
		if (i < 0) continue;
		let a = i - 1, b = i + 1;
		while (a >= 0 && sel.has(k[a].f)) a--;
		while (b < k.length && sel.has(k[b].f)) b++;
		lo = Math.max(lo, (a >= 0 ? k[a].f + 1 : 0) - r.f);
		hi = Math.min(hi, (b < k.length ? k[b].f - 1 : dur - 1) - r.f);
	}
	return [lo === -Infinity ? 0 : lo, hi === Infinity ? 0 : hi];
}
/** Geser ◆ terpilih d frame (d harus di dalam keyRange). */
export function moveKeys(l: Layer, refs: KeyRef[], d: number) {
	const ks = refs.map((r) => l.keys[r.p]?.find((kk) => kk.f === r.f)).filter((k): k is Key => !!k);
	for (const k of ks) k.f += d;
}
/** Hapus ◆ terpilih (◆ terakhir sebuah pengaturan: nilainya jadi nilai dasar, seperti klik kanan ◆). */
export function removeKeyRefs(l: Layer, refs: KeyRef[]) {
	for (const r of refs) if (l.keys[r.p]?.some((kk) => kk.f === r.f)) toggleKey(l, r.p, r.f);
}
/** Semua ◆ sebuah layer (tombol Pilih semua ◆ / Ctrl+A), atau satu pengaturan saja. */
export const allKeyRefs = (l: Layer, p?: AnyProp): KeyRef[] =>
	(Object.keys(l.keys) as AnyProp[]).filter((q) => !p || q === p).flatMap((q) => l.keys[q]!.map((k) => ({p: q, f: k.f})));
