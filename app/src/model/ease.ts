/**
 * Kurva gerak seperti Alight Motion: Cubic Bezier + Bounce, Elastic, Cyclic, Random, Steps, Elastic Steps.
 * Semua kurva mulai di 0 (keyframe A) dan selesai di 1 (keyframe B). Sama persis dengan mockup yang disetujui.
 */
export type Params = Record<string, number>;
export type CurveType = 'cubic' | 'bounce' | 'elastic' | 'pegas' | 'cyclic' | 'random' | 'steps' | 'esteps';
export type Ease = {
	type: CurveType;
	/** indeks preset, -1 = kustom */
	i: number;
	/** cubic: [x1, y1, x2, y2]; jenis lain: pengaturannya */
	p: number[] | Params;
	/** dibalik (tombol Balik) */
	rev?: boolean;
	/** potongan kurva asli [t0, t1], dibuat saat layer dipotong supaya gerakannya tetap sama */
	r?: [number, number];
};

export const CUBIC: [string, number[]][] = [
	['Linear', [0, 0, 1, 1]],
	['Ease In', [0.42, 0, 1, 1]],
	['Ease Out', [0, 0, 0.58, 1]],
	['Ease In-Out', [0.42, 0, 0.58, 1]],
	['Pelan-Cepat-Pelan', [0.62, -0.01, 0.27, 0.99]],
];

const lvl = (j: number, n: number) => (j <= 0 ? 0 : Math.min(1, j / (n - 1)));
const bounceW = (n: number) => {
	let S = 0;
	for (let k = 0; k < n; k++) S += 0.5 ** (k / 2);
	return S;
};
const hash = (i: number, s: number) => {
	const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
	return (x - Math.floor(x)) * 2 - 1;
};
const noise = (x: number, s: number) => {
	const i = Math.floor(x), u = x - i, w = u * u * (3 - 2 * u);
	return hash(i, s) * (1 - w) + hash(i + 1, s) * w;
};

export type Handle = {x: number; y: number; white?: boolean; line?: boolean; stem?: [number, number]; drag: (x: number, y: number) => Params};
type Kind = {
	name: string;
	grp: 'wave' | 'steps';
	params: [key: string, label: string, min: number, max: number, step: number][];
	presets: [string, Params][];
	fn: (p: Params, t: number) => number;
	handles: (p: Params) => Handle[];
};

