import {useEffect, useRef, useState} from 'react';
import {clampP, CUBIC, E, easeAt, GRUP, KURVA, type CurveType, type Ease, type Params} from '../model/ease';

/**
 * Tab Kurva: coba kurva gerak secara bebas (bukan untuk layer tertentu), lihat rasanya di beberapa jenis gerakan, lalu salin
 * teksnya untuk dikirim. Gunanya untuk animasi di dalam Adegan Kode, yang tidak bisa diberi keyframe manual.
 */
const EXTRA: [string, number[]][] = [
	['Masuk cepat, berhenti lembut', [0.16, 1, 0.3, 1]],
	['Mulai pelan, berhenti lembut (kuat)', [0.65, 0, 0.35, 1]],
	['Ala iOS', [0.42, 0, 0.12, 1]],
	['Lewat sedikit lalu balik', [0.34, 1.56, 0.64, 1]],
];
const PRESET_CUBIC = [...CUBIC, ...EXTRA];
const JENIS: CurveType[] = [...GRUP.cubic[1], ...GRUP.wave[1], ...GRUP.steps[1]];
const namaJenis = (t: CurveType) => (t === 'cubic' ? 'Cubic Bezier' : KURVA[t].name);

// grafik: x 0..1 → kiri..kanan, y -0.4..1.4 → bawah..atas (ruang untuk kurva yang lewat dan balik)
const W = 320, H = 320, PAD = 24, Y0 = -0.4, Y1 = 1.4;
const gx = (x: number) => PAD + x * (W - 2 * PAD);
const gy = (y: number) => PAD + ((Y1 - y) / (Y1 - Y0)) * (H - 2 * PAD);
const r2 = (v: number) => Math.round(v * 100) / 100;

const SIMPAN = 'kurvaTab';
type Simpan = {e: Ease; dur: number};
const muat = (): Simpan => {
	try {
		const s = JSON.parse(localStorage.getItem(SIMPAN) ?? '') as Simpan;
		if (s?.e?.type && s.dur > 0) return s;
	} catch {
		/* belum pernah disimpan */
	}
	return {e: {type: 'cubic', i: -1, p: [0.16, 1, 0.3, 1]}, dur: 28};
};

/** Teks yang disalin: cukup untuk dipasang di kode (jenis, angka kurva, lama). */
export const teksKurva = (e: Ease, dur: number, fps: number) => {
	if (e.type === 'cubic') return `Kurva: cubic-bezier(${(e.p as number[]).map(r2).join(', ')}) · ${dur} frame (${fps} fps)`;
	const k = KURVA[e.type], p = e.p as Params;
	return `Kurva: ${k.name}${e.rev ? ' (dibalik)' : ''} · ${k.params.map(([key, label]) => `${label} ${p[key]}`).join(', ')} · ${dur} frame (${fps} fps)`;
};

