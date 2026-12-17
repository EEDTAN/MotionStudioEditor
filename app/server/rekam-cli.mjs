// Rekam gerak dari terminal: npm run rekam -- <proyek> <id-item> <id-layer-tujuan> [dari] [sampai] [tiap]
// Layer tujuan jadi mengikuti item (keyframe X, Y, Skala, Rotasi ditulis ke proyek.json).
import {list, rekamGerak} from './proyek.mjs';

const [slug, item, layer, dari, sampai, tiap] = process.argv.slice(2);
if (!slug || !item || !layer) {
	console.log('Pakai: npm run rekam -- <nama-folder-proyek> <id-item> <id-layer-tujuan> [dari] [sampai] [tiap-frame]\nProyek yang ada:');
	for (const p of await list()) console.log(`  ${p.slug}  (${p.name}, ${p.duration} frame)`);
	process.exit(1);
}
let last = '';
const r = await rekamGerak(slug, item, layer, (stage, p) => {
	const line = `${stage} ${Math.round(p * 100)}%`;
	if (line !== last) process.stdout.write('\r' + (last = line) + '   ');
}, {dari: dari ? Number(dari) : undefined, sampai: sampai ? Number(sampai) : undefined, tiap: tiap ? Number(tiap) : undefined});
if (process.env.REKAM_DEBUG) console.log(r.awal);
console.log(`\nSelesai: ${r.frame} frame dicatat, ${r.keyframe} keyframe ditulis ke layer ${layer}.`);
