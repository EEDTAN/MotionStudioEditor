/**
 * Sisi server MotionStudioEditor (jalan di dalam dev server Vite, dan dipakai `npm run ekspor`).
 * Setiap proyek = satu folder D:\MotionStudioEditor\proyek\<nama>\ berisi proyek.json + media\.
 * proyek.json boleh diubah dari luar (misalnya dari terminal); editor langsung memuat ulang.
 */
import {createReadStream, existsSync, mkdirSync} from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFile, spawn} from 'node:child_process';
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
let batalJob = {}; // diisi exportProject: cancel() menghentikan ekspor yang berjalan
const EXT = {h264: 'mp4', h265: 'mp4', vp9: 'webm', prores: 'mov', gif: 'gif', mp3: 'mp3', wav: 'wav', aac: 'aac', png: 'png', jpeg: 'jpg'};
const CRF = new Set(['h264', 'h265', 'vp9']); // codec yang memakai CRF / bitrate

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
	batal.cancel = () => { batal.sudah = true; cancel(); };
	const cekBatal = () => { if (batal.sudah) throw new Error('Ekspor dibatalkan'); };
	const project = JSON.parse(await fs.readFile(fileOf(slug), 'utf8'));
	onProgress('Menyiapkan browser render', 0);
	await ensureBrowser();
	onProgress('Menyiapkan adegan', 0.02);
	const serveUrl = await bundle({
		entryPoint: path.join(APP, 'src', 'render', 'index.ts'),
		publicDir: dirOf(slug), // media proyek dibaca lewat staticFile('media/...')
		outDir: path.join(TMP, 'bundle-' + slug),
		onProgress: (p) => onProgress('Menyiapkan adegan', 0.02 + (p / 100) * 0.08),
		// adegan kode: file di proyek/<nama>/kode/ ikut dibundel, dan paket npm-nya dicari di node_modules editor
		webpackOverride: (c) => ({
			...c,
			resolve: {...c.resolve, modules: [path.join(APP, 'node_modules'), 'node_modules'], alias: {...c.resolve?.alias, '@kode-proyek': kodeDir(slug)}},
		}),
	});
	const inputProps = {project};
	// angle = WebGL lewat GPU, dibutuhkan adegan kode yang memakai HtmlInCanvas (fisheye, motion blur)
	const chromiumOptions = {gl: 'angle'};
	const composition = await selectComposition({serveUrl, id: 'Proyek', inputProps, chromiumOptions});
	cekBatal();
	const jenis = o.jenis ?? 'video';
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
	await renderMedia({
		// bersamaan 4 (bawaan): adegan kode yang berat (motion blur, fisheye) memakan sekitar 6 GB RAM pada 8
		composition, serveUrl, inputProps, chromiumOptions, concurrency: o.bersamaan ?? 4, codec, outputLocation: out, overwrite: true, cancelSignal,
		...(dari > 0 || sampai < akhir ? {frameRange: [dari, sampai]} : {}),
		...(video ? {scale: skala, muted: gif || !!o.bisu, imageFormat: o.formatFrame ?? 'jpeg'} : {}),
		...(video && o.formatFrame !== 'png' && o.jpegKualitas != null ? {jpegQuality: o.jpegKualitas} : {}),
		...(video && !gif && o.pixel ? {pixelFormat: o.pixel} : {}),
		...(CRF.has(codec) && o.kualitas === 'bitrate' && o.bitrate ? {videoBitrate: o.bitrate} : {}),
		...(CRF.has(codec) && o.kualitas !== 'bitrate' && o.crf != null ? {crf: o.crf} : {}),
		...(codec === 'prores' ? {proResProfile: o.proRes ?? 'hq'} : {}),
		...(gif ? {everyNthFrame: o.tiapN ?? 1, numberOfGifLoops: o.loop ?? null} : {}),
		// fps lain: frame proyek tetap dirender, ffmpeg membuang / mengulang frame saat menyusun (durasi dan kecepatan tetap)
		...(video && !gif && ((o.fps > 0 && o.fps !== composition.fps) || o.deband)
			? {ffmpegOverride: ({args}) => {
				if (args.includes('copy')) return args;
				const a = [...args];
				if (o.deband) {
					const at = a.findIndex((v) => v === '-vf' || v === '-filter:v');
					if (at >= 0 && a[at + 1]) a[at + 1] += ',gradfun=strength=1.2:radius=16';
					else a.splice(Math.max(0, a.length - 1), 0, '-vf', 'gradfun=strength=1.2:radius=16');
				}
				if (o.fps > 0 && o.fps !== composition.fps) a.splice(Math.max(0, a.length - 1), 0, '-r', String(o.fps));
				return a;
			}} : {}),
		onProgress: ({progress}) => onProgress('Merender', 0.1 + progress * 0.9),
	});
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
			const cadangkanVersi = async (f, isiLama) => {
				const slug = path.basename(path.dirname(path.dirname(path.dirname(f))));
				const ext = path.extname(f), nama = path.basename(f, ext);
				const dir = path.join(dirOf(slug), 'kode', 'cadangan', nama);
				await fs.mkdir(dir, {recursive: true});
				const existing = await fs.readdir(dir).catch(() => []);
				const nums = existing.map((x) => {
					if (!x.startsWith(nama + '-v') || !x.endsWith(ext)) return 0;
					const n = Number(x.slice((nama + '-v').length, -ext.length));
					return Number.isInteger(n) ? n : 0;
				});
				const next = Math.max(0, ...nums) + 1;
				const backup = path.join(dir, nama + '-v' + String(next).padStart(3, '0') + ext);
				await fs.writeFile(backup, isiLama);
				return backup;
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
							for (const folder of ['media', 'kode/adegan', 'kode/cadangan', 'dokumentasi']) {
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
								'', 'Setiap file adegan harus memiliki `export default` berupa komponen React.',
							].join('\n') + '\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'cadangan', 'README.md'), '# Cadangan kode adegan\n\nSetiap penyimpanan ulang file di kode/adegan akan menyimpan isi sebelumnya sebagai file versi baru di folder adegan masing-masing. Jangan mengedit file cadangan langsung.\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'adegan', 'scene-01.tsx'), [
								"import {AbsoluteFill} from 'remotion';", '',
								'/** Adegan awal. Duplikat file ini untuk scene berikutnya. */',
								'export default function Scene01() {',
								"\treturn <AbsoluteFill style={{background: '#10131b'}} />;",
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
						const nama = path.basename(source).replace(/-v\d+(?=\.[^.]+$)/, '');
						const target = path.join(dirOf(slug), 'kode', 'adegan', nama);
						await fs.mkdir(path.dirname(target), {recursive: true});
						const current = await fs.readFile(target, 'utf8').catch(() => null);
						if (current != null && current !== isi) await cadangkanVersi(target, current);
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
).exec(x)?.[1]).filter(Boolean).map(Number);
				const next = Math.max(0, ...nums) + 1;
				const backup = path.join(dir, `${nama}-v${String(next).padStart(3, '0')}${ext}`);
				await fs.writeFile(backup, isiLama);
				return backup;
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
							for (const folder of ['media', 'kode/adegan', 'kode/final', 'kode/bersama', 'kode/draft', 'kode/arsip', 'dokumentasi']) {
								await fs.mkdir(path.join(projectDir, folder), {recursive: true});
							}
							await fs.writeFile(fileOf(s), JSON.stringify(p, null, '\t'));
							await fs.writeFile(path.join(projectDir, 'editan-manual.json'), JSON.stringify({editan: []}, null, '\t'));
							await fs.writeFile(path.join(projectDir, 'kode', 'README.md'), [
								'# Folder kode proyek', '',
								'- `adegan/`: satu komponen untuk setiap scene/adegan.',
								'- `final/`: komponen final yang siap dipakai.',
								'- `bersama/`: komponen/helper yang dipakai beberapa adegan.',
								'- `draft/`: eksperimen; tidak tersedia sebagai layer aktif dan tidak ikut render.',
								'- `arsip/`: versi lama; tidak tersedia sebagai layer aktif dan tidak ikut render.',
								'- File kode langsung di folder ini tetap didukung untuk kompatibilitas proyek lama.',
								'', 'Setiap file adegan harus memiliki `export default` berupa komponen React.',
							].join('\n') + '\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'adegan', 'scene-01.tsx'), [
								"import {AbsoluteFill} from 'remotion';", '',
								'/** Adegan awal. Duplikat file ini untuk scene berikutnya. */',
								'export default function Scene01() {',
								"\treturn <AbsoluteFill style={{background: '#10131b'}} />;",
								'}', '',
							].join('\n'));
							await fs.writeFile(path.join(projectDir, 'kode', 'final', 'README.md'), '# Kode final\n\nSimpan komponen yang sudah diperiksa dan siap dipakai di folder ini.\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'bersama', 'README.md'), '# Komponen bersama\n\nSimpan komponen dan utilitas yang digunakan oleh beberapa adegan di sini.\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'draft', 'README.md'), '# Draft / eksperimen\n\nKode di folder ini disimpan sebagai bahan kerja dan tidak dimuat ke daftar adegan atau render.\n');
							await fs.writeFile(path.join(projectDir, 'kode', 'arsip', 'README.md'), '# Arsip kode\n\nSimpan versi lama di sini. Kode arsip tidak dimuat ke daftar adegan atau render.\n');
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
