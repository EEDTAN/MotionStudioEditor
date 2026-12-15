import {useEffect, useState} from 'react';
import {listProjects, type ProjectInfo} from '../model/files';
import type {Project} from '../model/project';

export type DialogMode = 'baru' | 'ubah' | 'buka';
export type Settings = {name: string; width: number; height: number; fps: number; duration: number};

const SIZES: [string, number, number][] = [['TikTok / Reels / Shorts', 1080, 1920], ['YouTube', 1920, 1080], ['Kotak', 1080, 1080], ['Instagram 4:5', 1080, 1350]];

type Props = {mode: DialogMode; project: Project; slug: string | null; onClose: () => void; onSubmit: (s: Settings) => void; onOpen: (slug: string) => void};

/** Jendela Proyek Baru, Ukuran & Durasi, dan Buka Proyek. */
export function ProjectDialog({mode, project, slug, onClose, onSubmit, onOpen}: Props) {
	const init = mode === 'baru' ? {name: 'Video baru', width: 1080, height: 1920, fps: 30, sec: 10} : {name: project.name, width: project.width, height: project.height, fps: project.fps, sec: Math.round((project.duration / project.fps) * 100) / 100};
	const [f, setF] = useState(init);
	const [items, setItems] = useState<ProjectInfo[] | null>(null);
	useEffect(() => { if (mode === 'buka') listProjects().then(setItems, () => setItems([])); }, [mode]);
	useEffect(() => {
		const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
		window.addEventListener('keydown', k);
		return () => window.removeEventListener('keydown', k);
	}, [onClose]);

	const num = (k: 'width' | 'height' | 'fps' | 'sec', label: string, min: number, max: number) => (
		<div className="rowp"><label htmlFor={'pd-' + k}>{label}</label>
			<input id={'pd-' + k} type="number" min={min} max={max} step={k === 'sec' ? 'any' : 1} value={f[k]} onChange={(e) => setF({...f, [k]: e.target.value === '' ? ('' as unknown as number) : +e.target.value})} />
		</div>
	);
	const valid = f.name.trim() && f.width >= 16 && f.height >= 16 && f.width <= 7680 && f.height <= 7680 && f.fps >= 1 && f.fps <= 120 && f.sec > 0 && f.sec <= 3600;
	const submit = (e: React.FormEvent) => {
		e.preventDefault();
		if (!valid) return;
		onSubmit({name: f.name.trim(), width: Math.round(f.width), height: Math.round(f.height), fps: Math.round(f.fps), duration: Math.max(1, Math.round(f.sec * f.fps))});
	};

	return (
		<div className="dlgback" onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
			<div className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
				<h2 id="dlg-title">{mode === 'baru' ? 'Proyek Baru' : mode === 'ubah' ? 'Ukuran & Durasi' : 'Buka Proyek'}</h2>
				{mode === 'buka' ? (
					<div className="projlist">
						{items === null && <p className="note">Memuat daftar…</p>}
						{items?.length === 0 && <p className="note">Belum ada proyek tersimpan.</p>}
						{items?.map((p) => (
							<button key={p.slug} aria-current={p.slug === slug} onClick={() => onOpen(p.slug)}>
								<span className="shape" style={{aspectRatio: `${p.width} / ${p.height}`}} />
								<span><b>{p.name}</b><small>{p.width}×{p.height} · {p.fps} fps · {Math.round((p.duration / p.fps) * 10) / 10} detik{p.slug === slug ? ' · sedang dibuka' : ''}</small></span>
							</button>
						))}
						<p className="note">Folder: D:\MotionStudioEditor\proyek\</p>
					</div>
				) : (
					<form onSubmit={submit}>
						<div className="rowp"><label htmlFor="pd-name">Nama</label><input id="pd-name" type="text" value={f.name} autoFocus onChange={(e) => setF({...f, name: e.target.value})} /></div>
						<div className="sizes" role="group" aria-label="Ukuran siap pakai">
							{SIZES.map(([n, w, h]) => (
								<button type="button" key={n} aria-pressed={f.width === w && f.height === h} onClick={() => setF({...f, width: w, height: h})}>
									<span className="shape" style={{aspectRatio: `${w} / ${h}`}} />{n}<small>{w}×{h}</small>
								</button>
							))}
						</div>
						{num('width', 'Lebar (px)', 16, 7680)}
						{num('height', 'Tinggi (px)', 16, 7680)}
						{num('fps', 'FPS', 1, 120)}
						{num('sec', 'Durasi (detik)', 0.1, 3600)}
						{mode === 'baru' && <p className="note">Folder proyek akan dibuat otomatis: media, kode per adegan, kode final, komponen bersama, draft, arsip, dan dokumentasi.</p>}
						{mode === 'ubah' && <p className="note">Layer yang lewat dari durasi baru dipendekkan sampai akhir video.</p>}
						<div className="actions">
							<button type="button" onClick={onClose}>Batal</button>
							<button type="submit" className="btn-acc" disabled={!valid}>{mode === 'baru' ? 'Buat Proyek' : 'Simpan'}</button>
						</div>
					</form>
				)}
			</div>
		</div>
	);
}
