import {useState} from 'react';
import {keyRange, moveKeys, removeKeyRefs, type KeyRef} from '../model/ops';
import {propLabel, type AnyProp, type Layer, type Project} from '../model/project';
import {CurvePanel, NumField} from './CurvePanel';
import {warnaOf} from './Timeline';

type Props = {
	l: Layer; refs: KeyRef[]; setRefs: (r: KeyRef[]) => void; kurvaBuka: boolean; setKurvaBuka: (b: boolean) => void; frame: number; dur: number;
	update: (m: (p: Project) => void, undoable?: boolean) => void; toast: (m: string) => void;
};

/**
 * Panel ◆ terpilih. Satu ◆: frame, nilai dan kurvanya ke ◆ berikutnya. Banyak ◆: geser waktu bersama, tambah/kurangi
 * nilai per pengaturan, satu kurva untuk semuanya, hapus semuanya.
 */
export function KeyPanel({l, refs, setRefs, kurvaBuka, setKurvaBuka, frame, dur, update, toast}: Props) {
	const [reset, setReset] = useState(0); // kolom "tambah" kembali ke 0 setelah dipakai
	const ada = refs.map((r) => ({...r, i: l.keys[r.p]?.findIndex((k) => k.f === r.f) ?? -1})).filter((r) => r.i >= 0);
	if (!ada.length) return null;
	const lock = l.locked;
	const edit = (m: (x: Layer) => void) => update((p) => m(p.layers.find((x) => x.id === l.id)!));
	const [lo, hi] = keyRange(l, ada, dur);
	const geser = (d: number) => {
		const dd = Math.max(lo, Math.min(hi, Math.round(d)));
		if (dd !== Math.round(d)) toast(`Hanya bisa digeser ${dd} frame: tidak boleh melewati ◆ lain`);
		if (!dd) return;
		edit((x) => moveKeys(x, ada, dd));
		setRefs(ada.map((r) => ({p: r.p, f: r.f + dd})));
	};
	const hapus = () => { edit((x) => removeKeyRefs(x, ada)); setRefs([]); toast(`${ada.length} ◆ dihapus · Ctrl+Z untuk membatalkan`); };
	// kurva: ◆ yang punya ◆ sesudahnya; yang pertama ditampilkan, perubahannya ikut dipasang ke yang lain
	const segs = ada.filter((r) => r.i < l.keys[r.p]!.length - 1);
	const kurva = segs.length > 0 && (
		<CurvePanel l={l} seg={{id: l.id, p: segs[0].p, i: segs[0].i}} semua={segs.slice(1).map((r) => ({p: r.p, i: r.i}))} frame={frame} update={update} toast={toast}
			setSeg={(s) => setRefs([{p: s.p, f: l.keys[s.p]![s.i].f}])} />
	);

	const lipat = (judul: string, kosong: string) => kurva
		? <details className="kkurva" open={kurvaBuka} onToggle={(e) => setKurvaBuka(e.currentTarget.open)}><summary>{judul}</summary>{kurva}</details>
		: <p className="note">{kosong}</p>;

	if (ada.length === 1) {
		const r = ada[0], k = l.keys[r.p]![r.i];
		return (
			<div className="kbox">
				<div style={{marginBottom: 10}}><b><span style={{color: warnaOf(l, r.p)}}>◆</span> {propLabel(l, r.p)}</b> · ke-{r.i + 1} dari {l.keys[r.p]!.length}</div>
				<div className="rowp"><label>Frame</label><NumField label="Frame keyframe" value={k.f} disabled={lock} onCommit={(v) => geser(v - k.f)} /></div>
				<div className="rowp"><label>Nilai</label><NumField label="Nilai keyframe" value={k.v} disabled={lock} onCommit={(v) => edit((x) => { x.keys[r.p]![r.i].v = v; })} /></div>
				<button style={{width: '100%', margin: '6px 0 10px'}} disabled={lock} onClick={hapus}>Hapus ◆ ini</button>
				{lipat('Kurva ke ◆ berikutnya', 'Ini ◆ terakhir, jadi tidak ada kurva sesudahnya.')}
			</div>
		);
	}
	const props = [...new Set(ada.map((r) => r.p))] as AnyProp[];
	return (
		<div key={reset} className="kbox">
			<div style={{marginBottom: 10}}><b>{ada.length} ◆ dipilih</b> · {props.map((p) => propLabel(l, p)).join(', ')}</div>
			<div className="rowp"><label>Geser waktu (frame)</label><NumField label="Geser waktu semua keyframe" value={0} disabled={lock} onCommit={(v) => { geser(v); setReset((n) => n + 1); }} /></div>
			{props.map((p) => (
				<div className="rowp" key={p}><label>Tambah ke {propLabel(l, p)}</label>
					<NumField label={'Tambah ke nilai ' + propLabel(l, p)} value={0} disabled={lock} onCommit={(v) => {
						edit((x) => { for (const r of ada) if (r.p === p) x.keys[p]![r.i].v += v; });
						setReset((n) => n + 1);
					}} />
				</div>
			))}
			<button style={{width: '100%', margin: '6px 0 10px'}} disabled={lock} onClick={hapus}>Hapus {ada.length} ◆ terpilih</button>
			{lipat('Kurva untuk semua ◆ terpilih', '◆ terpilih semuanya ◆ terakhir, jadi tidak ada kurva sesudahnya.')}
		</div>
	);
}
