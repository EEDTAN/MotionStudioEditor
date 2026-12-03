import {useEffect, useState} from 'react';
import {GOOGLE_FONTS, pakaiFont} from '../scene/fonts';

let cache: Promise<string[]> | null = null; // daftar font cukup diambil sekali

/** Pilih huruf dari font yang terpasang di komputer. Tiap nama ditulis dengan hurufnya sendiri. */
export function FontPicker({value, onPick, disabled}: {value: string; onPick: (f: string) => void; disabled?: boolean}) {
	const [open, setOpen] = useState(false);
	const [q, setQ] = useState('');
	const [list, setList] = useState<string[] | null>(null);
	useEffect(() => {
		// huruf Google yang dimuat editor sendiri ikut di daftar (tanpa dipasang di komputer)
		(cache ??= fetch('/api/font').then((r) => r.json()).then((l: string[]) => [...new Set([...GOOGLE_FONTS, ...l])].sort((a, b) => a.localeCompare(b)))).then(setList, () => setList([...GOOGLE_FONTS]));
	}, []);
	GOOGLE_FONTS.forEach(pakaiFont);
	const shown = (list ?? []).filter((f) => f.toLowerCase().includes(q.trim().toLowerCase()));
	const pick = (f: string) => { onPick(f); setOpen(false); setQ(''); };
	return (
		<div className="fontpick">
			<button className="fontbtn" aria-haspopup="listbox" aria-expanded={open} disabled={disabled} onClick={() => setOpen(!open)} style={{fontFamily: `"${value}", "Segoe UI"`}}>
				<span>{value}</span><small>▾</small>
			</button>
			{open && (
				<div className="fontlist">
					<input type="text" placeholder="Cari huruf…" aria-label="Cari huruf" autoFocus value={q} onChange={(e) => setQ(e.target.value)}
						onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && shown[0]) pick(shown[0]); }} />
					<div className="fonts" role="listbox" aria-label="Daftar huruf">
						{list === null && <p className="note">Memuat daftar huruf…</p>}
						{shown.map((f) => (
							<button key={f} role="option" aria-selected={f === value} title={f} style={{fontFamily: `"${f}", "Segoe UI"`}} onClick={() => pick(f)}>{f}</button>
						))}
						{list !== null && !shown.length && <p className="note">Tidak ada huruf "{q}".</p>}
					</div>
				</div>
			)}
		</div>
	);
}
