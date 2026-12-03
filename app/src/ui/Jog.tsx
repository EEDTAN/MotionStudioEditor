import {useEffect, useRef} from 'react';
import {dragWin} from './Timeline';

const TICK = 6; // px antar garis penggaris = satu langkah
const snap = (v: number, step: number) => Math.round(v / step) * step;
const fix = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Penggaris geser tanpa batas, seperti di Alight Motion: seret ke kiri/kanan atau gulir roda mouse.
 * Satu langkah = step (0,1); seret cepat makin jauh. Shift = halus (step/10), Ctrl = kasar (step×10).
 * Tanda 0 di penggaris menunjukkan letak nilai nol. Satu seretan = satu langkah undo (first = true di awal).
 */
export function Jog({value, step = 0.1, min = -Infinity, max = Infinity, disabled, label, onDrag}: {
	value: number;
	step?: number;
	min?: number;
	max?: number;
	disabled?: boolean;
	label: string;
	onDrag: (v: number, first: boolean) => void;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const live = useRef({value, onDrag, step, min, max, disabled});
	live.current = {value, onDrag, step, min, max, disabled};
	const stepOf = (e: {shiftKey: boolean; ctrlKey: boolean}) => (e.shiftKey ? step / 10 : e.ctrlKey ? step * 10 : step);
	const clamp = (v: number) => Math.max(min, Math.min(max, v));

	const down = (ev: React.PointerEvent<HTMLDivElement>) => {
		if (disabled) return;
		ev.preventDefault();
		ref.current!.focus();
		ref.current!.classList.add('drag');
		let lx = ev.clientX, v = value, first = true, rest = 0;
		dragWin(
			(m) => {
				const dx = m.clientX - lx;
				lx = m.clientX;
				const s = stepOf(m);
				// seret pelan = per langkah; seret cepat dipercepat
				const fast = m.shiftKey ? 1 : 1 + (Math.abs(dx) / 10) ** 2;
				rest += (dx / TICK) * fast;
				const n = Math.trunc(rest);
				if (!n) return;
				rest -= n;
				v = clamp(fix(snap(v + n * s, s)));
				onDrag(v, first);
				first = false;
			},
			() => ref.current?.classList.remove('drag'),
		);
	};
	// roda mouse: satu putaran = satu langkah (perlu listener non-pasif supaya halaman tidak ikut tergulir)
	useEffect(() => {
		const el = ref.current!;
		let t = 0;
		const wheel = (e: WheelEvent) => {
			const c = live.current;
			if (c.disabled) return;
			e.preventDefault();
			const s = e.shiftKey ? c.step / 10 : e.ctrlKey ? c.step * 10 : c.step;
			const d = Math.sign(e.deltaY || e.deltaX) * -1;
			const first = performance.now() - t > 600;
			t = performance.now();
			c.onDrag(Math.max(c.min, Math.min(c.max, fix(snap(c.value + d * s, s)))), first);
		};
		el.addEventListener('wheel', wheel, {passive: false});
		return () => el.removeEventListener('wheel', wheel);
	}, []);
	const key = (e: React.KeyboardEvent) => {
		if (disabled || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
		e.preventDefault();
		e.stopPropagation();
		const s = stepOf(e);
		onDrag(clamp(fix(snap(value + (e.key === 'ArrowRight' ? s : -s), s))), true);
	};

	const shift = (value / step) * TICK; // penggaris bergeser sesuai nilai
	return (
		<div ref={ref} className={'jog' + (disabled ? ' off' : '')} role="slider" tabIndex={disabled ? -1 : 0} aria-label={label} aria-valuenow={value}
			title="Seret ke kiri/kanan atau gulir. Shift = halus, Ctrl = cepat" onPointerDown={down} onKeyDown={key}
		>
			{/* garis penggaris: lebar 66 × 60 px dengan garis tepat di tengah, digeser sisa bagi 60 supaya terasa tanpa ujung */}
			<i className="ruler" style={{transform: `translateX(${-(shift % 60)}px)`}} />
			<span className="zero" style={{left: `calc(50% - ${shift}px)`}}>0</span>
		</div>
	);
}
