import {useState} from 'react';
import {perluPilihKey, toggleKey, ubahNilai, type KeyRef} from '../model/ops';
import {FX, fxGet, newEffect, type Effect, type FxParam, type FxProp, type Layer, type AnyProp} from '../model/project';
import {NumField, type Seg} from './CurvePanel';
import {Icon} from './icons';
import {Jog} from './Jog';
import {dragWin} from './Timeline';

type Edit = (m: (x: Layer) => void, undoable?: boolean) => void;
type Props = {l: Layer; frame: number; lock: boolean; edit: Edit; setSeg: (s: Seg) => void; toast: (m: string) => void; aktif?: Set<string> | null; pilih?: KeyRef[]};

const round = (v: number) => Math.round(v * 100) / 100;
const pid = (e: Effect, k: string) => `${e.id}.${k}` as FxProp;
/** Layer Efek: efek seluruh video + efek warna/blur; layer lain: semua kecuali efek seluruh video */
const fits = (l: Layer, k: string) => (l.type === 'efek' ? FX[k].seluruh || !!FX[k].css : !FX[k].seluruh && (!FX[k].untuk || FX[k].untuk!.includes(l.type)));
const cats = (l: Layer) => [...new Set(Object.keys(FX).filter((k) => fits(l, k)).map((k) => FX[k].cat))];

/** Seret dengan langkah undo hanya di awal seretan. */
function drag(ev: React.PointerEvent, move: (m: PointerEvent, first: boolean) => void) {
	let first = true;
	ev.preventDefault();
	dragWin((m) => { move(m, first); first = false; }, () => {});
}

/** Lingkaran putar untuk sudut: seret memutar, seperti tombol putar di Alight Motion. */
function Dial({value, disabled, onDrag}: {value: number; disabled: boolean; onDrag: (v: number, first: boolean) => void}) {
	const down = (ev: React.PointerEvent<HTMLDivElement>) => {
		if (disabled) return;
		const r = ev.currentTarget.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
		const ang = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
		let last = ang(ev.clientX, ev.clientY), v = value;
		drag(ev, (m, first) => {
			const a = ang(m.clientX, m.clientY);
			let d = a - last;
			if (d > 180) d -= 360;
			if (d < -180) d += 360;
			last = a;
			v += d;
			onDrag(round(m.shiftKey ? Math.round(v / 15) * 15 : v), first);
		});
	};
	return (
		<div className="dial" role="slider" aria-valuenow={round(value)} aria-label="Putar untuk mengubah sudut" onPointerDown={down}>
			<i style={{transform: `rotate(${value}deg)`}} />
		</div>
	);
}

/** Kotak titik: seret titik di dalam gambaran layer. */
function PointPad({l, x, y, disabled, onDrag}: {l: Layer; x: number; y: number; disabled: boolean; onDrag: (x: number, y: number, first: boolean) => void}) {
	const W = Math.max(1, l.w || 1080), H = Math.max(1, l.h || 1080);
	const k = Math.min(240 / W, 120 / H), bw = W * k, bh = H * k;
	const down = (ev: React.PointerEvent<HTMLDivElement>) => {
		if (disabled) return;
		const r = ev.currentTarget.getBoundingClientRect();
		const at = (m: {clientX: number; clientY: number}, first: boolean) =>
			onDrag(Math.round((m.clientX - r.left - r.width / 2) / k), Math.round((m.clientY - r.top - r.height / 2) / k), first);
		at(ev, true);
		drag(ev, (m) => at(m, false));
	};
	return (
		<div className="ppad" style={{width: bw, height: bh}} onPointerDown={down} aria-label="Seret untuk memindah titik">
			<i style={{left: bw / 2 + x * k, top: bh / 2 + y * k}} />
		</div>
	);
}

