import type {Editan} from './manual';
import {normalizeProject, type Project} from './project';

/** Panggilan ke server proyek (server/proyek.mjs). Semua file tersimpan di D:\MotionStudioEditor\proyek\. */
export type ProjectInfo = {slug: string; name: string; width: number; height: number; fps: number; duration: number; mtime: number};
export type ExportJob = {state: 'idle' | 'jalan' | 'selesai' | 'gagal' | 'batal'; slug?: string; stage?: string; progress?: number; out?: string; error?: string};

const call = async <T>(url: string, init?: RequestInit): Promise<T> => {
	const r = await fetch(url, init);
	const j = await r.json();
	if (!r.ok) throw new Error(j.error ?? r.statusText);
	return j;
};
const q = (slug: string) => '?slug=' + encodeURIComponent(slug);

export const listProjects = () => call<ProjectInfo[]>('/api/proyek');
export const loadProject = (slug: string) => call<Project>('/api/proyek/isi' + q(slug)).then(normalizeProject);
export const saveProject = (slug: string, p: Project) => call<{ok: true}>('/api/proyek/isi' + q(slug), {method: 'PUT', body: JSON.stringify(p)});
export const createProject = (p: Project) => call<{slug: string}>('/api/proyek/baru', {method: 'POST', body: JSON.stringify(p)});
/** Salin file pilihan ke folder media proyek; hasilnya path relatif untuk proyek.json. */
export const uploadMedia = (slug: string, f: File) => call<{src: string}>(`/api/media${q(slug)}&nama=${encodeURIComponent(f.name)}`, {method: 'POST', body: f});
export const startExport = (slug: string, opsi: object = {}) => call<ExportJob>('/api/ekspor' + q(slug), {method: 'POST', body: JSON.stringify(opsi)});
export const exportStatus = () => call<ExportJob>('/api/ekspor');
export const cancelExport = () => call<ExportJob>('/api/ekspor/batal', {method: 'POST'});
/** Catat editan manual (server/manual.mjs) dan cek mana yang tertimpa setelah proyek diubah dari terminal. */
export const catatManual = (slug: string, e: Editan[]) => call<{jumlah: number}>('/api/proyek/manual' + q(slug), {method: 'POST', body: JSON.stringify(e)});
export const cekManual = (slug: string) => call<{jumlah: number; tertimpa: Editan[]; hilang: Editan[]}>('/api/proyek/manual/cek' + q(slug));
export const openExportFolder = () => call('/api/buka-folder', {method: 'POST'});
/** File adegan kode proyek: ["kode/film.tsx", ...] */
export const listKode = (slug: string) => call<string[]>('/api/kode' + q(slug));
/** Daftar isi seluruh video (panel kanan): mulai mendata, status pekerjaannya. Hasilnya di pratinjau/daftar-isi.json. */
export const mulaiDaftarIsi = (slug: string) => call<ExportJob>('/api/daftar-isi' + q(slug), {method: 'POST'});
export const statusDaftarIsi = () => call<ExportJob>('/api/daftar-isi');
export const mediaBase = (slug: string) => `/proyek-files/${encodeURIComponent(slug)}/`;
