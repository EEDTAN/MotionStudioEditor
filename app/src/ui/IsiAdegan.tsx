import {Fragment, useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {mediaBase, uploadMedia} from '../model/files';
import {NumField} from './CurvePanel';
import {Jog} from './Jog';
import {dragWin} from './Timeline';
import {fxGet, type Layer, type Project} from '../model/project';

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
	elemen?: {tempat: string; nama: string; di: Di; induk?: string}[]; // semua elemen bernama yang kelihatan (tab Elemen)
};
/** Teks satu tempat (props teksDi, sama dengan TeksTempat di bantu/film proyek). */
type Tempat = {lirik?: Record<string, string>; cerita?: Record<string, string>; rentang?: Record<string, [number, number][]>};
/** Geseran satu elemen (props aturDi, sama dengan Atur di film): x, y, z px, s = skala %. */
type KunciAngka = 'x' | 'y' | 'z' | 's' | 'r' | 'rx' | 'ry';
type Atur = {x?: number; y?: number; z?: number; s?: number; r?: number; rx?: number; ry?: number; j?: string; c?: string; e?: string};
/** Benda yang dipilih di panel, digaris hijau di preview: elemen, teks di satu tempat, atau foto (di semua tempat). */
export type Tanda = {jenis: 'elemen'; tempat: string} | {jenis: 'teks'; tempat: string; teks: string} | {jenis: 'foto'; file: string};
const bersih = (s: string) => s.replace(/[\u2060-\u2064\u200b\u200c]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

const cache = new Map<string, Promise<IsiFile | null>>();
const muat = (slug: string) => {
	if (!cache.has(slug)) cache.set(slug, fetch(mediaBase(slug) + 'kode/isi.json').then((r) => (r.ok ? r.json() : null), () => null));
	return cache.get(slug)!;
};
/** Proyek ini masih memakai panel lama (punya kode/isi.json)? Kalau tidak, panel otomatis (IsiOtomatis) yang dipakai. */
export const adaIsiLama = (slug: string) => muat(slug).then((x) => !!x);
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
export function IsiAdegan({l: dipilih, slug, project, frame, update, seek, tandai, bukaEfek}: {l?: Layer; slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; seek: (f: number) => void; tandai?: (t: Tanda | null) => void; bukaEfek?: () => void}) {
	const [isi, setIsi] = useState<IsiFile | null>(null);
	const [sibuk, setSibuk] = useState<string | null>(null);
	const [cariIsi, setCariIsi] = useState('');
	const [filterIsi, setFilterIsi] = useState<'semua' | 'teks' | 'lirik' | 'foto'>('semua');
	const [pilihEl, setPilihEl] = useState<string | null>(null); // elemen/grup yang penggeraknya terbuka
	const [aturBarisK, setAturBarisK] = useState<string | null>(null); // penggerak item tertentu, ditampilkan tepat di bawah item
	const [sorotK, setSorotK] = useState<string | null>(null); // baris yang diklik di preview (kotak hijau tebal)
	const [menuItem, setMenuItem] = useState<{x: number; y: number; k: string; jenis: string; own?: string; tampil: [number, number][]} | null>(null);
	const dot = useRef<HTMLDivElement>(null);
	// pilihan pengguna per folder (true = dibuka sendiri, false = ditutup sendiri); tanpa pilihan = terbuka selama playhead di sana
	const [buka, setBuka] = useState<Record<string, boolean>>({});
	const [bukaGrup, setBukaGrup] = useState<Record<string, boolean>>({}); // grup elemen yang dibuka di tab Elemen
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!slug) return;
		muat(slug).then(setIsi);
		// isi.json is rewritten by the scan tools while the editor is open: check it every 3 s so the panel never keeps old
		// fields (ponytail: polling; switch to a server file-watch event if the file gets large)
		let teks = '';
		const id = setInterval(() => {
			fetch(mediaBase(slug) + 'kode/isi.json', {cache: 'no-store'}).then((r) => (r.ok ? r.text() : '')).then((t) => {
				if (!t || t === teks) return;
				teks = t;
				const baru = JSON.parse(t) as IsiFile;
				cache.set(slug, Promise.resolve(baru));
				setIsi(baru);
			}, () => {});
		}, 3000);
		return () => clearInterval(id);
	}, [slug]);
	const kini = (isi?.folder ?? []).filter((x) => frame >= x.a && frame <= x.b).map((x) => x.nama);
	const kiniKey = kini.join('|');
	const terbuka = (n: string) => buka[n] ?? kini.includes(n);
	// playhead masuk Dunia lain: folder itu terbuka lagi walau dulu ditutup
	useEffect(() => { setBuka((b) => Object.fromEntries(Object.entries(b).filter(([n, o]) => o || !kiniKey.split('|').includes(n)))); }, [kiniKey]);
	const sorot = isi ? [...isi.teks, ...isi.lirik, ...isi.foto].flatMap((x, i) => kini.filter((n) => x.di[n] && tampilDi(x.di[n].tampil, frame)).map((n) => n + i)).join('|') : '';
	useEffect(() => { box.current?.querySelector('.isirow.kini')?.scrollIntoView({block: 'nearest'}); }, [sorot, buka]);
	// baris terpilih → garis hijau di preview (peta diisi saat menggambar baris; dikirim hanya kalau berubah)
	const peta = useRef<Record<string, Tanda>>({});
	const dikirim = useRef('null');
	useEffect(() => {
		const t = (sorotK && peta.current[sorotK]) || null, j = JSON.stringify(t);
		if (j !== dikirim.current) { dikirim.current = j; tandai?.(t); }
	});
	useEffect(() => () => tandai?.(null), [tandai]);
	useEffect(() => {
		if (!menuItem) return;
		const tutup = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.isi-ctxmenu')) setMenuItem(null); };
		const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuItem(null); };
		window.addEventListener('pointerdown', tutup);
		window.addEventListener('keydown', esc);
		return () => { window.removeEventListener('pointerdown', tutup); window.removeEventListener('keydown', esc); };
	}, [menuItem]);
	// tanpa layer terpilih: isi dibaca dari layer kode film yang pertama (isinya sama di semua layer kode film)
	const l = dipilih ?? project.layers.find((x) => x.type === 'kode' && isi?.pakai.includes(x.src ?? ''));
	if (!slug || !isi || !l || !isi.pakai.includes(l.src ?? '')) return null;

	const p = (l.props ?? {}) as {cerita?: Record<string, string>; lirik?: string[]; ganti?: Record<string, string>; semuaFotoBisaDiganti?: boolean; teksDi?: Record<string, Tempat>; aturDi?: Record<string, Atur>};
	const aturDi = p.aturDi ?? {};
	const cerita = p.cerita ?? {}, ganti = p.ganti ?? {}, teksDi = p.teksDi ?? {};
	const semuaFotoBisaDiganti = p.semuaFotoBisaDiganti !== false;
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
	/** Geseran satu elemen di semua layer kode film; nilai bawaan (0, skala 100) tidak disimpan. */
	const tulisAtur = (tempat: string, m: (a: Atur) => Atur, undoable = true) =>
		update((pr) => {
			for (const x of pr.layers) {
				if (x.type !== 'kode' || !isi.pakai.includes(x.src ?? '')) continue;
				const q = (x.props ??= {}), ad = {...((q.aturDi as Record<string, Atur>) ?? {})};
				const a = Object.fromEntries(Object.entries(m({...ad[tempat]})).filter(([k, v]) => v !== (k === 's' ? 100 : 0)));
				if (Object.keys(a).length) ad[tempat] = a; else delete ad[tempat];
				q.aturDi = ad;
			}
		}, undoable);
	const ketik = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); };
	const fps = project.fps;
	/** Preview pindah ke saat isi ini tampil (kalau playhead belum di sana). */
	const ke = (tampil: [number, number][]) => { if (!tampilDi(tampil, frame)) seek(tampil[0][0]); };
	/** Klik baris: pilih (garis hijau di preview); klik lagi di luar kolom isian = lepas. */
	const pilihBaris = (k: string, e: React.MouseEvent) => {
		const diKolom = (e.target as Element).closest('input, button, label, a');
		setSorotK((s) => (s === k && !diKolom ? null : k));
	};
	/** Penggerak satu elemen: X, Y, Z (px) dan Skala (%), seperti Pindah & Transformasi; berlaku sepanjang film. */
	const penggerak = (tempat: string, item?: {k: string; j: string; c: string}) => {
		// item = satu teks / lirik / foto: geserannya disimpan sendiri (kunci "~...") dan hanya item itu yang bergeser
		const kunciA = item ? '~' + item.k : tempat;
		const a = aturDi[kunciA] ?? {};
		const v = {x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0, s: a.s ?? 100, r: a.r ?? 0, rx: a.rx ?? 0, ry: a.ry ?? 0};
		const bulat = (n: number) => Math.round(n * 10) / 10;
		const tulisA = (m: (x: Atur) => Atur, first = true) => tulisAtur(kunciA, (x) => (item ? {...m(x), j: item.j, c: item.c, e: tempat} : m(x)), first);
		const set = (k: KunciAngka, n: number, first = true) => tulisA((x) => ({...x, [k]: bulat(n)}), first);
		// semua pengaturan langsung tampil: posisi, putar, skala
		const KOLOM: [KunciAngka, string, number, number][] = [['x', 'X', -1e5, 1e5], ['y', 'Y', -1e5, 1e5], ['z', 'Z (maju/mundur)', -1e5, 1e5], ['r', 'Putar °', -3600, 3600], ['rx', 'Putar X °', -3600, 3600], ['ry', 'Putar Y °', -3600, 3600], ['s', 'Skala %', 1, 2000]];
		const padDown = (e: React.PointerEvent<HTMLDivElement>) => {
			const [kx, ky, kf] = ['x', 'y', 2] as [KunciAngka, KunciAngka, number], pad = e.currentTarget, x0 = e.clientX, y0 = e.clientY, b = {...v};
			let first = true;
			pad.classList.add('drag');
			dragWin(
				(m) => {
					const dx = (m.clientX - x0) * kf, dy = (m.clientY - y0) * kf;
					tulisA((x) => ({...x, [kx]: bulat((b[kx] ?? 0) + dx), [ky]: bulat((b[ky] ?? 0) + dy)}), first);
					first = false;
					dot.current!.style.transform = `translate(${Math.max(-120, Math.min(120, m.clientX - x0))}px,${Math.max(-55, Math.min(55, m.clientY - y0))}px)`;
				},
				() => { pad.classList.remove('drag'); dot.current!.style.transform = ''; },
			);
		};
		return (
			<div className="gerak">
				<div className="bracket"><i /><i /><i /><i />
					<div className="vals">
						{KOLOM.filter(([k]) => !item || (k !== 'rx' && k !== 'ry')).map(([k, lab, lo, hi]) => (
							<div className="vb" key={k}>
								<NumField label={lab} value={v[k] ?? 0} min={lo} max={hi} onCommit={(n) => set(k, n)} />
								<Jog label={'Geser ' + lab} value={v[k] ?? 0} step={1} min={lo} max={hi} onDrag={(n, first) => set(k, n, first)} />
								<div className="lab">{lab}</div>
							</div>
						))}
					</div>
				</div>
				<div className="pad" aria-label="Seret untuk menggeser elemen ini" onPointerDown={padDown}><div className="dot" ref={dot} /><span>Seret di sini untuk menggeser (X, Y)</span></div>
				{aturDi[kunciA] ? <button onClick={() => tulisAtur(kunciA, () => ({}))}>Kembalikan ke posisi asli</button> : null}
			</div>
		);
	};
	const ganti1 = async (file: string, f: File) => {
		setSibuk(file);
		try {
			const {src} = await uploadMedia(slug, f);
			tulis((q) => { q.ganti = {...(q.ganti as object), [file]: src}; });
		} finally { setSibuk(null); }
	};

	const folder = (fo: Folder, fi: number) => {
		const n = fo.nama;
		if (frame < fo.a || frame > fo.b) return null;
		const els = (isi.elemen ?? []).filter((e) => e.di[n] && tampilDi(e.di[n].tampil, frame));
		// isi folder ini, urut saat pertama tampil di Dunia ini; own = elemen pemiliknya (kelompoknya)
		const baris = [
			// setiap tempat = isian sendiri: mengubah satu tempat tidak mengubah tempat lain
			...isi.teks.filter((t) => t.di[n]).map((t, ti) => {
				const v0 = teksDi[t.tempat]?.cerita?.[t.kunci] ?? cerita[t.kunci] ?? t.asli;
				const id = `isi-${fi}-t${ti}`;
				return {f: t.di[n].tampil[0][0], d: t.di[n], tanda: {jenis: 'teks', tempat: t.tempat, teks: bersih(v0)} as Tanda, el: (
					<>
						<label htmlFor={id}><i className="jt">Teks</i>{t.nama}</label>
						<input id={id} type="text" defaultValue={v0} key={v0} onKeyDown={ketik}
							onBlur={(e) => { const v = e.target.value; if (v !== v0) tulisTempat(t.tempat, (x) => ({...x, cerita: {...x.cerita, [t.kunci]: v}})); }} />
					</>
				), k: 't' + t.kunci + '@' + t.tempat, cls: '', own: t.tempat as string | undefined, jenis: 'teks', dom: v0, cari: `${t.nama} ${v0}`};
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
					return [{f: awalBaris + x.baris * 1e-2 + xi * 1e-4 + k * 1e-6, d, tanda: {jenis: 'teks', tempat: x.tempat, teks: bersih(v0)} as Tanda, el: (
						<>
							<label htmlFor={id}><i className="jl">Lirik</i>Baris {x.baris + 1}{banyak ? '.' + (k + 1) : ''}</label>
							<input id={id} type="text" defaultValue={v0} key={v0 + ':' + r.join()} onKeyDown={ketik}
								onBlur={(e) => {
									if (e.target.value.trim() === v0) return;
									const h = ubahIsian(teksTempat(x), r, k, e.target.value);
									tulisTempat(x.tempat, (t) => ({...t, lirik: {...t.lirik, [x.baris]: h.teks}, rentang: {...t.rentang, [x.baris]: h.rentang}}));
								}} />
						</>
					), k: 'l' + x.baris + '@' + x.tempat + '.' + k, cls: '', own: x.tempat as string | undefined, jenis: 'lirik', dom: v0, cari: `lirik baris ${x.baris + 1} ${v0}`}];
				});
			}),
			...isi.foto.filter((t) => t.di[n]).map((t) => ({f: t.di[n].tampil[0][0], d: t.di[n], tanda: {jenis: 'foto', file: ganti[t.file] ?? t.file} as Tanda, el: (
				<>
					<img src={mediaBase(slug) + (ganti[t.file] ?? t.file)} alt={'Foto ' + t.file} />
					<div>
						<i className="jf">Foto</i><b>{(ganti[t.file] ?? t.file).split('/').pop()}</b>{ganti[t.file] ? <small> (pengganti {t.file.split('/').pop()})</small> : null}
						<div className="fotobtn">
							<label className="btnlike">{sibuk === t.file ? 'Menyalin…' : semuaFotoBisaDiganti ? 'Ganti foto…' : 'Penggantian nonaktif'}
								<input type="file" accept="image/*" hidden disabled={!!sibuk || !semuaFotoBisaDiganti} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) ganti1(t.file, f); }} />
							</label>
							{ganti[t.file] ? <button onClick={() => tulis((q) => { const g = {...(q.ganti as Record<string, string>)}; delete g[t.file]; q.ganti = g; })}>Kembalikan</button> : null}
						</div>
					</div>
				</>
			), k: 'f' + t.file, cls: ' foto', own: els.find((e) => e.nama === t.di[n].letak[0]?.elemen)?.tempat, jenis: 'foto', dom: t.file, cari: t.file})), 
		].sort((a, b) => a.f - b.f);
		const barisAktif = baris.filter((b) => tampilDi(b.d.tampil, frame) && (filterIsi === 'semua' || b.jenis === filterIsi) && (!cariIsi.trim() || b.cari.toLowerCase().includes(cariIsi.trim().toLowerCase())));
		// kelompok = elemen tingkat atas di Dunia ini (urut saat pertama tampil); elemen di dalam grup = kelompok di dalamnya
		const awalEl = (e: (typeof els)[number]) => e.di[n].tampil[0][0];
		const anakDari = (t: string) => els.filter((x) => x.induk === t).sort((a, b) => awalEl(a) - awalEl(b));
		const milik = (t: string) => barisAktif.filter((b) => b.own === t);
		const jumlah = (t: string): number => milik(t).length + anakDari(t).reduce((s, c) => s + 1 + jumlah(c.tempat), 0);
		const atas = els.filter((e) => !e.induk || !els.some((x) => x.tempat === e.induk)).sort((a, b) => awalEl(a) - awalEl(b));
		const lain = barisAktif.filter((b) => !b.own || !els.some((e) => e.tempat === b.own));
		const barisIsi = (b: (typeof baris)[number]) => (
			<Fragment key={b.k}>
			<div data-isi-key={b.k} className={'isirow' + b.cls + (kini.includes(n) && tampilDi(b.d.tampil, frame) ? ' kini' : '') + (b.k === sorotK ? ' pilih' : '')}
				ref={() => { peta.current[b.k] = b.tanda; }}
				onContextMenu={(e) => { e.preventDefault(); setAturBarisK(null); setMenuItem({x: e.clientX, y: e.clientY, k: b.k, jenis: b.jenis, own: b.own, tampil: b.d.tampil}); setSorotK(b.k); }}
				onClick={(e) => {
					// Kontrol di dalam baris (input/tombol) bekerja normal. Klik area baris = langsung buka pengaturannya
					// tepat di bawah baris; klik lagi = menutup.
					if ((e.target as HTMLElement).closest('input, button, a, select, textarea')) { if (b.k !== sorotK) ke(b.d.tampil); return; }
					const buka = aturBarisK === b.k;
					setPilihEl(null);
					setAturBarisK(buka || !b.own ? null : b.k);
					setSorotK(buka ? null : b.k);
					if (!buka) ke(b.d.tampil);
				}}>
				{b.el}
				<Letaknya letak={b.d.letak} fps={fps} seek={seek} />
			</div>
			{aturBarisK === b.k && b.own ? <div className="kgerak isi-item-gerak">{penggerak(b.own, {k: b.k, j: b.jenis, c: b.dom})}</div> : null}
			</Fragment>
		);
		/** Folder satu kelompok: nama, tombol buka di bawahnya, lalu penggerak + teks / lirik / foto + elemen di dalamnya. */
		const kelompok = (e: (typeof els)[number], indukNama?: string): React.ReactNode => {
			const t = e.tempat, k = 'e' + t, bukaK = !!bukaGrup[t], gerak = pilihEl === t, anak = anakDari(t);
			peta.current[k] = {jenis: 'elemen', tempat: t};
			// di dalam grup, awalan nama grup tidak diulang ("Pemutar ungu 2 · Garis lagu" → "Garis lagu")
			const nm = indukNama && e.nama.startsWith(indukNama + ' · ') ? e.nama.slice(indukNama.length + 3) : e.nama;
			return (
				<div key={k} className={'kelompok' + (indukNama ? ' anak' : '') + (kini.includes(n) && tampilDi(e.di[n].tampil, frame) ? ' kini' : '') + (gerak ? ' pilih' : '')}>
					{/* klik folder = pilih seluruh isinya (penggerak + garis hijau di preview); tombol di bawahnya = buka isi */}
					<button className="kjudul" aria-expanded={gerak} title={'Geser / skala ' + (anak.length ? 'seluruh grup' : 'elemen ini')}
						onContextMenu={(ev) => { ev.preventDefault(); setMenuItem({x: ev.clientX, y: ev.clientY, k, jenis: 'elemen', own: t, tampil: e.di[n].tampil}); setSorotK(k); }}
						onClick={() => { setAturBarisK(null); setPilihEl(gerak ? null : t); setSorotK(gerak ? null : k); if (!gerak) ke(e.di[n].tampil); }}>
						<i className={anak.length ? 'jg' : 'je'}>{anak.length ? 'Grup' : 'Elemen'}</i><b>{nm}</b>
					</button>
					{jumlah(t) ? (
						<button className="kbuka" aria-expanded={bukaK} onClick={() => setBukaGrup((g) => ({...g, [t]: !bukaK}))}>
							{bukaK ? '▾ Tutup isi' : '▸ Buka isi'} <small>{jumlah(t)}</small>
						</button>
					) : null}
					{gerak ? <div className="kgerak">{penggerak(t)}<Letaknya letak={e.di[n].letak} fps={fps} seek={seek} /></div> : null}
					{bukaK && jumlah(t) ? (
						<div className="kisi">
							{milik(t).map(barisIsi)}
							{anak.map((c) => kelompok(c, e.nama))}
						</div>
					) : null}
				</div>
			);
		};
		const kLain = 'lain:' + n, bukaLain = !!bukaGrup[kLain];
		return (
			<details key={n} className={'isifolder' + (kini.includes(n) ? ' kini' : '')} open={terbuka(n)} onToggle={(e) => { const o = e.currentTarget.open; if (o !== terbuka(n)) setBuka((b) => ({...b, [n]: o})); }}>
				<summary>{n} <small>({atas.length + (lain.length ? 1 : 0)} kelompok)</small></summary>
				{atas.map((e) => kelompok(e))}
				{lain.length ? (
					<div className="kelompok">
						<div className="kjudul"><i>Lainnya</i><b>Di luar elemen</b></div>
						<button className="kbuka" aria-expanded={bukaLain} onClick={() => setBukaGrup((g) => ({...g, [kLain]: !bukaLain}))}>
							{bukaLain ? '▾ Tutup isi' : '▸ Buka isi'} <small>{lain.length}</small>
						</button>
						{bukaLain ? <div className="kisi">{lain.map(barisIsi)}</div> : null}
					</div>
				) : null}
			</details>
		);
	};

	return (
		<div className="isi" ref={box}>
			<div className="sect">
				<h3>Isi film pada preview</h3>
				<div className="isi-tools">
					<input className="isi-search" type="search" placeholder="Cari teks, lirik, atau nama foto…" value={cariIsi} onChange={(e) => setCariIsi(e.target.value)} />
					<select className="isi-filter" value={filterIsi} onChange={(e) => setFilterIsi(e.target.value as typeof filterIsi)} aria-label="Filter jenis isi">
						<option value="semua">Semua</option><option value="teks">Teks</option><option value="lirik">Lirik</option><option value="foto">Foto</option>
					</select>
				</div>
				<label className="switch" style={{margin: '8px 0 12px'}}><input type="checkbox" checked={semuaFotoBisaDiganti} onChange={(e) => tulis((q) => { q.semuaFotoBisaDiganti = e.target.checked; })} />Izinkan penggantian semua foto</label>
				{isi.folder.map(folder)}
				{menuItem && (
					<div className="dropdown open ctxmenu isi-ctxmenu" role="menu" style={{position: 'fixed', left: Math.min(menuItem.x, innerWidth - 250), top: Math.min(menuItem.y, innerHeight - 220), zIndex: 150}} onPointerDown={(e) => e.stopPropagation()}>
						<button role="menuitem" onClick={() => { ke(menuItem.tampil); setSorotK(menuItem.k); setMenuItem(null); }}>Pilih / lihat di preview</button>
						{menuItem.own && <button role="menuitem" onClick={() => { if (menuItem.jenis === 'elemen' && menuItem.own) { setPilihEl(menuItem.own); setAturBarisK(null); } else { setPilihEl(null); setAturBarisK(menuItem.k); } setSorotK(menuItem.k); ke(menuItem.tampil); setMenuItem(null); }}>Pindahkan / atur posisi elemen</button>}
						{bukaEfek && <button role="menuitem" onClick={() => { bukaEfek(); setMenuItem(null); }}>Buka pengaturan efek</button>}
						{menuItem.jenis === 'foto' && <button role="menuitem" onClick={() => { const row = box.current?.querySelector(`[data-isi-key="${menuItem.k}"]`); (row?.querySelector('input[type=file]') as HTMLInputElement | null)?.click(); setMenuItem(null); }}>Ganti foto</button>}
						{(menuItem.jenis === 'teks' || menuItem.jenis === 'lirik') && <button role="menuitem" onClick={() => { const row = box.current?.querySelector(`[data-isi-key="${menuItem.k}"]`); (row?.querySelector('input[type=text]') as HTMLInputElement | null)?.focus(); setMenuItem(null); }}>Edit teks / lirik</button>}
						<button role="menuitem" onClick={() => setMenuItem(null)}>Tutup menu</button>
					</div>
				)}
				{!isi.folder.some((fo) => frame >= fo.a && frame <= fo.b) ? <p className="isi-empty">Tidak ada isi adegan pada posisi preview ini.</p> : null}
			</div>
			<p className="note">Setiap Dunia berisi kelompok elemen (misalnya Aplikasi Cuaca). Tombol di bawah nama kelompok membuka isinya: geser / skala kelompok itu, teks, lirik, dan fotonya, lalu elemen di dalamnya. Menggeser grup menggerakkan semua isinya. Geseran berlaku sepanjang film, di atas gerakan elemen itu sendiri; Z = maju (+) atau mundur (−). Setiap tempat punya isiannya sendiri: mengubah satu tempat tidak mengubah tempat lain. Klik sebuah isian untuk menandainya dengan garis hijau di preview, dan klik letaknya untuk melompat ke saat itu.</p>
		</div>
	);
}

