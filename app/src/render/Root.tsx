import type {ComponentType} from 'react';
import {Composition} from 'remotion';
import {normalizeProject, sampleProject, type Project} from '../model/project';
import {Scene, type SceneProps} from '../scene/Scene';

// File kode proyek yang sedang diekspor; subfolder adegan juga didukung; cadangan tidak ikut render. '@kode-proyek' diarahkan ke sana oleh server/proyek.mjs.
declare const require: {context: (dir: string, sub: boolean, re: RegExp) => {keys: () => string[]; (k: string): {default: ComponentType<Record<string, unknown>>}}};
const files = require.context('@kode-proyek', true, /^(?!.*\/(?:cadangan|draft|arsip)\/).*\.[jt]sx?$/);
const kode = (src: string) => {
	const k = './' + src.replace(/^kode\//, '');
	return files.keys().includes(k) ? files(k).default : null;
};
const Proyek = (p: SceneProps) => <Scene {...p} kode={kode} />;

/** Satu komposisi; ukuran, fps dan durasi diambil dari proyek yang dikirim saat ekspor. */
export const Root = () => (
	<Composition
		id="Proyek"
		component={Proyek}
		width={1080}
		height={1080}
		fps={60}
		durationInFrames={1}
		defaultProps={{project: sampleProject() as Project}}
		calculateMetadata={({props}) => ({props: {...props, project: normalizeProject(props.project)}, width: props.project.width, height: props.project.height, fps: props.project.fps, durationInFrames: props.project.duration})}
	/>
);
