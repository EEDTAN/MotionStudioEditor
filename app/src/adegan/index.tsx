/**
 * Pustaka adegan bawaan MotionStudioEditor: `import {Elemen, Teks, Gambar} from '@motionstudio/adegan'`.
 *
 * Setiap komponen mendaftarkan dirinya (id, jenis, label) ke editor, jadi panel kanan otomatis menampilkan teks, foto,
 * dan elemen yang sedang tampil, dan masing-masing bisa digeser / diputar / diskalakan, atau diganti teks / fotonya,
 * sendiri-sendiri. Hasil edit disimpan di tingkat proyek (project.isi, dikunci dengan id) dan diterapkan oleh komponen
 * ini sendiri, jadi preview dan ekspor MP4 sama persis. id harus unik di satu proyek (misalnya "home/judul").
 */
import {createContext, createElement, use, useContext, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type ComponentProps, type CSSProperties, type ReactNode} from 'react';
import {getRemotionEnvironment, Img, staticFile, useCurrentFrame} from 'remotion';
import type {BarisLirik, ItemEdit} from '../model/project';

export type {ItemEdit};
export type JenisItem = 'teks' | 'foto' | 'elemen';
/** induk = id Elemen yang membungkusnya (kelompok di panel); pemilik = id layer kode. */
export type Item = {id: string; jenis: JenisItem; label: string; asli: string; pemilik: string; induk?: string};

// ---------------------------------------------------------------- konteks dari editor / render
const IsiCtx = createContext<{isi: Record<string, ItemEdit>; mediaBase?: string; lirik: BarisLirik[]; rekam?: string[]; catat?: boolean}>({isi: {}, lirik: []});
const PemilikCtx = createContext({id: '', awal: 0});
const IndukCtx = createContext('');
/** Untuk kerangka sendiri: item di dalamnya dikelompokkan di bawah elemen `id` di panel (Elemen sudah memasangnya sendiri). */
export const IndukProvider = ({id, children}: {id: string; children?: ReactNode}) => <IndukCtx.Provider value={id}>{children}</IndukCtx.Provider>;
/** Dipasang oleh Scene di sekeliling semua layer: edit tingkat proyek + alamat media. */
/** `catat` (hanya saat render daftar isi seluruh video): semua item tiap frame ditulis ke console sebagai MSISI{f, items}. */
export const IsiProvider = ({isi, mediaBase, lirik, rekam, catat, children}: {isi?: Record<string, ItemEdit>; mediaBase?: string; lirik?: BarisLirik[]; rekam?: string[]; catat?: boolean; children: ReactNode}) => (
	<IsiCtx.Provider value={{isi: isi ?? EMPTY, mediaBase, lirik: lirik ?? [], rekam, catat}}>{children}{catat ? <CatatIsi /> : null}</IsiCtx.Provider>
);
function CatatIsi() {
	const f = useCurrentFrame(), daftar = useDaftarItem();
	useLayoutEffect(() => { console.log('MSISI' + JSON.stringify({f, items: daftar})); });
	return null;
}
/** Gambar di dalam adegan. Di pratinjau editor = <img> biasa: <Img> Remotion menghitung satu Sequence penuh per gambar tiap frame. Render tetap <Img> (menunggu gambar siap). */
export const Foto = (p: Pick<ComponentProps<'img'>, 'alt' | 'className' | 'draggable' | 'style'> & {src: string; 'data-ms-item'?: string}) => (getRemotionEnvironment().isPlayer ? <img {...p} /> : <Img {...p} />);
const EMPTY: Record<string, ItemEdit> = {};
/** Dipasang oleh Scene di sekeliling tiap layer kode: id layer pemilik item di dalamnya. */
/** `awal` = frame proyek saat frame 0 layer ini, supaya lirik (waktu proyek) bisa dibaca dari frame layer. */
export const PemilikProvider = ({id, awal = 0, children}: {id: string; awal?: number; children: ReactNode}) => {
	const v = useMemo(() => ({id, awal}), [id, awal]);
	return <PemilikCtx.Provider value={v}>{children}</PemilikCtx.Provider>;
};

