import {useRef} from 'react';
import type {Project} from '../model/project';
import {NumField} from './CurvePanel';

type Props = {project: Project; frame: number; update: (m: (p: Project) => void, undoable?: boolean) => void; seek: (f: number) => void};

/** Pengatur keras suara latar (layer audio bertanda "Ini suara latar"): satu untuk semuanya, lalu satu untuk tiap suara. */
export function SuaraLatar({project, frame, update, seek}: Props) {
	const awal = useRef(false); // satu geseran = satu langkah undo
	const ls = project.layers.filter((l) => l.type === 'audio' && l.latar).sort((a, b) => a.start - b.start);
	if (!ls.length) return null;
	const atur = (nama: string, nilai: number, maks: number, ubah: (p: Project, v: number) => void) => (
		<div className="aturvol">
			<input type="range" min={0} max={maks} value={nilai} aria-label={'Geser ' + nama} onPointerDown={() => { awal.current = true; }} onKeyDown={() => { awal.current = true; }}
				onChange={(e) => { const v = +e.target.value; update((p) => ubah(p, v), awal.current); awal.current = false; }} />
			<NumField label={nama} value={nilai} min={0} max={maks} onCommit={(v) => update((p) => ubah(p, v))} />
		</div>
	);
	return (
		<div className="sect latar">
			<h3>Suara Latar</h3>
			<label>Semua suara latar (%)</label>
			{atur('Semua suara latar', project.volumeLatar ?? 100, 100, (p, v) => { p.volumeLatar = v; })}
			<details>
				<summary>Atur satu per satu ({ls.length})</summary>
				{ls.map((l) => (
					<div key={l.id}>
						<button type="button" className={frame >= l.start && frame <= l.end ? 'kini' : ''} title="Lompat ke awal suara ini" onClick={() => seek(l.start)}>{l.name.replace(/^Suara latar · /, '')}</button>
						{atur(l.name, l.volume ?? 100, 200, (p, v) => { p.layers.find((x) => x.id === l.id)!.volume = v; })}
					</div>
				))}
				<p className="note">Klik namanya untuk lompat ke suara itu. Nama yang menyala sedang berbunyi di posisi sekarang.</p>
			</details>
		</div>
	);
}
