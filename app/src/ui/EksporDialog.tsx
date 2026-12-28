import {useEffect, useState} from 'react';
import {openExportFolder, type RenderJob} from '../model/files';
import type {Project} from '../model/project';

export type Ekspor = {
	jenis: 'video' | 'gambar' | 'audio';
	codec: 'h264' | 'h265' | 'vp9' | 'prores' | 'gif';
	nama: string;
	dari: number;
	sampai: number;
	kualitas: 'crf' | 'bitrate';
	crf: number | null;
	bitrate: string;
	skala: number;
	bisu: boolean;
	proRes: 'proxy' | 'light' | 'standard' | 'hq' | '4444' | '4444-xq';
	tiapN: number;
	loop: number | null;
	frameDiam: number;
	formatDiam: 'png' | 'jpeg';
	formatAudio: 'mp3' | 'wav' | 'aac';
	bersamaan: number | string | null;
	formatFrame: 'jpeg' | 'png';
	jpegKualitas: number;
	pixel: string;
	fps: number | null;
	/** Tahap tambahan: gradasi dihaluskan (gradfun) sesudah render. */
	halus: boolean;
	/** Batas jumlah sampel Motion Blur. null = sesuai layer. */
	sampelMaks: number | null;
	/** Video disusun kartu grafis NVIDIA (NVENC); hanya dengan bitrate. */
	gpu: boolean;
	kecepatan: 'lambat' | 'sedang' | 'cepat';
	bitrateSuara: string;
	/** Detik menunggu satu frame siap. */
	batasTunggu: number;
	/** Kanvas Fisheye / Motion Blur digambar CPU. */
	kanvasCpu: boolean;
};

const CODEC: [Ekspor['codec'], string, string][] = [
	['h264', 'MP4 · H.264 (paling kompatibel · disarankan)', 'mp4'],
	['h265', 'MP4 · H.265 (ukuran lebih kecil)', 'mp4'],
	['vp9', 'WebM · VP9 (untuk web)', 'webm'],
	['prores', 'MOV · ProRes (untuk editing lanjutan)', 'mov'],
	['gif', 'GIF (animasi tanpa suara)', 'gif'],
];
const CRF_BAWAAN: Partial<Record<Ekspor['codec'], [number, number, number]>> = {h264: [18, 1, 51], h265: [23, 0, 51], vp9: [28, 0, 63]};
const PIXEL: [string, string][] = [
	['yuv420p', 'YUV 4:2:0 · 8-bit (standar, paling kompatibel)'],
	['yuv422p', 'YUV 4:2:2 · 8-bit (detail warna lebih baik)'],
	['yuv444p', 'YUV 4:4:4 · 8-bit (warna penuh, file lebih besar)'],
	['yuv420p10le', 'YUV 4:2:0 · 10-bit'],
	['yuv422p10le', 'YUV 4:2:2 · 10-bit'],
	['yuv444p10le', 'YUV 4:4:4 · 10-bit'],
	['yuva420p', 'YUVA 4:2:0 · dengan transparansi'],
	['yuva444p10le', 'YUVA 4:4:4 · 10-bit dengan transparansi'],
];
// Resolusi pilihan = sisi terpendek video (1080p untuk 1080×1920 dan 1920×1080 sama-sama 1080)
const SISI: [number, string][] = [[480, '480p (ringan)'], [720, '720p'], [1080, '1080p (Full HD)'], [1440, '1440p (2K)'], [2160, '2160p (4K)']];
const EXT = {png: 'png', jpeg: 'jpg', mp3: 'mp3', wav: 'wav', aac: 'aac'} as const;
const FRAME_MAX = Number.MAX_SAFE_INTEGER - 1;
type Bagian = 'umum' | 'gambar' | 'suara' | 'gif' | 'lanjutan';

const kunci = (slug: string) => 'ekspor:' + slug;
const bawaan = (p: Project, slug: string): Ekspor => ({
	jenis: 'video', codec: 'h264', nama: slug, dari: 0, sampai: p.duration - 1, kualitas: 'crf', crf: null, bitrate: '8M', skala: 1, bisu: false,
	proRes: 'hq', tiapN: 1, loop: null, frameDiam: 0, formatDiam: 'png', formatAudio: 'mp3', bersamaan: null, formatFrame: 'jpeg', jpegKualitas: 90, pixel: 'yuv420p', fps: null, halus: false, sampelMaks: null, gpu: false, kecepatan: 'sedang', bitrateSuara: '', batasTunggu: 120, kanvasCpu: false,
});