// ---------------------------------------------------------------- daftar item yang sedang tampil
const items = new Map<string, {item: Item; n: number}>();
const listeners = new Set<() => void>();
let snapshot: Item[] = [];
let terjadwal = false;
const sebar = () => {
	if (terjadwal) return;
	terjadwal = true;
	queueMicrotask(() => { terjadwal = false; snapshot = [...items.values()].map((x) => x.item); listeners.forEach((l) => l()); });
};
const tambah = (it: Item) => {
	const k = it.pemilik + '|' + it.id + '|' + (it.induk ?? ''), ada = items.get(k);
	if (ada) { ada.n++; ada.item = it; } else items.set(k, {item: it, n: 1});
	sebar();
};
const buang = (it: Item) => {
	const k = it.pemilik + '|' + it.id + '|' + (it.induk ?? ''), ada = items.get(k);
	if (!ada) return;
	if (--ada.n <= 0) items.delete(k);
	sebar();
};
/** Cuplikan sesaat daftar item (untuk pengujian dan skrip). */
export const daftarItemSekarang = () => snapshot;
/** Item yang sedang tergambar di preview (dipakai panel kanan editor). */
export const useDaftarItem = (): Item[] => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);

function useDaftar(jenis: JenisItem, id: string, label: string | undefined, asli: string, aktif = true) {
	const pemilik = useContext(PemilikCtx).id, induk = useContext(IndukCtx) || undefined;
	const {isi, mediaBase, rekam} = useContext(IsiCtx);
	const frame = useCurrentFrame(), awal = useContext(PemilikCtx).awal;
	// rekam gerak (npm run rekam): catat letak item ini di layar pada frame proyek ini, dibaca server lewat log browser
	useLayoutEffect(() => {
		if (!rekam?.includes(id)) return;
		const el = [...document.querySelectorAll<HTMLElement>('[data-ms-item]')].find((e) => e.dataset.msItem === id);
		if (!el) return;
		// letak relatif ke panggung adegan (.stage), supaya tidak terpengaruh posisi halaman render
		const r = el.getBoundingClientRect(), st = (el.closest('.stage') ?? document.documentElement).getBoundingClientRect();
		const tf = getComputedStyle(el).transform, m = new DOMMatrixReadOnly(tf === 'none' ? undefined : tf);
		console.log('MSREKAM' + JSON.stringify({id, f: frame + awal, x: r.x - st.x, y: r.y - st.y, w: r.width, h: r.height, s: Math.hypot(m.a, m.b), a: (Math.atan2(m.b, m.a) * 180) / Math.PI}));
	});
	useLayoutEffect(() => {
		if (!aktif) return;
		const it: Item = {id, jenis, label: label ?? id, asli, pemilik, induk};
		tambah(it);
		return () => buang(it);
	}, [id, jenis, label, asli, pemilik, induk, aktif]);
	return {edit: isi[id] as ItemEdit | undefined, mediaBase};
}

// ---------------------------------------------------------------- terapkan geseran
/** Properti CSS translate / rotate / scale terpisah dari `transform` milik adegan, jadi animasi adegan tidak terganggu. */
export const gayaEdit = (e?: ItemEdit): CSSProperties => {
	if (!e) return {};
	const g: CSSProperties = {};
	if (e.x || e.y || e.z) g.translate = `${e.x ?? 0}px ${e.y ?? 0}px ${e.z ?? 0}px`;
	if (e.r) g.rotate = `${e.r}deg`;
	if (e.s !== undefined && e.s !== 100) g.scale = String(e.s / 100);
	return g;
};

/** Untuk kerangka sendiri (mis. mesin 3D film): daftarkan item (saat `aktif`) dan kembalikan edit-nya (geser x/y/z, putar r, skala s %) untuk diterapkan sendiri. */
export const useEditItem = (jenis: JenisItem, id: string, label?: string, aktif = true): ItemEdit | undefined => useDaftar(jenis, id, label, '', aktif).edit;
/**
 * Untuk kerangka yang membaca teks / foto lewat fungsi biasa (bukan komponen): pasang `useKumpul()` di tiap elemen dan bungkus
 * anak-anaknya dengan <KumpulProvider>; lalu panggil `bacaItem(...)` saat render di mana saja di bawahnya. Item yang dibaca
 * otomatis terdaftar di panel selama elemen itu ada, dan edit-nya dikembalikan.
 */
