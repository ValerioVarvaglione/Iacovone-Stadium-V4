// Scratch build used ONLY to attribute JS bytes per module (sourcemap). Never writes into dist-*: outDir comes from PAYLOAD_OUT.
export default { root: '/Users/valerio/Desktop/Iacovone-Stadium-V4/outputs/iacovone-viewer', base: './', publicDir: false, build: { outDir: process.env.PAYLOAD_OUT, emptyOutDir: true, sourcemap: true, copyPublicDir: false, reportCompressedSize: true } };
