/**
 * Sisi server MotionStudioEditor (jalan di dalam dev server Vite, dan dipakai `npm run ekspor`).
 * Setiap proyek = satu folder D:\MotionStudioEditor\proyek\<nama>\ berisi proyek.json + media\.
 * proyek.json boleh diubah dari luar (misalnya dari terminal); editor langsung memuat ulang.
 */
import {createReadStream, existsSync, mkdirSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {execFile, spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {bacaManual, catatManual, cekManual} from './manual.mjs';
import {fileURLToPath} from 'node:url';

export const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT = path.resolve(APP, '..', 'proyek');
export const EKSPOR = path.resolve(APP, '..', 'ekspor');
const TMP = path.join(APP, 'node_modules', '.cache', 'tmp');
for (const d of [ROOT, EKSPOR, TMP]) mkdirSync(d, {recursive: true});
// file sementara render jangan ke C: (hampir penuh)
process.env.TEMP = process.env.TMP = TMP;

export const dirOf = (slug) => {
	const d = path.resolve(ROOT, slug);
	if (!slug || path.dirname(d) !== ROOT) throw new Error('Nama proyek tidak valid');
	return d;
};
export const fileOf = (slug) => path.join(dirOf(slug), 'proyek.json');
export const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyek';

export async function list() {
	const out = [];
	for (const d of await fs.readdir(ROOT, {withFileTypes: true})) {
		if (!d.isDirectory()) continue;
		try {
			const f = fileOf(d.name), p = JSON.parse(await fs.readFile(f, 'utf8')), st = await fs.stat(f);
			out.push({slug: d.name, name: p.name, width: p.width, height: p.height, fps: p.fps, duration: p.duration, mtime: st.mtimeMs});
		} catch { /* folder tanpa proyek.json dilewati */ }
	}
	return out.sort((a, b) => b.mtime - a.mtime);
}

const MIME = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.aac': 'audio/aac'};
/** Kirim file dengan dukungan Range (video/audio di preview bisa diloncat-loncat). */
async function sendFile(req, res, f) {
	const st = await fs.stat(f).catch(() => null);
	if (!st?.isFile()) { res.statusCode = 404; return res.end(); }
	res.setHeader('Content-Type', MIME[path.extname(f).toLowerCase()] ?? 'application/octet-stream');
	res.setHeader('Accept-Ranges', 'bytes');
	const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range ?? '');
	if (m) {
		const a = m[1] ? +m[1] : st.size - +m[2], b = m[1] && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
		res.statusCode = 206;
		res.setHeader('Content-Range', `bytes ${a}-${b}/${st.size}`);
		res.setHeader('Content-Length', b - a + 1);
		return createReadStream(f, {start: a, end: b}).pipe(res);
	}
	res.setHeader('Content-Length', st.size);
	createReadStream(f).pipe(res);
}

/**
 * Nama font yang terpasang di Windows (dari registry, untuk semua pengguna + pengguna ini).
 * Hanya gaya Bold/Italic/Regular yang dibuang dari nama; "Arial Black", "Segoe UI Light" dll. tetap jadi pilihan sendiri.
 */
let fontCache = null;
export function fonts() {
	const q = (hive) => new Promise((ok) => execFile('reg', ['query', hive + String.raw`\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Fonts`], {windowsHide: true}, (_e, out) => ok(out ?? '')));
	return (fontCache ??= Promise.all([q('HKLM'), q('HKCU')]).then((outs) => {
		const set = new Set();
		for (const line of outs.join(String.fromCharCode(10)).split(/\r?\n/)) {
			const m = /^\s+(.+?)\s+REG_SZ\s/.exec(line);
			if (!m) continue;
			for (let n of m[1].replace(/\s*\((TrueType|OpenType|All res)\)$/i, '').split(' & ')) {
				n = n.replace(/(\s+(Bold|Italic|Oblique|Regular))+$/i, '').trim();
				if (n && !/^@|\d+,\d+/.test(n)) set.add(n);
			}
		}
		return [...set].sort((a, b) => a.localeCompare(b));
	}));
}

/** Folder kode/ proyek; kalau belum ada, folder kosong supaya bundel tetap jalan. */
const kodeDir = (slug) => {
	const d = path.join(dirOf(slug), 'kode');
	if (existsSync(d)) return d;
	const empty = path.join(TMP, 'kode-kosong');
	mkdirSync(empty, {recursive: true});
	return empty;
};
const KODE_FILE = /\.[jt]sx?$/;
export const kodeFiles = async (slug) => {
	const root = path.join(dirOf(slug), 'kode'), out = [];
	const walk = async (dir, rel = '') => {
		for (const ent of await fs.readdir(dir, {withFileTypes: true}).catch(() => [])) {
			if (ent.isDirectory()) {
				if (['cadangan', 'draft', 'arsip', '.git', 'node_modules'].includes(ent.name.toLowerCase())) continue;
				await walk(path.join(dir, ent.name), path.posix.join(rel, ent.name));
			} else if (ent.isFile() && KODE_FILE.test(ent.name)) out.push('kode/' + path.posix.join(rel, ent.name));
		}
	};
	await walk(root);
	return out.sort((a, b) => a.localeCompare(b));
};

const body = (req) => new Promise((ok, no) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no); });

// ---------------------------------------------------------------- ekspor MP4 (Langkah 7)
let job = {state: 'idle'};
let daftarJob = {state: 'idle'};
let batalJob = {}; // diisi exportProject: cancel() menghentikan ekspor yang berjalan
const EXT = {h264: 'mp4', h265: 'mp4', vp9: 'webm', prores: 'mov', gif: 'gif', mp3: 'mp3', wav: 'wav', aac: 'aac', png: 'png', jpeg: 'jpg'};
const CRF = new Set(['h264', 'h265', 'vp9']); // codec yang memakai CRF / bitrate
const PRESET = {lambat: 'slow', sedang: 'medium', cepat: 'veryfast'}; // Kecepatan encode -> preset x264/x265

/**
 * ffmpeg penuh (punya filter gradfun) untuk menghaluskan gradasi. ffmpeg bawaan Remotion tidak memilikinya.
 * Dicari lewat MOTION_FFMPEG, PATH, lalu folder WinGet. null = tidak ada, ekspor memakai jalur bawaan.
 */
let ffmpegPenuh;
export async function cariFfmpeg() {
	if (ffmpegPenuh !== undefined) return ffmpegPenuh;
	const calon = [process.env.MOTION_FFMPEG, 'ffmpeg'];
	const winget = path.join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Packages');
	for (const d of await fs.readdir(winget).catch(() => [])) {
		if (!/ffmpeg/i.test(d)) continue;
		for (const v of await fs.readdir(path.join(winget, d)).catch(() => [])) calon.push(path.join(winget, d, v, 'bin', 'ffmpeg.exe'));
	}
	for (const c of calon.filter(Boolean)) {
		const ok = await new Promise((r) => execFile(c, ['-hide_banner', '-filters'], {windowsHide: true, maxBuffer: 1 << 24}, (e, out) => r(!e && /\bgradfun\b/.test(out))));
		if (ok) return (ffmpegPenuh = c);
	}
	return (ffmpegPenuh = null);
}

