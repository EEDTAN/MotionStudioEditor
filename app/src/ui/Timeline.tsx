import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {dragBar, reorder} from '../model/ops';
import {allKeyFrames, isNull, order, PROPS, spanOf, TYPE, type Layer, type Project, type Prop} from '../model/project';
import type {Seg} from './CurvePanel';
import {Icon} from './icons';

export const ZMIN = 1.5, ZMAX = 40;
const sliderOf = (ppf: number) => Math.round((100 * Math.log(ppf / ZMIN)) / Math.log(ZMAX / ZMIN));
const ppfOf = (v: number) => ZMIN * (ZMAX / ZMIN) ** (v / 100);

type Props = {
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
	seg: Seg | null;
	setSeg: (s: Seg | null) => void;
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

/** Timeline seperti Alight Motion: playhead tetap di tengah, timeline yang digeser (seret ke kiri = maju). */
export function Timeline({project, frame, seek, selId, select, ppf: ppfState, setPpf, update, transport, extra, seg, setSeg}: Props) {
	const ppf = ppfState || 4;
	const DUR = project.duration, FPS = project.fps;
	const [tvRef, tvW] = useWidth<HTMLDivElement>();
	const [rvRef, rvW] = useWidth<HTMLDivElement>();
	const areaRef = useRef<HTMLDivElement>(null);
	const [scrollbar, setScrollbar] = useState(0);
	const [grabbing, setGrabbing] = useState(false);
	const fx = (f: number) => f * ppf;
	const clampF = (f: number) => Math.max(0, Math.min(DUR - 1, Math.round(f)));

	useLayoutEffect(() => { const a = areaRef.current!; setScrollbar(a.offsetWidth - a.clientWidth); });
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
		const x0 = e.clientX, f0 = frame;
		let moved = false;
		setGrabbing(true);
		dragWin(
			(m) => {
				if (Math.abs(m.clientX - x0) > 3) moved = true;
				if (moved) seek(clampF(f0 - (m.clientX - x0) / ppf));
			},
			() => { setGrabbing(false); if (!moved) onClick?.(); },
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

	/** ◆ bisa diseret ke kiri/kanan, tapi tidak melewati ◆ tetangganya. Klik tanpa seret = loncat ke frame itu. */
	const diaDown = (e: React.PointerEvent, l: Layer, p: Prop, i: number) => {
		e.stopPropagation();
		const k = l.keys[p]!, f0 = k[i].f;
		if (l.locked) return seek(f0);
		const lo = i ? k[i - 1].f + 1 : 0, hi = i < k.length - 1 ? k[i + 1].f - 1 : DUR - 1, x0 = e.clientX;
		let cur = f0, moved = false;
		dragWin(
			(m) => {
				const nf = Math.max(lo, Math.min(hi, f0 + Math.round((m.clientX - x0) / ppf)));
				if (nf === cur) return;
				update((pr) => { pr.layers.find((x) => x.id === l.id)!.keys[p]![i].f = nf; }, !moved);
				cur = nf;
				moved = true;
			},
			() => { if (!moved) seek(f0); },
		);
	};

	const st = ppf < 4 ? 10 : ppf < 8 ? 5 : 2, big = st === 10 ? 30 : 10;
	const ticks = [];
	for (let f = 0; f < DUR; f += st) ticks.push(<div key={f} className={'tick' + (f % big ? '' : ' big')} style={{left: fx(f)}} />);

	const c = tvW / 2;
	const left: React.ReactNode[] = [], rows: React.ReactNode[] = [];
	const list = order(project);
	for (const [l, d] of list) {
		const s = l.id === selId;
		const [a, b] = spanOf(l);
		const empty = isNull(l) && !allKeyFrames(l).length;
		const toggle = (k: 'visible' | 'locked') => update((p) => { const x = p.layers.find((y) => y.id === l.id)!; x[k] = !x[k]; }, k === 'visible');
		left.push(
			<div key={l.id} className={'lrow' + (s ? ' sel' : '')}>
				<button className="ib" aria-pressed={l.visible} title="Tampil/sembunyi" aria-label={'Tampilkan ' + l.name} onClick={() => toggle('visible')}><Icon name="eye" /></button>
				<button className="ib" aria-pressed={l.locked} title="Kunci" aria-label={'Kunci ' + l.name} onClick={() => toggle('locked')}><Icon name="lock" /></button>
				<span className="type" title={TYPE[l.type].label} style={{color: TYPE[l.type].color, filter: 'brightness(1.7)'}}><Icon name={l.type} /></span>
			</div>,
		);
		// nama layer tetap terlihat walau awal batangnya sudah lewat di kiri layar
		const nameLeft = Math.max(8, Math.min(fx(b) - fx(a) - 60, -(c - fx(frame) + fx(a)) + 8));
		rows.push(
			<div key={l.id} className="trow">
				<div
					className={'bar' + (s ? ' sel' : '') + (empty ? ' null-empty' : '')}
					role="button" tabIndex={0} aria-pressed={s}
					aria-label={`${l.name}, frame ${a} sampai ${b}`}
					title={`${l.name} · frame ${a}–${b}`}
					style={{left: fx(a), width: Math.max(12, fx(b) - fx(a)), background: TYPE[l.type].color}}
					onKeyDown={(e) => { if (e.key === 'Enter') select(l.id); }}
					onPointerDown={(e) => barDown(e, l)}
				>
					<span className="nm" style={{left: nameLeft}}>{(d ? '↳ ' : '') + l.name}</span>
					{allKeyFrames(l).map((f) => <div key={f} className="dk" style={{left: fx(f) - fx(a)}} />)}
					<button className="grip" tabIndex={-1} title="Seret naik/turun untuk mengubah urutan" aria-label={'Ubah urutan ' + l.name}><Icon name="grip" /></button>
					{s && !l.locked && (() => {
						const t = isNull(l) && !empty ? 'Seret untuk meregangkan/memampatkan gerakan' : 'Seret untuk memanjangkan/memendekkan';
						return [<div key="l" className="trim l" title={t} data-trim="l">‹</div>, <div key="r" className="trim r" title={t} data-trim="r">›</div>];
					})()}
				</div>
			</div>,
		);
		if (s) for (const p of Object.keys(PROPS) as Prop[]) {
			const k = l.keys[p];
			if (!k?.length) continue;
			left.push(<div key={l.id + p} className="lsub" title={PROPS[p][0]}>◆ {PROPS[p][0]}</div>);
			rows.push(
				<div key={l.id + p} className="srow">
					{k.slice(0, -1).map((kk, i) => (
						<div key={i} className={'seg' + (seg?.id === l.id && seg.p === p && seg.i === i ? ' on' : '')} title="Atur kurva gerak" style={{left: fx(kk.f), width: fx(k[i + 1].f) - fx(kk.f)}}
							onPointerDown={(e) => startScrub(e, () => setSeg({id: l.id, p, i}))} />
					))}
					{k.map((kk, i) => (
						<div key={i} className={'dia' + (kk.f === frame ? ' at' : '')} title={`${PROPS[p][0]} · frame ${kk.f} · ${Math.round(kk.v * 100) / 100}`} style={{left: fx(kk.f)}}
							onPointerDown={(e) => diaDown(e, l, p, i)} />
					))}
				</div>,
			);
		}
	}
	if (!list.length) left.push(<div key="e" className="tlempty">Kosong</div>);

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
			<div className="area" ref={areaRef}>
				<div className="lc">{left}</div>
				<div className={'tv' + (grabbing ? ' grabbing' : '')} ref={tvRef} onPointerDown={(e) => startScrub(e, () => select(null))}>
					<div className="tin" style={{width: fx(DUR), transform: `translateX(${c - fx(frame)}px)`}}>
						{rows}
						{!list.length && <div className="tlempty">Belum ada layer.</div>}
					</div>
					<div className="ph" />
				</div>
			</div>
			{extra}
		</section>
	);
}

export type {Layer};
