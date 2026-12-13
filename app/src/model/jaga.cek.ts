// Cek jagaSesudah (ops.ts): npm run cek. Gagal = keluar dengan galat.
const cek = (ok: boolean, apa: string) => { if (!ok) throw new Error('GAGAL: ' + apa); };
import {jagaSesudah, nilaiAkhirNull, setValue, newLayer} from './ops';
import {valueAt, type Project} from './project';
const p = {name: 't', width: 100, height: 100, fps: 30, duration: 100, uid: 0, layers: []} as unknown as Project;
const A = newLayer(p, {type: 'null', name: 'Gerak 1'}), B = newLayer(p, {type: 'null', name: 'Gerak 2', parent: A.id}), C = newLayer(p, {type: 'null', name: 'Gerak 3', parent: B.id});
p.layers.push(A, B, C);
const k = (f: number, v: number) => ({f, v, ease: {type: 'cubic', p: [0.42, 0, 0.58, 1]}}) as any;
A.keys = {x: [k(0, 0), k(10, 100)], scale: [k(0, 100), k(10, 200)]};
B.keys = {y: [k(10, 0), k(20, 40)]};
C.keys = {x: [k(20, 0), k(30, 50)]};
const tot = (q: 'x' | 'y' | 'z', f: number) => [A, B, C].reduce((t, l) => t + valueAt(l, q, f), 0);
const sebelum = [tot('x', 30), tot('y', 30), tot('z', 30)];
let lama = nilaiAkhirNull(p); setValue(A, 'x', 160, 10); jagaSesudah(p, lama);
cek(C.keys.x![1].v === -10 && tot('x', 30) === sebelum[0], 'x lewati Gerak 2 ke Gerak 3');
cek(tot('x', 10) === 160, 'gerakan yang diubah tetap berubah');
lama = nilaiAkhirNull(p); setValue(A, 'z', -80, 0); jagaSesudah(p, lama);
cek(B.keys.z!.length === 2 && B.keys.z![0].v === 0 && B.keys.z![1].v === 80 && tot('z', 30) === 0, 'z: Gerak 2 diberi ◆');
lama = nilaiAkhirNull(p); setValue(A, 'scale', 150, 10); jagaSesudah(p, lama);
cek(Math.abs(valueAt(A, 'scale', 30) * valueAt(B, 'scale', 30) - 200 * 100) < 0.1, 'skala: perbandingan');
lama = nilaiAkhirNull(p); setValue(C, 'x', 20, 30); cek(jagaSesudah(p, lama).length === 0, 'ujung rantai: tidak ada yang disesuaikan');
console.log('ok');

// ◆ terpilih: digeser bersama tanpa melewati ◆ yang tidak terpilih, lalu dihapus
import {allKeyRefs, keyRange, moveKeys, removeKeyRefs} from './ops';
const D = newLayer(p, {type: 'null', name: 'Uji ◆'});
D.keys = {x: [k(0, 0), k(10, 5), k(20, 9), k(30, 1)]};
const pilih = [{p: 'x' as const, f: 10}, {p: 'x' as const, f: 20}];
const [lo, hi] = keyRange(D, pilih, 100);
cek(lo === -9 && hi === 9, 'rentang geser ◆ terpilih');
moveKeys(D, pilih, 5);
cek(D.keys.x!.map((q) => q.f).join() === '0,15,25,30', 'geser ◆ terpilih');
removeKeyRefs(D, [{p: 'x', f: 15}]);
cek(D.keys.x!.length === 3 && allKeyRefs(D).length === 3, 'hapus ◆ terpilih');
console.log('ok ◆');

// Null dengan batang sendiri: ◆ boleh di luar batang, batang tidak ikut memanjang; trim = ◆ ikut diregangkan, Alt = batang saja
import {dragBar} from './ops';
import {normalizeProject, spanOf} from './project';
const q = normalizeProject({...p, layers: [{...newLayer(p, {type: 'null', name: 'Lama'}), keys: {x: [k(10, 0), k(40, 9)]}}]} as Project);
const N = q.layers[0];
if (!N.batang || spanOf(N).join() !== '10,40') throw new Error('migrasi batang Null lama salah: ' + spanOf(N));
moveKeys(N, [{p: 'x', f: 40}], 30);
if (spanOf(N).join() !== '10,40') throw new Error('batang ikut memanjang');
const o = structuredClone(N);
dragBar(q, o, 'r', -10, true);
if (spanOf(N).join() !== '10,30' || N.keys.x![1].f !== 70) throw new Error('Alt trim mengubah ◆');
dragBar(q, o, 'r', -10);
if (spanOf(N).join() !== '10,30' || N.keys.x!.map((x) => x.f).join() !== '10,50') throw new Error('trim regang salah: ' + N.keys.x!.map((x) => x.f));
console.log('ok batang');

// ubah nilai dari editor: tidak pernah membuat ◆ baru
import {ubahNilai} from './ops';
const U = newLayer(p, {type: 'bentuk', name: 'Uji ubah'});
U.keys = {x: [k(0, 0), k(20, 100)]};
cek(!ubahNilai(U, 'x', 70, 10) && U.keys.x!.length === 2 && U.keys.x![0].v === 0 && U.keys.x![1].v === 100, 'tanpa ◆ terpilih: tidak berubah');
cek(ubahNilai(U, 'x', 60, 10, [{p: 'x', f: 20}]) && U.keys.x!.length === 2 && U.keys.x![1].v === 60 && U.keys.x![0].v === 0, '◆ terpilih jadi nilai yang diketik');
cek(ubahNilai(U, 'x', 30, 0, [{p: 'x', f: 20}]) && U.keys.x![0].v === 0 && U.keys.x![1].v === 30, 'playhead di ◆ lain: tetap ◆ terpilih yang berubah');
cek(ubahNilai(U, 'x', 5, 0) && U.keys.x![0].v === 5 && U.keys.x!.length === 2, '◆ di playhead diubah langsung');
cek(ubahNilai(U, 'y', 7, 10) && U.base.y === 7 && !U.keys.y, 'tanpa ◆: nilai dasar');
console.log('ok ubah nilai');

// rantai terbalik (Gerak 2 di luar, Gerak 1 di dalam): ubah akhir Gerak 1 = Gerak 2 yang menyesuaikan, bukan sebaliknya
{
	const q2 = {name: 't', width: 100, height: 100, fps: 30, duration: 100, uid: 50, layers: []} as unknown as Project;
	const G2 = newLayer(q2, {type: 'null', name: 'Gerak 2'}), G1 = newLayer(q2, {type: 'null', name: 'Gerak 1', parent: G2.id});
	q2.layers.push(G2, G1);
	G1.keys = {z: [k(0, 0), k(10, 900)]};
	G2.keys = {z: [k(10, 0), k(20, 300)]};
	let lama2 = nilaiAkhirNull(q2); setValue(G1, 'z', 0, 10); jagaSesudah(q2, lama2);
	cek(G1.keys.z![0].v === 0 && G1.keys.z![1].v === 0 && G2.keys.z![0].v === 0 && G2.keys.z![1].v === 1200, 'rantai terbalik: yang sesudahnya menurut waktu disesuaikan');
	lama2 = nilaiAkhirNull(q2); setValue(G2, 'z', 500, 20); cek(jagaSesudah(q2, lama2).length === 0 && G1.keys.z![1].v === 0, 'gerakan terakhir: tidak ada yang disesuaikan');
	console.log('ok rantai terbalik');
}