/** Tahap 2 ekspor halus: perantara ProRes -> MP4 dengan gradfun (gradasi tanpa pita), 10-bit di dalam filter. */
function haluskan(ff, masuk, keluar, {codec, crf, bitrate, pix, fps, detik, bisu, gpu, kecepatan}, onProgress, batal) {
	const q = String(crf ?? (codec === 'h265' ? 23 : 18));
	// NVENC: -cq = CRF + 6 memberi ukuran file mendekati x264 (diukur: 1080p 40 dtk, 25 vs 32 MB); preset p7 (lambat) .. p2 (cepat)
	const kualitas = bitrate ? ['-b:v', bitrate] : gpu ? ['-rc', 'vbr', '-cq', String(Number(q) + 6), '-b:v', '0'] : ['-crf', q];
	const enc = gpu ? (codec === 'h265' ? 'hevc_nvenc' : 'h264_nvenc') : codec === 'h265' ? 'libx265' : 'libx264';
	const preset = gpu ? {lambat: 'p7', cepat: 'p2'}[kecepatan] ?? 'p5' : PRESET[kecepatan] ?? 'medium';
	const args = ['-y', '-hide_banner', '-loglevel', 'error', '-progress', 'pipe:1', '-nostats', '-i', masuk,
		'-vf', 'format=yuv444p10le,gradfun=strength=1.2:radius=24,format=' + pix,
		...(fps > 0 ? ['-r', String(fps)] : []),
		'-c:v', enc, ...(codec === 'h265' ? ['-tag:v', 'hvc1'] : []), ...kualitas, '-preset', preset,
		...(bisu ? ['-an'] : ['-c:a', 'aac', '-b:a', '192k']), '-movflags', '+faststart', keluar];
	return new Promise((ok, no) => {
		const pr = spawn(ff, args, {windowsHide: true});
		let err = '';
		batal.cancelFfmpeg = () => pr.kill();
		pr.stdout.on('data', (d) => { const m = /out_time_us=(\d+)/g; let x, t = 0; while ((x = m.exec(String(d)))) t = +x[1] / 1e6; if (t && detik) onProgress(Math.min(1, t / detik)); });
		pr.stderr.on('data', (d) => { err += d; });
		pr.on('error', no);
		pr.on('close', (c) => (batal.sudah ? no(new Error('Ekspor dibatalkan')) : c === 0 ? ok() : no(new Error('ffmpeg gagal: ' + err.slice(-400)))));
	});
}

/** Jalankan ffmpeg (tanpa progres); batal.cancelFfmpeg menghentikannya. */
function jalankanFf(ff, args, batal) {
	return new Promise((ok, no) => {
		const pr = spawn(ff, ['-y', '-hide_banner', '-loglevel', 'error', ...args], {windowsHide: true});
		let err = '';
		batal.cancelFfmpeg = () => pr.kill();
		pr.stderr.on('data', (d) => { err += d; });
		pr.on('error', no);
		pr.on('close', (c) => (batal.sudah ? no(new Error('Ekspor dibatalkan')) : c === 0 ? ok() : no(new Error('ffmpeg gagal: ' + err.slice(-400)))));
	});
}

/** Sidik isi folder: nama, ukuran, dan waktu ubah setiap file (media) atau isi file .js (bundel kode). */
async function sidikFolder(dir, isi = false) {
	const h = createHash('sha1');
	const jalan = async (d) => {
		for (const e of (await fs.readdir(d, {withFileTypes: true}).catch(() => [])).sort((a, b) => a.name.localeCompare(b.name))) {
			const f = path.join(d, e.name);
			if (e.isDirectory()) { if (!(isi && e.name === 'public')) await jalan(f); }
			else if (isi) { if (/\.js$/.test(e.name)) h.update(e.name).update(await fs.readFile(f)); }
			else { const st = await fs.stat(f); h.update(path.relative(dir, f) + '|' + st.size + '|' + st.mtimeMs + '\n'); }
		}
	};
	await jalan(dir);
	return h.digest('hex');
}

/** Ekspor bertahap: panjang satu potongan (frame). Cache potongan disimpan di TMP/potongan-<proyek>, dibuang sesudah 7 hari tidak dipakai. */
const POTONG = 120, CACHE_HARI = 7, SETELAN = 'setelan-terakhir.json';

/** Salinan layer dengan keyframe yang berpengaruh di rentang [a, b] saja: kunci di dalamnya plus satu kunci tepat sebelum dan sesudah. */
const potongKunci = (l, a, b) => {
	if (!l.keys) return l;
	const keys = {};
	for (const [k, v] of Object.entries(l.keys)) {
		if (!Array.isArray(v)) { keys[k] = v; continue; }
		let i = 0, j = v.length - 1;
		while (i + 1 < v.length && v[i + 1].f <= a) i++;
		while (j - 1 >= 0 && v[j - 1].f >= b) j--;
		keys[k] = v.slice(i, j + 1);
	}
	return {...l, keys};
};

/** Bundel Remotion untuk satu proyek (adegan kode, media lewat staticFile, alias pustaka adegan); dipakai ekspor dan pratinjau frame. */
async function bundelProyek(slug, bundle, onProgress = () => {}, nama = 'bundle') {
	return bundle({
		entryPoint: path.join(APP, 'src', 'render', 'index.ts'),
		publicDir: dirOf(slug), // media proyek dibaca lewat staticFile('media/...')
		outDir: path.join(TMP, nama + '-' + slug),
		onProgress: (p) => onProgress('Menyiapkan adegan', 0.02 + (p / 100) * 0.08),
		// adegan kode: file di proyek/<nama>/kode/ ikut dibundel, dan paket npm-nya dicari di node_modules editor
		webpackOverride: (c) => ({
			...c,
			resolve: {...c.resolve, modules: [path.join(APP, 'node_modules'), 'node_modules'], alias: {...c.resolve?.alias, '@kode-proyek': kodeDir(slug), '@motionstudio/adegan': path.join(APP, 'src', 'adegan', 'index.tsx')}},
		}),
	});
}

/** Sederhanakan garis nilai (Ramer-Douglas-Peucker): titik [frame, nilai] yang perlu jadi keyframe supaya simpangan <= toleransi. */
const sederhana = (t, tol) => {
	if (t.length < 3) return t;
	const [a, b] = [t[0], t[t.length - 1]];
	let jauh = -1, idx = 0;
	for (let i = 1; i < t.length - 1; i++) {
		const lin = a[1] + ((b[1] - a[1]) * (t[i][0] - a[0])) / (b[0] - a[0] || 1), d = Math.abs(t[i][1] - lin);
		if (d > jauh) { jauh = d; idx = i; }
	}
	return jauh <= tol ? [a, b] : [...sederhana(t.slice(0, idx + 1), tol).slice(0, -1), ...sederhana(t.slice(idx), tol)];
};

/**
 * Rekam gerak: catat letak satu item pustaka adegan (Elemen / Teks / Gambar, id item) pada tiap frame, lalu tulis sebagai keyframe
 * (X, Y, Skala %, Rotasi) ke layer lain `layerId` di proyek.json: layer itu jadi mengikuti item. Garis disederhanakan sampai
 * simpangan kecil, kurva antar keyframe Linear. o.dari / o.sampai / o.tiap (frame) membatasi rentang dan kerapatan cuplikan.
 */
