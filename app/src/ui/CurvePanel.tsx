import {useState} from 'react';
import {clampP, CUBIC, E, easeAt, GRUP, grpOf, KURVA, reverseEase, type Ease, type Params} from '../model/ease';
import {keyedProps, propLabel, type AnyProp, type Key, type Layer, type Project} from '../model/project';
import {Icon} from './icons';
import {dragWin} from './Timeline';

/** Ruas kurva yang sedang diatur: layer, properti, dan indeks ◆ awal ruas. */
export type Seg = {id: string; p: AnyProp; i: number};

const GW = 260, GH = 230, GX = 18, GY = 50, SW = GW - 36, SH = GH - 100;
const gx = (x: number) => GX + x * SW, gy = (y: number) => GY + (1 - y) * SH;
const round = (v: number) => Math.round(v * 100) / 100;
const curvePath = (e: Ease, X = gx, Y = gy) => {
	let d = '';
	for (let i = 0; i <= 90; i++) d += (i ? 'L' : 'M') + X(i / 90).toFixed(1) + ' ' + Y(easeAt(e, i / 90)).toFixed(1);
	return d;
};

// Disimpan di luar komponen supaya tetap ada saat pindah layer (salin di satu layer, tempel di layer lain).
let clip: Ease | null = null;
let overshoot = false;

/** Kolom angka: diketik, disimpan saat Enter atau saat pindah kolom (satu langkah undo). */
export function NumField({value, min = -1e9, max = 1e9, label, disabled, onCommit}: {value: number; min?: number; max?: number; label: string; disabled?: boolean; onCommit: (v: number) => void}) {
	return (
		<input type="number" step="any" key={value} defaultValue={round(value)} aria-label={label} disabled={disabled}
			onBlur={(e) => { const v = parseFloat(e.target.value); if (!isNaN(v) && v !== round(value)) onCommit(Math.max(min, Math.min(max, v))); }}
			onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
	);
}

type Props = {l: Layer; seg: Seg; semua?: {p: AnyProp; i: number}[]; setSeg: (s: Seg) => void; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; toast: (m: string) => void};

