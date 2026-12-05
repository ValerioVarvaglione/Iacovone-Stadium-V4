// Laboratory dev server (renderer comparison). Not part of the production build: the production `vite build` uses ../index.html only.
import { defineConfig } from 'vite';
export default defineConfig({ root: new URL('.', import.meta.url).pathname, publicDir: 'out', server: { host: '127.0.0.1', port: 5301, fs: { allow: ['..'] } }, build: { target: 'esnext', outDir: 'dist-lab', emptyOutDir: true } });