export async function rekamGerak(slug, itemId, layerId, onProgress = () => {}, o = {}) {
	const {bundle} = await import('@remotion/bundler');
	const {renderStill, selectComposition, ensureBrowser, openBrowser} = await import('@remotion/renderer');
	const project = JSON.parse(await fs.readFile(fileOf(slug), 'utf8'));
	const target = (project.layers ?? []).find((l) => l.id === layerId);
	if (!target) throw new Error('Layer tujuan tidak ada: ' + layerId);
	const dari = Math.max(0, o.dari ?? 0), sampai = Math.min(project.duration - 1, o.sampai ?? project.duration - 1), tiap = Math.max(1, o.tiap ?? 2);
	const frames = [];
	for (let f = dari; f <= sampai; f += tiap) frames.push(f);
	if (frames[frames.length - 1] !== sampai) frames.push(sampai);
	onProgress('Menyiapkan browser render', 0);
	await ensureBrowser();
	const serveUrl = await bundelProyek(slug, bundle, (st, p) => onProgress(st, p * 0.3));
	const inputProps = {project: {...project, rekam: [itemId]}}, chromiumOptions = {gl: 'angle'};
	const browser = await openBrowser('chrome', {chromiumOptions});
	const cat = new Map();
	try {
		const composition = await selectComposition({serveUrl, id: 'Proyek', inputProps, chromiumOptions, puppeteerInstance: browser});
		for (const [i, f] of frames.entries()) {
			await renderStill({composition, serveUrl, inputProps, chromiumOptions, puppeteerInstance: browser, frame: f, output: path.join(TMP, 'rekam-' + slug + '.jpg'), overwrite: true, imageFormat: 'jpeg', jpegQuality: 20, scale: 0.1,
				onBrowserLog: (l) => { if (l.text.startsWith('MSREKAM')) { const d = JSON.parse(l.text.slice(7)); if (d.id === itemId) cat.set(d.f, d); } }});
			onProgress('Merekam gerak', 0.3 + ((i + 1) / frames.length) * 0.65);
		}
	} finally {
		await browser.close({silent: true});
	}
	const titik = [...cat.values()].filter((d) => d.f >= dari && d.f <= sampai).sort((a, b) => a.f - b.f);
	if (titik.length < 2) throw new Error(`Item "${itemId}" tidak ditemukan di frame ${dari}–${sampai} (id harus sama dengan id di adegan, dan item harus tampil).`);
	const s0 = titik[0].s || 1;
	const W = project.width, H = project.height, lin = {type: 'cubic', i: 0, p: [0, 0, 1, 1]};
	const seri = {
		x: titik.map((d) => [d.f, d.x + d.w / 2 - W / 2]), y: titik.map((d) => [d.f, d.y + d.h / 2 - H / 2]),
		scale: titik.map((d) => [d.f, (d.s / s0) * 100]), rot: titik.map((d) => [d.f, d.a]),
	};
	const tol = {x: 0.6, y: 0.6, scale: 0.5, rot: 0.4};
	target.keys ??= {};
	let jumlah = 0;
	for (const [prop, t] of Object.entries(seri)) {
		const ks = sederhana(t, tol[prop]).map(([f, v]) => ({f, v: Math.round(v * 100) / 100, ease: structuredClone(lin)}));
		// properti yang tidak bergerak tidak diberi keyframe: cukup nilai dasarnya
		if (ks.length === 2 && Math.abs(ks[0].v - ks[1].v) <= tol[prop]) { (target.base ??= {})[prop] = ks[0].v; delete target.keys[prop]; continue; }
		target.keys[prop] = ks; jumlah += ks.length;
	}
	await fs.writeFile(fileOf(slug), JSON.stringify(project, null, '\t'));
	onProgress('Selesai', 1);
	return {frame: titik.length, keyframe: jumlah, awal: titik[0]};
}

/**
 * Pratinjau frame: render beberapa frame proyek jadi JPG di proyek/<slug>/pratinjau/frame/ (cek cepat tanpa ekspor video).
 * frames = [nomor frame]; o.skala (bawaan 0.5), o.mutu (JPEG, bawaan 90). Mengembalikan daftar path.
 */
export async function renderFrame(slug, frames, onProgress = () => {}, o = {}) {
	const {bundle} = await import('@remotion/bundler');
	const {renderStill, selectComposition, ensureBrowser, openBrowser} = await import('@remotion/renderer');
	const project = JSON.parse(await fs.readFile(fileOf(slug), 'utf8'));
	const akhir = project.duration - 1;
	const daftar = [...new Set(frames.map(Number))].filter((f) => Number.isSafeInteger(f) && f >= 0 && f <= akhir);
	if (!daftar.length) throw new Error(`Tidak ada frame yang valid (0 sampai ${akhir}).`);
	onProgress('Menyiapkan browser render', 0);
	await ensureBrowser();
	const serveUrl = await bundelProyek(slug, bundle, (st, p) => onProgress(st, p * 0.5));
	const inputProps = {project}, chromiumOptions = {gl: 'angle'};
	const browser = await openBrowser('chrome', {chromiumOptions});
	const out = path.join(dirOf(slug), 'pratinjau', 'frame');
	await fs.mkdir(out, {recursive: true});
	const hasil = [];
	try {
		const composition = await selectComposition({serveUrl, id: 'Proyek', inputProps, chromiumOptions, puppeteerInstance: browser});
		for (const [i, f] of daftar.entries()) {
			const output = path.join(out, 'f' + String(f).padStart(5, '0') + '.jpg');
			await renderStill({composition, serveUrl, inputProps, chromiumOptions, puppeteerInstance: browser, frame: f, output, overwrite: true, imageFormat: 'jpeg', jpegQuality: o.mutu ?? 90, scale: o.skala > 0 ? o.skala : 0.5});
			hasil.push(output);
			onProgress('Merender frame', 0.5 + ((i + 1) / daftar.length) * 0.5);
		}
	} finally {
		await browser.close({silent: true});
	}
	return hasil;
}

/**
 * Daftar isi seluruh video: render cuplikan kecil tiap `o.tiap` frame, catat semua item pustaka adegan yang tampil (log MSISI),
 * lalu tulis proyek/<slug>/pratinjau/daftar-isi.json: {dibuat, tiap, item: [{id, jenis, label, asli, pemilik, induk, tampil: [[a, b]]}]}.
 * Dipakai panel kanan supaya isi seluruh video terlihat, bukan hanya isi pada playhead.
 */