const KumpulCtx = createContext<Map<string, Item> | null>(null);
export const KumpulProvider = KumpulCtx.Provider;
export const useKumpul = () => {
	const pemilik = useContext(PemilikCtx).id;
	const kumpul = useRef(new Map<string, Item>()).current, ada = useRef(new Map<string, Item>()).current;
	useLayoutEffect(() => { for (const [k, it] of kumpul) if (!ada.has(k)) { ada.set(k, it); tambah(it); } });
	useLayoutEffect(() => () => { for (const it of ada.values()) buang(it); ada.clear(); kumpul.clear(); }, [pemilik]); // eslint-disable-line react-hooks/exhaustive-deps
	return kumpul;
};
/** Dipanggil saat render (memakai React `use`, boleh bersyarat): daftarkan item ke pengumpul terdekat dan kembalikan edit-nya. */
export const bacaItem = (jenis: JenisItem, id: string, label: string, asli: string): ItemEdit | undefined => {
	const {isi} = use(IsiCtx), kumpul = use(KumpulCtx), pemilik = use(PemilikCtx).id, induk = use(IndukCtx) || undefined;
	kumpul?.set(pemilik + '|' + id + '|' + (induk ?? ''), {id, jenis, label, asli, pemilik, induk});
	return isi[id];
};
/** true saat app membuat daftar isi seluruh video: kerangka sendiri boleh mendaftarkan item yang hanya bisa ditemukan saat itu. */
export const useCatatIsi = () => !!useContext(IsiCtx).catat;
/** Edit satu item tanpa mendaftarkannya. */
export const bacaEdit = (id: string): ItemEdit | undefined => use(IsiCtx).isi[id];
/** Lirik proyek (project.lirik) dan teksnya yang berlaku, untuk kerangka yang punya aturan sendiri soal waktu. Dipakai saat render. */
export const bacaLirikIsi = () => use(IsiCtx);
/** Versi hook untuk teks yang tidak bisa dibungkus komponen (teks SVG, ukuran huruf dihitung dari isinya): kembalikan teks yang berlaku. */
export const useTeks = (id: string, asli: string, label?: string) => useDaftar('teks', id, label, asli).edit?.teks ?? asli;
/** Versi hook untuk foto: kembalikan path yang berlaku (asli atau pengganti dari panel). */
export const useGambar = (id: string, asli: string, label?: string) => useDaftar('foto', id, label, asli).edit?.src ?? asli;

type Dasar = {id: string; label?: string; style?: CSSProperties; className?: string};

/** Kotak yang bisa digeser: bungkus apa pun (kartu, ikon, kelompok teks). Isinya ikut bergerak. */
export const Elemen = ({id, label, style, className, children}: Dasar & {children?: ReactNode}) => {
	const {edit} = useDaftar('elemen', id, label, '');
	return <div data-ms-item={id} className={className} style={{...style, ...gayaEdit(edit)}}><IndukCtx.Provider value={id}>{children}</IndukCtx.Provider></div>;
};

