import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error file .mjs tanpa tipe
import {proyekPlugin} from './server/proyek.mjs';

export default defineConfig({
	plugins: [react(), proyekPlugin()],
	// fs.allow '..': file kode dan media proyek ada di D:\MotionStudioEditor\proyek, di luar app/
	server: {port: 3010, strictPort: true, fs: {allow: ['..']}},
	cacheDir: 'node_modules/.vite',
});