export async function daftarIsiVideo(slug, onProgress = () => {}, o = {}) {
	const {bundle} = await import('@remotion/bundler');
	const {renderStill, selectComposition, ensureBrowser, openBrowser} = await import('@remotion/renderer');
	const project = JSON.parse(await fs.readFile(fileOf(slug), 'utf8'));
	const tiap = Math.max(1, o.tiap ?? 6), frames = [];
	for (let f = 0; f < project.duration; f += tiap) frames.push(f);
	onProgress('Menyiapkan browser render', 0);
	await ensureBrowser();
	const serveUrl = await bundelProyek(slug, bundle, (st, p) => onProgress(st, p * 0.15), 'bundle-daftar'); // folder sendiri: boleh bersamaan dengan ekspor
	const inputProps = {project: {...project, catatIsi: true}}, chromiumOptions = {gl: 'angle'};
	const browser = await openBrowser('chrome', {chromiumOptions});
	const perFrame = new Map();
	let selesai = 0;
	try {
		const composition = await selectComposition({serveUrl, id: 'Proyek', inputProps, chromiumOptions, puppeteerInstance: browser});
		// beberapa tab sekaligus: cuplikan kecil, jadi yang lama adalah menunggu adegan siap, bukan menggambar
		const antre = [...frames], jalur = Math.max(1, o.bersamaan ?? 4);
		await Promise.all(Array.from({length: jalur}, async (_, j) => {
			for (let f = antre.shift(); f !== undefined; f = antre.shift()) {
				await renderStill({composition, serveUrl, inputProps, chromiumOptions, puppeteerInstance: browser, frame: f, output: path.join(TMP, `daftar-isi-${slug}-${j}.jpg`), overwrite: true, imageFormat: 'jpeg', jpegQuality: 10, scale: 0.05,
					onBrowserLog: (l) => { if (l.text.startsWith('MSISI')) { const d = JSON.parse(l.text.slice(5)); if (d.f === f) perFrame.set(f, d.items); } }});
				onProgress('Mendata isi video', 0.15 + (++selesai / frames.length) * 0.85);
			}
		}));
	} finally {
		await browser.close({silent: true});
	}
	// satu entri per (item, elemen pembungkus): foto yang sama di beberapa tempat tercatat di setiap tempatnya
	const item = new Map();
	for (const f of frames) {
		for (const it of perFrame.get(f) ?? []) {
			const k = it.id + '|' + (it.induk ?? '');
			const x = item.get(k) ?? item.set(k, {...it, tampil: []}).get(k);
			const t = x.tampil[x.tampil.length - 1];
			if (t && t[1] === f - tiap) t[1] = f; else if (!t || t[1] !== f) x.tampil.push([f, f]);
		}
	}
	const out = {dibuat: new Date().toISOString(), tiap, item: [...item.values()]};
	await fs.mkdir(path.join(dirOf(slug), 'pratinjau'), {recursive: true});
	await fs.writeFile(path.join(dirOf(slug), 'pratinjau', 'daftar-isi.json'), JSON.stringify(out));
	onProgress('Selesai', 1);
	return out;
}

/**
 * Render proyek dengan Remotion ke D:\MotionStudioEditor\ekspor\<nama>.<ext>. Pengaturan `o` (jendela Ekspor, semua boleh kosong):
 * jenis video | gambar | audio · codec h264 | h265 | vp9 | prores | gif · nama · dari, sampai (frame) · kualitas crf | bitrate,
 * crf, bitrate ('8M') · skala · bisu · proRes · tiapN, loop (GIF; null = selamanya) · frameDiam, formatDiam png | jpeg ·
 * formatAudio mp3 | wav | aac · bersamaan · formatFrame jpeg | png · jpegKualitas · pixel · fps (video selain GIF; kosong = fps proyek).
 */