export const KURVA: Record<Exclude<CurveType, 'cubic'>, Kind> = {
	bounce: {
		name: 'Bounce', grp: 'wave',
		params: [['n', 'Jumlah pantulan', 1, 10, 1], ['d', 'Dalam pantulan (%)', 5, 100, 1], ['a', 'Waktu sampai (%)', 5, 80, 1]],
		presets: [['Pantul ringan', {n: 2, d: 30, a: 45}], ['Pantul bola', {n: 4, d: 70, a: 35}], ['Pantul banyak', {n: 7, d: 90, a: 25}]],
		fn: ({n, d, a}, t) => {
			const t1 = a / 100, S = bounceW(n);
			if (t < t1) return (t / t1) ** 2;
			let u = (t - t1) / (1 - t1);
			for (let k = 0; k < n; k++) {
				const w = 0.5 ** (k / 2) / S;
				if (u <= w || k === n - 1) {
					const v = Math.min(1, u / w);
					return 1 - (d / 100) * 0.5 ** k * 4 * v * (1 - v);
				}
				u -= w;
			}
			return 1;
		},
		handles: ({n, d, a}) => {
			const S = bounceW(n), t1 = a / 100;
			return [{x: t1 + (1 - t1) / (2 * S), y: 1 - d / 100, drag: (x, y) => ({d: (1 - y) * 100, a: ((x - 1 / (2 * S)) / (1 - 1 / (2 * S))) * 100})}];
		},
	},
	elastic: {
		name: 'Elastic', grp: 'wave',
		params: [['n', 'Jumlah ayunan', 0.5, 8, 0.5], ['o', 'Lewat tujuan (%)', 1, 35, 1]],
		presets: [['Kenyal halus', {n: 1.5, o: 10}], ['Kenyal sedang', {n: 2.5, o: 22}], ['Kenyal kuat', {n: 4, o: 35}]],
		fn: ({n, o}, t) => {
			const d = -2 * n * Math.log(o / 100), f = (x: number) => 1 - Math.exp(-d * x) * Math.cos(2 * Math.PI * n * x);
			return f(t) + (1 - f(1)) * t;
		},
		handles: ({n, o}) => [
			{x: 0.06, y: 1 + o / 100, line: true, drag: (_x, y) => ({o: (y - 1) * 100})},
			{x: 1 / (2 * n), y: 0.12, stem: [1 / (2 * n), 1 + o / 100], drag: (x) => ({n: 1 / (2 * Math.max(0.02, x))})},
		],
	},
	pegas: {
		// pegas sungguhan: berangkat lembut dari diam, lewat sedikit, lalu mengalun kembali (Elastic langsung melesat)
		name: 'Pegas', grp: 'wave',
		params: [['n', 'Jumlah ayunan', 0.5, 6, 0.5], ['o', 'Lewat tujuan (%)', 1, 35, 1]],
		presets: [['Pegas mengalir', {n: 1, o: 6}], ['Pegas membal', {n: 1.5, o: 12}], ['Pegas kenyal', {n: 2.5, o: 25}]],
		fn: ({n, o}, t) => {
			const d = -2 * n * Math.log(o / 100), w = 2 * Math.PI * n, f = (x: number) => 1 - Math.exp(-d * x) * (Math.cos(w * x) + (d / w) * Math.sin(w * x));
			const u = t ** 1.35; // awalnya diperhalus supaya tidak menyentak
			return f(u) + (1 - f(1)) * u;
		},
		handles: ({n, o}) => [
			{x: 0.06, y: 1 + o / 100, line: true, drag: (_x, y) => ({o: (y - 1) * 100})},
			{x: (1 / (2 * n)) ** (1 / 1.35), y: 0.12, stem: [(1 / (2 * n)) ** (1 / 1.35), 1 + o / 100], drag: (x) => ({n: 1 / (2 * Math.max(0.02, x) ** 1.35)})},
		],
	},
	cyclic: {
		name: 'Cyclic', grp: 'wave',
		params: [['m', 'Jumlah bolak-balik', 1, 15, 1]],
		presets: [['Bolak-balik 3x', {m: 3}], ['Bolak-balik 5x', {m: 5}], ['Bolak-balik 7x', {m: 7}]],
		fn: ({m}, t) => (1 - Math.cos(Math.PI * m * t)) / 2,
		handles: ({m}) => [{x: 1 / m, y: 1.25, white: true, stem: [1 / m, 1], drag: (x) => ({m: 1 / Math.max(0.02, x)})}],
	},
	random: {
		name: 'Random', grp: 'wave',
		params: [['A', 'Kuat getar (%)', 0, 100, 1], ['f', 'Rapat getar', 2, 60, 1], ['s', 'Pola acak', 1, 999, 1]],
		presets: [['Getar halus', {A: 15, f: 12, s: 1}], ['Getar sedang', {A: 35, f: 22, s: 2}], ['Getar kacau', {A: 60, f: 45, s: 3}]],
		fn: ({A, f, s}, t) => t + (A / 100) * 0.6 * noise(t * f, s) * Math.sin(Math.PI * t),
		handles: ({A, f}) => [
			{x: 0.04, y: 0.5 + (A / 100) * 0.8, drag: (_x, y) => ({A: ((y - 0.5) / 0.8) * 100})},
			{x: Math.min(1, 4 / f), y: -0.18, drag: (x) => ({f: 4 / Math.max(0.02, x)})},
		],
	},
	steps: {
		name: 'Steps', grp: 'steps',
		params: [['n', 'Jumlah anak tangga', 2, 30, 1]],
		presets: [['4 anak tangga', {n: 4}], ['6 anak tangga', {n: 6}], ['10 anak tangga', {n: 10}]],
		fn: ({n}, t) => (t >= 1 ? 1 : lvl(Math.floor(t * n), n)),
		handles: ({n}) => [{x: 1 / n, y: 1.2, white: true, stem: [1 / n, 0], drag: (x) => ({n: 1 / Math.max(0.02, x)})}],
	},
	esteps: {
		name: 'Elastic Steps', grp: 'steps',
		params: [['n', 'Jumlah anak tangga', 2, 30, 1], ['o', 'Kenyal (%)', 1, 60, 1]],
		presets: [['4 tangga kenyal', {n: 4, o: 25}], ['6 tangga kenyal', {n: 6, o: 35}], ['8 tangga kenyal', {n: 8, o: 45}]],
		fn: ({n, o}, t) => {
			if (t >= 1) return 1;
			const sN = t * n, j = Math.floor(sN), u = sN - j, d = -3 * Math.log(o / 100), a = lvl(j - 1, n), b = lvl(j, n);
			return a + (b - a) * (1 - Math.exp(-d * u) * Math.cos(3 * Math.PI * u));
		},
		handles: ({n, o}) => {
			const L = lvl(1, n);
			return [
				{x: 1 / n, y: 1.2, white: true, stem: [1 / n, 0], drag: (x) => ({n: 1 / Math.max(0.02, x)})},
				{x: 1 / n + 1 / (3 * n), y: L * (1 + o / 100), drag: (_x, y) => ({o: (y / L - 1) * 100})},
			];
		},
	},
};

