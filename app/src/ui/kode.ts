import {lazy, type ComponentType} from 'react';

type Mod = {default: ComponentType<Record<string, unknown>>};
// File lama di root kode/ tetap didukung; file baru dapat dipisah per adegan/final/komponen bersama.
const files = import.meta.glob<Mod>([
	'../../../proyek/*/kode/*.{tsx,ts,jsx,js}',
	'../../../proyek/*/kode/**/*.{tsx,ts,jsx,js}',
]);
const cache = new Map<string, ComponentType<Record<string, unknown>>>();

/** Pemuat komponen untuk Scene: "kode/adegan/scene-01.tsx" di proyek <slug> → komponen (lazy). */
export const kodeLoader = (slug: string) => (src: string) => {
	const k = `../../../proyek/${slug}/${src}`;
	if (/(^|\\/)(draft|arsip)(\\/|$)/i.test(src)) return null;
	if (!files[k]) return null;
	if (!cache.has(k)) cache.set(k, lazy(files[k]));
	return cache.get(k);
};