export async function exportProject(slug, onProgress = () => {}, o = {}, batal = {}) {
	const {bundle} = await import('@remotion/bundler');
	const {renderMedia, renderStill, selectComposition, ensureBrowser, makeCancelSignal} = await import('@remotion/renderer');
	// batal.cancel() (tombol Batalkan): menghentikan render; sebelum render mulai, dicek lewat batal.sudah
	const {cancelSignal, cancel} = makeCancelSignal();
	batal.cancel = () => { batal.sudah = true; cancel(); batal.cancelFfmpeg?.(); };
	const cekBatal = () => { if (batal.sudah) throw new Error('Ekspor dibatalkan'); };
	const project = JSON.parse(await fs.readFile(fileOf(slug), 'utf8'));
	const jenis = o.jenis ?? 'video';
	// Remotion accepts an integer up to the available CPU thread count, a percentage, or null for automatic.
	const cpuThreads = Math.max(1, os.cpus().length);
	let renderConcurrency = o.bersamaan === undefined ? 4 : o.bersamaan;
	if (typeof renderConcurrency === 'string' && /^\d+$/.test(renderConcurrency)) renderConcurrency = Number(renderConcurrency);
	if (renderConcurrency !== null) {
		if (typeof renderConcurrency === 'string' && renderConcurrency.endsWith('%')) {
			const percent = Number(renderConcurrency.slice(0, -1));
			if (!Number.isInteger(percent) || percent < 1 || percent > 100) throw new Error('Persentase Render Bersamaan harus antara 1% dan 100%.');
		} else if (!Number.isSafeInteger(renderConcurrency) || renderConcurrency < 1 || renderConcurrency > cpuThreads) {
			throw new Error('Render Bersamaan harus antara 1 dan ' + cpuThreads + ' thread CPU pada komputer ini, atau gunakan persentase 1%–100%.');
		}
	}
	// Frame ekspor boleh melewati durasi proyek. Komposisi render diperpanjang sementara,
	// tanpa menyimpan perubahan ke proyek asli. Layer yang semula mencapai frame terakhir
	// proyek ikut diperpanjang agar gambar terakhir tetap terlihat pada frame tambahan.
	const frameTarget = jenis === 'gambar' ? (o.frameDiam ?? 0) : (o.sampai ?? project.duration - 1);
	const frameAwal = o.dari ?? 0;
	if (!Number.isSafeInteger(frameTarget) || frameTarget < 0 || frameTarget >= Number.MAX_SAFE_INTEGER) {
		throw new Error('Nomor frame akhir harus berupa bilangan bulat positif yang aman.');
	}
	if (jenis !== 'gambar' && (!Number.isSafeInteger(frameAwal) || frameAwal < 0 || frameAwal > frameTarget)) {
		throw new Error('Rentang frame tidak valid. Pastikan frame awal tidak melewati frame akhir.');
	}
	const akhirProyekLama = project.duration - 1;
	if (frameTarget > akhirProyekLama) {
		project.duration = frameTarget + 1;
		for (const layer of project.layers ?? []) {
			// Null versi lama mengambil rentang dari keyframe, bukan dari layer.end.
			if (layer.type === 'null' && !layer.batang) {
				const frames = Object.values(layer.keys ?? {}).flatMap((keys) => Array.isArray(keys) ? keys.map((key) => key.f) : []).filter(Number.isSafeInteger);
				if (frames.length) {
					const mulai = Math.min(...frames), akhirNull = Math.max(Math.max(...frames), mulai + 1);
					if (akhirNull === akhirProyekLama) {
						layer.start = mulai;
						layer.end = frameTarget;
						layer.batang = true;
					}
				}
			} else if (layer.end === akhirProyekLama) layer.end = frameTarget;
		}
	}
	onProgress('Menyiapkan browser render', 0);
	await ensureBrowser();
	onProgress('Menyiapkan adegan', 0.02);
	const serveUrl = await bundelProyek(slug, bundle, onProgress);
	// sampelMaks (Ekspor cepat): batas Jumlah sampel Motion Blur untuk semua layer, tanpa mengubah proyek
	const inputProps = {project: o.sampelMaks ? {...project, sampelMaks: o.sampelMaks} : project};
	// angle = WebGL lewat GPU, dibutuhkan adegan kode yang memakai HtmlInCanvas (fisheye, motion blur).
	// disable-accelerated-2d-canvas: Motion Blur menggambar adegan berkali-kali ke kanvas 2D; di GPU cache hurufnya rusak
	// pada teks besar yang di-zoom (huruf berantakan / bayangan kotak-kotak di MP4). Kanvas 2D di CPU = bersih, sedikit lebih lambat.
	const chromiumOptions = {gl: 'angle', flags: {'disable-accelerated-2d-canvas': true}};
	const composition = await selectComposition({serveUrl, id: 'Proyek', inputProps, chromiumOptions});
	cekBatal();
	const codec = jenis === 'gambar' ? (o.formatDiam ?? 'png') : jenis === 'audio' ? (o.formatAudio ?? 'mp3') : (o.codec ?? 'h264');
	const nama = path.basename(String(o.nama ?? '')).replace(/[<>:"|?*]/g, '_').trim() || slug;
	const out = path.join(EKSPOR, nama + '.' + EXT[codec]);
	const skala = o.skala > 0 ? o.skala : 1;
	if (jenis === 'gambar') {
		onProgress('Merender gambar', 0.5);
		await renderStill({composition, serveUrl, inputProps, chromiumOptions, frame: o.frameDiam ?? 0, output: out, overwrite: true, cancelSignal,
			imageFormat: codec, scale: skala, ...(codec === 'jpeg' && o.jpegKualitas != null ? {jpegQuality: o.jpegKualitas} : {})});
		return out;
	}
	const video = jenis === 'video', gif = codec === 'gif';
	const akhir = composition.durationInFrames - 1, dari = Math.max(0, o.dari ?? 0), sampai = Math.min(akhir, o.sampai ?? akhir);
	// Gradasi halus (bawaan menyala): tanpa ini frame JPEG + H.264 8-bit membuat fade dan gradasi bergaris.
	const ff = video && !gif && (codec === 'h264' || codec === 'h265') && o.halus !== false ? await cariFfmpeg() : null;
	const perantara = ff ? path.join(TMP, 'perantara-' + slug + '.mov') : null;
	const rentang = dari > 0 || sampai < akhir ? {frameRange: [dari, sampai]} : {};
	const progres = ff ? (p) => onProgress('Merender', 0.1 + p * 0.75) : (p) => onProgress('Merender', 0.1 + p * 0.9);
	// Ekspor bertahap (otomatis, MP4): video dipotong per POTONG frame. Potongan yang isinya sama dengan ekspor sebelumnya (kode
	// adegan, media, pengaturan, dan layer yang aktif di rentang itu beserta induknya) dipakai lagi dari cache; hanya potongan
	// yang berubah dirender. Suara dirender sekali untuk seluruh rentang, lalu semuanya disambung ffmpeg tanpa encode ulang.
	// Frame perantara mode halus: PNG (bawaan) atau JPEG 95 (lebih cepat). Kecepatan encode jalur biasa: preset x264 Remotion.
	const perantaraFrame = o.perantara === 'jpeg' ? {imageFormat: 'jpeg', jpegQuality: 95} : {imageFormat: 'png'};
	const presetRemotion = codec === 'h264' && PRESET[o.kecepatan] ? {x264Preset: PRESET[o.kecepatan]} : {};
	const fpsLain = o.fps > 0 && o.fps !== composition.fps;
	const ffSambung = video && (codec === 'h264' || codec === 'h265') && (ff || !fpsLain) ? ff ?? (await cariFfmpeg()) : null;
	if (ffSambung) {
		const halus = !!ff;
		const dirC = path.join(TMP, 'potongan-' + slug);
		await fs.mkdir(dirC, {recursive: true});
		const sidik = {kode: await sidikFolder(serveUrl, true), media: await sidikFolder(path.join(dirOf(slug), 'media')), v: 1,
			opsi: {codec, halus, skala, crf: o.crf, kualitas: o.kualitas, bitrate: o.bitrate, pixel: o.pixel, formatFrame: o.formatFrame, jpegKualitas: o.jpegKualitas, kecepatan: o.kecepatan, perantara: o.perantara},
			umum: {...inputProps.project, layers: undefined}};
		const semua = inputProps.project.layers ?? [], byId = new Map(semua.map((l) => [l.id, l]));
		const potongan = [];
		for (let a = dari; a <= sampai; ) {
			const b = Math.min(sampai, (Math.floor(a / POTONG) + 1) * POTONG - 1);
			const pakai = new Set();
			for (const l of semua) if ((l.start ?? 0) <= b + 2 && (l.end ?? Infinity) >= a - 2) for (let x = l; x && !pakai.has(x.id); x = byId.get(x.parent)) pakai.add(x.id);
			const kunci = createHash('sha1').update(JSON.stringify({...sidik, a, b, layers: semua.filter((l) => pakai.has(l.id)).map((l) => potongKunci(l, a - 2, b + 2))})).digest('hex').slice(0, 24);
			potongan.push({a, b, file: path.join(dirC, kunci + (halus ? '.mov' : '.mp4'))});
			a = b + 1;
		}
		const perlu = potongan.filter((p) => !existsSync(p.file));
		const total = perlu.reduce((n, p) => n + p.b - p.a + 1, 0) || 1, porsi = halus ? 0.7 : 0.8;
		let selesai = 0;
		for (const p of perlu) {
			cekBatal();
			const sementara = p.file.replace(/(\.\w+)$/, '-tmp$1'), n = p.b - p.a + 1;
			await renderMedia({
				composition, serveUrl, inputProps, chromiumOptions, concurrency: renderConcurrency, overwrite: true, cancelSignal, frameRange: [p.a, p.b], muted: true, scale: skala, outputLocation: sementara,
				...(halus
					? {codec: 'prores', proResProfile: 'hq', pixelFormat: 'yuv422p10le', ...perantaraFrame}
					: {codec, imageFormat: o.formatFrame ?? 'jpeg', ...presetRemotion,
						...(o.formatFrame !== 'png' && o.jpegKualitas != null ? {jpegQuality: o.jpegKualitas} : {}),
						...(o.pixel ? {pixelFormat: o.pixel} : {}),
						...(o.kualitas === 'bitrate' && o.bitrate ? {videoBitrate: o.bitrate} : {}),
						...(o.kualitas !== 'bitrate' && o.crf != null ? {crf: o.crf} : {})}),
				onProgress: ({progress}) => onProgress('Merender', 0.1 + (porsi * (selesai + progress * n)) / total),
			});
			await fs.rename(sementara, p.file);
			selesai += n;
		}
		for (const p of potongan) await fs.utimes(p.file, new Date(), new Date()).catch(() => {});
		cekBatal();
		onProgress('Menyambung potongan', 0.1 + porsi);
		const suara = o.bisu ? null : path.join(TMP, 'suara-' + slug + '.wav');
		if (suara) await renderMedia({composition, serveUrl, inputProps, chromiumOptions, overwrite: true, cancelSignal, frameRange: [dari, sampai], codec: 'wav', outputLocation: suara});
		const daftar = path.join(TMP, 'sambung-' + slug + '.txt');
		await fs.writeFile(daftar, potongan.map((p) => `file '${p.file.replace(/\\/g, '/')}'`).join('\n'));
		const sambungan = halus ? perantara : out;
		try {
			await jalankanFf(ffSambung, ['-f', 'concat', '-safe', '0', '-i', daftar, ...(suara ? ['-i', suara, '-map', '0:v', '-map', '1:a', '-c:a', halus ? 'pcm_s16le' : 'aac', ...(halus ? [] : ['-b:a', '192k'])] : ['-map', '0:v']),
				'-c:v', 'copy', '-t', String((sampai - dari + 1) / composition.fps), ...(halus ? [] : ['-movflags', '+faststart']), sambungan], batal);
		} finally { await fs.rm(daftar, {force: true}); if (suara) await fs.rm(suara, {force: true}); }
		// cache lama (tidak dipakai CACHE_HARI hari) dibuang
		for (const e of await fs.readdir(dirC).catch(() => [])) {
			const f = path.join(dirC, e), st = await fs.stat(f).catch(() => null);
			if (st && e !== SETELAN && (Date.now() - st.mtimeMs > CACHE_HARI * 864e5 || e.includes('-tmp'))) await fs.rm(f, {force: true});
		}
		// setelan ekspor ini, untuk tombol "Samakan dengan ekspor terakhir" (supaya potongan cache terpakai lagi)
		await fs.writeFile(path.join(dirC, SETELAN), JSON.stringify(o, null, '\t'));
	} else await renderMedia({
		// bersamaan 4 (bawaan): adegan kode yang berat (motion blur, fisheye) memakan sekitar 6 GB RAM pada 8
		composition, serveUrl, inputProps, chromiumOptions, concurrency: renderConcurrency, overwrite: true, cancelSignal, ...rentang,
		...(ff
			// perantara hampir tanpa kehilangan: frame PNG -> ProRes 10-bit (di-encode ke MP4 pada tahap 2)
			? {codec: 'prores', outputLocation: perantara, proResProfile: 'hq', pixelFormat: 'yuv422p10le', ...perantaraFrame, scale: skala, muted: !!o.bisu}
			: {
				codec, outputLocation: out, ...presetRemotion,
				...(video ? {scale: skala, muted: gif || !!o.bisu, imageFormat: o.formatFrame ?? 'jpeg'} : {}),
				...(video && o.formatFrame !== 'png' && o.jpegKualitas != null ? {jpegQuality: o.jpegKualitas} : {}),
				...(video && !gif && o.pixel ? {pixelFormat: o.pixel} : {}),
				...(CRF.has(codec) && o.kualitas === 'bitrate' && o.bitrate ? {videoBitrate: o.bitrate} : {}),
				...(CRF.has(codec) && o.kualitas !== 'bitrate' && o.crf != null ? {crf: o.crf} : {}),
				...(codec === 'prores' ? {proResProfile: o.proRes ?? 'hq'} : {}),
				...(gif ? {everyNthFrame: o.tiapN ?? 1, numberOfGifLoops: o.loop ?? null} : {}),
				// fps lain: frame proyek tetap dirender, ffmpeg membuang / mengulang frame saat menyusun (durasi dan kecepatan tetap)
				...(video && !gif && o.fps > 0 && o.fps !== composition.fps
					? {ffmpegOverride: ({args}) => (args.includes('copy') ? args : [...args.slice(0, -1), '-r', String(o.fps), args.at(-1)])} // langkah yang meng-encode video (bukan yang menyalin)
					: {}),
			}),
		onProgress: ({progress}) => progres(progress),
	});
	if (ff) {
		try {
			onProgress('Menghaluskan gradasi', 0.85);
			await haluskan(ff, perantara, out, {codec, crf: o.kualitas !== 'bitrate' ? o.crf : null, bitrate: o.kualitas === 'bitrate' ? o.bitrate : null,
				pix: o.pixel ?? 'yuv420p', fps: o.fps, gpu: !!o.gpu, kecepatan: o.kecepatan, detik: (sampai - dari + 1) / composition.fps, bisu: !!o.bisu}, (p) => onProgress('Menghaluskan gradasi', 0.85 + p * 0.15), batal);
		} finally { await fs.rm(perantara, {force: true}); }
	}
	return out;
}

/**
 * File kode di folder proyek ada di luar app/, jadi import paket ('remotion', 'zod', ...) dari sana
 * dicari di node_modules editor, sama seperti saat ekspor.
 */
const kodeResolver = {
	name: 'motionstudio-kode',
	enforce: 'pre',
	async resolveId(id, importer) {
		if (!importer || id.startsWith('.') || id.startsWith('/') || id.startsWith('\0') || path.isAbsolute(id)) return null;
		if (!path.resolve(importer.split('?')[0]).startsWith(ROOT + path.sep)) return null;
		return this.resolve(id, path.join(APP, 'src', 'main.tsx'), {skipSelf: true});
	},
};

/** Plugin Vite: API proyek, file media, pantau perubahan dari luar, ekspor. */
export function proyekPlugin() {
	const written = new Map(); // isi terakhir yang ditulis editor sendiri, supaya tidak memicu muat ulang
	return [kodeResolver, {
		name: 'motionstudio-proyek',
		async configureServer(server) {
			server.watcher.add(ROOT);
			// Snapshot file adegan aktif agar isi sebelum perubahan bisa dicadangkan.
			// Folder cadangan tidak pernah dipantau sebagai sumber adegan aktif.
			const kodeSnapshot = new Map();
			const adeganRoot = (slug) => path.join(dirOf(slug), 'kode', 'adegan');
			const walkAdegan = async (dir) => {
				for (const ent of await fs.readdir(dir, {withFileTypes: true}).catch(() => [])) {
					const f = path.join(dir, ent.name);
					if (ent.isDirectory()) await walkAdegan(f);
					else if (ent.isFile() && KODE_FILE.test(ent.name)) kodeSnapshot.set(f, await fs.readFile(f, 'utf8').catch(() => ''));
				}
			};
			for (const ent of await fs.readdir(ROOT, {withFileTypes: true}).catch(() => [])) {
				if (ent.isDirectory()) await walkAdegan(adeganRoot(ent.name));
			}
			// Cadangan kode: versi lama tersimpan di kode/cadangan/<adegan>/<adegan>-v012-20261217-0934.tsx.
			// Simpan beruntun dalam 10 detik = satu versi (yang diambil keadaan sebelum rentetan itu); paling banyak 30 versi per adegan.
			const BAK_MAX = 30, BAK_JEDA = 10_000;
			const stempel = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}`; }; // waktu lokal
			const cadangkanVersi = async (f, isiLama, paksa = false) => {
				const slug = path.relative(ROOT, f).split(path.sep)[0];
				const ext = path.extname(f), nama = path.basename(f, ext);
				const dir = path.join(dirOf(slug), 'kode', 'cadangan', nama);
				await fs.mkdir(dir, {recursive: true});
				const ada = (await fs.readdir(dir)).filter((x) => x.startsWith(nama + '-v') && x.endsWith(ext))
					.map((x) => ({x, n: Number(/-v(\d+)/.exec(x.slice(nama.length))?.[1] ?? 0)})).sort((a, b) => a.n - b.n);
				const akhir = ada.at(-1);
				if (!paksa && akhir && Date.now() - (await fs.stat(path.join(dir, akhir.x))).mtimeMs < BAK_JEDA) return null;
				const backup = path.join(dir, `${nama}-v${String((akhir?.n ?? 0) + 1).padStart(3, '0')}-${stempel()}${ext}`);
				await fs.writeFile(backup, isiLama);
				for (const lama of ada.slice(0, Math.max(0, ada.length + 1 - BAK_MAX))) await fs.rm(path.join(dir, lama.x), {force: true});
				return backup;
			};
			// Cadangan proyek.json (layer, keyframe): paling sering tiap 10 menit, simpan 20 terakhir di arsip/proyek-json/.
			const proyekSnap = new Map(), proyekBak = new Map();
			for (const ent of await fs.readdir(ROOT, {withFileTypes: true}).catch(() => [])) {
				if (ent.isDirectory()) { const t = await fs.readFile(fileOf(ent.name), 'utf8').catch(() => null); if (t != null) proyekSnap.set(ent.name, t); }
			}
			const cadangkanProyek = async (slug, text) => {
				const lama = proyekSnap.get(slug);
				if (lama !== undefined && lama !== text && Date.now() - (proyekBak.get(slug) ?? 0) > 600_000) {
					proyekBak.set(slug, Date.now());
					const dir = path.join(dirOf(slug), 'arsip', 'proyek-json');
					await fs.mkdir(dir, {recursive: true});
					await fs.writeFile(path.join(dir, `proyek-${stempel()}.json`), lama);
					const semua = (await fs.readdir(dir)).filter((x) => /^proyek-.*\.json$/.test(x)).sort();
					for (const x of semua.slice(0, Math.max(0, semua.length - 20))) await fs.rm(path.join(dir, x), {force: true});
				}
				proyekSnap.set(slug, text);
			};
			const onKodeChange = async (f) => {
				const abs = path.resolve(f);
				if (!abs.startsWith(path.join(ROOT, path.sep)) || !abs.includes(path.join('kode', 'adegan') + path.sep) || !KODE_FILE.test(abs)) return;
				const isiBaru = await fs.readFile(abs, 'utf8').catch(() => null);
				if (isiBaru == null) return;
				const lama = kodeSnapshot.get(abs);
				if (lama !== undefined && lama !== isiBaru) await cadangkanVersi(abs, lama);
				kodeSnapshot.set(abs, isiBaru);
			};
			server.watcher.on('change', onKodeChange);
			server.watcher.on('add', onKodeChange);
			const onFile = async (f) => {
				if (path.basename(f) !== 'proyek.json' || path.dirname(path.dirname(f)) !== ROOT) return;
				const slug = path.basename(path.dirname(f));
				// file besar yang ditulis sedikit demi sedikit (mis. dari Python) bisa terbaca setengah jadi: coba lagi sebentar
				let text = null;
				for (let i = 0; i < 20; i++) {
					text = await fs.readFile(f, 'utf8').catch(() => null);
					try { JSON.parse(text); break; } catch { text = null; await new Promise((r) => setTimeout(r, 150)); }
				}
				if (text != null) await cadangkanProyek(slug, text).catch(() => {});
				if (text == null || text === written.get(slug)) return;
				written.set(slug, text);
				server.ws.send({type: 'custom', event: 'proyek:berubah', data: {slug}});
			};
			server.watcher.on('change', onFile);
			server.watcher.on('add', onFile);

			server.middlewares.use(async (req, res, next) => {
				const url = new URL(req.url, 'http://x');
				const q = url.searchParams, json = (v, code = 200) => { res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(v)); };
				try {
					if (url.pathname.startsWith('/proyek-files/')) return await sendFile(req, res, path.join(dirOf(decodeURIComponent(url.pathname.split('/')[2])), ...url.pathname.split('/').slice(3).map(decodeURIComponent)));
					if (!url.pathname.startsWith('/api/')) return next();
					const slug = q.get('slug');
					switch (`${req.method} ${url.pathname}`) {
						case 'GET /api/proyek': return json(await list());
						case 'GET /api/ekspor/terakhir': {
							// null kalau belum pernah ekspor video atau potongan cache-nya sudah terbuang (tombol Ekspor perbaikan nonaktif)
							const dirC = path.join(TMP, 'potongan-' + slug), ada = (await fs.readdir(dirC).catch(() => [])).some((e) => /^[0-9a-f]{24}\.(mov|mp4)$/.test(e));
							return json(ada ? JSON.parse(await fs.readFile(path.join(dirC, SETELAN), 'utf8').catch(() => 'null')) : null);
						}
						case 'GET /api/proyek/isi': {
							const text = await fs.readFile(fileOf(slug), 'utf8');
							written.set(slug, text);
							return json(JSON.parse(text));
						}
						case 'PUT /api/proyek/isi': {
							const p = JSON.parse((await body(req)).toString('utf8')), text = JSON.stringify(p, null, '\t');
							await fs.mkdir(path.join(dirOf(slug), 'media'), {recursive: true});
							written.set(slug, text);
							await fs.writeFile(fileOf(slug), text);
							return json({ok: true});
						}
						case 'POST /api/proyek/baru': {
							const p = JSON.parse((await body(req)).toString('utf8'));
							let s = slugify(p.name), n = 2;
							while (existsSync(path.join(ROOT, s))) s = slugify(p.name) + '-' + n++;
							const projectDir = path.join(ROOT, s);
							// Struktur baku proyek baru; proyek lama tidak dimigrasikan atau diubah.
							for (const folder of ['media', 'kode/adegan', 'kode/cadangan', 'pratinjau', 'alat', 'arsip', 'dokumentasi']) {
								await fs.mkdir(path.join(projectDir, folder), {recursive: true});
							}
							await fs.writeFile(fileOf(s), JSON.stringify(p, null, '\t'));
							await fs.writeFile(path.join(projectDir, 'editan-manual.json'), JSON.stringify({editan: []}, null, '\t'));
							await fs.writeFile(path.join(projectDir, 'kode', 'README.md'), [
								'# Kode proyek', '',
								'- `adegan/`: satu file kode aktif untuk setiap adegan.',
								'- `cadangan/`: versi sebelumnya yang dibuat otomatis setiap file adegan disimpan ulang.',
								'- File di `cadangan/` hanya untuk pemulihan; tidak dimuat sebagai layer dan tidak ikut render.',
								'- File kode lama langsung di folder ini tetap didukung untuk kompatibilitas.',
								'- Pratinjau HTML masuk `../pratinjau/`, skrip bantu (bangun, pindai) ke `../alat/`, versi lama / percobaan ke `../arsip/`.',
								'', 'Setiap file adegan harus memiliki `export default` berupa komponen React.',
							].join('\n') + '\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'cadangan', 'README.md'), '# Cadangan kode adegan\n\nSetiap penyimpanan ulang file di kode/adegan akan menyimpan isi sebelumnya sebagai file versi baru di folder adegan masing-masing. Jangan mengedit file cadangan langsung.\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'adegan', 'scene-01.tsx'), [
								"import {AbsoluteFill} from 'remotion';",
								"import {Elemen, Gambar, Teks} from '@motionstudio/adegan';", '',
								'/**',
								' * Adegan awal. Teks, Gambar, dan Elemen dari @motionstudio/adegan otomatis muncul di panel kanan (Isi adegan):',
								' * teks dan foto bisa diganti, dan tiap item bisa digeser / diputar / diskalakan sendiri-sendiri.',
								' * id harus unik di satu proyek. Duplikat file ini untuk adegan berikutnya.',
								' */',
								'export default function Scene01() {',
								'\treturn (',
								"\t\t<AbsoluteFill style={{background: '#10131b', color: 'white', fontFamily: 'Segoe UI, sans-serif'}}>",
								'\t\t\t<Teks id="adegan1/judul" label="Judul" as="div" style={{position: \'absolute\', left: 80, top: 160, fontSize: 96, fontWeight: 700}}>Judul video</Teks>',
								'\t\t\t<Elemen id="adegan1/kartu" label="Kartu" style={{position: \'absolute\', left: 80, top: 360, width: 600, padding: 32, borderRadius: 28, background: \'#1e2536\'}}>',
								'\t\t\t\t<Teks id="adegan1/isi" label="Isi kartu" as="div" style={{fontSize: 40}}>Ganti teks ini dari panel kanan.</Teks>',
								'\t\t\t</Elemen>',
								'\t\t</AbsoluteFill>',
								'\t);',
								'}', '',
							].join('\n'));
							await fs.writeFile(path.join(projectDir, 'dokumentasi', 'README.md'), [
								'# Dokumentasi proyek', '',
								'Catat tujuan video, alur adegan, sumber aset, dan pengaturan render di folder ini.', '',
								'- `proyek.json`: timeline, layer, keyframe, dan pengaturan proyek.',
								'- `editan-manual.json`: perubahan manual dari editor.',
								'- `media/`: aset gambar, video, dan audio.',
								'- `kode/`: komponen adegan dan kode pendukung.',
							].join('\n') + '\n');
							await fs.writeFile(path.join(projectDir, 'dokumentasi', 'catatan-perubahan.md'), '# Catatan perubahan\n\n## Perubahan terbaru\n\n- Proyek dibuat.\n');
							return json({slug: s});
						}
						case 'POST /api/media': {
							const name = path.basename(q.get('nama') ?? 'file').replace(/[<>:"|?*]/g, '_'), dir = path.join(dirOf(slug), 'media');
							await fs.mkdir(dir, {recursive: true});
							const ext = path.extname(name), base = name.slice(0, name.length - ext.length);
							let f = name, n = 2;
							while (existsSync(path.join(dir, f))) f = `${base}-${n++}${ext}`;
							await fs.writeFile(path.join(dir, f), await body(req));
							return json({src: 'media/' + f});
						}
						// daftar isi seluruh video (panel kanan): satu pekerjaan sekaligus
						case 'POST /api/daftar-isi': {
							if (daftarJob.state === 'jalan') return json(daftarJob);
							daftarJob = {state: 'jalan', slug, stage: 'Mulai', progress: 0};
							daftarIsiVideo(slug, (stage, progress) => Object.assign(daftarJob, {stage, progress}))
								.then(() => { daftarJob = {state: 'selesai', slug, progress: 1}; })
								.catch((e) => { daftarJob = {state: 'gagal', slug, error: String(e?.message ?? e)}; });
							return json(daftarJob);
						}
						case 'GET /api/daftar-isi': return json(daftarJob);
						case 'POST /api/ekspor': {
							if (job.state === 'jalan') return json({error: 'Masih ada ekspor yang berjalan'}, 409);
							const opsi = JSON.parse((await body(req)).toString('utf8') || '{}');
							job = {state: 'jalan', slug, stage: 'Mulai', progress: 0};
							batalJob = {};
							const b = batalJob;
							exportProject(slug, (stage, progress) => Object.assign(job, {stage, progress}), opsi, b)
								.then((out) => { job = {state: 'selesai', slug, out, progress: 1}; })
								.catch((e) => { job = b.sudah ? {state: 'batal', slug} : {state: 'gagal', slug, error: String(e?.message ?? e)}; });
							return json(job);
						}
						// editan manual dari editor (lihat manual.mjs): dicatat, dan dicek setelah proyek diubah dari terminal
						case 'POST /api/proyek/manual': return json({jumlah: await catatManual(dirOf(slug), JSON.parse((await body(req)).toString('utf8')))});
						case 'GET /api/proyek/manual/cek': return json(cekManual(JSON.parse(await fs.readFile(fileOf(slug), 'utf8')), await bacaManual(dirOf(slug))));
						case 'GET /api/ekspor': return json(job);
						case 'POST /api/ekspor/batal': {
							if (job.state === 'jalan') { batalJob.cancel?.(); batalJob.sudah = true; job.stage = 'Membatalkan'; }
							return json(job);
						}
						case 'GET /api/font': return json(await fonts());
						case 'GET /api/kode': return json(await kodeFiles(slug));
						case 'GET /api/kode/cadangan': {
							const root = path.join(dirOf(slug), 'kode', 'cadangan'), out = [];
							const walk = async (dir) => {
								for (const ent of await fs.readdir(dir, {withFileTypes: true}).catch(() => [])) {
									const f = path.join(dir, ent.name);
									if (ent.isDirectory()) await walk(f);
									else if (ent.isFile() && KODE_FILE.test(ent.name)) out.push(path.relative(dirOf(slug), f).split(path.sep).join('/'));
								}
							};
							await walk(root);
							return json(out.sort());
						}
						case 'POST /api/kode/pulihkan': {
							const data = JSON.parse((await body(req)).toString('utf8') || '{}');
							const rel = String(data.backup ?? '').replace(/\\/g, '/');
							if (!rel.startsWith('kode/cadangan/') || rel.split('/').includes('..') || !KODE_FILE.test(rel)) return json({error: 'Path cadangan tidak valid'}, 400);
							const source = path.resolve(dirOf(slug), ...rel.split('/'));
						const root = path.resolve(dirOf(slug), 'kode', 'cadangan') + path.sep;
						if (!source.startsWith(root)) return json({error: 'Path cadangan tidak valid'}, 400);
						const isi = await fs.readFile(source, 'utf8');
						const nama = path.basename(source).replace(/-v\d+(-\d{8}-\d{4})?(?=\.[^.]+$)/, '');
						const target = path.join(dirOf(slug), 'kode', 'adegan', nama);
						await fs.mkdir(path.dirname(target), {recursive: true});
						const current = await fs.readFile(target, 'utf8').catch(() => null);
						if (current != null && current !== isi) await cadangkanVersi(target, current, true);
						await fs.writeFile(target, isi);
						kodeSnapshot.set(target, isi);
						return json({ok: true, scene: 'kode/adegan/' + nama});
						}
						case 'POST /api/buka-folder': {
							// tampilkan file hasil ekspor di File Explorer
							spawn('explorer', job.out ? ['/select,', job.out] : [EKSPOR], {detached: true, stdio: 'ignore'}).unref();
							return json({ok: true});
						}
					}
					json({error: 'tidak dikenal'}, 404);
				} catch (e) {
					json({error: String(e?.message ?? e)}, 500);
				}
			});
		},
	}];
}