/** Kotak di layar untuk teks t (sudah dibersihkan) di dalam elemen el: potongan node teks yang memuatnya, atau node teks
 *  yang semua katanya bagian t (lirik yang ditulis per kata). Teks tak terlihat dilewati. */
const kotakTeks = (el: Element, t: string) => {
	const out: DOMRect[] = [], kata = t.split(' ');
	const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
	for (let n = tw.nextNode(); n; n = tw.nextNode()) {
		if (!n.parentElement || getComputedStyle(n.parentElement).visibility === 'hidden') continue;
		const raw = n.textContent ?? '', map: number[] = [];
		let c = '';
		for (let i = 0; i < raw.length; i++) {
			const sp = /\s/.test(raw[i]);
			if (!sp && !bersih(raw[i])) continue; // tanda tak terlihat
			const x = sp ? ' ' : raw[i].toLowerCase();
			if (x === ' ' && (c === '' || c.endsWith(' '))) continue;
			c += x;
			map.push(i);
		}
		if (!c.trim()) continue;
		const r = document.createRange(), j = c.indexOf(t);
		if (j >= 0) { r.setStart(n, map[j]); r.setEnd(n, map[j + t.length - 1] + 1); }
		else if (c.trim().split(' ').every((w) => kata.includes(w))) r.selectNodeContents(n);
		else continue;
		out.push(r.getBoundingClientRect());
	}
	return out;
};