/** Panel kurva gerak seperti Alight Motion: grafik + titik seret, 3 kelompok, ‹ › ganti jenis, preset, Balik, menu ⋯. */
export function CurvePanel({l, seg, semua = [], setSeg, frame, update, toast}: Props) {
	const [menu, setMenu] = useState(false);
	const [, rerender] = useState(0);
	const k = l.keys[seg.p], a = k?.[seg.i], b = k?.[seg.i + 1];
	if (!a || !b) return <p className="note">Pilih garis di antara dua ◆ di timeline.</p>;
	const e = a.ease;
	const yLim = (y: number) => (overshoot ? Math.max(-0.6, Math.min(1.6, y)) : Math.max(0, Math.min(1, y)));
	/** ubah ◆ awal ruas ini di salinan proyek */
	const setKey = (m: (a: Key) => void, undoable = true) => update((p) => {
		const x = p.layers.find((y) => y.id === l.id)!, a = x.keys[seg.p]![seg.i];
		m(a);
		for (const s of semua) { const b = x.keys[s.p]?.[s.i]; if (b) b.ease = structuredClone(a.ease); } // ◆ lain yang ikut terpilih
	}, undoable);
	const setEase = (ez: Ease) => { setKey((a) => { a.ease = ez; }); setMenu(false); };
	const custom = (m: (e: Ease) => void, undoable = true) => setKey((a) => { m(a.ease); a.ease.i = -1; delete a.ease.r; }, undoable);

	/** seret titik di grafik: koordinat layar → koordinat kurva (0..1) */
	const drag = (ev: React.PointerEvent<SVGCircleElement>, apply: (x: number, y: number, e: Ease) => void) => {
		ev.stopPropagation();
		const box = ev.currentTarget.ownerSVGElement!.getBoundingClientRect(), s = GW / box.width;
		let first = true;
		dragWin((m) => {
			const x = Math.max(0, Math.min(1, ((m.clientX - box.left) * s - GX) / SW)), y = 1 - ((m.clientY - box.top) * s - GY) / SH;
			custom((ez) => apply(x, y, ez), first);
			first = false;
		});
	};

	const grid: React.ReactNode[] = [];
	for (let i = 0; i <= 4; i++) grid.push(<line key={'v' + i} x1={gx(i / 4)} y1={gy(-0.3)} x2={gx(i / 4)} y2={gy(1.35)} stroke="#4a4f72" strokeDasharray="3 4" />);
	for (const y of [0, 0.5, 1]) grid.push(<line key={'h' + y} x1={gx(0)} y1={gy(y)} x2={gx(1)} y2={gy(y)} stroke="#4a4f72" strokeDasharray="3 4" />);

	const handles: React.ReactNode[] = [];
	if (e.type === 'cubic') {
		const p = e.p as number[];
		for (const j of [0, 2]) {
			handles.push(<line key={'l' + j} x1={gx(j ? 1 : 0)} y1={gy(j ? 1 : 0)} x2={gx(p[j])} y2={gy(p[j + 1])} stroke="#c9cce0" />);
			handles.push(<circle key={'c' + j} className="khandle" cx={gx(p[j])} cy={gy(p[j + 1])} r={8} fill="#eef0f7" stroke="#3ee0a1" strokeWidth={3} style={{cursor: 'grab'}}
				onPointerDown={(ev) => drag(ev, (x, y, ez) => { const q = ez.p as number[]; q[j] = round(x); q[j + 1] = round(yLim(y)); })} />);
		}
	} else {
		// titik pengatur jenis lain (dicerminkan kalau kurvanya dibalik)
		const M = (x: number, y: number): [number, number] => (e.rev ? [1 - x, 1 - y] : [x, y]);
		KURVA[e.type].handles(e.p as Params).forEach((hd, n) => {
			const [hx, hy] = M(hd.x, hd.y), col = hd.white ? '#eef0f7' : '#ffd44d';
			if (hd.line) handles.push(<line key={'ln' + n} x1={gx(0)} x2={gx(1)} y1={gy(hy)} y2={gy(hy)} stroke="#ffd44d" strokeWidth={2} />);
			if (hd.stem) { const [sx, sy] = M(...hd.stem); handles.push(<line key={'st' + n} x1={gx(sx)} y1={gy(sy)} x2={gx(hx)} y2={gy(hy)} stroke={col} strokeWidth={2} />); }
			handles.push(<circle key={'h' + n} className="khandle" cx={gx(hx)} cy={gy(hy)} r={8} fill={col} stroke="#2a2d45" strokeWidth={2} style={{cursor: 'grab'}}
				onPointerDown={(ev) => drag(ev, (x, y, ez) => { const [mx, my] = M(x, y); Object.assign(ez.p, hd.drag(mx, my)); clampP(e.type as Exclude<typeof e.type, 'cubic'>, ez.p as Params); })} />);
		});
	}

	const t = Math.max(0, Math.min(1, (frame - a.f) / (b.f - a.f)));
	const P: [string, unknown][] = e.type === 'cubic' ? CUBIC : KURVA[e.type].presets;
	const tname = e.type === 'cubic' ? 'Cubic Bezier' : KURVA[e.type].name;
	const presetName = (e.i >= 0 ? P[e.i][0] : 'Kustom') + (e.rev ? ' · dibalik' : '') + (e.r ? ' (potongan)' : '');
	const types = GRUP[grpOf(e.type)][1] as readonly string[];
	// ‹ ›: Cubic = ganti preset; kelompok lain = ganti jenis di kelompok itu (seperti Alight Motion)
	const go = (d: number) =>
		setEase(e.type === 'cubic' ? E('cubic', ((e.i < 0 ? 0 : e.i) + d + CUBIC.length) % CUBIC.length) : E(types[(types.indexOf(e.type) + d + types.length) % types.length] as Ease['type']));
	// tab properti: kurva X dan Y diatur sendiri-sendiri
	const tabs = keyedProps(l).filter((p) => (l.keys[p]?.length ?? 0) > 1);
	const pickProp = (p: AnyProp) => {
		const kk = l.keys[p]!;
		const i = kk.findIndex((x, j) => kk[j + 1] && a.f >= x.f && a.f < kk[j + 1].f);
		setSeg({id: l.id, p, i: Math.max(0, i)});
		setMenu(false);
	};
	const typed = (i: number, n: number) => custom((ez) => { (ez.p as number[])[i] = i % 2 ? yLim(n) : Math.max(0, Math.min(1, n)); });

	return (
		<div>
			<div style={{marginBottom: 8}}><b>{l.name}</b><br /><span style={{color: 'var(--dim)'}}>{propLabel(l, seg.p)} · frame {a.f} → {b.f} · {round(a.v)} → {round(b.v)}</span></div>
			{tabs.length > 1 && !semua.length && ( // banyak ◆ terpilih: satu kurva untuk semua, tanpa tab per pengaturan
				<div className="ptabs" role="tablist">
					{tabs.map((p) => <button key={p} role="tab" aria-selected={p === seg.p} onClick={() => pickProp(p)}>{propLabel(l, p)}</button>)}
				</div>
			)}
			<div className="etools">
				<button title="Balik kurva (misalnya ease in jadi ease out, pantul di akhir jadi di awal)" onClick={() => setEase(reverseEase(e))}><Icon name="rev" />Balik</button>
				<button aria-label="Menu kurva lainnya" aria-expanded={menu} title="Salin, tempel, overshoot" onClick={() => setMenu(!menu)}>⋯</button>
				{menu && (
					<div className="emenu" role="menu">
						<button onClick={() => { clip = structuredClone(e); delete clip.r; toast('Kurva disalin'); setMenu(false); }}>Salin Kurva</button>
						<button disabled={!clip} onClick={() => { setEase(structuredClone(clip!)); toast('Kurva ditempel'); }}>Tempel Kurva</button>
						<button disabled={!clip} onClick={() => {
							let n = 0;
							update((p) => { for (const ks of Object.values(p.layers.find((x) => x.id === l.id)!.keys)) ks!.slice(0, -1).forEach((kk) => { kk.ease = structuredClone(clip!); n++; }); });
							toast(`Kurva ditempel ke ${n} ruas keyframe di "${l.name}"`);
							setMenu(false);
						}}>Tempel Kurva ke Semua Keyframe</button>
						<label><input type="checkbox" checked={overshoot} onChange={(ev) => {
							overshoot = ev.target.checked;
							toast(overshoot ? 'Overshoot aktif: titik kurva bisa keluar kotak (efek memantul balik)' : 'Overshoot mati: titik kurva tetap di dalam kotak');
							setMenu(false);
							rerender((n) => n + 1);
						}} />Aktifkan Overshoot</label>
					</div>
				)}
			</div>
			<div className="ease">
				<div className="graph">
					<svg viewBox={`0 0 ${GW} ${GH}`} role="img" aria-label="Grafik kurva gerak">
						{grid}
						<rect x={gx(0)} y={gy(1)} width={SW} height={SH} fill="none" stroke="#9aa0c4" strokeDasharray="2 3" />
						<line x1={gx(t)} x2={gx(t)} y1={gy(-0.3)} y2={gy(1.35)} stroke="#fff" strokeDasharray="4 3" opacity={0.7} />
						<path d={curvePath(e)} fill="none" stroke="#3ee0a1" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
						<circle cx={gx(0)} cy={gy(0)} r={4} fill="#3ee0a1" />
						<circle cx={gx(1)} cy={gy(1)} r={4} fill="#3ee0a1" />
						{handles}
						<circle r={6} fill="#ffd44d" stroke="#2a2d45" strokeWidth={2} cx={gx(t)} cy={gy(easeAt(e, t))} pointerEvents="none" />
						<text x={GX} y={GH - 8} fill="#a9adc6" fontSize={11}>frame {a.f}</text>
						<text x={GX + SW - 52} y={GH - 8} fill="#a9adc6" fontSize={11}>frame {b.f}</text>
					</svg>
					<div className="pnav">
						<button aria-label={e.type === 'cubic' ? 'Preset sebelumnya' : 'Jenis kurva sebelumnya'} onClick={() => go(-1)}>‹</button>
						<span className="tname"><b>{tname.toUpperCase()}</b><br />{presetName}</span>
						<button aria-label={e.type === 'cubic' ? 'Preset berikutnya' : 'Jenis kurva berikutnya'} onClick={() => go(1)}>›</button>
					</div>
				</div>
				<div className="cats">
					{Object.entries(GRUP).map(([g, [nm, ts]]) => (
						<button key={g} aria-pressed={g === grpOf(e.type)} title={nm} aria-label={'Kelompok kurva ' + nm} onClick={() => { if (g !== grpOf(e.type)) setEase(E(ts[0])); }}>
							<svg viewBox="0 0 34 30"><path d={curvePath(E(ts[0]), (x) => 3 + x * 28, (y) => 25 - y * 20)} fill="none" stroke="#3ee0a1" strokeWidth={2} /></svg>
						</button>
					))}
				</div>
			</div>
			<div className="presets">
				{P.map(([nm], i) => (
					<button key={nm} aria-pressed={i === e.i} title={nm} aria-label={'Preset ' + nm} onClick={() => setEase({...E(e.type, i), rev: e.rev})}>
						<svg viewBox="0 0 34 28"><path d={curvePath({...E(e.type, i), rev: e.rev}, (x) => 3 + x * 28, (y) => 23 - y * 18)} fill="none" stroke="#3ee0a1" strokeWidth={2} /></svg>
					</button>
				))}
			</div>
			{e.type === 'cubic' ? (
				<div className="nums">
					{(e.p as number[]).map((v, i) => <NumField key={i} value={v} label={['x1', 'y1', 'x2', 'y2'][i]} onCommit={(n) => typed(i, n)} />)}
				</div>
			) : (
				<div className="knobs">
					{KURVA[e.type].params.map(([pk, lab, lo, hi]) => (
						<div key={pk} className="rowp"><label>{lab}</label>
							<NumField value={(e.p as Params)[pk]} min={lo} max={hi} label={lab} onCommit={(n) => custom((ez) => { (ez.p as Params)[pk] = n; clampP(ez.type as Exclude<Ease['type'], 'cubic'>, ez.p as Params); })} />
						</div>
					))}
					{e.type === 'random' && <button style={{width: '100%'}} onClick={() => setKey((a) => { const p = a.ease.p as Params; p.s = (p.s % 999) + 1; a.ease.i = -1; })}>Acak ulang pola getar</button>}
				</div>
			)}
			<p className="note">Kolom kanan: kelompok kurva. Tombol ‹ › di bawah grafik: ganti jenis (Bounce, Elastic, Cyclic, Random / Steps, Elastic Steps). Seret titik di grafik atau ketik angkanya. Bola kuning kecil dan garis putus-putus = posisi playhead.</p>
		</div>
	);
}
