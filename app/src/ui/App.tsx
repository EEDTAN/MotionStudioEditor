import {Player, type PlayerRef} from '@remotion/player';
import {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {addKeysAt, addLayer, byId, canCut, copyKeys, cutLayer, cutLeft, cutRight, dupLayer, keyTargets, pasteKeys, removeLayer, setValue, type CutMode, type KeyClip, removeKeysAt, nilaiAkhirNull, jagaSesudah, allKeyRefs, removeKeyRefs, type KSel} from '../model/ops';
import {isNull, propLabel, TYPE, valueAt, type AnyProp, type LayerType} from '../model/project';
import {createProject, exportStatus, listKode, listProjects, loadProject, mediaBase, openExportFolder, saveProject, startExport, uploadMedia, type ExportJob, catatManual, cekManual} from '../model/files';
import {sampleProject, type Project} from '../model/project';
import {useProject} from '../model/store';
import {Scene, textFont, textPad, type SceneProps} from '../scene/Scene';
import {Icon, Logo} from './icons';
import {kodeLoader} from './kode';
import {ProjectDialog, type DialogMode, type Settings} from './ProjectDialog';
import {EksporDialog, type Ekspor} from './EksporDialog';
import {KurvaTab} from './KurvaTab';
import type {Fokus} from './IsiAdegan';
import {bedaProyek, type Editan} from '../model/manual';
import {RightPanel} from './RightPanel';
import {dragWin, Timeline, ZMAX, ZMIN} from './Timeline';

const SHEET: [LayerType, string][] = [['null', 'Null · Gerakan Kamera'], ['bentuk', 'Bentuk'], ['teks', 'Teks'], ['gambar', 'Gambar & Video'], ['audio', 'Audio'], ['grup', 'Grup'], ['kode', 'Adegan Kode'], ['efek', 'Layer Efek · seluruh video']];
const round = (v: number) => Math.round(v * 100) / 100;

type MenuItem = [label: string, hint: string, action?: () => void];

function Menu({name, items, open, setOpen}: {name: string; items: MenuItem[]; open: boolean; setOpen: (n: string | null) => void}) {
	return (
		<div className="menu">
			<button aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(open ? null : name)}>{name}</button>
			<div className={'dropdown' + (open ? ' open' : '')}>
				{items.map(([label, hint, act]) => (
					<button key={label} className={act ? '' : 'soon'} onClick={() => { setOpen(null); act?.(); }}>{label} <small>{hint}</small></button>
				))}
			</div>
		</div>
	);
}

/** nama pengaturan untuk notifikasi editan manual */
const APA: Record<string, string> = {efek: 'Efek', name: 'Nama', start: 'Awal batang', end: 'Akhir batang', offset: 'Mulai isi', parent: 'Induk', props: 'Isi', layer: 'layer baru', hapus: 'dihapus', urutan: 'urutan di timeline', visible: 'Tampil', locked: 'Kunci', text: 'Teks', fill: 'Warna'};

const labelEditan = (e: Editan, p: Project) => {
	const l = p.layers.find((x) => x.id === e.id) ?? p.layers.find((x) => x.name === e.nama);
	const k = e.apa.startsWith('keys.') || e.apa.startsWith('base.') ? e.apa.slice(5) : null;
	return `${e.nama} → ${k ? (l ? propLabel(l, k as AnyProp) : k) : (APA[e.apa] ?? e.apa)}`;
};

