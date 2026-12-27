import {useEffect, useMemo, useRef, useState} from 'react';
import {useDaftarItem, type Item} from '../adegan';
import {mediaBase, mulaiDaftarIsi, statusDaftarIsi, uploadMedia, type ExportJob} from '../model/files';
import type {ItemEdit, Layer, Project} from '../model/project';
import {NumField} from './CurvePanel';
import {Jog} from './Jog';
import {dragWin} from './Timeline';

type Kunci = 'x' | 'y' | 'z' | 'r' | 's';
const KOLOM: [Kunci, string, number, number][] = [['x', 'X', -1e5, 1e5], ['y', 'Y', -1e5, 1e5], ['z', 'Z (maju/mundur)', -1e5, 1e5], ['r', 'Putar °', -3600, 3600], ['s', 'Skala %', 1, 2000]];
const bulat = (n: number) => Math.round(n * 10) / 10;
/** Buang nilai bawaan supaya proyek.json hanya berisi yang benar-benar diubah. */
const bersih = (e: ItemEdit, asli: string): ItemEdit => {
	const o: ItemEdit = {};
	for (const k of ['x', 'y', 'z', 'r'] as const) if (e[k]) o[k] = e[k];
	if (e.s !== undefined && e.s !== 100) o.s = e.s;
	if (e.teks !== undefined && e.teks !== asli) o.teks = e.teks;
	if (e.src && e.src !== asli) o.src = e.src;
	return o;
};

/** Satu isi video: item pustaka adegan + saat ia tampil (dari daftar isi seluruh video, atau frame ini kalau baru muncul). */
type Isi = Item & {tampil: [number, number][]};
type Daftar = {dibuat: string; tiap: number; item: Isi[]};
type Filter = 'semua' | 'teks' | 'lirik' | 'foto';
const jenisDari = (it: Item): Exclude<Filter, 'semua'> | 'elemen' => (it.jenis === 'teks' && it.id.startsWith('lirik/') ? 'lirik' : it.jenis);
const LENCANA = {teks: ['Teks', 'jt'], lirik: ['Lirik', 'jl'], foto: ['Foto', 'jf'], elemen: ['Elemen', 'je']} as const;
/** Satu tempat sebuah item: item yang sama (mis. foto) di beberapa elemen = beberapa baris, edit tetap satu (id). */
const kunciDari = (it: Item) => it.id + '|' + (it.induk ?? '');
/** Teks dengan tanda potongan "|" / "||" (dibuat saat teks dipisah per baris / tempat): satu kolom per potongan. */
function KolomTeks({id, label, nilai, simpan}: {id: string; label: React.ReactNode; nilai: string; simpan: (t: string) => void}) {
	const bagian = nilai.split(/(\s*\|\|?\s*)/); // [teks, pemisah, teks, ...]
	const ketik = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); };
	const ubah = (i: number, v: string) => { const b = [...bagian]; b[i] = v.replaceAll('|', ' ').trim(); const t = b.join(''); if (t !== nilai) simpan(t); };
	return (
		<>
			<label htmlFor={id}>{label}</label>
			{bagian.map((x, i) => (i % 2 ? null : x.includes('\n') ? ( // kolom satu baris membuang pindah barisnya
				<textarea key={i + ':' + x} id={i ? id + '-' + i : id} rows={Math.min(8, x.split('\n').length + 1)} defaultValue={x} aria-label={bagian.length > 1 ? `Bagian ${i / 2 + 1}` : undefined} onBlur={(e) => ubah(i, e.target.value)} />
			) : (
				<input key={i + ':' + x} id={i ? id + '-' + i : id} type="text" defaultValue={x} aria-label={bagian.length > 1 ? `Bagian ${i / 2 + 1}` : undefined} onKeyDown={ketik} onBlur={(e) => ubah(i, e.target.value)} />
			)))}
		</>
	);
}
const tampilDi = (t: [number, number][], f: number, tiap: number) => t.some(([a, b]) => f >= a && f <= b + tiap - 1);
/**
 * Folder isi = bagian pertama id elemen teratasnya ("Spotify/Panel Spotify" → Spotify), dicocokkan dengan folder teratas di
 * timeline ("Dunia Spotify") untuk nama dan rentang waktunya. id tanpa "/" (atau foto lepas): folder teratas layer pemiliknya.
 */
