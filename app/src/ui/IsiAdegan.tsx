import {useEffect, useRef, useState} from 'react';
import {mediaBase, uploadMedia} from '../model/files';
import {NumField} from './CurvePanel';
import {Jog} from './Jog';
import {dragWin} from './Timeline';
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
	elemen?: {tempat: string; nama: string; di: Di}[]; // semua elemen bernama yang kelihatan (tab Elemen)
};
/** Teks satu tempat (props teksDi, sama dengan TeksTempat di bantu/film proyek). */
type Tempat = {lirik?: Record<string, string>; cerita?: Record<string, string>; rentang?: Record<string, [number, number][]>};
/** Geseran satu elemen (props aturDi, sama dengan Atur di film): x, y, z px, s = skala %. */
type Atur = {x?: number; y?: number; z?: number; s?: number};
/** Klik di preview pada elemen adegan kode: tempat ("<dunia>/<elemen>"), teks di bawah kursor, file foto di bawah kursor. */
export type Fokus = {tempat: string; teks: string | null; foto: string | null; n: number};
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
export function IsiAdegan({l: dipilih, slug, project, frame, update, seek, fokus}: {l?: Layer; slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; seek: (f: number) => void; fokus?: Fokus | null}) {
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
	// klik di preview: baris yang cocok disorot tebal dan digulir ke pandangan
	const cariRef = useRef<(f: Fokus) => void>(() => {});
	useEffect(() => { if (fokus && isi) cariRef.current(fokus); }, [fokus?.n, isi]); // eslint-disable-line react-hooks/exhaustive-deps
	useEffect(() => { box.current?.querySelector('.isirow.pilih')?.scrollIntoView({block: 'center'}); }, [sorotK, tab]);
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
	/** Buka elemen di tab Elemen (penggeraknya terbuka, barisnya disorot). */
	const keElemen = (tempat: string) => {
		setTab('elemen');
		setPilihEl(tempat);
		setSorotK('e' + tempat);
		const n = kini.find((x) => isi.elemen?.some((e) => e.tempat === tempat && e.di[x]));
		if (n) setBuka((b) => ({...b, [n]: true}));
	};
	// klik di preview → baris yang cocok: teks / lirik di bawah kursor di tempat itu, foto di bawah kursor, selain itu elemennya
	cariRef.current = (f: Fokus) => {
		const t = f.teks ? bersih(f.teks) : '';
		const buka1 = (di: Di) => { const n = kini.find((x) => di[x]); if (n) setBuka((b) => ({...b, [n]: true})); };
		if (t) {
			let best: {k: string; di: Di; skor: number} | null = null;
			for (const x of isi.teks.filter((y) => y.tempat === f.tempat)) {
				const v = bersih(teksDi[x.tempat]?.cerita?.[x.kunci] ?? cerita[x.kunci] ?? x.asli);
				if (v && (t.includes(v) || v.includes(t)) && (!best || v.length > best.skor)) best = {k: 't' + x.kunci + '@' + x.tempat, di: x.di, skor: v.length};
			}
			for (const x of isi.lirik.filter((y) => y.tempat === f.tempat)) {
				const r = rentangTempat(x), w = urai(teksTempat(x)).w;
				for (let k = 0; k < r.length; k++) {
					const v = bersih(w.slice(r[k][0], r[k][1]).join(' '));
					const kena = t.split(' ').filter((s) => v.split(' ').includes(s)).length;
					if (v && kena && (!best || kena > best.skor) && x.potongan[k]) best = {k: 'l' + x.baris + '@' + x.tempat + '.' + k, di: x.potongan[k].di, skor: kena};
				}
			}
			if (best) { setTab('isi'); setSorotK(best.k); buka1(best.di); return; }
		}
		const foto = f.foto && isi.foto.find((x) => f.foto!.endsWith(x.file) || (ganti[x.file] && f.foto!.endsWith(ganti[x.file])));
		if (foto) { setTab('isi'); setSorotK('f' + foto.file); buka1(foto.di); return; }
		keElemen(f.tempat);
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
				return {f: t.di[n].tampil[0][0], d: t.di[n], el: (
					<>
						<label htmlFor={id}><i>Teks</i>{t.nama} <small>· <button className="keel" title="Geser / skala elemen ini" onClick={() => keElemen(t.tempat)}>{t.elemen}</button></small></label>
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
							<label htmlFor={id}><i>Lirik</i>Baris {x.baris + 1}{banyak ? '.' + (k + 1) : ''} <small>· <button className="keel" title="Geser / skala elemen ini" onClick={() => keElemen(x.tempat)}>{x.elemen}</button></small></label>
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
					<div key={b.k} className={'isirow' + b.cls + (kini.includes(n) && tampilDi(b.d.tampil, frame) ? ' kini' : '') + (b.k === sorotK && kini.includes(n) ? ' pilih' : '')}>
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
					return (
						<div key={k} className={'isirow' + (kini.includes(n) && tampilDi(e.di[n].tampil, frame) ? ' kini' : '') + (k === sorotK ? ' pilih' : '')}>
							<button className="elnama" aria-expanded={buka1} onClick={() => { setPilihEl(buka1 ? null : e.tempat); setSorotK(k); }}>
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
					<p className="note">Folder Dunia di playhead terbuka sendiri, dan isi yang sedang tampil disorot. Setiap tempat punya isiannya sendiri: mengubah satu tempat tidak mengubah tempat lain. Klik letaknya untuk melompat ke saat isi itu tampil, atau nama elemennya untuk menggeser elemen itu. Klik teks atau foto di preview untuk langsung ke isiannya.</p>
				</>
			) : (
				<>
					<div className="sect"><h3>Elemen per Dunia</h3>{isi.folder.map(folderEl)}</div>
					<p className="note">Geseran dan skala sebuah elemen berlaku sepanjang film, di atas gerakannya sendiri, dan hanya di tempat itu. Z = maju (+) atau mundur (−). Elemen yang menempel di layar (tidak ikut kamera) tidak memakai Z. Klik elemen di preview untuk langsung membukanya di sini; Alt + klik memilih layernya seperti biasa.</p>
				</>
			)}
		</div>
	);
}
