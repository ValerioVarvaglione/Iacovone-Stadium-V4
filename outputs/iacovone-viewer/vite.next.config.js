// Next Experience prototype: dev server + isolated build (never part of the production bundle). `npm run dev:next` → http://127.0.0.1:5440/index-next.html
import { defineConfig } from 'vite';
export default defineConfig({
  server: { host: '127.0.0.1', port: 5440, strictPort: true, fs: { allow: ['..', '../..', '/Users/valerio/Desktop'] } },
  build: { outDir: 'dist-next', emptyOutDir: true, rollupOptions: { input: 'index-next.html' }, target: 'es2022' },
});
