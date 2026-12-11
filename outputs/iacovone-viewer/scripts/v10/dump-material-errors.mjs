// V10 diagnostic: load a URL in headless Chrome and print console errors / shader compile logs (first 3000 chars).
// Usage: node --experimental-websocket scripts/v10/dump-material-errors.mjs <url>
import { launch, waitLoaded, sleep } from '../v9/cdp.mjs';
const [url] = process.argv.slice(2); const page = await launch({ port: 9751, width: 1000, height: 600 });
await page.send('Log.enable'); await page.send('Page.navigate', { url: `${url}${url.includes('?') ? '&' : '?'}intro=0` });
await waitLoaded(page).catch(() => {}); await sleep(3000);
const msgs = page.events.filter(e => e.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(e.params.type)).map(e => e.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 1800));
const logs = page.events.filter(e => e.method === 'Log.entryAdded' && e.params.entry.level === 'error').map(e => e.params.entry.text.slice(0, 1800));
console.log([...msgs, ...logs].slice(0, 6).join('\n---\n') || 'no errors'); await page.close();
