import {useCallback, useRef, useState} from 'react';
import {sampleProject, type Project} from './project';

/** Proyek + undo/redo (snapshot JSON, maksimal 100 langkah). Semua perubahan lewat update(). */
export function useProject() {
	const [project, setProject] = useState<Project>(sampleProject);
	const past = useRef<string[]>([]);
	const future = useRef<string[]>([]);
	const [, bump] = useState(0);

	const update = useCallback((mutate: (p: Project) => void, undoable = true) => {
		setProject((cur) => {
			if (undoable) {
				past.current.push(JSON.stringify(cur));
				if (past.current.length > 100) past.current.shift();
				future.current = [];
			}
			const next = structuredClone(cur);
			mutate(next);
			return next;
		});
		bump((n) => n + 1);
	}, []);

	const travel = useCallback((from: React.RefObject<string[]>, to: React.RefObject<string[]>) => {
		setProject((cur) => {
			const s = from.current.pop();
			if (!s) return cur;
			to.current.push(JSON.stringify(cur));
			return JSON.parse(s);
		});
		bump((n) => n + 1);
	}, []);

	/** Ganti seluruh proyek: buka proyek lain (riwayat dikosongkan) atau perubahan dari luar (bisa di-undo). */
	const load = useCallback((p: Project, keepHistory = false) => {
		setProject((cur) => {
			if (keepHistory) { past.current.push(JSON.stringify(cur)); future.current = []; }
			else { past.current = []; future.current = []; }
			return p;
		});
		bump((n) => n + 1);
	}, []);

	return {
		project,
		load,
		update,
		undo: () => travel(past, future),
		redo: () => travel(future, past),
		canUndo: past.current.length > 0,
		canRedo: future.current.length > 0,
	};
}
