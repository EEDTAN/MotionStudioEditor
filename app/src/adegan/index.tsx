/**
 * Pustaka adegan bawaan MotionStudioEditor: `import {Elemen, Teks, Gambar} from '@motionstudio/adegan'`.
 *
 * Setiap komponen mendaftarkan dirinya (id, jenis, label) ke editor, jadi panel kanan otomatis menampilkan teks, foto,
 * dan elemen yang sedang tampil, dan masing-masing bisa digeser / diputar / diskalakan, atau diganti teks / fotonya,
 * sendiri-sendiri. Hasil edit disimpan di tingkat proyek (project.isi, dikunci dengan id) dan diterapkan oleh komponen
 * ini sendiri, jadi preview dan ekspor MP4 sama persis. id harus unik di satu proyek (misalnya "home/judul").
 */
import {createContext, createElement, useContext, useLayoutEffect, useSyncExternalStore, type CSSProperties, type ReactNode} from 'react';
import {Img, staticFile} from 'remotion';
import type {ItemEdit} from '../model/project';

export type {ItemEdit};
export type JenisItem = 'teks' | 'foto' | 'elemen';
export type Item = {id: string; jenis: JenisItem; label: string; asli: string; pemilik: string};

// ---------------------------------------------------------------- konteks dari editor / render
const IsiCtx = createContext<{isi: Record<string, ItemEdit>; mediaBase?: string}>({isi: {}});
const PemilikCtx = createContext('');
/** Dipasang oleh Scene di sekeliling semua layer: edit tingkat proyek + alamat media. */
export const IsiProvider = ({isi, mediaBase, children}: {isi?: Record<string, ItemEdit>; mediaBase?: string; children: ReactNode}) => (
	<IsiCtx.Provider value={{isi: isi ?? EMPTY, mediaBase}}>{children}</IsiCtx.Provider>
);
const EMPTY: Record<string, ItemEdit> = {};
/** Dipasang oleh Scene di sekeliling tiap layer kode: id layer pemilik item di dalamnya. */
export const PemilikProvider = ({id, children}: {id: string; children: ReactNode}) => <PemilikCtx.Provider value={id}>{children}</PemilikCtx.Provider>;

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
	const k = it.pemilik + '|' + it.id, ada = items.get(k);
	if (ada) { ada.n++; ada.item = it; } else items.set(k, {item: it, n: 1});
	sebar();
};
const buang = (it: Item) => {
	const k = it.pemilik + '|' + it.id, ada = items.get(k);
	if (!ada) return;
	if (--ada.n <= 0) items.delete(k);
	sebar();
};
/** Cuplikan sesaat daftar item (untuk pengujian dan skrip). */
export const daftarItemSekarang = () => snapshot;
/** Item yang sedang tergambar di preview (dipakai panel kanan editor). */
export const useDaftarItem = (): Item[] => useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => snapshot, () => snapshot);

function useDaftar(jenis: JenisItem, id: string, label: string | undefined, asli: string) {
	const pemilik = useContext(PemilikCtx);
	const {isi, mediaBase} = useContext(IsiCtx);
	useLayoutEffect(() => {
		const it: Item = {id, jenis, label: label ?? id, asli, pemilik};
		tambah(it);
		return () => buang(it);
	}, [id, jenis, label, asli, pemilik]);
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

/** Versi hook untuk teks yang tidak bisa dibungkus komponen (teks SVG, ukuran huruf dihitung dari isinya): kembalikan teks yang berlaku. */
export const useTeks = (id: string, asli: string, label?: string) => useDaftar('teks', id, label, asli).edit?.teks ?? asli;
/** Versi hook untuk foto: kembalikan path yang berlaku (asli atau pengganti dari panel). */
export const useGambar = (id: string, asli: string, label?: string) => useDaftar('foto', id, label, asli).edit?.src ?? asli;

type Dasar = {id: string; label?: string; style?: CSSProperties; className?: string};

/** Kotak yang bisa digeser: bungkus apa pun (kartu, ikon, kelompok teks). Isinya ikut bergerak. */
export const Elemen = ({id, label, style, className, children}: Dasar & {children?: ReactNode}) => {
	const {edit} = useDaftar('elemen', id, label, '');
	return <div data-ms-item={id} className={className} style={{...style, ...gayaEdit(edit)}}>{children}</div>;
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
	return <Img data-ms-item={id} className={className} alt={alt} src={alamat(edit?.src ?? src, mediaBase)} style={{...style, ...gayaEdit(edit)}} />;
};
