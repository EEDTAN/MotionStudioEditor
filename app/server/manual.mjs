/**
 * Editan manual: semua yang diubah pengguna di editor dicatat di proyek/<nama>/editan-manual.json, supaya pengeditan
 * dari terminal (termasuk pembangun ulang) bisa memasangnya lagi. Satu catatan = {id, nama, apa, nilai, waktu}:
 *   apa = "base.<p>" | "keys.<p>" | "efek" | "<kolom layer>" (name, start, parent, props, ...) | "layer" (layer baru,
 *   nilai = seluruh layer) | "hapus" | "urutan" (nilai = id layer tepat di atasnya di daftar, null = paling atas).
 *   nama = nama layer sebelum editan itu (untuk mencari layernya lagi kalau id-nya berganti setelah dibangun ulang).
 */
import fs from 'node:fs/promises';
import path from 'node:path';

export const fileManual = (dir) => path.join(dir, 'editan-manual.json');
export const bacaManual = async (dir) => JSON.parse(await fs.readFile(fileManual(dir), 'utf8').catch(() => '{"editan": []}')).editan;

/** Tambah catatan baru; catatan lama untuk layer + pengaturan yang sama diganti. Layer dihapus: catatan lainnya ikut hilang. */
export async function catatManual(dir, baru) {
	let ed = await bacaManual(dir);
	for (const e of baru) {
		if (e.apa === 'hapus') ed = ed.filter((x) => x.id !== e.id);
		else ed = ed.filter((x) => !(x.id === e.id && x.apa === e.apa));
		ed.push(e);
	}
	await fs.writeFile(fileManual(dir), JSON.stringify({editan: ed}, null, '\t'));
	return ed.length;
}

const sama = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/**
 * Pasang catatan ke proyek P (diubah langsung). Mengembalikan catatan yang mengubah sesuatu (= tadinya tertimpa) dan
 * yang layernya tidak ditemukan.
 */
export function pasangManual(P, editan) {
	const ganti = new Map(); // id catatan → id di proyek (layer baru yang id-nya sudah dipakai layer lain)
	const cari = (e) => {
		const id = ganti.get(e.id) ?? e.id;
		return P.layers.find((l) => l.id === id && l.name === e.nama) ?? P.layers.find((l) => l.name === e.nama) ?? P.layers.find((l) => l.id === id);
	};
	const diubah = [], hilang = [], asli = new Map();
	for (const e of [...editan].sort((a, b) => a.waktu - b.waktu)) {
		if (e.apa === 'layer') {
			if (cari({...e, nama: e.nilai.name})) continue;
			const l = structuredClone(e.nilai);
			if (P.layers.some((x) => x.id === l.id)) { P.uid += 1; ganti.set(e.id, (l.id = 'L' + P.uid)); }
			if (l.parent) l.parent = ganti.get(l.parent) ?? l.parent;
			P.layers.push(l);
			diubah.push(e);
			continue;
		}
		const l = cari(e);
		if (e.apa === 'hapus') {
			if (l) { P.layers.splice(P.layers.indexOf(l), 1); diubah.push(e); }
			continue;
		}
		if (!l) { hilang.push(e); continue; }
		if (e.apa === 'urutan') {
			const i = P.layers.indexOf(l), atas = e.nilai == null ? null : P.layers.find((x) => x.id === (ganti.get(e.nilai) ?? e.nilai));
			if (e.nilai != null && !atas) continue;
			if (atas ? P.layers[i - 1] === atas : i === 0) continue;
			P.layers.splice(i, 1);
			P.layers.splice(atas ? P.layers.indexOf(atas) + 1 : 0, 0, l);
			diubah.push(e);
			continue;
		}
		const [k, p] = e.apa.startsWith('base.') || e.apa.startsWith('keys.') ? [e.apa.slice(0, 4), e.apa.slice(5)] : [e.apa === 'efek' ? 'effects' : e.apa, null];
		const obj = p ? (l[k] ??= {}) : l, kk = p ?? k;
		let v = e.nilai;
		if (k === 'parent' && v) v = ganti.get(v) ?? v;
		// Null lama (batang = ◆ pertama..terakhir) yang diedit pengguna: batangnya dikunci dulu sepanjang ◆ dari pembangun,
		// supaya ◆ yang digeser pengguna ke luar batang tidak memanjangkan batangnya lagi
		if (l.type === 'null' && !l.batang) {
			asli.set(l, {start: l.start, end: l.end});
			const f = [...new Set(Object.values(l.keys ?? {}).flat().map((x) => x.f))].sort((a, b) => a - b);
			if (f.length) [l.start, l.end] = [f[0], Math.max(f[f.length - 1], f[0] + 1)];
			l.batang = true;
		}
		// tertimpa = beda dari isi proyek sebelum dipasang (batang yang baru dikunci tidak dihitung)
		const lama = !p && (k === 'start' || k === 'end') && asli.has(l) ? asli.get(l)[k] : structuredClone(obj[kk]);
		if (v === null) delete obj[kk];
		else obj[kk] = structuredClone(v);
		if (!sama(lama, v)) diubah.push(e);
	}
	P.uid = Math.max(P.uid ?? 0, ...P.layers.map((l) => +String(l.id).replace(/\D/g, '') || 0));
	return {diubah, hilang};
}

/** Cek tanpa mengubah: catatan mana yang sekarang tertimpa (nilainya beda) atau layernya hilang. */
export const cekManual = (P, editan) => {
	const {diubah, hilang} = pasangManual(structuredClone(P), editan);
	return {jumlah: editan.length, tertimpa: diubah, hilang};
};
