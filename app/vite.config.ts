import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
// @ts-expect-error file .mjs tanpa tipe
import {proyekPlugin} from './server/proyek.mjs';

export default defineConfig({
	plugins: [react(), proyekPlugin()],
	// pustaka adegan bawaan: dipakai file kode proyek lewat import '@motionstudio/adegan'
	resolve: {alias: {'@motionstudio/adegan': fileURLToPath(new URL('./src/adegan/index.tsx', import.meta.url))}},
	// fs.allow '..': file kode dan media proyek ada di D:\MotionStudioEditor\proyek, di luar app/
	server: {port: 3010, strictPort: true, fs: {allow: ['..']}},
	cacheDir: 'node_modules/.vite',
});
