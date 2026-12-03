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
	pakai: string[]; // file kode yang menerima props isi (cerita, lirik, ganti)
	folder: Folder[];
	teks: {kunci: string; nama: string; asli: string; di: Di}[];
	lirik: {asli: string; di: Di}[];
	foto: {file: string; di: Di}[];
};

const cache = new Map<string, Promise<IsiFile | null>>();
const muat = (slug: string) => {
	if (!cache.has(slug)) cache.set(slug, fetch(mediaBase(slug) + 'kode/isi.json').then((r) => (r.ok ? r.json() : null), () => null));
	return cache.get(slug)!;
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
 * di playhead terbuka sendiri, isi yang sedang tampil disorot dan digulir ke pandangan. Isi berlaku untuk semua layer
 * kode film ini (file di isi.pakai), jadi isi yang sama (mis. Jam) tampil sama di setiap folder. Hal lain lewat terminal.
 */
export function IsiAdegan({l, slug, project, frame, update, seek}: {l: Layer; slug: string | null; project: Project; frame: number; update: (m: (p: Project) => void) => void; seek: (f: number) => void}) {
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
	if (!slug || !isi || !isi.pakai.includes(l.src ?? '')) return null;

	const p = (l.props ?? {}) as {cerita?: Record<string, string>; lirik?: string[]; ganti?: Record<string, string>};
	const cerita = p.cerita ?? {}, ganti = p.ganti ?? {};
	const lirik = p.lirik?.length ? p.lirik : isi.lirik.map((x) => x.asli);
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
			...isi.teks.filter((t) => t.di[n]).map((t) => ({f: t.di[n].tampil[0][0], d: t.di[n], el: (
				<>
					<label htmlFor={`isi-${fi}-${t.kunci}`}><i>Teks</i>{t.nama}</label>
					<input id={`isi-${fi}-${t.kunci}`} type="text" defaultValue={cerita[t.kunci] ?? t.asli} key={cerita[t.kunci] ?? t.asli} onKeyDown={ketik}
						onBlur={(e) => { const v = e.target.value; if (v !== (cerita[t.kunci] ?? t.asli)) tulis((q) => { q.cerita = {...(q.cerita as object), [t.kunci]: v}; }); }} />
				</>
			), k: 't' + t.kunci, cls: ''})),
			...isi.lirik.map((t, i) => ({t, i})).filter(({t}) => t.di[n]).map(({t, i}) => ({f: t.di[n].tampil[0][0], d: t.di[n], el: (
				<>
					<label htmlFor={`isi-${fi}-l${i}`}><i>Lirik</i>Baris {i + 1}</label>
					<input id={`isi-${fi}-l${i}`} type="text" defaultValue={lirik[i] ?? ''} key={lirik[i] ?? ''} onKeyDown={ketik}
						onBlur={(e) => { const v = e.target.value; if (v !== lirik[i]) tulis((q) => { const a = [...lirik]; a[i] = v; q.lirik = a; }); }} />
				</>
			), k: 'l' + i, cls: ''})),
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
			<p className="note">Folder Dunia di playhead terbuka sendiri, dan isi yang sedang tampil disorot. Isi yang sama (misalnya Jam) berlaku untuk semua Dunia. Klik letaknya untuk melompat ke saat isi itu tampil. Hal lain (warna, gerakan, tata letak) diubah lewat terminal.</p>
		</div>
	);
}