export function App() {
	const {project, update: ubah, load, undo, redo, canUndo, canRedo} = useProject();
	const player = useRef<PlayerRef>(null);
	const center = useRef<HTMLElement>(null);
	const [frame, setFrame] = useState(0);
	const [playing, setPlaying] = useState(false);
	const [selId, setSelId] = useState<string | null>(null); // tidak ada layer terpilih saat editor dibuka
	const [ppf, setPpfRaw] = useState(0);
	const [box, setBox] = useState({w: 440, h: 440});
	const [slug, setSlug] = useState<string | null>(null);
	const [saved, setSaved] = useState(true);
	const [dlg, setDlg] = useState<DialogMode | null>(null);
	const [grab, setGrab] = useState(false);
	const panelFrame = useRef(0);
	// panel kanan ikut playhead; selama timeline diseret cukup ~15 kali/detik supaya geser tetap ringan
	const panelAt = useRef(0);
	if (!grab || performance.now() - panelAt.current > 66) { panelFrame.current = frame; panelAt.current = performance.now(); }
	// lebar panel kanan dan tinggi timeline: diseret dari garis pembatasnya, diingat untuk dibuka lagi
	const [tata, setTata] = useState<{kanan: number; bawah: number}>(() => ({kanan: 460, bawah: 260, ...JSON.parse(localStorage.getItem('tata') ?? '{}')}));
	useEffect(() => localStorage.setItem('tata', JSON.stringify(tata)), [tata]);
	const geser = (k: 'kanan' | 'bawah') => (e: React.PointerEvent<HTMLDivElement>) => {
		const el = e.currentTarget, a = k === 'kanan' ? e.clientX : e.clientY, v0 = tata[k];
		const [lo, hi] = k === 'kanan' ? [320, window.innerWidth - 420] : [150, window.innerHeight - 260];
		el.classList.add('on');
		dragWin((m) => setTata((t) => ({...t, [k]: Math.round(Math.max(lo, Math.min(hi, v0 - ((k === 'kanan' ? m.clientX : m.clientY) - a))))})), () => el.classList.remove('on'));
	};
	const [exp, setExp] = useState<ExportJob | null>(null);
	const skipSave = useRef(true); // perubahan yang datang dari file (buka / diubah dari luar) tidak perlu ditulis balik
	const [menu, setMenu] = useState<string | null>(null);
	const [ctx, setCtx] = useState<{x: number; y: number} | null>(null); // menu klik kanan layer
	const [showAllNull, setShowAllNull] = useState(false);
	const [toastMsg, setToastMsg] = useState('');
	const toastTimer = useRef(0);
	const [sheet, setSheet] = useState(false);
	const [kSel, setKSel] = useState<KSel | null>(null); // ◆ terpilih di timeline (panel Keyframe)
	useEffect(() => setKSel(null), [selId]);
	const fileImg = useRef<HTMLInputElement>(null);
	const fileAud = useRef<HTMLInputElement>(null);
	const DUR = project.duration;

	const toast = useCallback((m: string, ms = 2600) => {
		setToastMsg(m);
		clearTimeout(toastTimer.current);
		toastTimer.current = window.setTimeout(() => setToastMsg(''), ms);
	}, []);
	// Jaga gerakan sesudahnya (saklar di panel Null): nilai akhir Null berubah → Null berikutnya diberi kebalikannya.
	// Tidak dipakai saat layer bertambah/berkurang/berpindah urutan (potong, duplikat, hapus), karena itu bukan ubah nilai.
	const update = useCallback((m: (p: Project) => void, undoable = true) => ubah((p) => {
		const ids = p.layers.map((l) => l.id).join(), lama = localStorage.getItem('jagaSesudah') !== '0' ? nilaiAkhirNull(p) : null;
		m(p);
		if (!lama || p.layers.map((l) => l.id).join() !== ids) return;
		const pesan = jagaSesudah(p, lama);
		if (pesan.length) queueMicrotask(() => toast(pesan.join(' · ') + ', supaya gerakan sesudahnya tetap', 3600));
	}, undoable), [ubah, toast]);
	const setPpf = useCallback((p: number) => setPpfRaw(Math.max(ZMIN, Math.min(ZMAX, p))), []);

	// Player Remotion = sumber waktu: saat diputar, frame-nya diteruskan ke timeline
	useEffect(() => {
		const p = player.current;
		if (!p) return;
		const onFrame = (e: {detail: {frame: number}}) => setFrame(e.detail.frame);
		const onPlay = () => setPlaying(true), onPause = () => setPlaying(false);
		p.addEventListener('frameupdate', onFrame);
		p.addEventListener('play', onPlay);
		p.addEventListener('pause', onPause);
		return () => { p.removeEventListener('frameupdate', onFrame); p.removeEventListener('play', onPlay); p.removeEventListener('pause', onPause); };
	}, []);
	const seek = useCallback((f: number) => {
		const p = player.current;
		const nf = Math.max(0, Math.min(DUR - 1, Math.round(f)));
		p?.pause();
		p?.seekTo(nf);
		setFrame(nf);
	}, [DUR]);
	const togglePlay = () => player.current?.toggle();

	// ---------------- operasi layer (Langkah 2)
	const sel = byId(project, selId);
	const nextId = 'L' + (project.uid + 1);
	const needSel = () => { if (!sel) toast('Pilih layer dulu'); return sel; };
	const doCut = (mode: CutMode) => {
		const l = needSel();
		if (!l) return;
		if (!canCut(l, frame, mode)) return toast('Taruh playhead di dalam batang layer itu dulu, lalu potong');
		const base = l.name.replace(/ \(\d\)$/, '');
		if (mode === 'belah') {
			update((p) => { cutLayer(p, l.id, frame); });
			setSelId(nextId);
			toast(isNull(l) ? `Gerakan dipotong jadi dua Null: "${base} (1)" lalu "${base} (2)"` : `Dipotong di frame ${frame}: "${base} (1)" dan "${base} (2)"`);
		} else if (mode === 'kiri') {
			update((p) => cutLeft(p, l.id, frame));
			toast(`Potong Kiri: "${l.name}" sekarang mulai di frame ${frame}`);
		} else {
			update((p) => cutRight(p, l.id, frame));
			toast(`Potong Kanan: "${l.name}" sekarang berakhir di frame ${frame}`);
		}
	};
	const doDup = () => { const l = needSel(); if (!l) return; update((p) => { dupLayer(p, l.id); }); setSelId(nextId); toast(`Diduplikat: "${l.name} (salinan)"`); };
	// keyframe: tambah di playhead, salin semua ◆ satu layer, tempel ke layer lain (gerakan sama persis)
	const keyClip = useRef<KeyClip | null>(null);
	const doAddKey = () => {
		const l = needSel();
		if (!l) return;
		if (l.locked) return toast('Layer ini dikunci');
		const n = keyTargets(l).filter((p) => !(l.keys[p] ?? []).some((k) => k.f === frame)).length;
		if (!n) return toast(`Semua pengaturan ber-◆ di "${l.name}" sudah punya ◆ di frame ${frame}`);
		update((p) => { addKeysAt(byId(p, l.id)!, frame); });
		toast(`${n} ◆ dipasang di frame ${frame}`);
	};
	const doDelKey = () => {
		const l = needSel();
		if (!l) return;
		if (l.locked) return toast('Layer ini dikunci');
		const n = (Object.values(l.keys) as {f: number}[][]).filter((k) => k.some((kk) => kk.f === frame)).length;
		if (!n) return toast(`Tidak ada ◆ "${l.name}" di frame ${frame}. Klik ◆ di timeline untuk loncat ke sana, atau klik kanan ◆ untuk langsung menghapusnya`);
		update((p) => { removeKeysAt(byId(p, l.id)!, frame); });
		setKSel(null);
		toast(`${n} ◆ dihapus di frame ${frame} · Ctrl+Z untuk membatalkan`);
	};
	/** Pilih semua ◆ layer terpilih (tombol Pilih semua ◆, Ctrl+A): diedit bersama di panel Keyframe. */
	const doAllKeys = () => {
		const l = needSel();
		if (!l) return;
		const keys = allKeyRefs(l);
		if (!keys.length) return toast(`"${l.name}" belum punya ◆`);
		setKSel({id: l.id, keys});
		toast(`${keys.length} ◆ dipilih · seret salah satunya untuk menggeser semuanya, atau atur di panel kanan`);
	};
	const doDelSelKeys = () => {
		const l = byId(project, kSel!.id);
		if (!l || l.locked) return;
		update((p) => removeKeyRefs(byId(p, l.id)!, kSel!.keys));
		toast(`${kSel!.keys.length} ◆ dihapus · Ctrl+Z untuk membatalkan`);
		setKSel(null);
	};
	const doCopyKeys = () => {
		const l = needSel();
		if (!l) return;
		const c = copyKeys(l);
		if (!c) return toast(`"${l.name}" belum punya keyframe`);
		keyClip.current = c;
		toast(`${c.n} ◆ dari "${l.name}" disalin. Pilih layer lain, taruh playhead, lalu Tempel ◆`);
	};
	const doPasteKeys = () => {
		const l = needSel(), c = keyClip.current;
		if (!l) return;
		if (!c) return toast('Salin keyframe dulu dari layer lain');
		if (l.locked) return toast('Layer ini dikunci');
		update((p) => { pasteKeys(byId(p, l.id)!, c, frame); });
		toast(`${c.n} ◆ dari "${c.name}" ditempel ke "${l.name}" mulai frame ${frame}`);
	};
	const doDelete = () => { const l = needSel(); if (!l) return; update((p) => removeLayer(p, l.id)); setSelId(null); toast(`"${l.name}" dihapus · Ctrl+Z untuk membatalkan`); };
	const doAdd = (type: LayerType, extra?: {name: string; src: string; video?: boolean}) => {
		setSheet(false);
		setMenu(null);
		if (type === 'gambar' && !extra) return fileImg.current?.click();
		if (type === 'audio' && !extra) return fileAud.current?.click();
		if (type === 'kode' && !extra) {
			// adegan kode ditulis lewat terminal di proyek/<nama>/kode/; yang pertama dipakai, file lain bisa dipilih di panel Isi
			if (slug) listKode(slug).then((fs) => fs.length
				? doAdd('kode', {name: fs[0].replace(/^kode\/|\.[jt]sx?$/g, ''), src: fs[0]})
				: toast(`Belum ada file adegan. Tulis komponen React (export default) di folder proyek/${slug}/kode/, lalu coba lagi.`));
			return;
		}
		let name = '';
		update((p) => { name = addLayer(p, type, frame, extra).name; });
		setSelId(nextId);
		setTimeout(() => toast(type === 'null' ? `"${name}" ditambahkan di ujung rantai kamera. Pasang ◆ gerakannya di panel Gerakan Kamera.` : `Ditambahkan: ${name}`));
	};
	const onFile = (type: 'gambar' | 'audio') => (e: React.ChangeEvent<HTMLInputElement>) => {
		const f = e.target.files?.[0];
		e.target.value = '';
		if (!f || !slug) return;
		// file disalin ke folder media proyek, jadi proyek tetap utuh walau file aslinya dipindah
		toast(`Menyalin ${f.name} ke folder proyek…`);
		uploadMedia(slug, f).then(({src}) => doAdd(type, {name: f.name, src, video: f.type.startsWith('video/')}), (err) => toast('Gagal menyalin file: ' + err.message));
	};
	/** Klik elemen bernama di dalam adegan kode: buka isiannya (teks / foto) atau elemennya di panel Isi Adegan. */
	const [fokus, setFokus] = useState<Fokus | null>(null);
	const fokusDari = (e: React.PointerEvent): Fokus | null => {
		const t = e.target as Element, el = t.closest?.('[data-nama]');
		if (!el) return null;
		const tempat = (el.getAttribute('data-dunia') ?? '') + '/' + el.getAttribute('data-nama');
		// teks milik elemen yang persis diklik (node teks langsungnya, bukan teks anak-anaknya): klik di bagian kosong = elemennya
		const teks = [...t.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent).join(' ').trim() || null;
		// foto di bawah kursor walau tertutup lapisan tembus pandang (teks di atas foto) dari elemen yang sama
		const img = teks ? null : document.elementsFromPoint(e.clientX, e.clientY).find((x): x is HTMLImageElement => x instanceof HTMLImageElement && el.contains(x));
		const foto = img ? decodeURIComponent(new URL(img.src, location.href).pathname) : null;
		return {tempat, teks, foto, n: Date.now()};
	};
	/** Tekan elemen di preview: pilih layer, lalu seret untuk memindahkan (X, Y). Di adegan kode: elemennya (Alt = layernya). */
	const pickNow = (id: string | null, e: React.PointerEvent) => {
		const fk = !e.altKey && byId(project, id)?.type === 'kode' ? fokusDari(e) : null;
		if (fk) { setSelId(null); setFokus(fk); return; }
		setSelId(id);
		const l = byId(project, id);
		if (!l || l.locked) return;
		const k = project.width / pw, x0 = e.clientX, y0 = e.clientY, bx = valueAt(l, 'x', frame), by = valueAt(l, 'y', frame), f = frame;
		let started = false;
		dragWin((m) => {
			const dx = (m.clientX - x0) * k, dy = (m.clientY - y0) * k;
			if (!started && Math.hypot(dx, dy) < 4) return;
			update((p) => { const x = byId(p, l.id)!; setValue(x, 'x', round(bx + dx), f); setValue(x, 'y', round(by + dy), f); }, !started);
			started = true;
		});
	};

	// ---------------- proyek di disk (Langkah 6)
	const openSlug = useCallback(async (s: string) => {
		const p = await loadProject(s);
		skipSave.current = true;
		load(p);
		setSlug(s);
		localStorage.setItem('msp-proyek', s);
		setSelId(null);
		setPpfRaw(0);
		player.current?.seekTo(0);
		setFrame(0);
		setDlg(null);
	}, [load]);
	// saat dibuka: proyek terakhir; kalau belum ada proyek sama sekali, buat proyek contoh
	const booted = useRef(false);
	useEffect(() => {
		if (booted.current) return; // React (mode pengembangan) menjalankan efek dua kali
		booted.current = true;
		(async () => {
			const all = await listProjects();
			const last = localStorage.getItem('msp-proyek');
			let s = all.find((p) => p.slug === last)?.slug ?? all[0]?.slug;
			if (!s) s = (await createProject(sampleProject())).slug;
			await openSlug(s);
		})().catch((e) => toast('Gagal membuka proyek: ' + e.message));
	}, [openSlug, toast]);
	// simpan otomatis 0,3 detik setelah perubahan terakhir. Yang berubah sejak simpanan/muatan terakhir = editan manual:
	// dicatat ke editan-manual.json supaya pengeditan dari terminal bisa memasangnya lagi (server/manual.mjs)
	const dasar = useRef(project);
	const [pop, setPop] = useState<{t: string; k: number} | null>(null);
	useEffect(() => { if (!pop) return; const t = setTimeout(() => setPop(null), 1800); return () => clearTimeout(t); }, [pop]);
	const projRef = useRef(project);
	projRef.current = project;
	useEffect(() => {
		if (skipSave.current || !slug) { skipSave.current = false; dasar.current = project; return; }
		setSaved(false);
		const t = setTimeout(() => {
			const ed = bedaProyek(dasar.current, project);
			dasar.current = project;
			saveProject(slug, project).then(() => {
				setSaved(true);
				// pop-up kecil di pojok: editan di editor sudah tersimpan, dan apa yang diubah
				const n = new Set(ed.map((e) => e.id + e.apa)).size;
				if (n) setPop({t: n === 1 ? labelEditan(ed[0], project) : `${n} perubahan`, k: Date.now()});
			}, (e) => toast('Gagal menyimpan: ' + e.message));
			if (ed.length) catatManual(slug, ed).catch((e) => toast('Gagal mencatat editan manual: ' + e.message));
		}, 300);
		return () => clearTimeout(t);
	}, [project, slug, toast]);
	// proyek.json diubah dari luar (misalnya dari terminal): muat ulang, bisa dibatalkan dengan Ctrl+Z
	useEffect(() => {
		const hot = import.meta.hot;
		if (!hot || !slug) return;
		let urut = 0; // beberapa perubahan cepat berturut-turut: muatan yang selesai belakangan bisa versi lama, jadi hanya yang terakhir dipakai
		const onChange = async (d: {slug: string}) => {
			if (d.slug !== slug) return;
			const n = ++urut;
			const p = await loadProject(slug);
			if (n !== urut) return;
			const berubah = new Set(bedaProyek(projRef.current, p).map((e) => e.id)).size;
			skipSave.current = true;
			load(p, true);
			setSaved(true);
			// notifikasi kecil: editan manual tetap atau tertimpa oleh perubahan dari terminal
			const c = await cekManual(slug).catch(() => null);
			const kena = c ? [...c.tertimpa, ...c.hilang] : [];
			const label = (e: Editan) => labelEditan(e, p);
			toast(`Diperbarui dari terminal · ${berubah} layer berubah` +
				(!c || !c.jumlah ? '' : ` · editan manualmu tetap (${c.jumlah - kena.length})`) +
				(kena.length ? ` · tertimpa (${kena.length}): ${kena.slice(0, 3).map(label).join(', ')}${kena.length > 3 ? ', …' : ''}` : '') +
				' · Ctrl+Z untuk membatalkan', kena.length ? 8000 : 4000);
		};
		hot.on('proyek:berubah', onChange);
		return () => hot.off('proyek:berubah', onChange);
	}, [slug, load, toast]);
	const submitDlg = async (st: Settings) => {
		if (dlg === 'baru') {
			const p: Project = {...st, uid: 0, layers: []};
			const {slug: s} = await createProject(p);
			await openSlug(s);
			toast(`Proyek "${st.name}" dibuat di D:\\MotionStudioEditor\\proyek\\${s}`);
		} else {
			update((p) => {
				Object.assign(p, st);
				for (const l of p.layers) { l.end = Math.min(l.end, st.duration - 1); l.start = Math.min(l.start, l.end); }
			});
			setPpfRaw(0);
			if (frame > st.duration - 1) seek(st.duration - 1);
			setDlg(null);
		}
	};

	// ukuran kotak teks (untuk mask) diukur ulang setiap teks/huruf berubah, juga perubahan dari terminal
	useEffect(() => {
		const fix: [string, number, number][] = [];
		for (const l of project.layers) {
			if (l.type !== 'teks') continue;
			const m = document.createElement('div');
			Object.assign(m.style, textFont(l), {position: 'absolute', left: '-99999px', top: '0', visibility: 'hidden', fontSize: l.fontSize + 'px', letterSpacing: (l.spacing ?? 0) + 'px'});
			m.textContent = l.text || ' ';
			document.body.append(m);
			// ukuran ini dipakai mask; kotak di layar sendiri selalu pas dengan isinya
			const w = Math.ceil(m.offsetWidth) + textPad(l) * 2, h = Math.ceil(m.offsetHeight);
			m.remove();
			if (w !== l.w || h !== l.h) fix.push([l.id, w, h]);
		}
		if (fix.length) update((p) => { for (const [id, w, h] of fix) Object.assign(byId(p, id)!, {w, h}); }, false);
	}, [project, update]);

	// ---------------- ekspor MP4 (Langkah 7)
	// tombol Ekspor membuka jendela pengaturan dulu; ekspor mulai dari jendela itu
	const [ekspor, setEkspor] = useState(false);
	const [kurvaTab, setKurvaTab] = useState(false);
	const doExport = () => { if (slug && exp?.state !== 'jalan') setEkspor(true); };
	const mulaiEkspor = async (o: Ekspor) => {
		if (!slug) return;
		setEkspor(false);
		try {
			await saveProject(slug, project);
			setSaved(true);
			setExp(await startExport(slug, o));
		} catch (e) { setExp({state: 'gagal', error: (e as Error).message}); }
	};
	useEffect(() => {
		if (exp?.state !== 'jalan') return;
		const t = setInterval(() => exportStatus().then(setExp, () => {}), 700);
		return () => clearInterval(t);
	}, [exp?.state]);

	// preview sebesar mungkin di area tengah, mengikuti rasio proyek (tegak, lebar, atau kotak)
	const scale = Math.max(0.05, Math.min(box.w / project.width, box.h / project.height));
	const pw = Math.round(project.width * scale), ph = Math.round(project.height * scale);
	useLayoutEffect(() => {
		const el = center.current!;
		const ro = new ResizeObserver(() => setBox({w: el.clientWidth - 40, h: el.clientHeight - 40}));
		ro.observe(el);
		return () => ro.disconnect();
	}, []);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const t = e.target as HTMLElement;
			// Esc: tutup menu / lepas ◆ terpilih dulu; Esc berikutnya baru melepas layer (baris ◆-nya ikut tertutup)
			if (e.key === 'Escape') {
				if (menu || sheet || kSel || ctx) { setMenu(null); setSheet(false); setKSel(null); setCtx(null); }
				else if (!t.closest('input, textarea, select')) setSelId(null);
				return;
			}
			if ((t as HTMLInputElement).type === 'range' && e.key.startsWith('Arrow')) return;
			if (t.closest('input:not([type=range]), textarea, select')) return;
			const k = e.key.toLowerCase();
			if (e.ctrlKey && k === 'z') { e.preventDefault(); undo(); }
			else if (e.ctrlKey && k === 'y') { e.preventDefault(); redo(); }
			else if (e.key === ' ' && !t.closest('button, [role=button]')) { e.preventDefault(); togglePlay(); }
			else if (e.key === 'ArrowLeft') seek(frame - 1);
			else if (e.key === 'ArrowRight') seek(frame + 1);
			else if (e.key === 'Home') seek(0);
			else if (e.key === 'End') seek(DUR - 1);
			else if (e.ctrlKey && k === 'd') { e.preventDefault(); doDup(); }
			else if (e.ctrlKey && k === 'a') { e.preventDefault(); doAllKeys(); }
			else if (e.key === 'Delete') { if (kSel?.keys.length) doDelSelKeys(); else doDelete(); }
			else if (k === 's' && !e.ctrlKey) doCut('belah');
			else if (k === 'k' && !e.ctrlKey) { if (e.shiftKey) doDelKey(); else doAddKey(); }
			else if (e.key === '[') doCut('kiri');
			else if (e.key === ']') doCut('kanan');
			else if (e.key === '-') setPpf((ppf || 4) / 1.25);
			else if (e.key === '=' || e.key === '+') setPpf((ppf || 4) * 1.25);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	});
	useEffect(() => {
		if (!ctx) return;
		const tutup = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.ctxmenu')) setCtx(null); };
		window.addEventListener('pointerdown', tutup);
		return () => window.removeEventListener('pointerdown', tutup);
	}, [ctx]);
	useEffect(() => {
		if (!sheet) return;
		const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.addsheet, .fab')) setSheet(false); };
		window.addEventListener('pointerdown', close);
		return () => window.removeEventListener('pointerdown', close);
	}, [sheet]);
	useEffect(() => {
		const close = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest('.menu')) setMenu(null); };
		if (!menu) return;
		window.addEventListener('pointerdown', close);
		return () => window.removeEventListener('pointerdown', close);
	}, [menu]);

	const kode = useMemo(() => (slug ? kodeLoader(slug) : undefined), [slug]);
	// staticFile('x') di adegan kode = file x di folder proyek, sama seperti saat ekspor
	if (slug) (window as {remotion_staticBase?: string}).remotion_staticBase = mediaBase(slug).slice(0, -1);
	// onPick tetap sama antar render, dan inputProps hanya baru kalau isinya berubah: Player tidak menggambar ulang adegan
	// hanya karena playhead pindah (frame sudah dipindah oleh seekTo), jadi saat timeline digeser adegan digambar sekali per frame
	const pickRef = useRef(pickNow);
	pickRef.current = pickNow;
	const onPick = useCallback((id: string | null, e: React.PointerEvent) => pickRef.current(id, e), []);
	const inputProps = useMemo<SceneProps>(() => ({project, selId, showAllNull, onPick, mediaBase: slug ? mediaBase(slug) : '', kode}), [project, selId, showAllNull, onPick, slug, kode]);

	return (
		<div className="app" style={{'--kanan': tata.kanan + 'px', '--bawah': tata.bawah + 'px'} as React.CSSProperties}>
			<div className="geser v" role="separator" aria-orientation="vertical" aria-label="Seret untuk mengubah lebar panel kanan" onPointerDown={geser('kanan')} />
			<div className="geser h" role="separator" aria-orientation="horizontal" aria-label="Seret untuk mengubah tinggi timeline" onPointerDown={geser('bawah')} />
			<header className="menubar">
				<div className="brand"><Logo />MotionStudioEditor</div>
				<Menu name="Proyek" open={menu === 'Proyek'} setOpen={setMenu} items={[['Proyek Baru…', '', () => setDlg('baru')], ['Buka Proyek…', '', () => setDlg('buka')], ['Ukuran & Durasi…', '', () => setDlg('ubah')], ['Ekspor…', '', doExport], ['Buka folder ekspor', '', () => openExportFolder()]]} />
				<Menu name="Edit" open={menu === 'Edit'} setOpen={setMenu} items={[['Undo', 'Ctrl+Z', undo], ['Redo', 'Ctrl+Y', redo], ['Potong (belah dua)', 'S', () => doCut('belah')], ['Potong Kiri', '[', () => doCut('kiri')], ['Potong Kanan', ']', () => doCut('kanan')], ['Tambah ◆ di playhead', 'K', doAddKey], ['Hapus ◆ di playhead', 'Shift+K', doDelKey], ['Duplikat Layer', 'Ctrl+D', doDup], ['Hapus Layer', 'Delete', doDelete]]} />
				<Menu name="Tambah Layer" open={menu === 'Tambah Layer'} setOpen={setMenu} items={SHEET.map(([t, n]): MenuItem => [n, '', () => doAdd(t)])} />
				<Menu name="Tampilan" open={menu === 'Tampilan'} setOpen={setMenu}
					items={[['Bingkai semua Null', showAllNull ? 'nyala' : 'mati', () => setShowAllNull((v) => !v)], ['Preview layar penuh', '', () => player.current?.requestFullscreen()]]} />
				<button className="menu-tab" aria-pressed={kurvaTab} title="Coba kurva gerak, lihat pratinjaunya, lalu salin untuk dikirim" onClick={() => setKurvaTab((v) => !v)}>Kurva</button>
				<div className="projname">Proyek: <b>{project.name}</b> · {project.width}×{project.height} · {project.fps} fps · {Math.round((DUR / project.fps) * 10) / 10} detik<span className="saved" role="status">{saved ? 'Tersimpan' : 'Menyimpan…'}</span></div>
				<button className="btn-acc" onClick={doExport} disabled={exp?.state === 'jalan'}>{exp?.state === 'jalan' ? 'Mengekspor…' : 'Ekspor…'}</button>
			</header>

			<section className="center" ref={center} aria-label="Preview" onPointerDown={(e) => { if (!(e.target as HTMLElement).closest('.preview-player, .savedpop')) setSelId(null); }}>
				<div className="viewlabel">Preview Remotion · klik elemen untuk memilih layer</div>
				{pop && <div key={pop.k} className="savedpop" role="status" aria-live="polite"><b>✓ Tersimpan</b><span>{pop.t}</span></div>}
				<Player
					ref={player}
					className="preview-player"
					component={Scene}
					inputProps={inputProps}
					durationInFrames={DUR}
					fps={project.fps}
					compositionWidth={project.width}
					compositionHeight={project.height}
					style={{width: pw, height: ph}}
					loop
					clickToPlay={false}
					doubleClickToFullscreen={false}
					spaceKeyToPlayOrPause={false}
					acknowledgeRemotionLicense
				/>
			</section>

			<RightPanel key={selId ?? ''} slug={slug} project={project} selId={selId} frame={panelFrame.current} update={update} onDelete={doDelete} kSel={kSel} setKSel={setKSel} toast={toast} seek={seek} fokus={fokus} />

			<Timeline
				project={project}
				frame={frame}
				seek={seek}
				onGrab={setGrab}
				onLayerMenu={(_, x, y) => setCtx({x, y})}
				kSel={kSel}
				setKSel={setKSel}
				selId={selId}
				select={setSelId}
				ppf={ppf}
				setPpf={setPpf}
				update={update}
				extra={
					<>
			<button className="fab" aria-label="Tambah layer" aria-expanded={sheet} title="Tambah layer" onClick={() => setSheet((v) => !v)}>+</button>
						<div className={'addsheet' + (sheet ? ' open' : '')} role="dialog" aria-label="Tambah layer">
							<h2>Tambah Layer</h2>
							<div className="grid">
								{SHEET.map(([t, n]) => (
									<button key={t} className={t === 'null' ? 'wide' : ''} onClick={() => doAdd(t)}>
										<span style={{color: t === 'null' ? 'var(--acc)' : TYPE[t].color, filter: t === 'null' ? undefined : 'brightness(1.7)'}}><Icon name={t} /></span>{n}
									</button>
								))}
							</div>
						</div>
						{ctx && (
							<div className="dropdown open ctxmenu" role="menu" style={{position: 'fixed', left: Math.min(ctx.x, innerWidth - 260), top: Math.min(ctx.y, innerHeight - 96)}}>
								<button role="menuitem" onClick={() => { setCtx(null); doCopyKeys(); }}>Salin keyframe <small>semua ◆ + kurva</small></button>
								<button role="menuitem" disabled={!keyClip.current} onClick={() => { setCtx(null); doPasteKeys(); }}>Tempel keyframe <small>mulai playhead</small></button>
							</div>
						)}
					</>
				}
				transport={[
					<>
						<button className="tb" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!canUndo} onClick={undo}><Icon name="undo" /></button>
						<button className="tb" title="Redo (Ctrl+Y)" aria-label="Redo" disabled={!canRedo} onClick={redo}><Icon name="redo" /></button>
					</>,
					<>
						<button className="tb" title="Ke awal (Home)" aria-label="Ke awal" onClick={() => seek(0)}><Icon name="start" /></button>
						<button className="tb play" title="Putar / jeda (Spasi)" aria-label={playing ? 'Jeda' : 'Putar'} onClick={togglePlay}><Icon name={playing ? 'pause' : 'play'} /></button>
						<button className="tb" title="Ke akhir (End)" aria-label="Ke akhir" onClick={() => seek(DUR - 1)}><Icon name="end" /></button>
					</>,
					<>
						{/* tombol dikelompokkan: Potong | Keyframe | Layer; semua satu ukuran, nama lengkapnya di tooltip */}
						<div className="tbgroup" role="group" aria-label="Potong">
							<span>Potong</span>
							<button className="tb" title="Potong Kiri: buang bagian kiri playhead ([)" aria-label="Potong kiri" onClick={() => doCut('kiri')}><Icon name="cutl" /></button>
							<button className="tb" title="Potong: belah dua di playhead (S)" aria-label="Potong belah dua" onClick={() => doCut('belah')}><Icon name="cut" /></button>
							<button className="tb" title="Potong Kanan: buang bagian kanan playhead (])" aria-label="Potong kanan" onClick={() => doCut('kanan')}><Icon name="cutr" /></button>
						</div>
						<div className="tbgroup" role="group" aria-label="Keyframe">
							<span>Keyframe</span>
							<button className="tb" title="Tambah ◆ di playhead untuk layer terpilih (semua pengaturan yang sudah ber-◆; kalau belum ada: Posisi X, Y, Z) (K)" aria-label="Tambah keyframe" onClick={doAddKey}><Icon name="kAdd" /></button>
							<button className="tb" title="Hapus ◆ layer terpilih di playhead (Shift+K). Klik kanan ◆ di timeline = hapus satu ◆ itu" aria-label="Hapus keyframe" onClick={doDelKey}><Icon name="kDel" /></button>
							<button className="tb" title="Pilih semua ◆ layer terpilih, lalu atur bersama di panel kanan (Ctrl+A). Shift+klik ◆ = pilih beberapa saja" aria-label="Pilih semua keyframe" onClick={doAllKeys}><Icon name="kAll" /></button>
							<button className="tb" title="Salin semua ◆ layer terpilih, termasuk kurva dan efeknya" aria-label="Salin keyframe" onClick={doCopyKeys}><Icon name="kCopy" /></button>
							<button className="tb" title="Tempel ◆ yang disalin ke layer terpilih, mulai dari playhead" aria-label="Tempel keyframe" onClick={doPasteKeys}><Icon name="kPaste" /></button>
						</div>
						<div className="tbgroup" role="group" aria-label="Layer">
							<button className="tb" title="Duplikat layer (Ctrl+D)" aria-label="Duplikat layer" onClick={doDup}><Icon name="dup" /></button>
							<button className="tb" title="Preview layar penuh" aria-label="Preview layar penuh" onClick={() => player.current?.requestFullscreen()}><Icon name="full" /></button>
						</div>
					</>,
				]}
			/>
			<input ref={fileImg} type="file" accept="image/*,video/*" hidden onChange={onFile('gambar')} />
			<input ref={fileAud} type="file" accept="audio/*" hidden onChange={onFile('audio')} />
			{dlg && <ProjectDialog mode={dlg} project={project} slug={slug} onClose={() => setDlg(null)} onSubmit={(st) => submitDlg(st).catch((e) => toast('Gagal: ' + e.message))} onOpen={(s) => openSlug(s).catch((e) => toast('Gagal membuka: ' + e.message))} />}
			{kurvaTab && <KurvaTab fps={project.fps} onClose={() => setKurvaTab(false)} toast={toast} />}
			{ekspor && slug && <EksporDialog project={project} slug={slug} frame={frame} onClose={() => setEkspor(false)} onStart={mulaiEkspor} />}
			{exp && exp.state !== 'idle' && (
				<div className="exportbox" role="status" aria-live="polite">
					<div className="top">
						<b>{exp.state === 'jalan' ? 'Mengekspor…' : exp.state === 'selesai' ? 'Ekspor selesai' : 'Ekspor gagal'}</b>
						{exp.state !== 'jalan' && <button aria-label="Tutup" onClick={() => setExp(null)}>✕</button>}
					</div>
					{exp.state === 'jalan' && <><div className="bar2"><i style={{width: `${Math.round((exp.progress ?? 0) * 100)}%`}} /></div><p>{exp.stage} · {Math.round((exp.progress ?? 0) * 100)}%</p></>}
					{exp.state === 'selesai' && <><p>{exp.out}</p><button style={{marginTop: 8}} onClick={() => openExportFolder()}>Tampilkan di folder</button></>}
					{exp.state === 'gagal' && <p className="err">{exp.error}</p>}
				</div>
			)}
			<div className={'toast' + (toastMsg ? ' show' : '')} role="status" aria-live="polite">{toastMsg}</div>
		</div>
	);
}