export function FxPanel({l, frame, lock, edit, setSeg, toast, aktif, pilih = []}: Props) {
	/** Ubah nilai tanpa ◆ baru: di frame tanpa ◆, yang berubah ◆ terpilih (ops.ubahNilai). */
	const setValue = (x: Layer, p: AnyProp, v: number, f: number) => { if (!ubahNilai(x, p, v, f, pilih)) perluPilihKey(toast); };
	const [picker, setPicker] = useState(false);
	const [shut, setShut] = useState<string[]>([]);
	const at = (x: Layer, e: Effect) => x.effects.find((y) => y.id === e.id)!;

	/** tombol ◆ untuk satu atau beberapa angka (titik = X dan Y bersama) */
	const kf = (e: Effect, ks: string[], name: string) => {
		const ps = ks.map((k) => pid(e, k));
		const on = ps.every((p) => (l.keys[p] ?? []).some((kk) => kk.f === frame));
		const has = ps.some((p) => l.keys[p]?.length);
		return (
			<button className={'kf' + (on ? ' on' : has ? ' has' : '')} title="Tambah/hapus keyframe di frame ini" aria-label={'Keyframe ' + name} aria-pressed={on} disabled={lock}
				onClick={() => edit((x) => ps.forEach((p) => { if ((x.keys[p] ?? []).some((kk) => kk.f === frame) === on) toggleKey(x, p, frame); }))}>
				{on || has ? '◆' : '◇'}
			</button>
		);
	};
	/** tombol kurva: ruas ◆ yang berisi playhead */
	const curve = (e: Effect, k: string) => {
		const p = pid(e, k), ks = l.keys[p] ?? [];
		if (ks.length < 2) return null;
		const open = () => {
			let i = ks.findIndex((kk, j) => ks[j + 1] && frame >= kk.f && frame < ks[j + 1].f);
			if (i < 0) i = frame >= ks[ks.length - 1].f ? ks.length - 2 : 0;
			setSeg({id: l.id, p, i});
		};
		return <button className="kf" title="Kurva gerak pengaturan ini" aria-label="Buka kurva gerak" onClick={open}><Icon name="curve" /></button>;
	};
	const setN = (e: Effect, k: string, v: number, undoable = true) => edit((x) => setValue(x, pid(e, k), v, frame), undoable);
	const setS = (e: Effect, k: string, v: string | boolean) => edit((x) => { const y = at(x, e); y.set = {...y.set, [k]: v}; });

	const param = (e: Effect, pr: FxParam) => {
		const g = fxGet(l, e, frame);
		if (pr.kind === 'angka' || pr.kind === 'sudut') {
			const v = g.n(pr.k), clamp = (n: number) => Math.max(pr.min ?? -1e9, Math.min(pr.max ?? 1e9, n));
			return (
				<div className="fxp" key={pr.k}>
					<div className="fxl">{kf(e, [pr.k], pr.name)}<span>{pr.name}</span><small>{pr.unit}</small>{curve(e, pr.k)}</div>
					<div className="fxc">
						<div className="jogrow">
							{pr.kind === 'sudut' && <Dial value={v} disabled={lock} onDrag={(n, first) => setN(e, pr.k, n, first)} />}
							<Jog label={'Geser ' + pr.name} value={v} min={pr.min} max={pr.max} disabled={lock} onDrag={(n, first) => setN(e, pr.k, clamp(n), first)} />
						</div>
						<NumField label={pr.name} value={v} min={pr.min} max={pr.max} disabled={lock} onCommit={(n) => setN(e, pr.k, n)} />
					</div>
				</div>
			);
		}
		if (pr.kind === 'titik') {
			const x = g.n(pr.k + 'X'), y = g.n(pr.k + 'Y');
			return (
				<div className="fxp" key={pr.k}>
					<div className="fxl">{kf(e, [pr.k + 'X', pr.k + 'Y'], pr.name)}<span>{pr.name}</span><small>{pr.unit} dari tengah</small>{curve(e, pr.k + 'X')}</div>
					<div className="fxc pt">
						<PointPad l={l} x={x} y={y} disabled={lock} onDrag={(nx, ny, first) => edit((z) => { setValue(z, pid(e, pr.k + 'X'), nx, frame); setValue(z, pid(e, pr.k + 'Y'), ny, frame); }, first)} />
						<div className="xy">
							<label>X<NumField label={pr.name + ' X'} value={x} disabled={lock} onCommit={(n) => setN(e, pr.k + 'X', n)} /></label>
							<Jog label={'Geser ' + pr.name + ' X'} value={x} disabled={lock} onDrag={(n, first) => setN(e, pr.k + 'X', n, first)} />
							<label>Y<NumField label={pr.name + ' Y'} value={y} disabled={lock} onCommit={(n) => setN(e, pr.k + 'Y', n)} /></label>
							<Jog label={'Geser ' + pr.name + ' Y'} value={y} disabled={lock} onDrag={(n, first) => setN(e, pr.k + 'Y', n, first)} />
							<button disabled={lock} onClick={() => edit((z) => { setValue(z, pid(e, pr.k + 'X'), 0, frame); setValue(z, pid(e, pr.k + 'Y'), 0, frame); })}>Ke tengah</button>
						</div>
					</div>
				</div>
			);
		}
		if (pr.kind === 'warna')
			return (
				<div className="rowp" key={pr.k}><label>{pr.name}</label>
					<input type="color" value={g.s(pr.k)} aria-label={pr.name} disabled={lock} onChange={(ev) => setS(e, pr.k, ev.target.value)} /></div>
			);
		if (pr.kind === 'pilih')
			return (
				<div key={pr.k}>
					<div className="sublab">{pr.name}</div>
					<div className="choice" role="group" aria-label={pr.name}>
						{pr.opts.map(([val, n]) => <button key={val} aria-pressed={g.s(pr.k) === val} disabled={lock} onClick={() => setS(e, pr.k, val)}>{n}</button>)}
					</div>
				</div>
			);
		return <label className="switch" key={pr.k}><input type="checkbox" checked={g.b(pr.k)} disabled={lock} onChange={(ev) => setS(e, pr.k, ev.target.checked)} />{pr.name}</label>;
	};

	const move = (i: number, d: number) => edit((x) => { const [e] = x.effects.splice(i, 1); x.effects.splice(i + d, 0, e); });
	const remove = (e: Effect) => edit((x) => {
		x.effects = x.effects.filter((y) => y.id !== e.id);
		for (const p of Object.keys(x.base)) if (p.startsWith(e.id + '.')) delete x.base[p as FxProp];
		for (const p of Object.keys(x.keys)) if (p.startsWith(e.id + '.')) delete x.keys[p as FxProp];
	});
	const dup = (i: number, e: Effect) => edit((x) => {
		const c = {...newEffect(x, e.type), on: e.on, set: {...e.set}};
		for (const p of Object.keys(x.base)) if (p.startsWith(e.id + '.')) x.base[(c.id + p.slice(e.id.length)) as FxProp] = x.base[p as FxProp];
		for (const p of Object.keys(x.keys)) if (p.startsWith(e.id + '.')) x.keys[(c.id + p.slice(e.id.length)) as FxProp] = structuredClone(x.keys[p as FxProp]);
		x.effects.splice(i + 1, 0, c);
	});

	return (
		<div>
			{l.effects.length ? l.effects.map((e, i) => {
				const d = FX[e.type], closed = shut.includes(e.id);
				return (
					<div className={'fx' + (e.on ? '' : ' off')} key={e.id}>
						<div className="top">
							<input type="checkbox" checked={e.on} aria-label={'Aktifkan ' + d.name} disabled={lock} onChange={(ev) => edit((x) => { at(x, e).on = ev.target.checked; })} />
							<button className="fxname" aria-expanded={!closed} onClick={() => setShut(closed ? shut.filter((s) => s !== e.id) : [...shut, e.id])}>{closed ? '▸' : '▾'} {d.name}</button>
							<button aria-label="Naikkan efek" title="Naikkan (efek dijalankan lebih dulu)" disabled={lock || i === 0} onClick={() => move(i, -1)}>▲</button>
							<button aria-label="Turunkan efek" title="Turunkan" disabled={lock || i === l.effects.length - 1} onClick={() => move(i, 1)}>▼</button>
							<button aria-label="Gandakan efek" title="Gandakan efek" disabled={lock} onClick={() => dup(i, e)}>⧉</button>
							<button aria-label="Hapus efek" title="Hapus efek" disabled={lock} onClick={() => remove(e)}>✕</button>
						</div>
						{!closed && (
							<>
								{d.params.filter((pr) => !pr.show || pr.show({...Object.fromEntries(d.params.map((q) => [q.k, q.def as string | boolean])), ...e.set})).map((pr) => {
									// ◆ terpilih di timeline: pengaturan lain abu-abu
									const mati = !!aktif && ![...aktif].some((p) => p === pid(e, pr.k) || p === pid(e, pr.k + 'X') || p === pid(e, pr.k + 'Y'));
									return mati ? <div key={pr.k} className="abu" inert>{param(e, pr)}</div> : param(e, pr);
								})}
								{d.note && <p className="note">{d.note}</p>}
							</>
						)}
					</div>
				);
			}) : <p className="note" style={{marginTop: 0}}>Layer ini belum punya efek. Efek dijalankan dari atas ke bawah.</p>}
			<button style={{width: '100%', marginTop: 4}} aria-expanded={picker} disabled={lock} onClick={() => setPicker(!picker)}>{picker ? 'Tutup daftar efek' : '+ Tambah Efek'}</button>
			{picker && (
				<div className="fxpick">
					{cats(l).map((c) => [
						<div key={c} className="cat">{c}</div>,
						...Object.entries(FX).filter(([k, f]) => f.cat === c && fits(l, k)).map(([k, f]) => (
							<button key={k} onClick={() => { edit((x) => { x.effects.push(newEffect(x, k)); }); setPicker(false); toast(`Efek ${f.name} ditambahkan. Pasang ◆ di pengaturannya untuk menggerakkannya.`); }}>{f.name}</button>
						)),
					])}
				</div>
			)}
		</div>
	);
}
