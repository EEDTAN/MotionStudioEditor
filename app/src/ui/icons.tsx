/** Ikon garis 20×20, sama dengan mockup. */
const I = {
	undo: '<path d="M7 5L3.5 8.5 7 12"/><path d="M4 8.5h8a4.5 4.5 0 0 1 0 9H9"/>',
	redo: '<path d="M13 5l3.5 3.5L13 12"/><path d="M16 8.5H8a4.5 4.5 0 0 0 0 9h3"/>',
	start: '<path d="M5 4v12M15 4l-7 6 7 6z"/>',
	end: '<path d="M15 4v12M5 4l7 6-7 6z"/>',
	play: '<path d="M6 3.5l11 6.5-11 6.5z" fill="currentColor"/>',
	pause: '<path d="M6 4v12M14 4v12" stroke-width="3"/>',
	cutl: '<path d="M11 3v14"/><rect x="13" y="6" width="5" height="8" rx="1"/><path d="M2 10h6" stroke-dasharray="2 2"/><path d="M5 7l-3 3 3 3"/>',
	cutr: '<path d="M9 3v14"/><rect x="2" y="6" width="5" height="8" rx="1"/><path d="M12 10h6" stroke-dasharray="2 2"/><path d="M15 7l3 3-3 3"/>',
	cut: '<circle cx="5.5" cy="14.5" r="2.5"/><circle cx="14.5" cy="14.5" r="2.5"/><path d="M7.3 12.7L15 3M12.7 12.7L5 3"/>',
	dup: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M13 7V4.5A1.5 1.5 0 0 0 11.5 3h-7A1.5 1.5 0 0 0 3 4.5v7A1.5 1.5 0 0 0 4.5 13H7"/>',
	trash: '<path d="M4 6h12M8 6V4h4v2M6 6l.8 10.5h6.4L14 6"/>',
	full: '<path d="M3 7V3h4M13 3h4v4M17 13v4h-4M7 17H3v-4"/>',
	eye: '<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10z"/><circle cx="10" cy="10" r="2.5"/>',
	lock: '<rect x="4.5" y="9" width="11" height="8" rx="1.5"/><path d="M7 9V6.5a3 3 0 0 1 6 0V9"/>',
	grip: '<path d="M5 6.5h10M5 10h10M5 13.5h10"/>',
	null: '<rect x="3" y="3" width="14" height="14" stroke-dasharray="3 2"/><path d="M10 6.5v7M6.5 10h7"/>',
	bentuk: '<rect x="2.5" y="8" width="8.5" height="8.5" rx="1"/><circle cx="13" cy="7" r="4.5"/>',
	teks: '<path d="M4 4.5h12M10 4.5v12"/>',
	gambar: '<rect x="2.5" y="3.5" width="15" height="13" rx="1.5"/><path d="M3 14l4.5-4.5 3.5 3.5 2-2 4 4"/><circle cx="13.5" cy="7.5" r="1.3"/>',
	audio: '<path d="M7.5 15V4.5l9-2V13"/><circle cx="5.5" cy="15" r="2"/><circle cx="14.5" cy="13" r="2"/>',
	grup: '<path d="M2.5 5.5h6l1.5 2h7.5v9h-15z"/>',
	kode: '<path d="M6.5 6L2.5 10l4 4M13.5 6l4 4-4 4M11.5 3.5l-3 13"/>',
	efek: '<circle cx="10" cy="10" r="7.5"/><circle cx="10" cy="10" r="3.5"/><path d="M10 2.5v4M17.5 10h-4M10 17.5v-4M2.5 10h4"/>',
	move: '<path d="M10 2.5v15M2.5 10h15M10 2.5L8 4.5M10 2.5l2 2M10 17.5l-2-2M10 17.5l2-2M2.5 10l2-2M2.5 10l2 2M17.5 10l-2-2M17.5 10l-2 2"/>',
	color: '<circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>',
	border: '<rect x="3" y="3" width="11" height="11" rx="1.5"/><path d="M7 17h8a2 2 0 0 0 2-2V7"/>',
	fx: '<circle cx="10" cy="10" r="3"/><path d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M4.3 15.7l2.1-2.1M13.6 6.4l2.1-2.1"/>',
	blend: '<circle cx="7.5" cy="10" r="5"/><circle cx="12.5" cy="10" r="5"/>',
	rotate: '<path d="M15.5 6.5A6.5 6.5 0 1 0 16.5 11"/><path d="M16 2.5v4h-4"/><rect x="7.5" y="7.5" width="5" height="5" rx="1"/>',
	scale: '<rect x="3" y="3" width="14" height="14" rx="1.5"/><rect x="3" y="10" width="7" height="7"/><path d="M11 9l5-5M12.5 4H16v3.5"/>',
	skew: '<path d="M6 4h11l-3 12H3z"/>',
	depth: '<path d="M3 7l7-4 7 4-7 4z"/><path d="M3 11l7 4 7-4"/><path d="M3 15l7 4 7-4" opacity=".55"/>',
	curve: '<rect x="3" y="3" width="14" height="14" rx="1" stroke-dasharray="2 2"/><path d="M3 17C10 17 10 3 17 3"/>',
	rev: '<path d="M4 7h12l-3-3M16 13H4l3 3"/>',
	mask: '<rect x="2.5" y="2.5" width="15" height="15" rx="2" stroke-dasharray="2.5 2"/><circle cx="10" cy="10" r="4.5" fill="currentColor" stroke="none"/>',
	kAdd: '<path d="M8 3l5 5-5 5-5-5z"/><path d="M15 12v6M12 15h6"/>',
	kDel: '<path d="M8 3l5 5-5 5-5-5z"/><path d="M12 15h6"/>',
	kAll: '<path d="M5 6l3 3-3 3-3-3z"/><path d="M10 6l3 3-3 3-3-3z"/><path d="M15 6l3 3-3 3-3-3z"/><path d="M2 16h16"/>',
	kCopy: '<path d="M7 2.5l4.5 4.5L7 11.5 2.5 7z"/><path d="M13 8.5l4.5 4.5-4.5 4.5L8.5 13z"/>',
	kPaste: '<rect x="4" y="4" width="12" height="13.5" rx="1.5"/><path d="M8 2.5h4v3H8z"/><path d="M10 8.5l3 3-3 3-3-3z"/>',
	zoomOut: '<circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5M6 8.5h5"/>',
	zoomIn: '<circle cx="8.5" cy="8.5" r="5.5"/><path d="M13 13l4.5 4.5M6 8.5h5M8.5 6v5"/>',
};
export type IconName = keyof typeof I;

export function Icon({name, className = 'ic'}: {name: IconName; className?: string}) {
	return (
		<svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{__html: I[name]}} />
	);
}

export function Logo() {
	return (
		<svg viewBox="0 0 24 24" fill="none" stroke="var(--acc)" strokeWidth={2.2} strokeLinecap="round" aria-hidden="true">
			<path d="M5 17a8 8 0 0 0 14-9" />
			<path d="M9 15a4 4 0 0 0 6.5-4.5" />
		</svg>
	);
}
