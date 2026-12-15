import {useEffect, useState} from 'react';
import type {Project} from '../model/project';

/** Pengaturan ekspor (dikirim ke server → Remotion renderMedia / renderStill). Diingat per proyek di browser ini. */
export type Ekspor = {
	jenis: 'video' | 'gambar' | 'audio';
	codec: 'h264' | 'h265' | 'vp9' | 'prores' | 'gif';
	nama: string;
	dari: number;
	sampai: number;
	kualitas: 'crf' | 'bitrate';
	crf: number | null; // null = bawaan codec
	bitrate: string;
	skala: number;
	bisu: boolean;
	proRes: 'proxy' | 'light' | 'standard' | 'hq' | '4444' | '4444-xq';
	tiapN: number;
	loop: number | null; // null = selamanya
	frameDiam: number;
	formatDiam: 'png' | 'jpeg';
	formatAudio: 'mp3' | 'wav' | 'aac';
	bersamaan: number;
	formatFrame: 'jpeg' | 'png';
	jpegKualitas: number;
	deband: boolean;
	pixel: string;
	fps: number | null; // null = fps proyek
};

const CODEC: [Ekspor['codec'], string, string][] = [['h264', 'MP4 · H.264', 'mp4'], ['h265', 'MP4 · H.265 (file lebih kecil)', 'mp4'], ['vp9', 'WebM · VP9', 'webm'], ['prores', 'MOV · ProRes (untuk diedit lagi)', 'mov'], ['gif', 'GIF', 'gif']];
const CRF_BAWAAN: Partial<Record<Ekspor['codec'], [number, number, number]>> = {h264: [18, 1, 51], h265: [23, 0, 51], vp9: [28, 0, 63]}; // bawaan, min, maks
const PIXEL = ['yuv420p', 'yuv422p', 'yuv444p', 'yuv420p10le', 'yuv422p10le', 'yuv444p10le', 'yuva420p', 'yuva444p10le'];
const EXT = {png: 'png', jpeg: 'jpg', mp3: 'mp3', wav: 'wav', aac: 'aac'} as const;
type Bagian = 'umum' | 'gambar' | 'suara' | 'lanjutan';

const kunci = (slug: string) => 'ekspor:' + slug;
const bawaan = (p: Project, slug: string): Ekspor => ({
	jenis: 'video', codec: 'h264', nama: slug, dari: 0, sampai: p.duration - 1, kualitas: 'crf', crf: null, bitrate: '8M', skala: 1, bisu: false,
	proRes: 'hq', tiapN: 1, loop: null, frameDiam: 0, formatDiam: 'png', formatAudio: 'mp3', bersamaan: 4, formatFrame: 'png', jpegKualitas: 80, pixel: 'yuv420p', fps: null, deband: true,
});