/**
 * Garis hijau di preview untuk benda yang dipilih di panel Isi Adegan: elemen (seluruh kotaknya), teks di satu tempat,
 * atau foto (di semua tempat ia tampil). Diukur ulang tiap frame layar, jadi ikut gerakan film; hanya di editor, tidak
 * ikut ekspor. Fisheye Layer Efek tidak dihitung, jadi di tepi layar garisnya bisa sedikit meleset.
 */
/** Kekuatan fisheye Layer Efek di frame ini (0 = tanpa), untuk TandaPreview. */
export const fisheyeDi = (p: Project, f: number) => {
	for (const l of p.layers) {
		if (l.type !== 'efek' || !l.visible || f < l.start || f >= l.end + 1) continue;
		const e = l.effects.find((x) => x.on && x.type === 'fisheye');
		if (e) return fxGet(l, e, f).n('kuat');
	}
	return 0;
};
/** Fisheye (scene/fisheye.ts): piksel layar p (-1..1) menampilkan sumber s = p (1 + a (-0.12 + 0.06 |p|^2)); balikannya. */
const keLayar = (a: number, sx: number, sy: number) => {
	let px = sx, py = sy;
	for (let i = 0; i < 12; i++) {
		const k = 1 + a * (-0.12 + 0.06 * (px * px + py * py));
		px = sx / k;
		py = sy / k;
	}
	return [px, py];
};
export function TandaPreview({tanda, fisheye = 0}: {tanda: Tanda | null; fisheye?: number}) {
	const fe = useRef(fisheye);
	fe.current = fisheye;
	const [kotak, setKotak] = useState<number[][]>([]);
	useEffect(() => {
		if (!tanda) { setKotak([]); return; }
		let id = 0, lama = '';
		const ukur = () => {
			const root = document.querySelector('.preview-player'), out: DOMRect[] = [];
			const tampak = (e: Element) => getComputedStyle(e).visibility !== 'hidden';
			if (root && tanda.jenis === 'foto') {
				for (const im of root.querySelectorAll('img')) if (tampak(im) && decodeURIComponent(new URL(im.src, location.href).pathname).endsWith(tanda.file)) out.push(im.getBoundingClientRect());
			} else if (root && tanda.jenis !== 'foto') {
				const g = tanda.tempat.indexOf('/'), d = tanda.tempat.slice(0, g), nm = tanda.tempat.slice(g + 1);
				for (const e of root.querySelectorAll('[data-nama]')) {
					if (e.getAttribute('data-nama') !== nm || (e.getAttribute('data-dunia') ?? '') !== d || !tampak(e)) continue;
					if (tanda.jenis === 'elemen') out.push(e.getBoundingClientRect());
					else out.push(...kotakTeks(e, tanda.teks));
				}
			}
			// hanya bagian di dalam preview; letaknya digeser seperti lensa fisheye menggeser gambar (kanvas lensa = bingkai video)
			const p = (root?.querySelector('canvas') ?? root)?.getBoundingClientRect();
			const a = fe.current;
			const lensa = (r: DOMRect) => {
				if (!a || !p) return r;
				const t = [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom], [(r.left + r.right) / 2, r.top], [(r.left + r.right) / 2, r.bottom], [r.left, (r.top + r.bottom) / 2], [r.right, (r.top + r.bottom) / 2]]
					.map(([x, y]) => keLayar(a, ((x - p.left) / p.width) * 2 - 1, ((y - p.top) / p.height) * 2 - 1)).map(([x, y]) => [p.left + ((x + 1) / 2) * p.width, p.top + ((y + 1) / 2) * p.height]);
				const xs = t.map((v) => v[0]), ys = t.map((v) => v[1]);
				return new DOMRect(Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
			};
			const k = p ? out.map(lensa).filter((r) => r.width > 1 && r.height > 1 && r.right > p.left && r.left < p.right && r.bottom > p.top && r.top < p.bottom)
				.map((r) => [Math.max(r.left, p.left), Math.max(r.top, p.top), Math.min(r.right, p.right), Math.min(r.bottom, p.bottom)].map(Math.round)) : [];
			const j = JSON.stringify(k);
			if (j !== lama) { lama = j; setKotak(k); }
			id = requestAnimationFrame(ukur);
		};
		ukur();
		return () => cancelAnimationFrame(id);
	}, [tanda]);
	return createPortal(<>{kotak.map(([a, b, c, d], i) => <div key={i} className="tandapv" style={{left: a - 3, top: b - 3, width: c - a + 6, height: d - b + 6}} />)}</>, document.body);
}
