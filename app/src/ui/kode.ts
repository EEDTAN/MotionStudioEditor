import {lazy, type ComponentType} from 'react';
import type {Project} from '../model/project';

type Mod = {default: ComponentType<Record<string, unknown>>};
// File lama di root kode/ tetap didukung. Cadangan tidak pernah dimuat sebagai layer aktif.
const files = import.meta.glob<Mod>([
	'../../../proyek/*/kode/*.{tsx,ts,jsx,js}',
	'../../../proyek/*/kode/**/*.{tsx,ts,jsx,js}',
]);
const cache = new Map<string, ComponentType<Record<string, unknown>>>();

/** Pemuat komponen untuk Scene: "kode/adegan/scene-01.tsx" di proyek <slug> → komponen (lazy). */
export const kodeLoader = (slug: string) => (src: string) => {
	const k = `../../../proyek/${slug}/${src}`;
	if (/(^|\/)(cadangan|draft|arsip)(\/|$)/i.test(src)) return null;
	if (!files[k]) return null;
	if (!cache.has(k)) cache.set(k, lazy(files[k]));
	return cache.get(k);
};

/** Siapkan kode adegan dan gambar proyek (urut waktu tampil) sebelum diputar, supaya pratinjau tidak tersendat saat sesuatu pertama kali muncul. */
export const hangatkan = async (slug: string, project: Project, base: string, batal: () => boolean) => {
	const src = new Set<string>();
	for (const l of project.layers.slice().sort((a, b) => a.start - b.start)) {
		// simpan komponennya langsung: lazy() yang kodenya sudah ada pun tetap menunda satu giliran, dan saat diputar giliran itu telat (benda hilang sebentar)
		const k = `../../../proyek/${slug}/${l.src}`;
		if (l.type === 'kode' && l.src) void files[k]?.().then((m) => { if (!cache.has(k)) cache.set(k, m.default); }).catch(() => {});
		for (const s of [l.type === 'gambar' && !l.video ? l.src : undefined, ...Object.values(l.props ?? {})]) if (typeof s === 'string' && /^[\w-].*\.(webp|png|jpe?g)$/i.test(s)) src.add(s);
	}
	for (const s of src) { if (batal()) return; const im = new Image(); im.src = base + s.split('/').map(encodeURIComponent).join('/'); await im.decode().catch(() => {}); }
};

/** Satu props adegan yang bisa diatur dari panel (tanpa mengetik JSON). */
export type PropSkema =
	| {jenis: 'angka'; nilai: number; label?: string; min?: number; max?: number}
	| {jenis: 'teks'; nilai: string; label?: string}
	| {jenis: 'centang'; nilai: boolean; label?: string}
	| {jenis: 'warna'; nilai: string; label?: string}
	| {jenis: 'pilih'; nilai: string; pilihan: string[]; label?: string};
export type Skema = Record<string, PropSkema>;

/** Skema props sebuah file adegan: `export const skema: Skema = {...}` di file itu (kalau ada). Dibaca panel kanan. */
export const kodeSkema = async (slug: string, src: string): Promise<Skema | null> => {
	const f = files[`../../../proyek/${slug}/${src}`];
	if (!f || /(^|\/)(cadangan|draft|arsip)(\/|$)/i.test(src)) return null;
	const m = (await f()) as Mod & {skema?: Skema};
	return m.skema ?? null;
};
