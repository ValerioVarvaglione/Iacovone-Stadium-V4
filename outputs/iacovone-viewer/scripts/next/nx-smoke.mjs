import { openNx } from './nx-lib.mjs';
const mobile = process.argv.includes('--mobile'); const out = process.argv[2] ?? '/tmp/nx.jpg';
const { page, errors, ready } = await openNx({ mobile, uncapped: false });
console.log('ready', ready, 'errors', JSON.stringify(errors())); console.log(JSON.stringify(await page.evaluate('({ info: window.__nx.info(), model: window.__nx.modelStats, readyAt: window.__nx.readyAt })')));
await page.shot(out); await page.close();
