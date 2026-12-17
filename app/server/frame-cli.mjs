// Pratinjau frame dari terminal: npm run frame -- <nama-folder-proyek> 0,120,300 [skala]
// Hasil: proyek/<nama>/pratinjau/frame/fNNNNN.jpg. Skala bawaan 0.5.
import {list, renderFrame} from './proyek.mjs';

const [slug, daftar, skala] = process.argv.slice(2);
if (!slug || !daftar) {
	console.log('Pakai: npm run frame -- <nama-folder-proyek> <frame,frame,...> [skala]\nProyek yang ada:');
	for (const p of await list()) console.log(`  ${p.slug}  (${p.name}, ${p.duration} frame)`);
	process.exit(1);
}
let last = '';
const hasil = await renderFrame(slug, daftar.split(','), (stage, p) => {
	const line = `${stage} ${Math.round(p * 100)}%`;
	if (line !== last) process.stdout.write('\r' + (last = line) + '   ');
}, {skala: skala ? Number(skala) : 0.5});
console.log('\n' + hasil.join('\n'));
