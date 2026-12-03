// Ekspor dari terminal: npm run ekspor -- <nama-folder-proyek>
import {exportProject, list} from './proyek.mjs';

const slug = process.argv[2];
if (!slug) {
	console.log('Pakai: npm run ekspor -- <nama-folder-proyek>\nProyek yang ada:');
	for (const p of await list()) console.log(`  ${p.slug}  (${p.name}, ${p.width}x${p.height}, ${p.fps} fps, ${p.duration} frame)`);
	process.exit(1);
}
let last = '';
const out = await exportProject(slug, (stage, p) => {
	const line = `${stage} ${Math.round(p * 100)}%`;
	if (line !== last) process.stdout.write('\r' + (last = line) + '   ');
});
console.log('\nSelesai: ' + out);
