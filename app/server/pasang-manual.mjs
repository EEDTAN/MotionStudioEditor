// Pasang lagi editan manual (proyek/<nama>/editan-manual.json) ke proyek.json, misalnya setelah proyek dibangun ulang
// dari terminal. Pakai: npm run pasang-manual -- <nama-folder-proyek>
//   --cek                      hanya lihat mana yang tertimpa, tanpa mengubah
//   --lupakan "<nama layer>|<apa>"  hapus catatan itu (pengguna minta pengaturan itu diubah lewat terminal)
//   --dari <berkas.json>       proyek hasil bangun ulang: editan dipasang ke situ lalu ditulis ke proyek.json (sekali tulis)
//   --dari <a> --ke <b>        hasilnya ditulis ke <b> (boleh sama dengan <a>), proyek.json tidak disentuh: pembangun
//                              masih mengubahnya lalu menulis proyek.json sekali, jadi editor tidak memuat versi setengah jadi
import fs from 'node:fs/promises';
import {dirOf, fileOf} from './proyek.mjs';
import {bacaManual, cekManual, fileManual, pasangManual} from './manual.mjs';

const [slug, opsi, arg] = process.argv.slice(2);
if (!slug) { console.log('Pakai: npm run pasang-manual -- <nama-folder-proyek> [--cek | --lupakan "<nama layer>|<apa>"]'); process.exit(1); }
const dir = dirOf(slug), ed = await bacaManual(dir);
if (opsi === '--lupakan') {
	const [nama, apa] = arg.split('|');
	const sisa = ed.filter((e) => !(e.nama === nama && (!apa || e.apa === apa)));
	await fs.writeFile(fileManual(dir), JSON.stringify({editan: sisa}, null, '\t'));
	console.log(`${ed.length - sisa.length} catatan dilupakan, sisa ${sisa.length}`);
	process.exit(0);
}
const dari = opsi === '--dari' ? arg : null, ke = dari && process.argv[5] === '--ke' ? process.argv[6] : null;
const P = JSON.parse(await fs.readFile(dari ?? fileOf(slug), 'utf8'));
const tulis = (e) => `  ${e.nama} → ${e.apa}`;
if (opsi === '--cek') {
	const {jumlah, tertimpa, hilang} = cekManual(P, ed);
	console.log(`${jumlah} editan manual · tetap ${jumlah - tertimpa.length - hilang.length} · tertimpa ${tertimpa.length} · layer hilang ${hilang.length}`);
	for (const e of tertimpa) console.log('tertimpa' + tulis(e));
	for (const e of hilang) console.log('hilang  ' + tulis(e));
	process.exit(0);
}
// teks, lirik, foto, dan letak yang diisi pengguna di panel (isi) tidak dikenal pembangun: bawa dari proyek yang sekarang
if (dari) {
	const kini = JSON.parse(await fs.readFile(fileOf(slug), 'utf8').catch(() => '{}')).isi;
	if (kini) P.isi = {...P.isi, ...kini};
}
const {diubah, hilang} = pasangManual(P, ed);
if (diubah.length || dari) await fs.writeFile(ke ?? fileOf(slug), JSON.stringify(P, null, '\t'));
if (dari && dari !== ke) await fs.rm(dari);
console.log(`${ed.length} editan manual · ${diubah.length} dipasang lagi · ${hilang.length} layernya tidak ditemukan`);
for (const e of hilang) console.log('hilang' + tulis(e));