const folderDari = (layers: Layer[], it: Item): {nama: string; l?: Layer} => {
	const atas = layers.filter((x) => !x.parent);
	const seg = it.jenis === 'foto' && !it.induk ? '' : it.id.replace(/^lirik\//, '').split('/');
	if (seg.length > 1) {
		const l = atas.find((x) => x.name === seg[0] || x.name.endsWith(' ' + seg[0]));
		return {nama: l?.name ?? seg[0], l};
	}
	let l = layers.find((x) => x.id === it.pemilik);
	while (l?.parent) { const p = layers.find((x) => x.id === l!.parent); if (!p) break; l = p; }
	return {nama: l?.name ?? 'Lainnya', l};
};

/**
 * Panel Isi Adegan: semua Teks, Lirik, Foto, dan Elemen (pustaka @motionstudio/adegan) di SELURUH video, dalam folder per
 * folder timeline (Dunia) → kelompok per elemen → isinya. Daftarnya dibuat server sekali (render kecil seluruh video,
 * pratinjau/daftar-isi.json) dan ditambah item yang sedang tampil di preview. Folder di playhead terbuka sendiri, isi yang
 * sedang tampil disorot. Klik kelompok / baris = pengaturan geser-putar-skala terbuka di bawahnya, playhead pindah ke sana.
 */
export function IsiOtomatis({slug, project, frame, update, seek}: {slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; seek: (f: number) => void}) {
	const live = useDaftarItem();
	const [daftar, setDaftar] = useState<Daftar | null>(null);
	const [job, setJob] = useState<ExportJob | null>(null);
	const [cari, setCari] = useState('');
	const [filter, setFilter] = useState<Filter>('semua');
	const [buka, setBuka] = useState<string | null>(null); // item yang pengaturannya terbuka
	const [bukaGrup, setBukaGrup] = useState<Record<string, boolean>>({});
	const [bukaFolder, setBukaFolder] = useState<Record<string, boolean>>({});
	const [sibuk, setSibuk] = useState<string | null>(null);
	const dot = useRef<HTMLDivElement>(null);

	// daftar isi seluruh video: dimuat dari file; belum ada = dibuat otomatis sekali
	const muat = (s: string) => fetch(mediaBase(s) + 'pratinjau/daftar-isi.json', {cache: 'no-store'}).then((r) => (r.ok ? r.json() : null), () => null);
	const mulai = (s: string) => mulaiDaftarIsi(s).then(setJob, (e) => setJob({state: 'gagal', error: String(e.message ?? e)}));
	useEffect(() => {
		if (!slug) return;
		let hidup = true;
		setDaftar(null);
		muat(slug).then((d) => { if (!hidup) return; setDaftar(d); if (!d) void mulai(slug); });
		statusDaftarIsi().then((j) => { if (hidup && j.slug === slug) setJob(j); }, () => {});
		return () => { hidup = false; };
	}, [slug]);
	useEffect(() => {
		if (job?.state !== 'jalan' || !slug) return;
		const id = setInterval(() => statusDaftarIsi().then((j) => {
			setJob(j);
			if (j.state === 'selesai') muat(slug).then(setDaftar);
		}, () => {}), 1000);
		return () => clearInterval(id);
	}, [job?.state, slug]);

	// garis hijau di preview pada item yang terbuka
	useEffect(() => {
		if (!buka) return;
		// item itu sendiri (Elemen, Teks, Gambar pustaka); kalau tidak punya kotak sendiri: elemen pembungkusnya
		const cari = (t: string) => { const [dunia, ...n] = t.split('/'); return [...document.querySelectorAll<HTMLElement>('[data-ms-item], [data-nama][data-dunia]')].filter((e) => e.dataset.msItem === t || (e.dataset.dunia === dunia && e.dataset.nama === n.join('/'))); };
		const [id, induk] = buka.split('|');
		let els = cari(id);
		if (!els.length && induk) els = cari(induk);
		els.forEach((e) => e.setAttribute('data-ms-pilih', ''));
		return () => els.forEach((e) => e.removeAttribute('data-ms-pilih'));
	}, [buka, live]);

	const tiap = daftar?.tiap ?? 1;
	const kini = useMemo(() => new Set(live.map(kunciDari)), [live]);
	// semua isi: hasil daftar + yang sedang tampil tapi belum ada di daftar (kode baru)
	const semua = useMemo(() => {
		const m = new Map<string, Isi>();
		for (const it of daftar?.item ?? []) m.set(kunciDari(it), it);
		for (const it of live) if (!m.has(kunciDari(it))) m.set(kunciDari(it), {...it, tampil: [[frame, frame]]});
		return [...m.values()];
	}, [daftar, live]); // eslint-disable-line react-hooks/exhaustive-deps -- frame: hanya saat item baru muncul
	const folders = useMemo(() => {
		const byId = new Map(semua.filter((x) => x.jenis === 'elemen').map((x) => [x.id, x]));
		const out = new Map<string, {nama: string; a: number; b: number; isi: Isi[]; l?: Layer}>();
		for (const it of semua) {
			// folder ikut elemen teratasnya, supaya satu kelompok tidak terbelah
			let akar = it;
			for (let i = 0; i < 20 && akar.induk && byId.has(akar.induk); i++) akar = byId.get(akar.induk)!;
			const {nama: n, l} = folderDari(project.layers, akar);
			const fo = out.get(n) ?? out.set(n, {nama: n, a: Infinity, b: -Infinity, isi: [], l}).get(n)!;
			fo.isi.push(it);
			for (const [a, b] of it.tampil) { fo.a = Math.min(fo.a, a); fo.b = Math.max(fo.b, b + tiap - 1); }
		}
		// rentang folder timeline kalau ada (rentang isi bisa melebar karena transisi antar-Dunia)
		for (const fo of out.values()) if (fo.l) { fo.a = fo.l.start; fo.b = fo.l.end; }
		return [...out.values()].sort((x, y) => x.a - y.a);
	}, [semua, project.layers, tiap]);

	if (!slug) return null;

	const edit = (it: Item, m: (e: ItemEdit) => ItemEdit, undoable = true) => update((p) => {
		const isi = {...(p.isi ?? {})}, e = bersih(m({...isi[it.id]}), it.asli);
		if (Object.keys(e).length) isi[it.id] = e; else delete isi[it.id];
		if (Object.keys(isi).length) p.isi = isi; else delete p.isi;
	}, undoable);
	const ganti = async (it: Item, f: File) => {
		setSibuk(it.id);
		try { const {src} = await uploadMedia(slug, f); edit(it, (e) => ({...e, src})); } finally { setSibuk(null); }
	};
	/** Playhead pindah ke saat isi ini tampil (kalau belum di sana). */
	const ke = (it: Isi) => { if (!tampilDi(it.tampil, frame, tiap)) seek(it.tampil[0][0]); };
	const diKini = (it: Isi) => kini.has(kunciDari(it)) && tampilDi(it.tampil, frame, tiap);
	const fps = project.fps;
	const letak = (it: Isi) => (
		<div className="letak">
			{it.tampil.slice(0, 4).map(([a]) => <button key={a} type="button" title={`Frame ${a}. Klik untuk melihatnya`} onClick={() => seek(a)}>{(a / fps).toFixed(1)} dtk</button>)}
			{it.tampil.length > 4 ? <small>+{it.tampil.length - 4}</small> : null}
		</div>
	);

	const mover = (it: Item) => {
		const e = project.isi?.[it.id] ?? {};
		const v: Record<Kunci, number> = {x: e.x ?? 0, y: e.y ?? 0, z: e.z ?? 0, r: e.r ?? 0, s: e.s ?? 100};
		const set = (k: Kunci, n: number, first = true) => edit(it, (x) => ({...x, [k]: bulat(n)}), first);
		const padDown = (ev: React.PointerEvent<HTMLDivElement>) => {
			const pad = ev.currentTarget, x0 = ev.clientX, y0 = ev.clientY, b = {...v};
			let first = true;
			pad.classList.add('drag');
			dragWin(
				(m) => {
					edit(it, (x) => ({...x, x: bulat(b.x + (m.clientX - x0) * 2), y: bulat(b.y + (m.clientY - y0) * 2)}), first);
					first = false;
					dot.current!.style.transform = `translate(${Math.max(-120, Math.min(120, m.clientX - x0))}px,${Math.max(-55, Math.min(55, m.clientY - y0))}px)`;
				},
				() => { pad.classList.remove('drag'); dot.current!.style.transform = ''; },
			);
		};
		return (
			<div className="kgerak isi-item-gerak">
				<div className="gerak">
					<div className="bracket"><i /><i /><i /><i />
						<div className="vals">
							{KOLOM.map(([k, lab, lo, hi]) => (
								<div className="vb" key={k}>
									<NumField label={lab} value={v[k]} min={lo} max={hi} onCommit={(n) => set(k, n)} />
									<Jog label={'Geser ' + lab} value={v[k]} step={1} min={lo} max={hi} onDrag={(n, first) => set(k, n, first)} />
									<div className="lab">{lab}</div>
								</div>
							))}
						</div>
					</div>
					<div className="pad" aria-label="Seret untuk menggeser item ini" onPointerDown={padDown}><div className="dot" ref={dot} /><span>Seret di sini untuk menggeser (X, Y)</span></div>
					{KOLOM.some(([k]) => e[k] !== undefined) ? <button type="button" onClick={() => edit(it, ({teks, src}) => ({teks, src}))} title="Teks dan foto yang sudah diganti tidak ikut berubah">Kembalikan posisi dan ukuran</button> : null}
				</div>
			</div>
		);
	};

	const q = cari.trim().toLowerCase();
	const cocok = (it: Isi) => (filter === 'semua' || jenisDari(it) === filter) && (!q || `${it.label} ${it.asli} ${project.isi?.[it.id]?.teks ?? ''}`.toLowerCase().includes(q));
	const menyaring = !!q || filter !== 'semua';

	const baris = (it: Isi) => {
		const k = kunciDari(it), e = project.isi?.[it.id], j = jenisDari(it), [nama, cls] = LENCANA[j], id = 'ioto-' + k;
		const terbuka = buka === k;
		return (
			<div key={k}>
				<div data-isi-key={k} className={'isirow' + (it.jenis === 'foto' ? ' foto' : '') + (diKini(it) ? ' kini' : '') + (terbuka ? ' pilih' : '')}
					onClick={(ev) => { if ((ev.target as HTMLElement).closest('input, button, a, select, textarea, label.btnlike')) { ke(it); return; } setBuka(terbuka ? null : k); if (!terbuka) ke(it); }}>
					{it.jenis === 'teks' && (
						<KolomTeks id={id} label={<><i className={cls}>{nama}</i>{j === 'lirik' && /\/\d+$/.test(it.id) ? 'Baris ' + (+it.id.split('/').pop()! + 1) : it.label.split(' · ').pop()}</>}
							nilai={e?.teks ?? it.asli} simpan={(t) => edit(it, (x) => ({...x, teks: t}))} />
					)}
					{it.jenis === 'foto' && (
						<>
							<img src={mediaBase(slug) + (e?.src ?? it.asli)} alt={it.label} />
							<div>
								<i className={cls}>{nama}</i><b>{(e?.src ?? it.asli).split('/').pop()}</b>{e?.src ? <small> (pengganti)</small> : null}
								<div className="fotobtn">
									<label className="btnlike">{sibuk === it.id ? 'Menyalin…' : 'Ganti foto…'}
										<input type="file" accept="image/*" hidden disabled={sibuk === it.id} onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void ganti(it, f); }} />
									</label>
									{e?.src ? <button type="button" onClick={() => edit(it, (x) => ({...x, src: undefined}))}>Kembalikan</button> : null}
								</div>
							</div>
						</>
					)}
					{letak(it)}
				</div>
				{terbuka ? mover(it) : null}
			</div>
		);
	};

	const folder = (fo: (typeof folders)[number]) => {
		const els = fo.isi.filter((x) => x.jenis === 'elemen'), elIds = new Set(els.map((x) => x.id));
		const awal = (x: Isi) => x.tampil[0]?.[0] ?? 0;
		const anakDari = (id: string) => els.filter((x) => x.induk === id).sort((a, b) => awal(a) - awal(b));
		const milik = (id: string | undefined) => fo.isi.filter((x) => x.jenis !== 'elemen' && (id ? x.induk === id : !x.induk || !elIds.has(x.induk)) && cocok(x)).sort((a, b) => awal(a) - awal(b));
		const jumlah = (id: string): number => milik(id).length + anakDari(id).reduce((s, c) => s + (menyaring && !jumlah(c.id) ? 0 : 1 + jumlah(c.id)), 0);
		const atas = els.filter((x) => !x.induk || !elIds.has(x.induk)).sort((a, b) => awal(a) - awal(b));
		const kelompok = (el: Isi, indukNama?: string): React.ReactNode => {
			const n = jumlah(el.id), anak = anakDari(el.id), gerak = buka === kunciDari(el), bukaK = bukaGrup[el.id] ?? menyaring;
			if (menyaring && !n && !cocok(el)) return null;
			const nm = indukNama && el.label.startsWith(indukNama + ' · ') ? el.label.slice(indukNama.length + 3) : el.label;
			return (
				<div key={kunciDari(el)} className={'kelompok' + (indukNama ? ' anak' : '') + (diKini(el) ? ' kini' : '') + (gerak ? ' pilih' : '')}>
					<button type="button" className="kjudul" aria-expanded={gerak} title={'Geser / skala ' + (anak.length ? 'seluruh grup' : 'elemen ini')}
						onClick={() => { setBuka(gerak ? null : kunciDari(el)); if (!gerak) ke(el); }}>
						<i className={anak.length ? 'jg' : 'je'}>{anak.length ? 'Grup' : 'Elemen'}</i><b>{nm}</b>
					</button>
					{n ? (
						<button type="button" className="kbuka" aria-expanded={bukaK} onClick={() => setBukaGrup((g) => ({...g, [el.id]: !bukaK}))}>
							{bukaK ? '▾ Tutup isi' : '▸ Buka isi'} <small>{n}</small>
						</button>
					) : null}
					{gerak ? <>{mover(el)}{letak(el)}</> : null}
					{bukaK && n ? <div className="kisi">{milik(el.id).map(baris)}{anak.map((c) => kelompok(c, el.label))}</div> : null}
				</div>
			);
		};
		const lain = milik(undefined), kLain = 'lain:' + fo.nama, bukaLain = bukaGrup[kLain] ?? menyaring;
		const grup = atas.map((e) => kelompok(e)).filter(Boolean);
		if (menyaring && !grup.length && !lain.length) return null;
		const diSini = frame >= fo.a && frame <= fo.b;
		return (
			<details key={fo.nama} className={'isifolder' + (diSini ? ' kini' : '')} open={bukaFolder[fo.nama] ?? (diSini || menyaring)}
				onToggle={(e) => { const o = e.currentTarget.open; if (o !== (bukaFolder[fo.nama] ?? (diSini || menyaring))) setBukaFolder((b) => ({...b, [fo.nama]: o})); }}>
				<summary>{fo.nama} <small>({grup.length + (lain.length ? 1 : 0)} kelompok · {(fo.a / fps).toFixed(1)}–{(fo.b / fps).toFixed(1)} dtk)</small></summary>
				{grup}
				{lain.length ? (
					<div className="kelompok">
						<div className="kjudul"><i>Lainnya</i><b>Di luar elemen</b></div>
						<button type="button" className="kbuka" aria-expanded={bukaLain} onClick={() => setBukaGrup((g) => ({...g, [kLain]: !bukaLain}))}>
							{bukaLain ? '▾ Tutup isi' : '▸ Buka isi'} <small>{lain.length}</small>
						</button>
						{bukaLain ? <div className="kisi">{lain.map(baris)}</div> : null}
					</div>
				) : null}
			</details>
		);
	};

	const lirik = project.lirik ?? [];
	/** Baris lirik sebagai item: editnya tersimpan di kunci yang sama dengan yang dipakai adegan. */
	const itemLirik = (i: number): Item => ({id: `lirik/${i}`, jenis: 'teks', label: `Baris ${i + 1}`, asli: lirik[i].teks, pemilik: '', induk: '~daftar'});
	const lirikTampil = filter === 'semua' || filter === 'lirik' ? lirik.map((b, i) => ({b, i, t: project.isi?.[`lirik/${i}`]?.teks ?? b.teks})).filter((x) => !q || x.t.toLowerCase().includes(q)) : [];
	const jalan = job?.state === 'jalan';
	const isiFolder = folders.map(folder).filter(Boolean);
	return (
		<div className="isi isi-otomatis">
			<div className="sect">
				<h3>Isi video</h3>
				<div className="isi-tools">
					<input className="isi-search" type="search" placeholder="Cari teks, lirik, atau nama foto…" value={cari} onChange={(e) => setCari(e.target.value)} />
					<select className="isi-filter" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Filter jenis isi">
						<option value="semua">Semua</option><option value="teks">Teks</option><option value="lirik">Lirik</option><option value="foto">Foto</option>
					</select>
				</div>
				<div className="isi-daftar">
					{jalan ? <span>Mendata isi seluruh video… {Math.round((job.progress ?? 0) * 100)}%</span>
						: job?.state === 'gagal' ? <span className="gagal">Gagal mendata: {job.error}</span>
						: daftar ? <span>Daftar isi dibuat {new Date(daftar.dibuat).toLocaleString('id-ID', {dateStyle: 'short', timeStyle: 'short'})}</span>
						: <span>Belum ada daftar isi seluruh video.</span>}
					<button type="button" disabled={jalan} onClick={() => void mulai(slug)} title="Render kecil seluruh video untuk mencatat semua teks, lirik, foto, dan elemen (beberapa menit)">{daftar ? 'Perbarui' : 'Buat daftar'}</button>
				</div>
				{isiFolder}
				{lirikTampil.length ? (
					<details className="isifolder" open={menyaring}>
						<summary>Lirik lagu <small>({lirik.length} baris, berlaku di semua tempat)</small></summary>
						{lirikTampil.map(({b, i, t}) => {
							const it = itemLirik(i), k = kunciDari(it), terbuka = buka === k, lihat = () => seek(Math.min(b.waktu[b.waktu.length - 1] + 20, b.akhir));
							return (
								<div key={i}>
									<div className={'isirow' + (terbuka ? ' pilih' : '')} title="Klik untuk menggeser, memutar, atau mengubah ukuran lirik ini"
										onClick={(ev) => { if ((ev.target as HTMLElement).closest('input, button, textarea')) return; setBuka(terbuka ? null : k); if (!terbuka) lihat(); }}>
										<KolomTeks id={'lirik-' + i} label={<><i className="jl">Lirik</i>Baris {i + 1} · {(b.waktu[0] / fps).toFixed(1)} dtk</>} nilai={t} simpan={(v) => edit(it, (x) => ({...x, teks: v}))} />
										<div className="letak"><button type="button" aria-expanded={terbuka} onClick={() => { setBuka(terbuka ? null : k); if (!terbuka) lihat(); }}>{terbuka ? '▾ Tutup' : '▸ Geser / skala'}</button></div>
									</div>
									{terbuka ? mover(it) : null}
								</div>
							);
						})}
					</details>
				) : null}
				{!isiFolder.length && !lirikTampil.length ? <p className="isi-empty">{menyaring ? 'Tidak ada yang cocok.' : jalan ? 'Daftar sedang dibuat…' : 'Belum ada isi. Item muncul dari komponen Teks, Gambar, dan Elemen (import dari @motionstudio/adegan).'}</p> : null}
			</div>
			<p className="note">Setiap folder berisi kelompok elemen. Klik nama kelompok untuk menggeser / memutar / menskalakannya; tombol di bawahnya membuka teks, lirik, dan fotonya. Klik sebuah isian untuk mengatur posisinya sendiri dan melihatnya di preview; klik waktunya untuk melompat ke saat itu. Setiap baris di Lirik lagu punya tombol Geser / skala. Setiap tempat punya isiannya sendiri. Kalau kode adegan berubah, tekan Perbarui.</p>
		</div>
	);
}
