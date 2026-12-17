import {useEffect, useState} from 'react';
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
	halus: boolean;
	/** Batas Jumlah sampel Motion Blur (Ekspor cepat). null = sesuai layer. */
	sampelMaks?: number | null;
	/** Tahap gradasi halus di-encode kartu grafis NVIDIA (NVENC). */
	gpu?: boolean;
	/** Kecepatan encode H.264/H.265: lebih cepat = file sedikit lebih besar. */
	kecepatan?: 'lambat' | 'sedang' | 'cepat';
	/** Format frame perantara mode gradasi halus. */
	perantara?: 'png' | 'jpeg';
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
// Kualitas sederhana -> nilai CRF per codec [hemat, seimbang (bawaan = kosong), tinggi]
const KUALITAS: Partial<Record<Ekspor['codec'], [number, number, number]>> = {h264: [26, 18, 14], h265: [28, 23, 19], vp9: [36, 28, 22]};
const EXT = {png: 'png', jpeg: 'jpg', mp3: 'mp3', wav: 'wav', aac: 'aac'} as const;
const FRAME_MAX = Number.MAX_SAFE_INTEGER - 1;
type Bagian = 'umum' | 'gambar' | 'suara' | 'lanjutan';

const kunci = (slug: string) => 'ekspor-bawaan:' + slug;
const bawaan = (p: Project, slug: string): Ekspor => ({
	jenis: 'video', codec: 'h264', nama: slug, dari: 0, sampai: p.duration - 1, kualitas: 'crf', crf: null, bitrate: '8M', skala: 1, bisu: false,
	proRes: 'hq', tiapN: 1, loop: null, frameDiam: 0, formatDiam: 'png', formatAudio: 'mp3', bersamaan: 8, formatFrame: 'jpeg', jpegKualitas: 80, pixel: 'yuv420p', fps: null, halus: true, gpu: false, kecepatan: 'sedang', perantara: 'png',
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
	const [lanjut, setLanjut] = useState(false);
	// Draft menjaga kolom tetap kosong saat angka lama dihapus sebelum angka baru diketik.
	const [draftAngka, setDraftAngka] = useState<Record<string, string>>({});
	useEffect(() => {
		const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
		window.addEventListener('keydown', k);
		return () => window.removeEventListener('keydown', k);
	}, [onClose]);
	const set = (x: Partial<Ekspor>) => setO((v) => ({...v, ...x}));
	const akhir = project.duration - 1, fps = project.fps;
	const video = o.jenis === 'video', gif = video && o.codec === 'gif';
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

	const isi: Record<Bagian, React.ReactNode> = {
		umum: (
			<>
				{video && pilih('ek-codec', 'Format video', o.codec, CODEC.map(([k, n]) => [k, n]), (codec) => set({codec}), 'H.264 paling aman untuk HP, browser, dan media sosial.')}
				{o.jenis === 'gambar' && pilih('ek-fd', 'Format gambar', o.formatDiam, [['png', 'PNG (kualitas penuh, dukung transparansi)'], ['jpeg', 'JPEG (ukuran lebih kecil)']], (formatDiam) => set({formatDiam}), 'PNG untuk gambar transparan; JPEG untuk foto biasa.')}
				{o.jenis === 'audio' && pilih('ek-fa', 'Format audio', o.formatAudio, [['mp3', 'MP3 (kompatibel dan ukuran kecil)'], ['wav', 'WAV (tanpa kompresi, file besar)'], ['aac', 'AAC (kompresi efisien)']], (formatAudio) => set({formatAudio}), 'MP3 adalah pilihan paling praktis untuk penggunaan umum.')}
				<div className="rowp"><label htmlFor="ek-nama">Nama file<Tanya t="Nama hasil ekspor. Ekstensi ditambahkan otomatis." /></label>
					<div className="ekname"><input id="ek-nama" type="text" value={o.nama} onChange={(e) => set({nama: e.target.value})} /><span>.{ext}</span></div>
				</div>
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
				{gif && (
					<>
						{angka('ek-tiap', 'Ambil tiap N frame', o.tiapN, (n) => set({tiapN: n ?? 1}), 1, 60, {ket: 'Frame di antaranya dilewati. GIF menjadi sekitar ' + Math.round((fps / o.tiapN) * 10) / 10 + ' fps.'})}
						{saklar('ek-loopsel', 'Putar terus-menerus', o.loop === null, (b) => set({loop: b ? null : 1}), 'Aktif = loop tanpa batas. Nonaktif = atur jumlah putaran di bawah.')}
						{o.loop !== null && angka('ek-loop', 'Jumlah putaran', o.loop, (n) => set({loop: n ?? 0}), 0, 100, {ket: '0 = putar sekali tanpa mengulang.'})}
					</>
				)}
			</>
		),
		gambar: (
			<>
				{angka('ek-skala', 'Skala resolusi', o.skala, (n) => set({skala: n ?? 1}), 0.1, 4, {desimal: true, ket: Math.round(project.width * o.skala) + ' × ' + Math.round(project.height * o.skala) + ' px. 1 = ukuran asli; 0,5 = setengah.'})}
				{(o.jenis === 'gambar' ? o.formatDiam === 'jpeg' : o.formatFrame === 'jpeg') && angka('ek-jq', 'Kualitas JPEG', o.jpegKualitas, (n) => set({jpegKualitas: n ?? 80}), 0, 100, {ket: '85–90 biasanya seimbang; 100 membuat file lebih besar.'})}
				{video && crf && (
					<>
						{pilih('ek-kual', 'Atur kualitas dengan', o.kualitas, [['crf', 'CRF (utamakan kualitas)'], ['bitrate', 'Bitrate (atur laju data)']], (kualitas) => set({kualitas}), 'CRF lebih praktis; Bitrate dipakai jika laju data/ukuran perlu diperkirakan.')}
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
				{o.jenis === 'audio' && <p className="note">Audio saja tidak memiliki pengaturan gambar.</p>}
			</>
		),
		suara: video && !gif
			? saklar('ek-bisu', 'Ekspor tanpa suara', o.bisu, (bisu) => set({bisu}), 'Aktif = video tanpa audio. Nonaktif = suara layer audio dan video ikut diekspor.')
			: <p className="note">{gif ? 'GIF tidak mendukung suara.' : o.jenis === 'gambar' ? 'Gambar diam tidak memiliki suara.' : 'Audio dari timeline ikut diekspor.'}</p>,
		lanjutan: o.jenis === 'gambar' ? <p className="note">Gambar diam tidak memiliki pengaturan lanjutan.</p> : (
			<>
				<div className="rowp">
					<label htmlFor="ek-ber">Render bersamaan<Tanya t="Jumlah tab browser yang merender frame secara paralel, bukan jumlah frame video." /></label>
					<input id="ek-ber" type="text" inputMode="text" value={o.bersamaan == null ? '' : String(o.bersamaan)} placeholder="Otomatis (Remotion)"
						onChange={(e) => {
							const t = e.currentTarget.value.trim();
						if (t === '') set({bersamaan: null});
						else if (/^\d+$/.test(t)) set({bersamaan: Number(t)});
						else set({bersamaan: t});
					}} />
				</div>
				<p className="note">Kosong = otomatis. Isi angka seperti 4 atau 12 untuk menentukan jumlah proses, atau persentase seperti 50% / 100%. Angka maksimum mengikuti jumlah thread CPU yang tersedia di komputermu, bukan dibatasi 16. Semakin tinggi nilainya, semakin besar pemakaian RAM dan CPU.</p>
				{video && pilih('ek-ff', 'Format gambar sementara', o.formatFrame, [['jpeg', 'JPEG (lebih cepat, tidak transparan)'], ['png', 'PNG (lebih berat, dukung transparansi)']], (formatFrame) => set({formatFrame}), 'Format frame perantara sebelum video disusun. JPEG biasanya lebih cepat untuk MP4 biasa.')}
			</>
		),
	};
	const sisi = Math.min(project.width, project.height);
	const sisiNow = Math.round(sisi * o.skala);
	const adaPreset = SISI.some(([t]) => t === sisiNow);
	const kq = KUALITAS[o.codec];
	const kualitasSekarang = !kq || o.crf == null || o.kualitas === 'bitrate' ? 'seimbang' : o.crf >= kq[0] ? 'hemat' : o.crf <= kq[2] ? 'tinggi' : 'seimbang';
	const sederhana = (
		<div className="ekisi eksimpel">
			{video && pilih('ek-codec-s', 'Format', o.codec, CODEC.map(([k, n]) => [k, n]), (codec) => set({codec, crf: null}))}
			{o.jenis === 'gambar' && pilih('ek-fd-s', 'Format gambar', o.formatDiam, [['png', 'PNG (kualitas penuh)'], ['jpeg', 'JPEG (lebih kecil)']], (formatDiam) => set({formatDiam}))}
			{o.jenis === 'audio' && pilih('ek-fa-s', 'Format audio', o.formatAudio, [['mp3', 'MP3'], ['wav', 'WAV (besar)'], ['aac', 'AAC']], (formatAudio) => set({formatAudio}))}
			{o.jenis !== 'audio' && (
				<div className="rowp"><label htmlFor="ek-res">Resolusi<small>{Math.round(project.width * o.skala)} × {Math.round(project.height * o.skala)} px</small></label>
					<select id="ek-res" value={adaPreset ? String(sisiNow) : 'kustom'} onChange={(e) => { if (e.target.value !== 'kustom') set({skala: Number(e.target.value) / sisi}); }}>
						{SISI.map(([t, n]) => <option key={t} value={t}>{n}{t === sisi ? ' · ukuran proyek' : ''}</option>)}
						{!adaPreset && <option value="kustom">Kustom (skala {Math.round(o.skala * 100) / 100}×)</option>}
					</select>
				</div>
			)}
			{video && kq && !gif && (
				<div className="rowp"><label htmlFor="ek-kq">Kualitas<Tanya t="Seimbang cocok untuk hampir semua kebutuhan." /></label>
					<select id="ek-kq" value={kualitasSekarang} onChange={(e) => { const v = e.target.value; set({kualitas: 'crf', crf: v === 'hemat' ? kq[0] : v === 'tinggi' ? kq[2] : null}); }}>
						<option value="hemat">Hemat (file kecil)</option><option value="seimbang">Seimbang</option><option value="tinggi">Tinggi (file besar)</option>
					</select>
				</div>
			)}
			{video && (o.codec === 'h264' || o.codec === 'h265') && saklar('ek-halus', 'Gradasi halus', o.halus, (halus) => set({halus}), 'Menghilangkan garis (banding) di fade dan gradasi. Butuh ffmpeg penuh; render sedikit lebih lama. Lebih cepat: mati. Saran: nyala untuk hasil akhir, mati untuk uji.')}
			{video && (o.codec === 'h264' || o.codec === 'h265') && o.halus && saklar('ek-gpu', 'Encode pakai kartu grafis', !!o.gpu, (gpu) => set({gpu}), 'Tahap "Menghaluskan gradasi" dikerjakan chip video NVIDIA (NVENC): 3–5× lebih cepat, file sedikit lebih besar. Butuh kartu grafis NVIDIA. Lebih cepat: nyala. Saran: nyalakan kalau ada kartu NVIDIA (laptop ini punya RTX 2050).')}
			{video && (o.codec === 'h264' || o.codec === 'h265') && pilih('ek-kec', 'Kecepatan encode', o.kecepatan ?? 'sedang', [['lambat', 'Lambat (file paling kecil)'], ['sedang', 'Sedang (disarankan)'], ['cepat', 'Cepat (paling cepat, ±2×, file sedikit lebih besar)']], (kecepatan) => set({kecepatan}), 'Hanya mengubah lama penyusunan video, bukan perenderan frame. Gambar hampir tidak berbeda. Paling cepat: Cepat. Saran: Sedang untuk hasil akhir, Cepat untuk uji.')}
			{video && (o.codec === 'h264' || o.codec === 'h265') && o.halus && pilih('ek-per', 'Frame perantara', o.perantara ?? 'png', [['png', 'PNG (gradasi paling mulus, disarankan)'], ['jpeg', 'JPEG kualitas 95 (lebih cepat, untuk uji)']], (perantara) => set({perantara}), 'Format frame sebelum dihaluskan. JPEG lebih cepat diambil, tapi gradasi gelap bisa sedikit kurang mulus. Lebih cepat: JPEG. Saran: PNG untuk hasil akhir.')}
			{video && angka('ek-ber-s', 'Render bersamaan', typeof o.bersamaan === 'number' ? o.bersamaan : null, (n) => set({bersamaan: n}), 1, navigator.hardwareConcurrency || 16, {kosong: 'Otomatis', bolehKosong: true,
				ket: 'Berapa frame dirender sekaligus. Makin tinggi makin cepat, tapi tiap render memakai RAM sendiri: adegan berat (motion blur, fisheye) ±0,75 GB per render. Terlalu tinggi = RAM penuh, komputer tersendat, ekspor bisa gagal di tengah. Laptop ini (16 GB): 8 aman, 12 batas atas, 16 berisiko.'})}
			<div className="rowp"><label>Bagian video</label>
				{o.jenis === 'gambar'
					? <div className="ekbtn"><button type="button" onClick={() => set({frameDiam: frame})}>Pakai frame playhead ({frame})</button></div>
					: o.jenis === 'video' || o.jenis === 'audio' ? <div className="ekbtn">
						<button type="button" aria-pressed={o.dari === 0 && o.sampai === akhir} onClick={() => set({dari: 0, sampai: akhir})}>Seluruh video</button>
						<button type="button" onClick={() => { set({dari: frame, sampai: Math.max(frame, o.sampai)}); setLanjut(true); setBag('umum'); }}>Sebagian… (atur di Lanjutan)</button>
					</div> : null}
			</div>
		</div>
	);
	const NAMA_BAG: [Bagian, string][] = [['umum', 'Umum'], ['gambar', 'Gambar & kualitas'], ['suara', 'Suara'], ['lanjutan', 'Lanjutan']];
	const rentangValid = o.jenis === 'gambar'
		? Number.isSafeInteger(o.frameDiam) && o.frameDiam >= 0 && o.frameDiam <= FRAME_MAX
		: Number.isSafeInteger(o.dari) && Number.isSafeInteger(o.sampai) && o.dari >= 0 && o.dari <= o.sampai && o.sampai <= FRAME_MAX;
	const concurrencyValid = o.bersamaan === null
		? true
		: typeof o.bersamaan === 'number'
			? Number.isSafeInteger(o.bersamaan) && o.bersamaan >= 1
			: /^(?:100|[1-9]?\d)%$/.test(o.bersamaan) && Number(o.bersamaan.replace('%', '')) >= 1;
	const valid = o.nama.trim() !== '' && rentangValid && concurrencyValid && (o.kualitas !== 'bitrate' || /^\d+(\.\d+)?[KkMm]?$/.test(o.bitrate));
	// Ekspor perbaikan: ekspor ulang langsung dengan setelan ekspor video terakhir (nama file dan rentang ikut), supaya potongan cache
	// yang tidak berubah dipakai lagi. Sumber: catatan server (setiap ekspor video), cadangan: setelan ekspor biasa terakhir di browser.
	const [terakhir, setTerakhir] = useState<Partial<Ekspor> | null>(null);
	useEffect(() => {
		const lokal = () => { try { const v = JSON.parse(localStorage.getItem(kunci(slug)) ?? 'null'); return v?.jenis === 'video' ? v : null; } catch { return null; } };
		fetch('/api/ekspor/terakhir?slug=' + encodeURIComponent(slug)).then((r) => r.json()).then((v) => setTerakhir(v ?? lokal()), () => setTerakhir(lokal()));
	}, [slug]);
	const mulaiPerbaikan = () => {
		if (!terakhir) return;
		onStart({...bawaan(project, slug), ...terakhir, jenis: 'video'});
	};
	const mulai = (e: React.FormEvent) => {
		e.preventDefault();
		if (!valid) return;
		const final = {...o};
		localStorage.setItem(kunci(slug), JSON.stringify(final));
		onStart(final);
	};
	// Ekspor cepat (uji): untuk cek gerak dan timing. Setengah resolusi, tanpa gradasi halus (tidak ada tahap ProRes kedua),
	// Motion Blur maks 4 sampel, render bersamaan sesuai isian (kosong = 8). Pengaturan ekspor biasa tidak berubah; file diberi akhiran -uji.
	const mulaiCepat = () => {
		if (!valid) return;
		onStart({...o, jenis: 'video', codec: 'h264', skala: 0.5, halus: false, sampelMaks: 4, bersamaan: o.bersamaan ?? 8, nama: (o.nama.trim() || slug) + '-uji'});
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
				{sederhana}
				<div className="ekisi"><div className="rowp"><label htmlFor="ek-nama-s">Nama file</label>
					<div className="ekname"><input id="ek-nama-s" type="text" value={o.nama} onChange={(e) => set({nama: e.target.value})} /><span>.{ext}</span></div>
				</div></div>
				<button type="button" className="eklanjut" aria-expanded={lanjut} onClick={() => setLanjut((v) => !v)}>{lanjut ? '▾' : '▸'} Lanjutan (rentang frame, FPS, bitrate, suara, render bersamaan, dan lainnya)</button>
				{lanjut && (
					<div className="ekbody">
						<nav aria-label="Bagian pengaturan">
							{NAMA_BAG.map(([k, n]) => <button type="button" key={k} aria-current={bag === k} onClick={() => setBag(k)}>{n}</button>)}
						</nav>
						<div className="ekisi">{isi[bag]}</div>
					</div>
				)}
				<div className="actions">
					<small className="ekout">D:\MotionStudioEditor\ekspor\{o.nama.trim() || slug}.{ext}</small>

					<button type="button" onClick={onClose}>Batal</button>
					<button type="button" onClick={mulaiPerbaikan} disabled={!terakhir} title={terakhir ? 'Ekspor ulang: ' + (terakhir.nama ?? slug) : 'Belum ada ekspor video sebelumnya'}>Ekspor perbaikan (lebih cepat)</button>
					<Tanya t={'Langsung ekspor ulang dengan setelan yang sama persis seperti ekspor video terakhir' + (terakhir?.nama ? ' (' + terakhir.nama + ')' : '') + ', termasuk nama file dan bagian video. Hanya bagian yang kamu ubah sejak itu yang dirender ulang, jadi jauh lebih cepat. File lama dengan nama yang sama ditimpa. Aktif setelah ada satu ekspor video.'} />
					<button type="button" onClick={mulaiCepat} disabled={!valid} title="Setengah resolusi, tanpa gradasi halus, Motion Blur 4 sampel, Render bersamaan sesuai isian di atas. Untuk cek gerak, bukan hasil akhir.">Ekspor cepat (uji)</button>
					<Tanya t="Ekspor uji: setengah resolusi, tanpa gradasi halus, Motion Blur 4 sampel. Paling cepat, untuk cek gerak dan timing, bukan hasil akhir. Nama file diberi akhiran -uji." />
					<button type="submit" className="btn-acc" disabled={!valid}>Mulai ekspor</button>
					<Tanya t="Ekspor biasa dengan setelan di atas. Kalau setelannya sama dengan ekspor sebelumnya, bagian yang tidak berubah tetap dipakai lagi. Kalau setelannya beda, semua frame dirender dari awal (paling lama). Untuk hasil akhir." />
				</div>
			</form>
		</div>
	);
}
