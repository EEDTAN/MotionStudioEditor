import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
// @ts-expect-error file .mjs tanpa tipe
import {proyekPlugin} from './server/proyek.mjs';

export default defineConfig({
	plugins: [react(), proyekPlugin()],
	server: {port: 3010, strictPort: true},
	cacheDir: 'node_modules/.vite',
});
