import {useEffect, useState} from 'react';
import {mediaBase, uploadMedia} from '../model/files';
import type {Layer, Project} from '../model/project';

/** kode/isi.json di folder proyek: isi film yang bisa diganti dari editor, dengan letak dan waktunya (dibuat alat pindai). */
type Letak = {elemen: string; adegan: string; f: number};
export type IsiFile = {
	pakai: string[]; // file kode yang menerima props isi (cerita, lirik, ganti)
	teks: {kunci: string; nama: string; asli: string; letak: Letak[]}[];
	lirik: {asli: string; letak: Letak[]}[];
	foto: {file: string; letak: Letak[]}[];
};

const cache = new Map<string, Promise<IsiFile | null>>();
const muat = (slug: string) => {
	if (!cache.has(slug)) cache.set(slug, fetch(mediaBase(slug) + 'kode/isi.json').then((r) => (r.ok ? r.json() : null), () => null));
	return cache.get(slug)!;
};

/** Letak di film: chip "elemen · detik", klik = lompat ke saat itu. */
function Letaknya({letak, fps, seek}: {letak: Letak[]; fps: number; seek: (f: number) => void}) {
	return (
		<div className="letak">
			{letak.map((t, i) => (
				<button key={i} title={`${t.adegan} · frame ${t.f}. Klik untuk melihatnya`} onClick={() => seek(t.f)}>
					{t.elemen} · {(t.f / fps).toFixed(1)} dtk
				</button>
			))}
		</div>
	);
}

/**
 * Isi Adegan: teks, lirik, dan foto film yang bisa diganti langsung. Berlaku untuk semua layer kode film ini
 * (file di isi.pakai), jadi isi yang sama tampil sama di setiap adegan. Hal lain diubah lewat kode (terminal).
 */
export function IsiAdegan({l, slug, project, update, seek}: {l: Layer; slug: string | null; project: Project; update: (m: (p: Project) => void) => void; seek: (f: number) => void}) {
	const [isi, setIsi] = useState<IsiFile | null>(null);
	const [sibuk, setSibuk] = useState<string | null>(null);
	useEffect(() => { if (slug) muat(slug).then(setIsi); }, [slug]);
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
	return (
		<div className="isi">
			<div className="sect"><h3>Teks</h3>
				{isi.teks.map((t) => (
					<div key={t.kunci} className="isirow">
						<label htmlFor={'isi-' + t.kunci}>{t.nama}</label>
						<input id={'isi-' + t.kunci} type="text" defaultValue={cerita[t.kunci] ?? t.asli} key={cerita[t.kunci] ?? t.asli} onKeyDown={ketik}
							onBlur={(e) => { const v = e.target.value; if (v !== (cerita[t.kunci] ?? t.asli)) tulis((q) => { q.cerita = {...(q.cerita as object), [t.kunci]: v}; }); }} />
						<Letaknya letak={t.letak} fps={fps} seek={seek} />
					</div>
				))}
			</div>
			<div className="sect"><h3>Lirik</h3>
				{isi.lirik.map((t, i) => (
					<div key={i} className="isirow">
						<label htmlFor={'isi-l' + i}>Baris {i + 1}</label>
						<input id={'isi-l' + i} type="text" defaultValue={lirik[i] ?? ''} key={lirik[i] ?? ''} onKeyDown={ketik}
							onBlur={(e) => { const v = e.target.value; if (v !== lirik[i]) tulis((q) => { const a = [...lirik]; a[i] = v; q.lirik = a; }); }} />
						<Letaknya letak={t.letak} fps={fps} seek={seek} />
					</div>
				))}
			</div>
			<div className="sect"><h3>Foto</h3>
				{isi.foto.map((t) => (
					<div key={t.file} className="isirow foto">
						<img src={mediaBase(slug) + (ganti[t.file] ?? t.file)} alt={'Foto ' + t.file} />
						<div>
							<b>{(ganti[t.file] ?? t.file).split('/').pop()}</b>{ganti[t.file] ? <small> (pengganti {t.file.split('/').pop()})</small> : null}
							<div className="fotobtn">
								<label className="btnlike">{sibuk === t.file ? 'Menyalin…' : 'Ganti foto…'}
									<input type="file" accept="image/*" hidden disabled={!!sibuk} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) ganti1(t.file, f); }} />
								</label>
								{ganti[t.file] ? <button onClick={() => tulis((q) => { const g = {...(q.ganti as Record<string, string>)}; delete g[t.file]; q.ganti = g; })}>Kembalikan</button> : null}
							</div>
							<Letaknya letak={t.letak} fps={fps} seek={seek} />
						</div>
					</div>
				))}
			</div>
			<p className="note">Isi ini berlaku untuk semua adegan film. Klik letaknya untuk melompat ke saat isi itu tampil. Hal lain (warna, gerakan, tata letak) diubah lewat terminal.</p>
		</div>
	);
}
