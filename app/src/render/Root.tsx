import {Composition} from 'remotion';
import {normalizeProject, sampleProject, type Project} from '../model/project';
import {Scene} from '../scene/Scene';

/** Satu komposisi; ukuran, fps dan durasi diambil dari proyek yang dikirim saat ekspor. */
export const Root = () => (
	<Composition
		id="Proyek"
		component={Scene}
		width={1080}
		height={1080}
		fps={60}
		durationInFrames={1}
		defaultProps={{project: sampleProject() as Project}}
		calculateMetadata={({props}) => ({props: {...props, project: normalizeProject(props.project)}, width: props.project.width, height: props.project.height, fps: props.project.fps, durationInFrames: props.project.duration})}
	/>
);