/** Teks yang bisa digeser dan diganti isinya dari panel. `children` = teks asli. */
export const Teks = ({id, label, style, className, as = 'span', children}: Dasar & {as?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3'; children: string}) => {
	const {edit} = useDaftar('teks', id, label, children);
	return createElement(as, {'data-ms-item': id, className, style: {...style, ...gayaEdit(edit)}}, edit?.teks ?? children);
};

const alamat = (src: string, base?: string) => (/^(blob:|data:|https?:|\/)/.test(src) ? src : base !== undefined ? base + src.split('/').map(encodeURIComponent).join('/') : staticFile(src));

/** Foto yang bisa digeser dan diganti dari panel. `src` = path relatif di proyek (misalnya "media/foto.png"). */
export const Gambar = ({id, label, style, className, src, alt = ''}: Dasar & {src: string; alt?: string}) => {
	const {edit, mediaBase} = useDaftar('foto', id, label, src);
	return <Foto data-ms-item={id} className={className} alt={alt} src={alamat(edit?.src ?? src, mediaBase)} style={{...style, ...gayaEdit(edit)}} />;
};

// ---------------------------------------------------------------- lirik berwaktu
/** Bungkus gambar satu baris lirik (project.lirik ke-`baris`): barisnya muncul di panel dan bisa digeser / diputar / diskalakan, di mana pun ia dipakai. */
export const ElemenLirik = ({baris, label, style, className, children}: {baris: number; label?: string; style?: CSSProperties; className?: string; children?: ReactNode}) => {
	const b = useContext(IsiCtx).lirik[baris], id = `lirik/${baris}`;
	const {edit} = useDaftar('teks', id, label ?? `Baris ${baris + 1}`, b?.teks ?? '', !!b);
	return <div data-ms-item={id} className={className} style={{...style, ...gayaEdit(edit)}}>{children}</div>;
};
export type Baris = {i: number; teks: string; kata: string[]; /** frame proyek tiap kata mulai */ on: number[]; mulai: number; akhir: number};
/** Kata disebar sepanjang waktu nyanyi baris (rumus sama dengan film iOS): baris satu kata mulai di waktu[0]. */
export const bangunBaris = (b: BarisLirik, i: number, teks: string): Baris => {
	const kata = teks.trim() ? teks.trim().split(/\s+/) : [''], n = b.waktu.length, m = kata.length;
	const on = kata.map((_, j) => {
		if (n <= 1 || m === 1) return b.waktu[0] ?? 0;
		const p = (j * (n - 1)) / (m - 1), k = Math.min(n - 2, Math.floor(p));
		return Math.round(b.waktu[k] + (b.waktu[k + 1] - b.waktu[k]) * (p - k));
	});
	return {i, teks, kata, on, mulai: on[0], akhir: b.akhir};
};
/** Semua baris lirik proyek dengan teks yang berlaku (asli atau hasil edit di panel). */
export const useLirik = (): Baris[] => {
	const {lirik, isi} = useContext(IsiCtx);
	return useMemo(() => lirik.map((b, i) => bangunBaris(b, i, isi[`lirik/${i}`]?.teks ?? b.teks)), [lirik, isi]);
};
/** Frame proyek sekarang (bukan frame layer): dipakai untuk membandingkan dengan waktu lirik. */
export const useFrameProyek = () => useCurrentFrame() + useContext(PemilikCtx).awal;
/** Berapa kata baris ini yang sudah mulai pada frame proyek f. */
export const kataMulai = (b: Baris, f: number) => b.on.filter((t) => f >= t).length;

/** Baris lirik yang muncul kata demi kata: mode "naik" (tiap kata naik dan memudar masuk) atau "ketik" (huruf demi huruf). */
export const TeksBerwaktu = ({baris, mode = 'naik', style, className}: {baris: number; mode?: 'naik' | 'ketik'; style?: CSSProperties; className?: string}) => {
	const b = useLirik()[baris], f = useFrameProyek(), id = `lirik/${baris}`;
	const g = gayaEdit(useDaftar('teks', id, `Baris ${baris + 1}`, useContext(IsiCtx).lirik[baris]?.teks ?? '', !!b).edit);
	if (!b) return null;
	if (Object.keys(g).length) style = {display: 'inline-block', ...style, ...g}; // translate / scale tidak berlaku pada span biasa
	if (mode === 'ketik') {
		let out = '';
		b.kata.forEach((w, j) => {
			if (f < b.on[j]) return;
			const lama = Math.max(1, Math.min(((b.on[j + 1] ?? b.akhir) - b.on[j]) * 0.8, 3.4 * (w.length + 1)));
			const t = (j ? ' ' : '') + w;
			out += t.slice(0, Math.ceil(t.length * Math.min(1, (f - b.on[j]) / lama)));
		});
		return <span data-ms-item={id} className={className} style={{whiteSpace: 'pre', ...style}}>{out}</span>;
	}
	return (
		<span data-ms-item={id} className={className} style={style}>
			{b.kata.map((w, j) => {
				const k = Math.max(0, Math.min(1, (f - b.on[j]) / 12));
				return <span key={j} style={{display: 'inline-block', opacity: k, transform: `translateY(${(1 - k) * 24}px)`}}>{w}{j < b.kata.length - 1 ? '\u00a0' : ''}</span>;
			})}
		</span>
	);
};
