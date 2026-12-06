import {useEffect, useRef, useState} from 'react';
import {mediaBase, uploadMedia} from '../model/files';
import type {Layer, Project} from '../model/project';

/**
 * kode/isi.json di folder proyek: isi film yang bisa diganti dari editor (dibuat alat pindai). Isi dikelompokkan per
 * folder (Dunia di timeline); di setiap folder: rentang frame tampil dan elemen tempat ia tampil.
 */
type Di = Record<string, {tampil: [number, number][]; letak: {elemen: string; f: number}[]}>;
type Folder = {nama: string; a: number; b: number};
export type IsiFile = {
	pakai: string[]; // file kode yang menerima props isi (cerita, lirik, ganti, teksDi)
	folder: Folder[];
	lirikAsli: string[];
	// satu isian per tempat (kunci "<dunia>/<elemen>"): teks cerita per (kunci, tempat); lirik per (baris, tempat) dengan
	// potongannya di tempat itu (kata [a, b) dari `kata` = teks tempat itu saat dipindai)
	teks: {kunci: string; nama: string; asli: string; tempat: string; elemen: string; di: Di}[];
	lirik: {baris: number; tempat: string; elemen: string; kata: string[]; potongan: {a: number; b: number; di: Di}[]; di: Di}[];
	foto: {file: string; di: Di}[];
};
/** Teks satu tempat (props teksDi, sama dengan TeksTempat di bantu/film proyek). */
type Tempat = {lirik?: Record<string, string>; cerita?: Record<string, string>; rentang?: Record<string, [number, number][]>};

const cache = new Map<string, Promise<IsiFile | null>>();
const muat = (slug: string) => {
	if (!cache.has(slug)) cache.set(slug, fetch(mediaBase(slug) + 'kode/isi.json').then((r) => (r.ok ? r.json() : null), () => null));
	return cache.get(slug)!;
};
type LirikIsi = IsiFile['lirik'][number];
/** Potongan otomatis bagian a / b: dekat tengah huruf (sama dengan potongOtomatis di film). */
const tengah = (w: string[]) => {
	const len = w.join(' ').length;
	let cut = w.length, best = Infinity;
	for (let c = 1; c < w.length; c++) {
		const d = Math.abs(w.slice(0, c).join(' ').length - len / 2);
		if (d < best) [best, cut] = [d, c];
	}
	return cut;
};
/** Teks baris lirik → kata, tanda potongan (sesudah kata j) dan awal bagian b, persis seperti buildLines di film. */
const urai = (s: string) => {
	const seg = s.split('|');
	const parts: string[][] = [];
	let potong = -1;
	seg.forEach((x, k) => {
		if (x === '' && k > 0 && k < seg.length - 1) potong = parts.length;
		else parts.push(x.trim() ? x.trim().split(/\s+/) : []);
	});
	const w = parts.flat(), tanda = new Set<number>();
	let acc = 0;
	for (const q of parts.slice(0, -1)) if ((acc += q.length) > 0 && acc < w.length) tanda.add(acc - 1);
	let cut = potong >= 0 ? parts.slice(0, potong).flat().length : parts.length === 2 ? parts[0].length : 0;
	if (cut <= 0 || cut > w.length) cut = tengah(w);
	return {w, tanda, cut};
};
/** Kebalikan urai: " | " sesudah kata bertanda, " || " di awal bagian b (selalu ditulis, supaya bagian a / b tetap). */
const susun = (w: string[], tanda: Set<number>, cut: number) =>
	w.map((x, j) => (j === 0 ? '' : j === cut ? ' || ' : tanda.has(j - 1) ? ' | ' : ' ') + x).join('') + (w.length && cut >= w.length ? ' ||' : '');
/**
 * Ganti isian p (kata rentang[p]) di teks satu tempat. Semua batas isian tempat itu diberi tanda potongan, jadi di film
 * setiap isian tetap di baris / tempatnya sendiri. Mengembalikan teks baru dan rentang kata baru tiap isian.
 */
const ubahIsian = (s: string, rentang: [number, number][], p: number, baru: string) => {
	const {w, tanda, cut} = urai(s);
	const [a, b] = rentang[p];
	const N = baru.replaceAll('|', ' ').trim().split(/\s+/).filter(Boolean);
	const d = N.length - (b - a);
	const w2 = [...w.slice(0, a), ...N, ...w.slice(b)];
	const r2 = rentang.map(([x, y], q): [number, number] => (q === p ? [a, a + N.length] : y <= a ? [x, y] : [x + d, y + d]));
	const t2 = new Set<number>();
	for (const m of tanda) if (m <= a - 1) t2.add(m); else if (m >= b - 1) t2.add(m + d);
	for (const [x, y] of r2) { t2.add(x - 1); t2.add(y - 1); }
	for (const m of [...t2]) if (m < 0 || m >= w2.length - 1) t2.delete(m);
	const c2 = Math.min(Math.max(cut <= a ? cut : cut >= b ? cut + d : a + Math.min(cut - a, N.length), 1), Math.max(w2.length, 1));
	return {teks: susun(w2, t2, c2), rentang: r2};
};
const tampilDi = (t: [number, number][], f: number) => t.some(([a, b]) => f >= a && f <= b);

