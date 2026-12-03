import {lazy, type ComponentType} from 'react';

type Mod = {default: ComponentType<Record<string, unknown>>};
// File kode semua proyek (hanya file teratas di kode/); baru dimuat saat dipakai. Vite memperbarui daftar ini saat ada file baru.
const files = import.meta.glob<Mod>('../../../proyek/*/kode/*.{tsx,ts,jsx,js}');
const cache = new Map<string, ComponentType<Record<string, unknown>>>();

/** Pemuat komponen untuk Scene: "kode/film.tsx" di proyek <slug> → komponen (lazy). */
export const kodeLoader = (slug: string) => (src: string) => {
	const k = `../../../proyek/${slug}/${src}`;
	if (!files[k]) return null;
	if (!cache.has(k)) cache.set(k, lazy(files[k]));
	return cache.get(k);
};