export function KurvaTab({fps, onClose, toast}: {fps: number; onClose: () => void; toast: (m: string) => void}) {
	const [{e, dur}, setS] = useState(muat);
	const setE = (n: Ease) => setS((s) => ({...s, e: n}));
	useEffect(() => localStorage.setItem(SIMPAN, JSON.stringify({e, dur})), [e, dur]);

	// pratinjau diputar berulang: gerak selama `dur` frame, lalu jeda sebentar supaya awal dan akhirnya kelihatan
	const [t, setT] = useState(0);
	const mulai = useRef(performance.now());
	useEffect(() => {
		let id = 0;
		const jalan = (now: number) => {
			const frame = ((now - mulai.current) / 1000) * fps;
			const total = dur + Math.round(fps * 0.6);
			setT(Math.min(1, (frame % total) / dur));
			id = requestAnimationFrame(jalan);
		};
		id = requestAnimationFrame(jalan);
		return () => cancelAnimationFrame(id);
	}, [dur, fps]);
	const v = easeAt(e, t);

	// pegangan Cubic: diseret di grafik
	const svg = useRef<SVGSVGElement>(null);
	const [seret, setSeret] = useState<0 | 1 | null>(null);
	const geser = (ev: React.PointerEvent) => {
		if (seret === null || e.type !== 'cubic') return;
		const b = svg.current!.getBoundingClientRect();
		const x = Math.max(0, Math.min(1, ((ev.clientX - b.left) * (W / b.width) - PAD) / (W - 2 * PAD)));
		const y = Math.max(Y0, Math.min(Y1, Y1 - (((ev.clientY - b.top) * (H / b.height) - PAD) / (H - 2 * PAD)) * (Y1 - Y0)));
		const p = [...(e.p as number[])];
		p[seret * 2] = r2(x);
		p[seret * 2 + 1] = r2(y);
		setE({type: 'cubic', i: -1, p});
	};

	let d = '';
	for (let i = 0; i <= 120; i++) d += (i ? 'L' : 'M') + gx(i / 120).toFixed(1) + ' ' + gy(easeAt(e, i / 120)).toFixed(1);
	const cp = e.type === 'cubic' ? (e.p as number[]) : null;
	const teks = teksKurva(e, dur, fps);
	const salin = () => navigator.clipboard.writeText(teks).then(() => toast('Disalin: ' + teks), () => toast('Gagal menyalin'));
	const preset = e.type === 'cubic' ? PRESET_CUBIC.map(([n, p]) => [n, p] as const) : KURVA[e.type].presets.map(([n, p]) => [n, p] as const);

	return (
		<div className="dlgback" onPointerDown={(ev) => { if (ev.target === ev.currentTarget) onClose(); }}>
			<div className="dlg kurvatab" role="dialog" aria-modal="true" aria-labelledby="kurva-title">
				<div className="kt-head">
					<h2 id="kurva-title">Kurva</h2>
					<button aria-label="Tutup" onClick={onClose}>✕</button>
				</div>
				<div className="kt-body">
					<div>
						<svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="kt-graf" aria-label="Grafik kurva. Seret titik putih untuk mengubah kurva."
							onPointerMove={geser} onPointerUp={() => setSeret(null)} onPointerLeave={() => setSeret(null)}>
							<rect x={gx(0)} y={gy(1)} width={gx(1) - gx(0)} height={gy(0) - gy(1)} className="kt-kotak" />
							<line x1={gx(0)} y1={gy(0)} x2={gx(1)} y2={gy(1)} className="kt-diag" />
							{cp && <>
								<line x1={gx(0)} y1={gy(0)} x2={gx(cp[0])} y2={gy(cp[1])} className="kt-tangan" />
								<line x1={gx(1)} y1={gy(1)} x2={gx(cp[2])} y2={gy(cp[3])} className="kt-tangan" />
							</>}
							<path d={d} className="kt-kurva" />
							<circle cx={gx(t)} cy={gy(v)} r={5} className="kt-titik" />
							{cp && [0, 1].map((h) => (
								<circle key={h} cx={gx(cp[h * 2])} cy={gy(cp[h * 2 + 1])} r={8} className="kt-pegangan"
									onPointerDown={(ev) => { (ev.target as Element).setPointerCapture(ev.pointerId); setSeret(h as 0 | 1); }} />
							))}
						</svg>
						<p className="note">Garis tipis = kecepatan rata. Bagian kurva yang curam = gerakan cepat, yang landai = pelan. Kurva di atas kotak = lewat lalu balik.</p>
					</div>
					<div className="kt-atur">
						<div className="rowp"><label htmlFor="kt-jenis">Jenis</label>
							<select id="kt-jenis" value={e.type} onChange={(ev) => setE(E(ev.target.value as CurveType, 0))}>
								{JENIS.map((j) => <option key={j} value={j}>{namaJenis(j)}</option>)}
							</select>
						</div>
						<div className="kt-preset">
							{preset.map(([n, p], i) => (
								<button key={n} onClick={() => setE(e.type === 'cubic' ? {type: 'cubic', i: -1, p: [...(p as number[])]} : {type: e.type, i, p: {...(p as Params)}})}>{n}</button>
							))}
						</div>
						{cp ? (
							<div className="kt-angka">
								{['x1', 'y1', 'x2', 'y2'].map((n, i) => (
									<label key={n}>{n}
										<input type="number" step={0.01} min={i % 2 ? Y0 : 0} max={i % 2 ? Y1 : 1} value={cp[i]}
											onChange={(ev) => { const p = [...cp]; const x = Number(ev.target.value); if (!Number.isNaN(x)) { p[i] = i % 2 ? Math.max(Y0, Math.min(Y1, x)) : Math.max(0, Math.min(1, x)); setE({type: 'cubic', i: -1, p}); } }} />
									</label>
								))}
							</div>
						) : (
							KURVA[e.type as Exclude<CurveType, 'cubic'>].params.map(([k, label, lo, hi, st]) => (
								<div className="rowp" key={k}><label htmlFor={'kt-' + k}>{label}</label>
									<input id={'kt-' + k} type="number" min={lo} max={hi} step={st} value={(e.p as Params)[k]}
										onChange={(ev) => { const x = Number(ev.target.value); if (!Number.isNaN(x)) setE({...e, i: -1, p: clampP(e.type as Exclude<CurveType, 'cubic'>, {...(e.p as Params), [k]: x})}); }} />
								</div>
							))
						)}
						{!cp && <label className="switch"><input type="checkbox" checked={!!e.rev} onChange={(ev) => setE({...e, rev: ev.target.checked || undefined})} />Balik (mulai dari akhir)</label>}
						<div className="rowp" style={{marginTop: 8}}><label htmlFor="kt-dur">Lama (frame)</label>
							<input id="kt-dur" type="number" min={2} max={600} step={1} value={dur} onChange={(ev) => { const x = Math.round(Number(ev.target.value)); if (x >= 2 && x <= 600) setS((s) => ({...s, dur: x})); }} />
						</div>
						<div className="kt-pratinjau" aria-label="Pratinjau gerakan">
							<div className="kt-jalur"><span>Geser</span><i style={{left: `calc(76px + (100% - 110px) * ${v})`}} /></div>
							<div className="kt-jalur"><span>Membesar</span><i style={{left: 'calc(50% + 20px)', transform: `scale(${0.3 + 0.7 * v})`}} /></div>
							<div className="kt-jalur"><span>Putar</span><i style={{left: 'calc(50% + 20px)', transform: `rotate(${v * 180}deg)`}} /></div>
							<div className="kt-jalur"><span>Muncul</span><i style={{left: 'calc(50% + 20px)', opacity: Math.max(0, Math.min(1, v))}} /></div>
							<div className="kt-jalur teks"><span>Teks</span><b style={{transform: `translateX(${(1 - v) * 220}px)`}}>kita berdua</b></div>
						</div>
						<div className="kt-salin">
							<code>{teks}</code>
							<button className="btn-acc" onClick={salin}>Salin</button>
						</div>
						<p className="note">Salin, lalu tempel di chat bersama nama animasinya, misalnya: “pakai kurva ini untuk tulisan di foto”.</p>
					</div>
				</div>
			</div>
		</div>
	);
}