/** Letak di film: chip "elemen · detik", klik = lompat ke saat itu. */
function Letaknya({letak, fps, seek}: {letak: Di[string]['letak']; fps: number; seek: (f: number) => void}) {
	return (
		<div className="letak">
			{letak.map((t, i) => (
				<button key={i} title={`Frame ${t.f}. Klik untuk melihatnya`} onClick={() => seek(t.f)}>
					{t.elemen} · {(t.f / fps).toFixed(1)} dtk
				</button>
			))}
		</div>
	);
}

/**
 * Isi Adegan: teks, lirik, dan foto film yang bisa diganti langsung, dalam folder per Dunia (urut film). Folder Dunia
 * di playhead terbuka sendiri, isi yang sedang tampil disorot dan digulir ke pandangan. Setiap tempat (elemen) yang
 * menampilkan teks punya isiannya sendiri (props teksDi di semua layer kode film ini, file di isi.pakai): mengubah satu
 * tempat tidak mengubah tempat lain. Foto tetap berlaku di semua tempat. Hal lain lewat terminal.
 */
export function IsiAdegan({l: dipilih, slug, project, frame, update, seek}: {l?: Layer; slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void) => void; seek: (f: number) => void}) {
	const [isi, setIsi] = useState<IsiFile | null>(null);
	const [sibuk, setSibuk] = useState<string | null>(null);
	// pilihan pengguna per folder (true = dibuka sendiri, false = ditutup sendiri); tanpa pilihan = terbuka selama playhead di sana
	const [buka, setBuka] = useState<Record<string, boolean>>({});
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => { if (slug) muat(slug).then(setIsi); }, [slug]);
	const kini = (isi?.folder ?? []).filter((x) => frame >= x.a && frame <= x.b).map((x) => x.nama);
	const kiniKey = kini.join('|');
	const terbuka = (n: string) => buka[n] ?? kini.includes(n);
	// playhead masuk Dunia lain: folder itu terbuka lagi walau dulu ditutup
	useEffect(() => { setBuka((b) => Object.fromEntries(Object.entries(b).filter(([n, o]) => o || !kiniKey.split('|').includes(n)))); }, [kiniKey]);
	const sorot = isi ? [...isi.teks, ...isi.lirik, ...isi.foto].flatMap((x, i) => kini.filter((n) => x.di[n] && tampilDi(x.di[n].tampil, frame)).map((n) => n + i)).join('|') : '';
	useEffect(() => { box.current?.querySelector('.isirow.kini')?.scrollIntoView({block: 'nearest'}); }, [sorot, buka]);
	// tanpa layer terpilih: isi dibaca dari layer kode film yang pertama (isinya sama di semua layer kode film)
	const l = dipilih ?? project.layers.find((x) => x.type === 'kode' && isi?.pakai.includes(x.src ?? ''));
	if (!slug || !isi || !l || !isi.pakai.includes(l.src ?? '')) return null;

	const p = (l.props ?? {}) as {cerita?: Record<string, string>; lirik?: string[]; ganti?: Record<string, string>; teksDi?: Record<string, Tempat>};
	const cerita = p.cerita ?? {}, ganti = p.ganti ?? {}, teksDi = p.teksDi ?? {};
	const lirik = p.lirik?.length ? p.lirik : isi.lirikAsli;
	// teks satu tempat sekarang, dan rentang kata tiap isiannya (hasil pindai kalau teksnya masih sama, selain itu yang
	// disimpan saat terakhir diubah di sini)
	const teksTempat = (x: LirikIsi) => teksDi[x.tempat]?.lirik?.[x.baris] ?? lirik[x.baris] ?? '';
	const rentangTempat = (x: LirikIsi): [number, number][] => {
		const pindai = x.potongan.map((q): [number, number] => [q.a, q.b]);
		return urai(teksTempat(x)).w.join(' ') === x.kata.join(' ') ? pindai : teksDi[x.tempat]?.rentang?.[x.baris] ?? pindai;
	};
	const tulisTempat = (tempat: string, m: (t: Tempat) => Tempat) =>
		tulis((q) => { const td = {...((q.teksDi as Record<string, Tempat>) ?? {})}; td[tempat] = m({...td[tempat]}); q.teksDi = td; });
	const tulis = (m: (q: Record<string, unknown>) => void) =>
		update((pr) => { for (const x of pr.layers) if (x.type === 'kode' && isi.pakai.includes(x.src ?? '')) m((x.props ??= {})); });
	const ketik = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); };
	const fps = project.fps;
	const ganti1 = async (file: string, f: File) => {
		setSibuk(file);
		try {
			const {src} = await uploadMedia(slug, f);
			tulis((q) => { q.ganti = {...(q.ganti as object), [file]: src}; });
		} finally { setSibuk(null); }
	};

	const folder = (fo: Folder, fi: number) => {
		const n = fo.nama;
		// isi folder ini, urut saat pertama tampil di Dunia ini
		const baris = [
			// setiap tempat = isian sendiri: mengubah satu tempat tidak mengubah tempat lain
			...isi.teks.filter((t) => t.di[n]).map((t, ti) => {
				const v0 = teksDi[t.tempat]?.cerita?.[t.kunci] ?? cerita[t.kunci] ?? t.asli;
				const id = `isi-${fi}-t${ti}`;
				return {f: t.di[n].tampil[0][0], d: t.di[n], el: (
					<>
						<label htmlFor={id}><i>Teks</i>{t.nama} <small>· {t.elemen}</small></label>
						<input id={id} type="text" defaultValue={v0} key={v0} onKeyDown={ketik}
							onBlur={(e) => { const v = e.target.value; if (v !== v0) tulisTempat(t.tempat, (x) => ({...x, cerita: {...x.cerita, [t.kunci]: v}})); }} />
					</>
				), k: 't' + t.kunci + '@' + t.tempat, cls: ''};
			}),
			// lirik per tempat, dan di tempat itu per potongan (pindah baris / tempat / waktu): "Baris 4.1 · Lirik baris 4a"
			...isi.lirik.flatMap((x, xi) => {
				const awalBaris = Math.min(...isi.lirik.filter((y) => y.baris === x.baris && y.di[n]).map((y) => y.di[n].tampil[0][0]));
				const r = rentangTempat(x), w = urai(teksTempat(x)).w, banyak = x.potongan.length > 1;
				return x.potongan.flatMap((q, k) => {
					const d = q.di[n];
					if (!d || !r[k]) return [];
					const v0 = w.slice(r[k][0], r[k][1]).join(' ');
					const id = `isi-${fi}-l${xi}-${k}`;
					return [{f: awalBaris + x.baris * 1e-2 + xi * 1e-4 + k * 1e-6, d, el: (
						<>
							<label htmlFor={id}><i>Lirik</i>Baris {x.baris + 1}{banyak ? '.' + (k + 1) : ''} <small>· {x.elemen}</small></label>
							<input id={id} type="text" defaultValue={v0} key={v0 + ':' + r.join()} onKeyDown={ketik}
								onBlur={(e) => {
									if (e.target.value.trim() === v0) return;
									const h = ubahIsian(teksTempat(x), r, k, e.target.value);
									tulisTempat(x.tempat, (t) => ({...t, lirik: {...t.lirik, [x.baris]: h.teks}, rentang: {...t.rentang, [x.baris]: h.rentang}}));
								}} />
						</>
					), k: 'l' + x.baris + '@' + x.tempat + '.' + k, cls: ''}];
				});
			}),
			...isi.foto.filter((t) => t.di[n]).map((t) => ({f: t.di[n].tampil[0][0], d: t.di[n], el: (
				<>
					<img src={mediaBase(slug) + (ganti[t.file] ?? t.file)} alt={'Foto ' + t.file} />
					<div>
						<i>Foto</i><b>{(ganti[t.file] ?? t.file).split('/').pop()}</b>{ganti[t.file] ? <small> (pengganti {t.file.split('/').pop()})</small> : null}
						<div className="fotobtn">
							<label className="btnlike">{sibuk === t.file ? 'Menyalin…' : 'Ganti foto…'}
								<input type="file" accept="image/*" hidden disabled={!!sibuk} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) ganti1(t.file, f); }} />
							</label>
							{ganti[t.file] ? <button onClick={() => tulis((q) => { const g = {...(q.ganti as Record<string, string>)}; delete g[t.file]; q.ganti = g; })}>Kembalikan</button> : null}
						</div>
					</div>
				</>
			), k: 'f' + t.file, cls: ' foto'})),
		].sort((a, b) => a.f - b.f);
		return (
			<details key={n} className={'isifolder' + (kini.includes(n) ? ' kini' : '')} open={terbuka(n)} onToggle={(e) => { const o = e.currentTarget.open; if (o !== terbuka(n)) setBuka((b) => ({...b, [n]: o})); }}>
				<summary>{n} <small>({baris.length})</small></summary>
				{baris.map((b) => (
					<div key={b.k} className={'isirow' + b.cls + (kini.includes(n) && tampilDi(b.d.tampil, frame) ? ' kini' : '')}>
						{b.el}
						<Letaknya letak={b.d.letak} fps={fps} seek={seek} />
					</div>
				))}
			</details>
		);
	};

	return (
		<div className="isi" ref={box}>
			<div className="sect"><h3>Isi film per Dunia</h3>{isi.folder.map(folder)}</div>
			<p className="note">Folder Dunia di playhead terbuka sendiri, dan isi yang sedang tampil disorot. Setiap tempat punya isiannya sendiri: mengubah satu tempat tidak mengubah tempat lain. Klik letaknya untuk melompat ke saat isi itu tampil. Hal lain (warna, gerakan, tata letak) diubah lewat terminal.</p>
		</div>
	);
}
