import {useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {allKeyRefs, dragBar, keyRange, moveKeys, reorder, toggleKey, type KeyRef, type KSel} from '../model/ops';
import {allKeyFrames, childrenCached, isNull, keyedProps, propLabel, spanOf, TYPE, type AnyProp, type Layer, type Project} from '../model/project';
import {Icon} from './icons';

export const ZMIN = 1.5, ZMAX = 40;
const sliderOf = (ppf: number) => Math.round((100 * Math.log(ppf / ZMIN)) / Math.log(ZMAX / ZMIN));
const ppfOf = (v: number) => ZMIN * (ZMAX / ZMIN) ** (v / 100);

type Props = {
	/** timeline sedang diseret: panel kanan menunggu sampai dilepas */
	onGrab?: (on: boolean) => void;
	project: Project;
	frame: number;
	seek: (f: number) => void;
	selId: string | null;
	select: (id: string | null) => void;
	ppf: number;
	setPpf: (p: number) => void;
	update: (m: (p: Project) => void, undoable?: boolean) => void;
	/** isi bar atas: kiri (undo/redo), tengah (putar), kanan (alat) */
	transport: [React.ReactNode, React.ReactNode, React.ReactNode];
	/** tombol + dan lembar Tambah Layer (melayang di pojok timeline) */
	extra?: React.ReactNode;
	/** ruas kurva yang sedang dibuka di panel kanan */
	kSel: KSel | null;
	setKSel: (s: KSel | null) => void;
};

/** Seret dengan listener di window supaya seretan tetap jalan walau kursor keluar elemen. */
export function dragWin(move: (e: PointerEvent) => void, up?: (e: PointerEvent) => void) {
	const en = (e: PointerEvent) => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', en); up?.(e); };
	window.addEventListener('pointermove', move);
	window.addEventListener('pointerup', en);
}

const useWidth = <T extends HTMLElement>() => {
	const ref = useRef<T>(null);
	const [w, setW] = useState(0);
	useLayoutEffect(() => {
		const el = ref.current!;
		const ro = new ResizeObserver(() => setW(el.clientWidth));
		ro.observe(el);
		return () => ro.disconnect();
	}, []);
	return [ref, w] as const;
};

/** Baris ◆ per jenis pengaturan (seperti alat di panel Pindah): satu baris, tiap pengaturan tetap punya ◆ sendiri. */
const JENIS: [string, string[]][] = [['Posisi', ['x', 'y', 'z']], ['Rotasi', ['rot', 'rx', 'ry']], ['Skala', ['scale']], ['Miring', ['skx', 'sky']], ['Opasitas', ['op']], ['Mask', ['mx', 'my', 'mw', 'mh']], ['Ukuran', ['w', 'h']]];
/** Warna ◆: sumbu sama di semua baris (X merah, Y hijau, Z biru); pengaturan efek bergiliran. */
const WARNA: Record<string, string> = {x: '#ff5f5f', y: '#4ade80', z: '#4da3ff', rot: '#ffd44d', rx: '#ff5f5f', ry: '#4ade80', scale: '#b48cff', skx: '#ff5f5f', sky: '#4ade80', op: '#f2f3f8', mx: '#ff5f5f', my: '#4ade80', mw: '#4da3ff', mh: '#ff9f43', w: '#ff5f5f', h: '#4ade80'};
const WARNA_FX = ['#ff9f43', '#4dd0e1', '#f472b6', '#a3e635', '#c084fc', '#ffd44d'];
const jenisOf = (l: Layer): {nama: string; props: AnyProp[]}[] => {
	const ada = keyedProps(l), out = JENIS.map(([nama, ps]) => ({nama, props: ada.filter((p) => ps.includes(p))})).filter((j) => j.props.length);
	for (const p of ada.filter((q) => q.includes('.'))) {
		const id = p.split('.')[0], j = out.find((x) => x.props[0].startsWith(id + '.'));
		if (j) j.props.push(p);
		else out.push({nama: propLabel(l, p).split(' · ')[0], props: [p]});
	}
	return out;
};
export const warnaOf = (l: Layer, p: AnyProp) => WARNA[p] ?? WARNA_FX[jenisOf(l).find((j) => j.props.includes(p))!.props.indexOf(p) % WARNA_FX.length];

/** Timeline seperti Alight Motion: playhead tetap di tengah, timeline yang digeser (seret ke kiri = maju). */
export function Timeline({project, frame, seek, selId, select, ppf: ppfState, setPpf, update, transport, extra, kSel, setKSel, onGrab}: Props) {
	const ppf = ppfState || 4;
	const DUR = project.duration, FPS = project.fps;
	const [tvRef, tvW] = useWidth<HTMLDivElement>();
	const [rvRef, rvW] = useWidth<HTMLDivElement>();
	const areaRef = useRef<HTMLDivElement>(null);
	const [scrollbar, setScrollbar] = useState(0);
	const [grabbing, setGrabbing] = useState(false);
	const [fokus, setFokus] = useState<AnyProp | null>(null);
	useEffect(() => setFokus(null), [selId]); // keterangan warna yang diklik: ◆ pengaturan itu di depan, lainnya pudar
	const fx = (f: number) => f * ppf;
	// folder: grup tertutup di awal, Null terbuka; klik dua kali grup = masuk ke dalamnya (root)
	const [fold, setFold] = useState<Record<string, boolean>>({});
	const [root, setRoot] = useState<string | null>(null);
	const [view, setView] = useState({top: 0, h: 600});
	const isOpen = (l: Layer) => fold[l.id] ?? l.type !== 'grup';
	const byId = (id: string | null) => project.layers.find((x) => x.id === id);
	if (root && !byId(root)) setRoot(null);
	// layer terpilih (misalnya diklik di preview) selalu terlihat: buka folder-folder induknya
	useEffect(() => {
		let l = project.layers.find((x) => x.id === selId), inRoot = !root;
		const open: Record<string, boolean> = {};
		while (l?.parent) {
			if (l.parent === root) inRoot = true;
			const par = project.layers.find((x) => x.id === l!.parent);
			if (par && !(fold[par.id] ?? par.type !== 'grup')) open[par.id] = true;
			l = par;
		}
		if (Object.keys(open).length) setFold((f) => ({...f, ...open}));
		if (selId && !inRoot) setRoot(null);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [selId]);
	const clampF = (f: number) => Math.max(0, Math.min(DUR - 1, Math.round(f)));

	// baca ukuran hanya saat isi berubah (membaca tiap frame memaksa browser menghitung ulang tata letak)
	useLayoutEffect(() => { const a = areaRef.current!; setScrollbar(a.offsetWidth - a.clientWidth); }, [project, selId, fold, root, view.h]);
	// saat dibuka: zoom pas, seluruh video muat di separuh kanan timeline
	useEffect(() => { if (!ppf && tvW) setPpf((tvW / 2 - 24) / DUR); }, [ppf, tvW, DUR, setPpf]);

	// roda mouse: biasa = gulir daftar layer (bawaan browser); Shift = geser frame; Ctrl = zoom
	const live = useRef({frame, ppf});
	live.current = {frame, ppf};
	useEffect(() => {
		const onWheel = (e: WheelEvent) => {
			if (e.ctrlKey) { e.preventDefault(); setPpf(live.current.ppf * (e.deltaY < 0 ? 1.15 : 0.87)); }
			else if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); seek(clampF(live.current.frame + Math.sign(e.deltaY || e.deltaX))); }
		};
		const els = [tvRef.current!, rvRef.current!];
		els.forEach((el) => el.addEventListener('wheel', onWheel, {passive: false}));
		return () => els.forEach((el) => el.removeEventListener('wheel', onWheel));
	});

	const startScrub = (e: React.PointerEvent, onClick?: () => void) => {
		e.stopPropagation();
		const x0 = e.clientX, f0 = live.current.frame;
		let moved = false;
		const jejak: [number, number][] = [[performance.now(), x0]]; // gerakan mouse terakhir, untuk kecepatan lemparan
		setGrabbing(true);
		onGrab?.(true);
		dragWin(
			(m) => {
				if (Math.abs(m.clientX - x0) > 3) moved = true;
				const t = performance.now();
				jejak.push([t, m.clientX]);
				while (jejak.length > 2 && t - jejak[0][0] > 100) jejak.shift();
				if (moved) seek(clampF(f0 - (m.clientX - x0) / ppf));
			},
			() => {
				setGrabbing(false);
				if (!moved) { onGrab?.(false); return onClick?.(); }
				// lempar = meluncur: kecepatan 100 ms terakhir; mouse sudah diam sebelum dilepas = langsung berhenti
				const t = performance.now(), [ta, xa] = jejak[0], [tb, xb] = jejak[jejak.length - 1];
				let v = t - tb > 60 || tb - ta < 10 ? 0 : (xb - xa) / (tb - ta); // px per ms
				if (Math.abs(v) < 0.3) return onGrab?.(false);
				let f = clampF(f0 - (xb - x0) / ppf), dulu = performance.now(), raf = 0;
				const kirim = [live.current.frame, f];
				const henti = () => { cancelAnimationFrame(raf); window.removeEventListener('pointerdown', henti, true); onGrab?.(false); };
				window.addEventListener('pointerdown', henti, true);
				const langkah = (kini: number) => {
					// berhenti kalau playhead dipindah hal lain (tombol, putar, klik)
					if (!kirim.includes(live.current.frame)) return henti();
					const dt = Math.min(50, kini - dulu); dulu = kini;
					f -= (v * dt) / live.current.ppf;
					v *= Math.pow(0.95, dt / 16);
					const g = clampF(f);
					if (g !== kirim[kirim.length - 1]) { seek(g); kirim.push(g); if (kirim.length > 6) kirim.shift(); }
					if (Math.abs(v) < 0.02 || g <= 0 || g >= DUR - 1) return henti();
					raf = requestAnimationFrame(langkah);
				};
				raf = requestAnimationFrame(langkah);
			},
		);
	};

	/** Batang: belum terpilih = geser timeline (klik = pilih). Terpilih = seret untuk pindah waktu, ‹ › untuk trim, ≡ untuk urutan. */
	const barDown = (e: React.PointerEvent, l: Layer) => {
		const target = e.target as HTMLElement;
		const trim = target.closest<HTMLElement>('[data-trim]'), grip = target.closest('.grip');
		if (selId !== l.id && !grip) return startScrub(e, () => select(l.id));
		e.stopPropagation();
		if (selId !== l.id) select(l.id);
		if (l.locked) return;
		const orig = structuredClone(l), x0 = e.clientX, y0 = e.clientY, mode = trim ? (trim.dataset.trim as 'l' | 'r') : 'geser';
		let moved = false;
		dragWin(
			(m) => {
				if (grip) { moved = Math.abs(m.clientY - y0) > 6; return; }
				const d = Math.round((m.clientX - x0) / ppf);
				if (!moved && d === 0) return;
				update((p) => dragBar(p, orig, mode, d), !moved);
				moved = true;
			},
			(m) => {
				if (!grip || !moved) return;
				const n = Math.round((m.clientY - y0) / 34);
				if (n && reorder(structuredClone(project), l.id, n)) update((p) => { reorder(p, l.id, n); });
			},
		);
	};

	const terpilih = (l: Layer, p: AnyProp, f: number) => kSel?.id === l.id && kSel.keys.some((r) => r.p === p && r.f === f);
	/**
	 * Klik ◆ = pilih ◆ itu (panel Keyframe: frame, nilai, kurva) dan loncat ke sana. Shift+klik = tambah/kurangi pilihan.
	 * Seret = geser waktu semua ◆ terpilih bersama, tidak melewati ◆ lain yang tidak terpilih.
	 */
	const diaDown = (e: React.PointerEvent, l: Layer, p: AnyProp, i: number) => {
		e.stopPropagation();
		if (e.button === 2) return; // klik kanan = hapus (onContextMenu)
		const f0 = l.keys[p]![i].f, ini: KeyRef = {p, f: f0}, cur = kSel?.id === l.id ? kSel.keys : [], sudah = terpilih(l, p, f0);
		if (e.shiftKey) return setKSel({id: l.id, keys: sudah ? cur.filter((r) => !(r.p === p && r.f === f0)) : [...cur, ini]});
		const refs = sudah ? cur : [ini];
		if (!sudah) setKSel({id: l.id, keys: refs});
		if (l.locked) return seek(f0);
		const [lo, hi] = keyRange(l, refs, DUR), asli = structuredClone(l.keys), x0 = e.clientX;
		let d0 = 0, moved = false;
		dragWin(
			(m) => {
				const d = Math.max(lo, Math.min(hi, Math.round((m.clientX - x0) / ppf)));
				if (d === d0) return;
				update((pr) => { const x = pr.layers.find((y) => y.id === l.id)!; x.keys = structuredClone(asli); moveKeys(x, refs, d); }, !moved);
				setKSel({id: l.id, keys: refs.map((r) => ({p: r.p, f: r.f + d}))});
				d0 = d;
				moved = true;
			},
			() => {
				if (moved) return;
				if (sudah && refs.length > 1) setKSel({id: l.id, keys: [ini]}); // klik biasa pada pilihan banyak = pilih yang ini saja
				seek(f0);
			},
		);
	};

	const ticks = useMemo(() => {
		const st = ppf < 4 ? 10 : ppf < 8 ? 5 : 2, big = st === 10 ? 30 : 10, t = [];
		for (let f = 0; f < DUR; f += st) t.push(<div key={f} className={'tick' + (f % big ? '' : ' big')} style={{left: f * ppf}} />);
		return t;
	}, [DUR, ppf]);

	const c = tvW / 2;
	// ◆ yang tepat di playhead disorot; baris hanya digambar ulang saat nilai ini berubah, bukan tiap frame
	const selL = byId(selId);
	const atF = selL && allKeyFrames(selL).includes(frame) ? frame : -1;
	const {left, rows, list, path} = useMemo(() => {
	// daftar baris (layer + baris ◆ layer terpilih), lalu hanya yang terlihat di layar yang digambar
	type Row = {l: Layer; d: number; j?: {nama: string; props: AnyProp[]}};
	const all: Row[] = [];
	const walk = (pid: string | null, d: number) => childrenCached(project, pid).forEach((l) => {
		all.push({l, d});
		if (l.id === selId) for (const j of jenisOf(l)) all.push({l, d, j});
		if (isOpen(l)) walk(l.id, d + 1);
	});
	walk(root, 0);
	const list = all;
	const H = (r: Row) => (r.j ? 24 : 34);
	let y = 0, i0 = 0, padTop = 0;
	while (i0 < all.length && y + H(all[i0]) < view.top - 200) { y += H(all[i0]); i0++; }
	padTop = y;
	let i1 = i0;
	while (i1 < all.length && y < view.top + view.h + 200) { y += H(all[i1]); i1++; }
	const padBottom = all.slice(i1).reduce((t, r) => t + H(r), 0);
	const left: React.ReactNode[] = [<div key="pt" style={{height: padTop}} />], rows: React.ReactNode[] = [<div key="pt" style={{height: padTop}} />];
	const path: Layer[] = [];
	for (let r = byId(root); r; r = byId(r.parent)) path.unshift(r);
	for (const {l, d, j} of all.slice(i0, i1)) {
		if (j) {
			const id = l.id + j.nama, semua = j.props.flatMap((p) => allKeyRefs(l, p));
			left.push(<div key={id} className="lsub" title={j.props.map((p) => propLabel(l, p)).join(', ') + ' · klik = pilih semua ◆ di baris ini (Shift = tambahkan)'} role="button" style={{cursor: 'pointer'}}
				onClick={(e) => setKSel({id: l.id, keys: [...(e.shiftKey && kSel?.id === l.id ? kSel.keys.filter((r) => !j.props.includes(r.p)) : []), ...semua]})}>◆ {j.nama}</div>);
			rows.push(
				<div key={id} className="srow">
					{j.props.flatMap((p, n) => {
						const k = l.keys[p]!, nm = propLabel(l, p), c = warnaOf(l, p), redup = fokus !== null && fokus !== p;
						// garis antar-◆ tiap pengaturan sedikit bergeser naik/turun supaya tidak saling menimpa
						const st = {'--c': c, '--ty': 5 + (n - (j.props.length - 1) / 2) * 3 + 'px', opacity: redup ? 0.25 : 1, pointerEvents: redup ? 'none' : undefined, zIndex: fokus === p ? 4 : undefined} as React.CSSProperties;
						return [
							...k.slice(0, -1).map((kk, i) => (
								<div key={p + 's' + i} className={'seg' + (terpilih(l, p, kk.f) ? ' on' : '')} title={nm + ' · atur kurva gerak (pilih ◆ awalnya)'} style={{...st, left: fx(kk.f), width: fx(k[i + 1].f) - fx(kk.f)}}
									onPointerDown={(e) => startScrub(e, () => setKSel({id: l.id, keys: [{p, f: kk.f}]}))} />
							)),
							...k.map((kk, i) => (
								<div key={p + 'd' + i} className={'dia' + (kk.f === atF ? ' at' : '') + (terpilih(l, p, kk.f) ? ' sel' : '')} title={`${nm} · frame ${kk.f} · ${Math.round(kk.v * 100) / 100} · klik = pilih (Shift = tambah), seret = geser, klik kanan = hapus`} style={{...st, left: fx(kk.f)}}
									onPointerDown={(e) => diaDown(e, l, p, i)}
									onContextMenu={(e) => { e.preventDefault(); if (l.locked) return; setKSel(null); update((pr) => toggleKey(pr.layers.find((x) => x.id === l.id)!, p, kk.f)); }} />
							)),
						];
					})}
				</div>,
			);
			continue;
		}
		const s = l.id === selId;
		const [a, b] = spanOf(l);
		const empty = isNull(l) && !allKeyFrames(l).length;
		const toggle = (k: 'visible' | 'locked') => update((p) => { const x = p.layers.find((y) => y.id === l.id)!; x[k] = !x[k]; }, k === 'visible');
		const kids = childrenCached(project, l.id).length, open = isOpen(l);
		left.push(
			<div key={l.id} className={'lrow' + (s ? ' sel' : '')} onDoubleClick={() => l.type === 'grup' && kids && setRoot(l.id)}>
				{/* rantai Null panjang: indentasi makin rapat supaya nama layer tetap terbaca */}
				<span className="ind" style={{width: Math.min(d, 3) * 10 + Math.max(0, d - 3) * 3}} />
				{kids ? (
					<button className="ib fold" aria-expanded={open} title={open ? 'Tutup folder' : 'Buka folder'} aria-label={(open ? 'Tutup ' : 'Buka ') + l.name}
						onClick={() => setFold((f) => ({...f, [l.id]: !open}))}>{open ? '▾' : '▸'}</button>
				) : <span className="ib" />}
				<span className="type" title={TYPE[l.type].label} style={{color: TYPE[l.type].color, filter: 'brightness(1.7)'}}><Icon name={l.type} /></span>
				<span className="lname" title={l.name + (l.type === 'grup' && kids ? ' · klik dua kali untuk masuk folder' : '')} onClick={() => select(l.id)}>{l.name}</span>
				<button className="ib" aria-pressed={l.visible} title="Tampil/sembunyi" aria-label={'Tampilkan ' + l.name} onClick={() => toggle('visible')}><Icon name="eye" /></button>
				<button className="ib" aria-pressed={l.locked} title="Kunci" aria-label={'Kunci ' + l.name} onClick={() => toggle('locked')}><Icon name="lock" /></button>
			</div>,
		);
		rows.push(
			<div key={l.id} className="trow">
				<div
					onDoubleClick={() => l.type === 'grup' && kids && setRoot(l.id)}
					className={'bar' + (s ? ' sel' : '') + (empty ? ' null-empty' : '')}
					role="button" tabIndex={0} aria-pressed={s}
					aria-label={`${l.name}, frame ${a} sampai ${b}`}
					title={`${l.name} · frame ${a}–${b}`}
					style={{left: fx(a), width: Math.max(12, fx(b) - fx(a)), background: TYPE[l.type].color}}
					onKeyDown={(e) => { if (e.key === 'Enter') select(l.id); }}
					onPointerDown={(e) => barDown(e, l)}
				>
					<span className="nm">{l.name}</span>
					{allKeyFrames(l).map((f) => <div key={f} className="dk" style={{left: fx(f) - fx(a)}} />)}
					<button className="grip" tabIndex={-1} title="Seret naik/turun untuk mengubah urutan" aria-label={'Ubah urutan ' + l.name}><Icon name="grip" /></button>
					{s && !l.locked && (() => {
						const t = isNull(l) && !empty ? 'Seret untuk meregangkan/memampatkan gerakan' : 'Seret untuk memanjangkan/memendekkan';
						return [<div key="l" className="trim l" title={t} data-trim="l">‹</div>, <div key="r" className="trim r" title={t} data-trim="r">›</div>];
					})()}
				</div>
			</div>,
		);
	}
	left.push(<div key="pb" style={{height: padBottom}} />);
	rows.push(<div key="pb" style={{height: padBottom}} />);
	if (!list.length) left.push(<div key="e" className="tlempty">Kosong</div>);
	return {left, rows, list, path};
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [project, selId, ppf, kSel, fold, root, view, atF, fokus]);

	const sec = String(Math.floor(frame / FPS)).padStart(2, '0'), ff = String(frame % FPS).padStart(2, '0');
	return (
		<section className="timeline" aria-label="Timeline">
			<div className="transport">
				<div className="grp">
					{transport[0]}
					<label className="zoom" title="Geser untuk merapatkan / merenggangkan timeline (tombol - dan =, atau Ctrl + roda mouse)">
						<Icon name="zoomOut" />
						<input type="range" min={0} max={100} value={sliderOf(ppf)} aria-label="Zoom timeline" onChange={(e) => setPpf(ppfOf(+e.target.value))} />
						<Icon name="zoomIn" />
					</label>
				</div>
				<div className="grp">{transport[1]}</div>
				<div className="grp r">{transport[2]}</div>
			</div>
			<div className="rulerrow" style={{paddingRight: scrollbar}}>
				<div />
				<div className={'rv' + (grabbing ? ' grabbing' : '')} ref={rvRef} onPointerDown={(e) => startScrub(e)}>
					<div className="rin" style={{transform: `translateX(${rvW / 2 - fx(frame)}px)`}}>{ticks}</div>
					<div className="timecode">00:{sec}:{ff}<small>frame {frame}</small></div>
					<div className="ph" />
				</div>
			</div>
			{path.length > 0 && (
				<div className="crumb">
					<button onClick={() => setRoot(path.length > 1 ? path[path.length - 2].id : null)}>‹ Kembali</button>
					<span>{['Semua layer', ...path.map((x) => x.name)].join('  ›  ')}</span>
				</div>
			)}
			<div className="area" ref={areaRef} onScroll={(e) => { const t = e.currentTarget; setView({top: t.scrollTop, h: t.clientHeight}); }}>
				<div className="lc">{left}</div>
				<div className={'tv' + (grabbing ? ' grabbing' : '')} ref={tvRef} onPointerDown={(e) => startScrub(e, () => select(null))}>
					<div className="tin" style={{width: fx(DUR), transform: `translateX(${c - fx(frame)}px)`}}>
						{rows}
						{!list.length && <div className="tlempty">Belum ada layer.</div>}
					</div>
					<div className="ph" />
				</div>
			</div>
			{selL && keyedProps(selL).length > 0 && (
				<div className="kleg" role="group" aria-label="Keterangan warna keyframe">
					{keyedProps(selL).map((p) => (
						<button key={p} aria-pressed={fokus === p} title="Klik = munculkan ◆ ini ke depan (yang lain pudar), klik lagi = normal. Shift+klik = pilih semua ◆ ini"
							onClick={(e) => { if (e.shiftKey) setKSel({id: selL.id, keys: allKeyRefs(selL, p)}); else setFokus(fokus === p ? null : p); }}>
							<i style={{background: warnaOf(selL, p)}} />{propLabel(selL, p)}
						</button>
					))}
				</div>
			)}
			{extra}
		</section>
	);
}

export type {Layer};