/** Jendela Ekspor seperti Render di Remotion Studio: jenis di atas, bagian pengaturan di kiri, isinya di kanan. */
export function EksporDialog({project, slug, frame, onClose, onStart}: {project: Project; slug: string; frame: number; onClose: () => void; onStart: (o: Ekspor) => void}) {
	const [o, setO] = useState<Ekspor>(() => {
		const b = bawaan(project, slug);
		try {
			const s = {...b, ...JSON.parse(localStorage.getItem(kunci(slug)) ?? '{}')};
			return {...s, dari: Math.min(s.dari, project.duration - 1), sampai: Math.min(s.sampai, project.duration - 1), frameDiam: Math.min(s.frameDiam, project.duration - 1)};
		} catch { return b; }
	});
	const [bag, setBag] = useState<Bagian>('umum');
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

	// angka diketik; kosong = tidak berubah
	const angka = (id: string, label: string, v: number | null, ubah: (n: number | null) => void, min: number, max: number, opsi?: {kosong?: string; desimal?: boolean; ket?: string}) => (
		<div className="rowp"><label htmlFor={id}>{label}{opsi?.ket && <small>{opsi.ket}</small>}</label>
			<input id={id} type="number" min={min} max={max} step={opsi?.desimal ? 'any' : 1} value={v ?? ''} placeholder={opsi?.kosong}
				onChange={(e) => { const t = e.target.value; ubah(t === '' ? (opsi?.kosong ? null : v) : Math.max(min, Math.min(max, opsi?.desimal ? +t : Math.round(+t)))); }} />
		</div>
	);
	const pilih = <T extends string>(id: string, label: string, v: T, opts: [T, string][], ubah: (x: T) => void) => (
		<div className="rowp"><label htmlFor={id}>{label}</label>
			<select id={id} value={v} onChange={(e) => ubah(e.target.value as T)}>{opts.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
		</div>
	);
	const saklar = (id: string, label: string, v: boolean, ubah: (b: boolean) => void) => (
		<label className="rowc" htmlFor={id}><input id={id} type="checkbox" checked={v} onChange={(e) => ubah(e.target.checked)} />{label}</label>
	);
	const detik = (f: number) => (f / fps).toFixed(2) + ' dtk';

	const isi: Record<Bagian, React.ReactNode> = {
		umum: (
			<>
				{video && pilih('ek-codec', 'Format', o.codec, CODEC.map(([k, n]) => [k, n]), (codec) => set({codec}))}
				{o.jenis === 'gambar' && pilih('ek-fd', 'Format', o.formatDiam, [['png', 'PNG'], ['jpeg', 'JPEG']], (formatDiam) => set({formatDiam}))}
				{o.jenis === 'audio' && pilih('ek-fa', 'Format', o.formatAudio, [['mp3', 'MP3'], ['wav', 'WAV (tanpa kompresi)'], ['aac', 'AAC']], (formatAudio) => set({formatAudio}))}
				<div className="rowp"><label htmlFor="ek-nama">Nama file</label>
					<div className="ekname"><input id="ek-nama" type="text" value={o.nama} onChange={(e) => set({nama: e.target.value})} /><span>.{ext}</span></div>
				</div>
				{o.jenis === 'gambar' ? (
					<>
						{angka('ek-fdiam', 'Frame', o.frameDiam, (n) => set({frameDiam: n ?? 0}), 0, akhir, {ket: detik(o.frameDiam)})}
						<div className="ekbtn"><button type="button" onClick={() => set({frameDiam: frame})}>Pakai posisi playhead ({frame})</button></div>
					</>
				) : (
					<>
						{angka('ek-dari', 'Dari frame', o.dari, (n) => set({dari: Math.min(n ?? 0, o.sampai)}), 0, akhir, {ket: detik(o.dari)})}
						{angka('ek-sampai', 'Sampai frame', o.sampai, (n) => set({sampai: Math.max(n ?? akhir, o.dari)}), 0, akhir, {ket: detik(o.sampai)})}
						<div className="ekbtn">
							<button type="button" onClick={() => set({dari: 0, sampai: akhir})}>Seluruh video</button>
							<button type="button" onClick={() => set({dari: Math.min(frame, o.sampai)})}>Playhead jadi awal</button>
							<button type="button" onClick={() => set({sampai: Math.max(frame, o.dari)})}>Playhead jadi akhir</button>
						</div>
					</>
				)}
				{video && !gif && angka('ek-fps', 'FPS', o.fps, (n) => set({fps: n}), 1, 240, {kosong: `sama dengan proyek (${fps})`, ket: o.fps && o.fps !== fps ? `diambil ulang dari ${fps} fps, kecepatan video tetap` : 'kosong = sama dengan proyek'})}
				{gif && (
					<>
						{angka('ek-tiap', 'Ambil tiap n frame', o.tiapN, (n) => set({tiapN: n ?? 1}), 1, 60, {ket: `GIF jadi ${Math.round((fps / o.tiapN) * 10) / 10} fps`})}
						{saklar('ek-loopsel', 'Putar terus (loop selamanya)', o.loop === null, (b) => set({loop: b ? null : 1}))}
						{o.loop !== null && angka('ek-loop', 'Jumlah putaran', o.loop, (n) => set({loop: n ?? 0}), 0, 100, {ket: '0 = sekali, tanpa ulang'})}
					</>
				)}
			</>
		),
		gambar: (
			<>
				<div className="rowp"><label>Resolusi cepat</label><div className="ekbtn ek-res-presets">
					{([['720p', 1280], ['1080p', 1920], ['1440p', 2560], ['4K', 3840]] as const).map(([nama, sisi]) => {
						const skala = sisi / Math.max(project.width, project.height);
						const lebar = Math.round(project.width * skala), tinggi = Math.round(project.height * skala);
						return <button type="button" key={nama} title={`${lebar} × ${tinggi} px`} onClick={() => set({skala})}>{nama}<small>{lebar}×{tinggi}</small></button>;
					})}
				</div></div>
				{angka('ek-skala', 'Skala', o.skala, (n) => set({skala: n ?? 1}), 0.1, 4, {desimal: true, ket: `${Math.round(project.width * o.skala)} × ${Math.round(project.height * o.skala)} px`})}
				{(o.jenis === 'gambar' ? o.formatDiam === 'jpeg' : o.formatFrame === 'jpeg') && angka('ek-jq', 'Kualitas JPEG', o.jpegKualitas, (n) => set({jpegKualitas: n ?? 80}), 0, 100, {ket: '0–100'})}
				{video && crf && (
					<>
						{pilih('ek-kual', 'Atur kualitas lewat', o.kualitas, [['crf', 'CRF (kualitas tetap)'], ['bitrate', 'Bitrate (ukuran tetap)']], (kualitas) => set({kualitas}))}
						{o.kualitas === 'crf'
							? angka('ek-crf', 'CRF', o.crf, (crf) => set({crf}), crf[1], crf[2], {kosong: `bawaan (${crf[0]})`, ket: 'makin kecil makin bagus, file makin besar'})
							: <div className="rowp"><label htmlFor="ek-br">Bitrate<small>contoh 8M atau 5000K</small></label><input id="ek-br" type="text" value={o.bitrate} onChange={(e) => set({bitrate: e.target.value.trim()})} /></div>}
					</>
				)}
				{video && o.codec === 'prores' && pilih('ek-pr', 'Profil ProRes', o.proRes, [['proxy', 'Proxy'], ['light', 'LT'], ['standard', 'Standard'], ['hq', 'HQ'], ['4444', '4444'], ['4444-xq', '4444 XQ']], (proRes) => set({proRes}))}
				{video && !gif && pilih('ek-px', 'Pixel format', o.pixel, PIXEL.map((x) => [x, x]), (pixel) => set({pixel}))}
				{video && !gif && <><label className="rowc"><input type="checkbox" checked={o.deband} onChange={(e) => set({deband: e.target.checked})} />Kurangi color banding (deband)</label><p className="note">Filter deband halus membantu mengurangi garis bertingkat pada gradasi warna. Hasilnya bergantung pada sumber dan codec.</p></>}
				{o.jenis === 'audio' && <p className="note">Audio saja tidak punya pengaturan gambar.</p>}
			</>
		),
		suara: video && !gif
			? saklar('ek-bisu', 'Tanpa suara', o.bisu, (bisu) => set({bisu}))
			: <p className="note">{gif ? 'GIF tidak punya suara.' : o.jenis === 'gambar' ? 'Gambar diam tidak punya suara.' : 'Semua suara di timeline ikut diekspor.'}</p>,
		lanjutan: o.jenis === 'gambar' ? <p className="note">Gambar diam tidak punya pengaturan lanjutan.</p> : (
			<>
				{angka('ek-ber', 'Render bersamaan', o.bersamaan, (n) => set({bersamaan: n ?? 4}), 1, 16, {ket: 'bawaan 4; lebih banyak = lebih cepat tapi butuh RAM lebih besar'})}
				{video && pilih('ek-ff', 'Format gambar per frame', o.formatFrame, [['jpeg', 'JPEG (lebih cepat)'], ['png', 'PNG (tanpa kompresi, untuk transparan)']], (formatFrame) => set({formatFrame}))}
			</>
		),
	};
	const NAMA_BAG: [Bagian, string][] = [['umum', 'Umum'], ['gambar', 'Gambar'], ['suara', 'Suara'], ['lanjutan', 'Lanjutan']];
	const valid = o.nama.trim() !== '' && (o.jenis === 'gambar' || o.dari <= o.sampai) && (o.kualitas !== 'bitrate' || /^\d+(\.\d+)?[KkMm]?$/.test(o.bitrate));
	const mulai = (e: React.FormEvent) => {
		e.preventDefault();
		if (!valid) return;
		localStorage.setItem(kunci(slug), JSON.stringify(o));
		onStart(o);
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
						{NAMA_BAG.map(([k, n]) => <button type="button" key={k} aria-current={bag === k} onClick={() => setBag(k)}>{n}</button>)}
					</nav>
					<div className="ekisi">{isi[bag]}</div>
				</div>
				<div className="actions">
					<small className="ekout">D:\MotionStudioEditor\ekspor\{o.nama.trim() || slug}.{ext}</small>
					<button type="button" onClick={onClose}>Batal</button>
					<button type="submit" className="btn-acc" disabled={!valid}>Mulai ekspor</button>
				</div>
			</form>
		</div>
	);
}
