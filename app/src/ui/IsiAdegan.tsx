import {useEffect, useRef, useState} from 'react';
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
	elemen?: {tempat: string; nama: string; di: Di}[]; // semua elemen bernama yang kelihatan (tab Elemen)
};
/** Teks satu tempat (props teksDi, sama dengan TeksTempat di bantu/film proyek). */
type Tempat = {lirik?: Record<string, string>; cerita?: Record<string, string>; rentang?: Record<string, [number, number][]>};
/** Geseran satu elemen (props aturDi, sama dengan Atur di film): x, y, z px, s = skala %. */
type Atur = {x?: number; y?: number; z?: number; s?: number};
/** Benda yang dipilih di panel, digaris hijau di preview: elemen, teks di satu tempat, atau foto (di semua tempat). */
export type Tanda = {jenis: 'elemen'; tempat: string} | {jenis: 'teks'; tempat: string; teks: string} | {jenis: 'foto'; file: string};
const bersih = (s: string) => s.replace(/[\u2060-\u2064\u200b\u200c]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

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
export function IsiAdegan({l: dipilih, slug, project, frame, update, seek, tandai}: {l?: Layer; slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; seek: (f: number) => void; tandai?: (t: Tanda | null) => void}) {
	const [isi, setIsi] = useState<IsiFile | null>(null);
	const [sibuk, setSibuk] = useState<string | null>(null);
	const [tab, setTab] = useState<'isi' | 'elemen'>('isi');
	const [pilihEl, setPilihEl] = useState<string | null>(null); // elemen yang penggeraknya terbuka
	const [sorotK, setSorotK] = useState<string | null>(null); // baris yang diklik di preview (kotak hijau tebal)
	const dot = useRef<HTMLDivElement>(null);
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
	// baris terpilih → garis hijau di preview (peta diisi saat menggambar baris; dikirim hanya kalau berubah)
	const peta = useRef<Record<string, Tanda>>({});
	const dikirim = useRef('null');
	useEffect(() => {
		const t = (sorotK && peta.current[sorotK]) || null, j = JSON.stringify(t);
		if (j !== dikirim.current) { dikirim.current = j; tandai?.(t); }
	});
	useEffect(() => () => tandai?.(null), [tandai]);
	// tanpa layer terpilih: isi dibaca dari layer kode film yang pertama (isinya sama di semua layer kode film)
	const l = dipilih ?? project.layers.find((x) => x.type === 'kode' && isi?.pakai.includes(x.src ?? ''));
	if (!slug || !isi || !l || !isi.pakai.includes(l.src ?? '')) return null;

	const p = (l.props ?? {}) as {cerita?: Record<string, string>; lirik?: string[]; ganti?: Record<string, string>; teksDi?: Record<string, Tempat>; aturDi?: Record<string, Atur>};
	const aturDi = p.aturDi ?? {};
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
	/** Klik baris: pilih (garis hijau di preview); klik lagi di luar kolom isian = lepas. */
	const pilihBaris = (k: string, e: React.MouseEvent) => {
		const diKolom = (e.target as Element).closest('input, button, label, a');
		setSorotK((s) => (s === k && !diKolom ? null : k));
	};
	/** Buka elemen di tab Elemen (penggeraknya terbuka, barisnya disorot). */
	const keElemen = (tempat: string) => {
		setTab('elemen');
		setPilihEl(tempat);
		setSorotK('e' + tempat);
		const n = kini.find((x) => isi.elemen?.some((e) => e.tempat === tempat && e.di[x]));
		if (n) setBuka((b) => ({...b, [n]: true}));
	};
	/** Penggerak satu elemen: X, Y, Z (px) dan Skala (%), seperti Pindah & Transformasi; berlaku sepanjang film. */
	const penggerak = (tempat: string) => {
		const a = aturDi[tempat] ?? {};
		const v = {x: a.x ?? 0, y: a.y ?? 0, z: a.z ?? 0, s: a.s ?? 100};
		const bulat = (n: number) => Math.round(n * 10) / 10;
		const set = (k: keyof Atur, n: number, first = true) => tulisAtur(tempat, (x) => ({...x, [k]: bulat(n)}), first);
		const NAMA: [keyof Atur, string, number, number][] = [['x', 'X', -1e5, 1e5], ['y', 'Y', -1e5, 1e5], ['z', 'Z (maju/mundur)', -1e5, 1e5], ['s', 'Skala %', 1, 2000]];
		const padDown = (e: React.PointerEvent<HTMLDivElement>) => {
			const pad = e.currentTarget, x0 = e.clientX, y0 = e.clientY, b = {...v};
			let first = true;
			pad.classList.add('drag');
			dragWin(
				(m) => {
					const dx = (m.clientX - x0) * 2, dy = (m.clientY - y0) * 2;
					tulisAtur(tempat, (x) => ({...x, x: bulat(b.x + dx), y: bulat(b.y + dy)}), first);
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
						{NAMA.map(([k, lab, lo, hi]) => (
							<div className="vb" key={k}>
								<NumField label={lab} value={v[k]} min={lo} max={hi} onCommit={(n) => set(k, n)} />
								<Jog label={'Geser ' + lab} value={v[k]} step={1} min={lo} max={hi} onDrag={(n, first) => set(k, n, first)} />
								<div className="lab">{lab}</div>
							</div>
						))}
					</div>
				</div>
				<div className="pad" aria-label="Seret untuk menggeser elemen ini" onPointerDown={padDown}><div className="dot" ref={dot} /><span>Seret di sini untuk menggeser (X, Y)</span></div>
				{aturDi[tempat] ? <button onClick={() => tulisAtur(tempat, () => ({}))}>Kembalikan ke posisi asli</button> : null}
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
		// isi folder ini, urut saat pertama tampil di Dunia ini
		const baris = [
			// setiap tempat = isian sendiri: mengubah satu tempat tidak mengubah tempat lain
			...isi.teks.filter((t) => t.di[n]).map((t, ti) => {
				const v0 = teksDi[t.tempat]?.cerita?.[t.kunci] ?? cerita[t.kunci] ?? t.asli;
				const id = `isi-${fi}-t${ti}`;
				return {f: t.di[n].tampil[0][0], d: t.di[n], tanda: {jenis: 'teks', tempat: t.tempat, teks: bersih(v0)} as Tanda, el: (
					<>
						<label htmlFor={id}><i>Teks</i>{t.nama} <small>· <button className="keel" title="Geser / skala elemen ini" onClick={(e) => { e.stopPropagation(); keElemen(t.tempat); }}>{t.elemen}</button></small></label>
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
					return [{f: awalBaris + x.baris * 1e-2 + xi * 1e-4 + k * 1e-6, d, tanda: {jenis: 'teks', tempat: x.tempat, teks: bersih(v0)} as Tanda, el: (
						<>
							<label htmlFor={id}><i>Lirik</i>Baris {x.baris + 1}{banyak ? '.' + (k + 1) : ''} <small>· <button className="keel" title="Geser / skala elemen ini" onClick={(e) => { e.stopPropagation(); keElemen(x.tempat); }}>{x.elemen}</button></small></label>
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
			...isi.foto.filter((t) => t.di[n]).map((t) => ({f: t.di[n].tampil[0][0], d: t.di[n], tanda: {jenis: 'foto', file: ganti[t.file] ?? t.file} as Tanda, el: (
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
					<div key={b.k} className={'isirow' + b.cls + (kini.includes(n) && tampilDi(b.d.tampil, frame) ? ' kini' : '') + (b.k === sorotK ? ' pilih' : '')}
						ref={() => { peta.current[b.k] = b.tanda; }} onClick={(e) => pilihBaris(b.k, e)}>
						{b.el}
						<Letaknya letak={b.d.letak} fps={fps} seek={seek} />
					</div>
				))}
			</details>
		);
	};

	/** Folder Elemen: semua elemen bernama di Dunia ini (urut saat pertama tampil); klik = buka penggeraknya. */
	const folderEl = (fo: Folder) => {
		const n = fo.nama;
		const baris = (isi.elemen ?? []).filter((e) => e.di[n]).sort((a, b) => a.di[n].tampil[0][0] - b.di[n].tampil[0][0]);
		if (!baris.length) return null;
		return (
			<details key={n} className={'isifolder' + (kini.includes(n) ? ' kini' : '')} open={terbuka(n)} onToggle={(e) => { const o = e.currentTarget.open; if (o !== terbuka(n)) setBuka((b) => ({...b, [n]: o})); }}>
				<summary>{n} <small>({baris.length})</small></summary>
				{baris.map((e) => {
					const k = 'e' + e.tempat, buka1 = pilihEl === e.tempat, a = aturDi[e.tempat];
					peta.current[k] = {jenis: 'elemen', tempat: e.tempat};
					return (
						<div key={k} className={'isirow' + (kini.includes(n) && tampilDi(e.di[n].tampil, frame) ? ' kini' : '') + (k === sorotK ? ' pilih' : '')}>
							<button className="elnama" aria-expanded={buka1} onClick={() => { setPilihEl(buka1 ? null : e.tempat); setSorotK(buka1 ? null : k); }}>
								<i>Elemen</i>{e.nama}{a ? <small> · digeser</small> : null}
							</button>
							{buka1 ? penggerak(e.tempat) : null}
							<Letaknya letak={e.di[n].letak} fps={fps} seek={seek} />
						</div>
					);
				})}
			</details>
		);
	};

	return (
		<div className="isi" ref={box}>
			<div className="isitab" role="tablist" aria-label="Isi film">
				<button role="tab" aria-selected={tab === 'isi'} onClick={() => setTab('isi')}>Teks & Foto</button>
				<button role="tab" aria-selected={tab === 'elemen'} onClick={() => setTab('elemen')}>Elemen</button>
			</div>
			{tab === 'isi' ? (
				<>
					<div className="sect"><h3>Isi film per Dunia</h3>{isi.folder.map(folder)}</div>
					<p className="note">Folder Dunia di playhead terbuka sendiri, dan isi yang sedang tampil disorot. Setiap tempat punya isiannya sendiri: mengubah satu tempat tidak mengubah tempat lain. Klik sebuah isian untuk menandainya dengan garis hijau di preview (klik lagi untuk melepas). Klik letaknya untuk melompat ke saat isi itu tampil, atau nama elemennya untuk menggeser elemen itu.</p>
				</>
			) : (
				<>
					<div className="sect"><h3>Elemen per Dunia</h3>{isi.folder.map(folderEl)}</div>
					<p className="note">Geseran dan skala sebuah elemen berlaku sepanjang film, di atas gerakannya sendiri, dan hanya di tempat itu. Z = maju (+) atau mundur (−). Elemen yang menempel di layar (tidak ikut kamera) tidak memakai Z. Elemen yang dibuka digaris hijau di preview.</p>
				</>
			)}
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