export const GRUP = {
	cubic: ['Cubic Bezier', ['cubic']],
	wave: ['Pantul & Gelombang', ['bounce', 'elastic', 'pegas', 'cyclic', 'random']],
	steps: ['Steps', ['steps', 'esteps']],
} as const;

export const E = (type: CurveType = 'cubic', i = type === 'cubic' ? 3 : 0): Ease =>
	type === 'cubic' ? {type, i, p: [...CUBIC[i][1]]} : {type, i, p: {...KURVA[type].presets[i][1]}};

const cub = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
const bez = ([x1, y1, x2, y2]: number[], t: number) => {
	let lo = 0, hi = 1, s = t;
	for (let i = 0; i < 28; i++) {
		s = (lo + hi) / 2;
		if (cub(x1, x2, s) < t) lo = s;
		else hi = s;
	}
	return cub(y1, y2, s);
};

const easeRaw = (e: Ease, t: number) => {
	if (e.type === 'cubic') return bez(e.p as number[], t);
	const fn = KURVA[e.type].fn, p = e.p as Params;
	return e.rev ? 1 - fn(p, 1 - t) : fn(p, t);
};

export const easeAt = (e: Ease, t: number) => {
	if (!e.r) return easeRaw(e, t);
	const [r0, r1] = e.r, y0 = easeRaw(e, r0), d = easeRaw(e, r1) - y0;
	return Math.abs(d) < 1e-9 ? t : (easeRaw(e, r0 + (r1 - r0) * t) - y0) / d;
};

export const grpOf = (type: CurveType) => (type === 'cubic' ? 'cubic' : KURVA[type].grp);
/** Rapikan pengaturan ke batas dan langkah masing-masing (dipakai setelah diseret atau diketik). */
export const clampP = (type: Exclude<CurveType, 'cubic'>, p: Params) => {
	for (const [k, , lo, hi, st] of KURVA[type].params) p[k] = Math.max(lo, Math.min(hi, Math.round(p[k] / st) * st));
	return p;
};
/** Balik kurva: Cubic dicerminkan titiknya; jenis lain diberi tanda rev. */
export function reverseEase(e: Ease): Ease {
	if (e.type !== 'cubic') return {...structuredClone(e), rev: !e.rev, r: undefined};
	const [x1, y1, x2, y2] = e.p as number[];
	const r = (v: number) => Math.round(v * 100) / 100;
	return {type: 'cubic', i: e.i === 1 ? 2 : e.i === 2 ? 1 : e.i === 4 ? -1 : e.i, p: [1 - x2, 1 - y2, 1 - x1, 1 - y1].map(r)};
}
