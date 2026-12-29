// Shared helpers for NX captures/benchmarks (headless Chrome over CDP on the real M1 GPU).
import { launch, sleep } from '../v9/cdp.mjs';
export const NX_URL = process.env.NX_URL ?? 'http://127.0.0.1:5440/index-next.html';
export async function openNx({ mobile = false, query = '', uncapped = true, width, height, dpr } = {}) {
  const [w, h, d] = mobile ? [414, 896, 2] : [1440, 900, 1];
  const page = await launch({ width: width ?? w, height: height ?? h, dpr: dpr ?? d, mobile, extraFlags: uncapped ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [] });
  await page.send('Log.enable').catch(() => {}); const errors = [];
  const pump = () => { for (const e of page.events.splice(0)) { if (e.method === 'Runtime.exceptionThrown') errors.push(e.params.exceptionDetails.exception?.description ?? e.params.exceptionDetails.text); else if (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') errors.push(e.params.args.map(a => a.value ?? a.description).join(' ')); else if (e.method === 'Log.entryAdded' && e.params.entry.level === 'error' && !/favicon/.test(e.params.entry.url ?? '')) errors.push(e.params.entry.text + ' ' + (e.params.entry.url ?? '')); } return errors; };
  await page.send('Page.navigate', { url: `${NX_URL}${query ? (query.startsWith('?') ? query : '?' + query) : ''}` });
  const t0 = Date.now(); while (Date.now() - t0 < 90000) { if (await page.evaluate('window.__nx?.ready === true')) break; await sleep(250); pump(); }
  await sleep(1200); return { page, errors: pump, ready: await page.evaluate('window.__nx?.ready === true') };
}
export const settle = async (page, ms = 12000) => { const t0 = Date.now(); await sleep(120); while (Date.now() - t0 < ms) { if (!(await page.evaluate('window.__nx.nxCam.flying'))) break; await sleep(100); } await sleep(500); };
