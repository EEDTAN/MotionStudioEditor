import {useEffect, useMemo, useRef, useState} from 'react';
import {useDaftarItem, type Item} from '../adegan';
import {mediaBase, uploadMedia} from '../model/files';
import type {ItemEdit, Project} from '../model/project';
import {NumField} from './CurvePanel';
import {adaIsiLama} from './IsiAdegan';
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
const JENIS: Record<Item['jenis'], [string, string]> = {teks: ['Teks', 'jt'], foto: ['Foto', 'jf'], elemen: ['Elemen', 'je']};

/**
 * Panel Isi Adegan otomatis: semua Teks, Gambar, dan Elemen (pustaka @motionstudio/adegan) yang tampil di preview pada
 * playhead sekarang. Klik satu item = pengaturannya terbuka di bawahnya (klik lagi = menutup); hanya item itu yang bergerak.
 * Edit disimpan di project.isi. Proyek lama (kode/isi.json) memakai panel lama untuk bagian yang belum dipindah; panel ini hanya muncul kalau ada item pustaka.
 */
export function IsiOtomatis({slug, project, update}: {slug: string | null; project: Project; update: (m: (p: Project) => void, undoable?: boolean) => void}) {
	const items = useDaftarItem();
	const [lama, setLama] = useState<boolean | null>(null);
	const [cari, setCari] = useState('');
	const [buka, setBuka] = useState<string | null>(null);
	const [sibuk, setSibuk] = useState<string | null>(null);
	const dot = useRef<HTMLDivElement>(null);
	useEffect(() => { if (slug) adaIsiLama(slug).then(setLama); }, [slug]);
	// garis hijau di preview pada item yang terbuka
	useEffect(() => {
		if (!buka) return;
		const els = [...document.querySelectorAll<HTMLElement>('[data-ms-item]')].filter((e) => e.dataset.msItem === buka);
		els.forEach((e) => e.setAttribute('data-ms-pilih', ''));
		return () => els.forEach((e) => e.removeAttribute('data-ms-pilih'));
	}, [buka, items]);
	const tampil = useMemo(() => {
		const q = cari.trim().toLowerCase();
		const unik = new Map<string, Item>();
		for (const it of items) if (!unik.has(it.id)) unik.set(it.id, it);
		return [...unik.values()].filter((it) => !q || `${it.label} ${it.asli} ${project.isi?.[it.id]?.teks ?? ''}`.toLowerCase().includes(q));
	}, [items, cari, project.isi]);
	if (!slug || (lama !== false && !items.length && !project.lirik?.length)) return null;

	const edit = (it: Item, m: (e: ItemEdit) => ItemEdit, undoable = true) => update((p) => {
		const isi = {...(p.isi ?? {})}, e = bersih(m({...isi[it.id]}), it.asli);
		if (Object.keys(e).length) isi[it.id] = e; else delete isi[it.id];
		if (Object.keys(isi).length) p.isi = isi; else delete p.isi;
	}, undoable);
	const ganti = async (it: Item, f: File) => {
		setSibuk(it.id);
		try { const {src} = await uploadMedia(slug, f); edit(it, (e) => ({...e, src})); } finally { setSibuk(null); }
	};
	const ketik = (e: React.KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Enter') e.currentTarget.blur(); };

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
			<div className="kgerak isi-item-gerak" key={it.id + ':gerak'}>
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
					{Object.keys(e).length ? <button type="button" onClick={() => edit(it, () => ({}))}>Kembalikan ke aslinya</button> : null}
				</div>
			</div>
		);
	};

	const baris = (it: Item) => {
		const e = project.isi?.[it.id], [nama, cls] = JENIS[it.jenis], id = 'ioto-' + it.id;
		const terbuka = buka === it.id;
		return (
			<div key={it.id}>
				<div data-isi-key={it.id} className={'isirow' + (it.jenis === 'foto' ? ' foto' : '') + (terbuka ? ' pilih' : '')}
					onClick={(ev) => { if (!(ev.target as HTMLElement).closest('input, button, a, select, textarea, label.btnlike')) setBuka(terbuka ? null : it.id); }}>
					{it.jenis === 'teks' && (
						<>
							<label htmlFor={id}><i className={cls}>{nama}</i>{it.label}</label>
							<input id={id} type="text" defaultValue={e?.teks ?? it.asli} key={e?.teks ?? it.asli} onKeyDown={ketik}
								onBlur={(ev) => { const t = ev.target.value; if (t !== (e?.teks ?? it.asli)) edit(it, (x) => ({...x, teks: t})); }} />
						</>
					)}
					{it.jenis === 'foto' && (
						<>
							<img src={mediaBase(slug) + (e?.src ?? it.asli)} alt={it.label} />
							<div>
								<i className={cls}>{nama}</i><b>{it.label}</b>{e?.src ? <small> (pengganti)</small> : null}
								<div className="fotobtn">
									<label className="btnlike">{sibuk === it.id ? 'Menyalin…' : 'Ganti foto…'}
										<input type="file" accept="image/*" hidden disabled={sibuk === it.id} onChange={(ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) void ganti(it, f); }} />
									</label>
									{e?.src ? <button type="button" onClick={() => edit(it, (x) => ({...x, src: undefined}))}>Kembalikan</button> : null}
								</div>
							</div>
						</>
					)}
					{it.jenis === 'elemen' && <div><i className={cls}>{nama}</i><b>{it.label}</b></div>}
				</div>
				{terbuka ? mover(it) : null}
			</div>
		);
	};

	const lirik = project.lirik ?? [];
	const ketikLirik = (i: number, t: string) => update((p) => {
		const isi = {...(p.isi ?? {})}, k = `lirik/${i}`;
		if (t === lirik[i].teks) delete isi[k]; else isi[k] = {...isi[k], teks: t};
		if (Object.keys(isi).length) p.isi = isi; else delete p.isi;
	});
	const q = cari.trim().toLowerCase();
	return (
		<div className="isi-otomatis">
			<div className="sublab">Isi adegan (otomatis)</div>
			{tampil.length || cari ? <input type="search" className="isi-cari" placeholder="Cari teks, foto, atau elemen…" value={cari} onChange={(e) => setCari(e.target.value)} /> : null}
			{lirik.length ? (
				<>
					<div className="sublab">Lirik ({lirik.length} baris)</div>
					{lirik.map((b, i) => {
						const t = project.isi?.[`lirik/${i}`]?.teks ?? b.teks;
						if (q && !t.toLowerCase().includes(q)) return null;
						return (
							<div key={i} className="isirow">
								<label htmlFor={'lirik-' + i}><i className="jl">Lirik</i>{i + 1} · f{b.waktu[0]}</label>
								<input id={'lirik-' + i} type="text" defaultValue={t} key={t} onKeyDown={ketik} onBlur={(ev) => { if (ev.target.value !== t) ketikLirik(i, ev.target.value); }} />
							</div>
						);
					})}
				</>
			) : null}
			{tampil.length ? tampil.map(baris) : <p className="note">{cari ? 'Tidak ada yang cocok.' : 'Belum ada item di frame ini. Item muncul otomatis dari komponen Teks, Gambar, dan Elemen (import dari @motionstudio/adegan) yang sedang tampil. Geser playhead ke bagian yang menampilkannya.'}</p>}
		</div>
	);
}