/** Tanda ? kecil: penjelasan muncul sebagai bubble saat disentuh mouse atau difokus keyboard. */
const Tanya = ({t}: {t: string}) => <span className="tanya" tabIndex={0} role="img" aria-label={t} data-tip={t}>?</span>;

/** Jendela Ekspor seperti Render di Remotion Studio. */
export function EksporDialog({project, slug, frame, onClose, onStart}: {project: Project; slug: string; frame: number; onClose: () => void; onStart: (o: Ekspor) => void}) {
	const [o, setO] = useState<Ekspor>(() => {
		const b = bawaan(project, slug);
		try {
			const s = {...b, ...JSON.parse(localStorage.getItem(kunci(slug)) ?? '{}')};
			const dari = Number.isSafeInteger(s.dari) && s.dari >= 0 ? s.dari : b.dari;
			const sampai = Number.isSafeInteger(s.sampai) && s.sampai >= 0 ? s.sampai : b.sampai;
			const frameDiam = Number.isSafeInteger(s.frameDiam) && s.frameDiam >= 0 ? s.frameDiam : b.frameDiam;
			return {...s, dari, sampai: Math.max(dari, sampai), frameDiam};
		} catch { return b; }
	});
	const [bag, setBag] = useState<Bagian>('umum');
	// Draft menjaga kolom tetap kosong saat angka lama dihapus sebelum angka baru diketik.
	const [draftAngka, setDraftAngka] = useState<Record<string, string>>({});
	useEffect(() => {
		const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
		window.addEventListener('keydown', k);
		return () => window.removeEventListener('keydown', k);
	}, [onClose]);
	const set = (x: Partial<Ekspor>) => setO((v) => ({...v, ...x}));
	const akhir = project.duration - 1, fps = project.fps;
	const video = o.jenis === 'video', gif = video && o.codec === 'gif', h26 = video && (o.codec === 'h264' || o.codec === 'h265');
	const ext = o.jenis === 'gambar' ? EXT[o.formatDiam] : o.jenis === 'audio' ? EXT[o.formatAudio] : CODEC.find((c) => c[0] === o.codec)![2];
	const crf = CRF_BAWAAN[o.codec];

	const angka = (id: string, label: string, v: number | null, ubah: (n: number | null) => void, min: number, max: number, opsi?: {kosong?: string; bolehKosong?: boolean; desimal?: boolean; ket?: string}) => {
		const nilai = Object.prototype.hasOwnProperty.call(draftAngka, id) ? draftAngka[id] : (v ?? '');
		return (
			<div className="rowp"><label htmlFor={id}>{label}{opsi?.ket && <Tanya t={opsi.ket} />}</label>
				<input id={id} type="number" min={min} max={max} step={opsi?.desimal ? 'any' : 1} value={nilai} placeholder={opsi?.kosong}
					onChange={(e) => {
						const t = e.currentTarget.value;
						setDraftAngka((d) => ({...d, [id]: t}));
						if (t === '') {
							if (opsi?.kosong || opsi?.bolehKosong) ubah(null);
							return;
						}
						const n = Number(t);
						if (!Number.isFinite(n)) return;
						const angkaBaru = opsi?.desimal ? n : Math.round(n);
						ubah(Math.max(min, Math.min(max, angkaBaru)));
					}}
					onBlur={() => {
						const t = draftAngka[id];
						setDraftAngka((d) => { const n = {...d}; delete n[id]; return n; });
						if (t === '' && (opsi?.kosong || opsi?.bolehKosong)) ubah(null);
					}} />
			</div>
		);
	};
	const pilih = <T extends string>(id: string, label: string, v: T, opts: [T, string][], ubah: (x: T) => void, ket?: string) => (
		<div className="rowp"><label htmlFor={id}>{label}{ket && <Tanya t={ket} />}</label>
			<select id={id} value={v} onChange={(e) => ubah(e.target.value as T)}>{opts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
		</div>
	);
	const saklar = (id: string, label: string, v: boolean, ubah: (b: boolean) => void, ket?: string) => (
		<label className="rowc" htmlFor={id}><input id={id} type="checkbox" checked={v} onChange={(e) => ubah(e.target.checked)} /><span>{label}{ket && <Tanya t={ket} />}</span></label>
	);
	const detik = (f: number) => (f / fps).toFixed(2) + ' dtk';

	const sisi = Math.min(project.width, project.height), sisiNow = Math.round(sisi * o.skala);
	const bitrateSuara = pilih('ek-bs', 'Bitrate suara', o.bitrateSuara, [['', 'Bawaan (320 kbps)'], ['128k', '128 kbps (file kecil)'], ['192k', '192 kbps'], ['256k', '256 kbps']], (bitrateSuara) => set({bitrateSuara}));

	const isi: Record<Bagian, React.ReactNode> = {
		umum: (
			<>
				{video && pilih('ek-codec', 'Format video', o.codec, CODEC.map(([k, n]) => [k, n]), (codec) => set({codec, crf: null}), 'H.264 paling aman untuk HP, browser, dan media sosial.')}
				{o.jenis === 'gambar' && pilih('ek-fd', 'Format gambar', o.formatDiam, [['png', 'PNG (kualitas penuh, dukung transparansi)'], ['jpeg', 'JPEG (ukuran lebih kecil)']], (formatDiam) => set({formatDiam}), 'PNG untuk gambar transparan; JPEG untuk foto biasa.')}
				{o.jenis === 'audio' && pilih('ek-fa', 'Format audio', o.formatAudio, [['mp3', 'MP3 (kompatibel dan ukuran kecil)'], ['wav', 'WAV (tanpa kompresi, file besar)'], ['aac', 'AAC (kompresi efisien)']], (formatAudio) => set({formatAudio}), 'MP3 adalah pilihan paling praktis untuk penggunaan umum.')}
				<div className="rowp"><label htmlFor="ek-nama">Nama file<Tanya t="Nama hasil ekspor. Ekstensi ditambahkan otomatis." /></label>
					<div className="ekname"><input id="ek-nama" type="text" value={o.nama} onChange={(e) => set({nama: e.target.value})} /><span>.{ext}</span></div>
				</div>
				{o.jenis !== 'audio' && (
					<div className="rowp"><label htmlFor="ek-res">Resolusi<Tanya t={'Hasil: ' + Math.round(project.width * o.skala) + ' × ' + Math.round(project.height * o.skala) + ' px. Angka bebas ada di tab Gambar (Skala).'} /></label>
						<select id="ek-res" value={SISI.some(([t]) => t === sisiNow) ? String(sisiNow) : 'kustom'} onChange={(e) => { if (e.target.value !== 'kustom') set({skala: Number(e.target.value) / sisi}); }}>
							{SISI.map(([t, n]) => <option key={t} value={t}>{n}{t === sisi ? ' · ukuran proyek' : ''}</option>)}
							{!SISI.some(([t]) => t === sisiNow) && <option value="kustom">Kustom (skala {Math.round(o.skala * 100) / 100}×)</option>}
						</select>
					</div>
				)}
				{o.jenis === 'gambar' ? (
					<>
						{angka('ek-fdiam', 'Frame gambar', o.frameDiam, (n) => set({frameDiam: n ?? 0}), 0, FRAME_MAX, {ket: 'Posisi frame yang diambil · ' + detik(o.frameDiam)})}
						<div className="ekbtn"><button type="button" onClick={() => set({frameDiam: frame})}>Pakai posisi playhead ({frame})</button></div>
						<p className="note">Nomor frame boleh melewati durasi proyek. Layer yang mencapai ujung proyek akan tetap tampil pada bagian tambahan.</p>
					</>
				) : (
					<>
						{angka('ek-dari', 'Dari frame', o.dari, (n) => set({dari: n ?? 0}), 0, FRAME_MAX, {ket: 'Frame awal (dimulai dari 0) · ' + detik(o.dari)})}
						{angka('ek-sampai', 'Sampai frame', o.sampai, (n) => set({sampai: n ?? akhir}), 0, FRAME_MAX, {ket: 'Frame akhir (termasuk) · ' + detik(o.sampai)})}
						<div className="ekbtn">
							<button type="button" onClick={() => set({dari: 0, sampai: akhir})}>Seluruh video proyek</button>
							<button type="button" onClick={() => set({dari: frame, sampai: Math.max(frame, o.sampai)})}>Playhead jadi awal</button>
							<button type="button" onClick={() => set({sampai: Math.max(frame, o.dari)})}>Playhead jadi akhir</button>
						</div>
						{o.sampai > akhir && <p className="note">Ekspor diperpanjang sampai frame {o.sampai}. Layer yang mencapai akhir proyek akan tetap tampil; file proyek asli tidak diubah.</p>}
					</>
				)}
				{video && !gif && angka('ek-fps', 'FPS hasil', o.fps, (n) => set({fps: n}), 1, 240, {kosong: 'Ikuti proyek (' + fps + ' fps)', ket: o.fps && o.fps !== fps ? 'FPS keluaran berbeda dari proyek (' + fps + ' fps). Durasi tetap.' : 'Kosong = gunakan FPS proyek; umumnya biarkan kosong.'})}
			</>
		),
		gambar: (
			<>
				{angka('ek-skala', 'Skala resolusi', o.skala, (n) => set({skala: n ?? 1}), 0.1, 4, {desimal: true, ket: Math.round(project.width * o.skala) + ' × ' + Math.round(project.height * o.skala) + ' px. 1 = ukuran asli; 0,5 = setengah.'})}
				{(o.jenis === 'gambar' ? o.formatDiam === 'jpeg' : o.formatFrame === 'jpeg') && angka('ek-jq', 'Kualitas JPEG', o.jpegKualitas, (n) => set({jpegKualitas: n ?? 80}), 0, 100, {ket: '85–90 biasanya seimbang; 100 membuat file lebih besar.'})}
				{video && crf && (
					<>
						{pilih('ek-kual', 'Atur kualitas dengan', o.kualitas, [['crf', 'CRF (utamakan kualitas)'], ['bitrate', 'Bitrate (atur laju data)']], (kualitas) => set({kualitas, ...(kualitas === 'crf' ? {gpu: false} : {})}), 'CRF lebih praktis; Bitrate dipakai jika laju data/ukuran perlu diperkirakan.')}
						{o.kualitas === 'crf'
							? angka('ek-crf', 'Nilai CRF', o.crf, (crf) => set({crf}), crf[1], crf[2], {kosong: 'Bawaan codec (' + crf[0] + ')', ket: 'Semakin kecil = kualitas lebih tinggi dan file lebih besar. H.264: 18–23 umumnya bagus.'})
							: <div className="rowp"><label htmlFor="ek-br">Bitrate<Tanya t="Contoh 8M atau 5000K. Nilai lebih tinggi biasanya menjaga detail lebih baik." /></label><input id="ek-br" type="text" value={o.bitrate} onChange={(e) => set({bitrate: e.target.value.trim()})} /></div>}
					</>
				)}
				{video && o.codec === 'prores' && pilih('ek-pr', 'Profil ProRes', o.proRes, [
					['proxy', 'Proxy (paling ringan, untuk pratinjau)'],
					['light', 'LT (ringan, kualitas lebih baik)'],
					['standard', 'Standard (kualitas tinggi)'],
					['hq', 'HQ (sangat tinggi · disarankan untuk master)'],
					['4444', '4444 (warna penuh dan transparansi)'],
					['4444-xq', '4444 XQ (kualitas maksimum, file sangat besar)'],
				], (proRes) => set({proRes}), 'Profil menentukan kualitas dan ukuran file ProRes.')}
				{video && !gif && pilih('ek-px', 'Format warna / pixel', o.pixel, PIXEL, (pixel) => set({pixel}), 'YUV 4:2:0 8-bit paling kompatibel. Pilih 10-bit atau 4:4:4 hanya jika alur kerja membutuhkannya.')}
				{h26 && saklar('ek-halus', 'Haluskan gradasi (tahap tambahan)', o.halus, (halus) => set({halus}), 'Mengurangi garis-garis di fade dan gradasi gelap. Render memakai frame PNG lalu video diproses sekali lagi, jadi lebih lama. Butuh ffmpeg penuh di komputer.')}
			</>
		),
		gif: <>
				{angka('ek-tiap', 'Ambil tiap N frame', o.tiapN, (n) => set({tiapN: n ?? 1}), 1, 60, {ket: 'Frame di antaranya dilewati. GIF menjadi sekitar ' + Math.round((fps / o.tiapN) * 10) / 10 + ' fps.'})}
				{saklar('ek-loopsel', 'Putar terus-menerus', o.loop === null, (b) => set({loop: b ? null : 1}), 'Aktif = loop tanpa batas. Nonaktif = atur jumlah putaran di bawah.')}
				{o.loop !== null && angka('ek-loop', 'Jumlah putaran', o.loop, (n) => set({loop: n ?? 0}), 0, 100, {ket: '0 = putar sekali tanpa mengulang.'})}
		</>,
		suara: video && !gif
			? <>{saklar('ek-bisu', 'Tanpa suara', o.bisu, (bisu) => set({bisu}), 'Aktif = video tanpa audio.')}{!o.bisu && o.codec !== 'prores' && bitrateSuara}</>
			: o.formatAudio === 'wav' ? <p className="note">WAV disimpan tanpa kompresi, jadi tidak ada bitrate.</p> : bitrateSuara,
		lanjutan: (
			<>
				{o.jenis !== 'gambar' && <div className="rowp">
					<label htmlFor="ek-ber">Render bersamaan<Tanya t="Jumlah tab browser yang merender frame secara paralel, bukan jumlah frame video." /></label>
					<input id="ek-ber" type="text" inputMode="text" value={o.bersamaan == null ? '' : String(o.bersamaan)} placeholder="Otomatis (Remotion)"
						onChange={(e) => {
							const t = e.currentTarget.value.trim();
						if (t === '') set({bersamaan: null});
						else if (/^\d+$/.test(t)) set({bersamaan: Number(t)});
						else set({bersamaan: t});
					}} />
				</div>}
				{o.jenis !== 'gambar' && <p className="note">Kosong = otomatis, mengikuti thread CPU dan RAM bebas (paling banyak 3 kalau Fisheye atau Motion Blur menyala). Boleh angka (4) atau persen (50%). Terlalu banyak malah lebih lambat.</p>}
				{angka('ek-tunggu', 'Batas tunggu per frame (detik)', o.batasTunggu, (n) => set({batasTunggu: n ?? 120}), 30, 3600, {ket: 'Render dihentikan kalau satu frame belum siap selama ini. Naikkan kalau ekspor gagal dengan pesan timeout.'})}
				{o.jenis !== 'audio' && angka('ek-sampel', 'Batas sampel Motion Blur', o.sampelMaks, (n) => set({sampelMaks: n}), 2, 16, {kosong: 'Sesuai layer', ket: 'Lebih sedikit = render lebih cepat, blur lebih kasar. Cocok untuk uji.'})}
				{video && pilih('ek-ff', 'Format gambar sementara', o.formatFrame, [['jpeg', 'JPEG (lebih cepat, tidak transparan)'], ['png', 'PNG (lebih berat, dukung transparansi)']], (formatFrame) => set({formatFrame}), 'Format frame perantara sebelum video disusun. JPEG biasanya lebih cepat untuk MP4 biasa.')}
				{h26 && pilih('ek-kec', 'Kecepatan menyusun video', o.kecepatan, [['lambat', 'Lambat (file paling kecil)'], ['sedang', 'Sedang'], ['cepat', 'Cepat (file sedikit lebih besar)']], (kecepatan) => set({kecepatan}))}
				{h26 && saklar('ek-gpu', 'Susun video dengan kartu grafis', o.gpu, (gpu) => set({gpu, ...(gpu ? {kualitas: 'bitrate'} : {})}), 'Butuh kartu grafis yang mendukung (NVIDIA). Kualitasnya diatur dengan Bitrate di tab Gambar, bukan CRF.')}
				{o.jenis !== 'audio' && saklar('ek-cpu', 'Gambar efek dengan CPU', o.kanvasCpu, (kanvasCpu) => set({kanvasCpu}), 'Lebih lambat. Motion Blur selalu memakainya supaya huruf tidak rusak; nyalakan sendiri hanya kalau huruf rusak padahal cuma Fisheye yang menyala.')}
			</>
		),
	};
	const tab = ([['umum', 'Umum'], ['gambar', 'Gambar'], ['suara', 'Suara'], ['gif', 'GIF'], ['lanjutan', 'Lanjutan']] as [Bagian, string][])
		.filter(([k]) => (k === 'gif' ? gif : k === 'suara' ? !gif && o.jenis !== 'gambar' : k === 'gambar' ? o.jenis !== 'audio' : true));
	const aktif = tab.some(([k]) => k === bag) ? bag : 'umum';
	const rentangValid = o.jenis === 'gambar'
		? Number.isSafeInteger(o.frameDiam) && o.frameDiam >= 0 && o.frameDiam <= FRAME_MAX
		: Number.isSafeInteger(o.dari) && Number.isSafeInteger(o.sampai) && o.dari >= 0 && o.dari <= o.sampai && o.sampai <= FRAME_MAX;
	const concurrencyValid = o.bersamaan === null
		? true
		: typeof o.bersamaan === 'number'
			? Number.isSafeInteger(o.bersamaan) && o.bersamaan >= 1
			: /^(?:100|[1-9]?\d)%$/.test(o.bersamaan) && Number(o.bersamaan.replace('%', '')) >= 1;
	const valid = o.nama.trim() !== '' && rentangValid && concurrencyValid && (o.kualitas !== 'bitrate' || /^\d+(\.\d+)?[KkMm]?$/.test(o.bitrate));
	const mulai = (e: React.FormEvent) => {
		e.preventDefault();
		if (!valid) return;
		const final = {...o};
		localStorage.setItem(kunci(slug), JSON.stringify(final));
		onStart(final);
	};
	return (
		<div className="dlgback" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
			<form className="dlg ekspor" role="dialog" aria-modal="true" aria-labelledby="ek-title" onSubmit={mulai}>
				<h2 id="ek-title">Ekspor</h2>
				<div className="ekjenis" role="tablist" aria-label="Jenis ekspor">
					{([['gambar', 'Gambar diam'], ['video', 'Video'], ['audio', 'Audio saja']] as const).map(([k, n]) => (
						<button type="button" role="tab" key={k} aria-selected={o.jenis === k} onClick={() => set({jenis: k})}>{n}</button>
					))}
				</div>
				<div className="ekbody">
					<nav aria-label="Bagian pengaturan">
						{tab.map(([k, n]) => <button type="button" key={k} aria-current={aktif === k} onClick={() => setBag(k)}>{n}</button>)}
					</nav>
					<div className="ekisi">{isi[aktif]}</div>
				</div>
				<div className="actions">
					<small className="ekout">ekspor\{o.nama.trim() || slug}.{ext}</small>
					<button type="button" onClick={onClose}>Batal</button>
					<button type="submit" className="btn-acc" disabled={!valid}>{o.jenis === 'gambar' ? 'Render gambar' : o.jenis === 'audio' ? 'Render audio' : 'Render video'}</button>
				</div>
			</form>
		</div>
	);
}

const waktu = (ms: number) => { const d = Math.round(ms / 1000); return d < 60 ? d + ' dtk' : Math.floor(d / 60) + ' mnt ' + (d % 60) + ' dtk'; };

/** Antrean render (pojok kiri atas), seperti daftar Renders di Remotion Studio. */
export function Antrean({daftar, atur}: {daftar: RenderJob[]; atur: (aksi: 'batal' | 'ulang' | 'hapus', id: number) => void}) {
	if (!daftar.length) return null;
	const KET = {idle: '', antre: 'Menunggu giliran', jalan: '', selesai: 'Selesai', gagal: 'Gagal', batal: 'Dibatalkan'};
	return (
		<div className="exportbox" role="region" aria-label="Antrean render">
			{daftar.slice().reverse().map((r) => {
				const jalan = r.state === 'jalan', pct = Math.round((r.progress ?? 0) * 100);
				return (
					<div className="render" key={r.id}>
						<div className="top"><b>{r.nama}</b>{jalan ? <span>{pct}%</span> : r.state !== 'antre' && <button aria-label={'Hapus ' + r.nama + ' dari daftar'} onClick={() => atur('hapus', r.id)}>✕</button>}</div>
						{jalan && <div className="bar2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={r.nama}><i style={{width: pct + '%'}} /></div>}
						<p className={r.state === 'gagal' ? 'err' : undefined}>{jalan
							? <>{r.stage}{r.total && r.dirender ? ` · frame ${r.dirender}/${r.total}` : ''}{r.disusun ? ` · disusun ${r.disusun}` : ''}{r.sisa ? ` · sisa ±${waktu(r.sisa)}` : ''}</>
							: <>{KET[r.state]}{r.state === 'selesai' && r.lama ? ' dalam ' + waktu(r.lama) : ''}{r.error ? ': ' + r.error : ''}</>}</p>
						<div className="aksi">
							{(jalan || r.state === 'antre') && <button disabled={r.stage === 'Membatalkan'} onClick={() => atur('batal', r.id)}>Batalkan</button>}
							{r.state === 'selesai' && <button onClick={() => openExportFolder(r.id)}>Tampilkan di folder</button>}
							{!jalan && r.state !== 'antre' && <button onClick={() => atur('ulang', r.id)}>Render ulang</button>}
						</div>
					</div>
				);
			})}
		</div>
	);
}
