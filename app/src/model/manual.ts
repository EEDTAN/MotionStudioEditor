import type {Project} from './project';

/** Satu editan manual (format lengkap: server/manual.mjs). */
export type Editan = {id: string; nama: string; apa: string; nilai: unknown; waktu: number};

const J = (v: unknown) => JSON.stringify(v ?? null);

/** Beda proyek a → b per layer dan per pengaturan (dipanggil saat simpan otomatis, a = yang terakhir disimpan/dimuat). */
export function bedaProyek(a: Project, b: Project): Editan[] {
	const waktu = Date.now(), out: Editan[] = [];
	const A = new Map(a.layers.map((l, i) => [l.id, {l, atas: a.layers[i - 1]?.id ?? null}]));
	b.layers.forEach((l, i) => {
		const o = A.get(l.id)?.l, atas = b.layers[i - 1]?.id ?? null;
		const tambah = (apa: string, nilai: unknown) => out.push({id: l.id, nama: o?.name ?? l.name, apa, nilai, waktu});
		if (!o) { tambah('layer', l); if (i) tambah('urutan', atas); return; }
		if (A.get(l.id)!.atas !== atas) tambah('urutan', atas);
		if (J(o) === J(l)) return;
		const L = l as unknown as Record<string, unknown>, O = o as unknown as Record<string, unknown>;
		for (const k of new Set([...Object.keys(O), ...Object.keys(L)])) {
			if (k === 'id') continue;
			if (k === 'keys' || k === 'base') {
				const x = (O[k] ?? {}) as Record<string, unknown>, y = (L[k] ?? {}) as Record<string, unknown>;
				for (const p of new Set([...Object.keys(x), ...Object.keys(y)])) if (J(x[p]) !== J(y[p])) tambah(`${k}.${p}`, y[p] ?? null);
			} else if (J(O[k]) !== J(L[k])) tambah(k === 'effects' ? 'efek' : k, L[k] ?? null);
		}
	});
	const B = new Set(b.layers.map((l) => l.id));
	for (const l of a.layers) if (!B.has(l.id)) out.push({id: l.id, nama: l.name, apa: 'hapus', nilai: null, waktu});
	return out;
}
