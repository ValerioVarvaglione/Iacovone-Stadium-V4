// node --experimental-websocket probe.mjs <url> "<js expression returning JSON-able>"
import { open } from './lib.mjs';
const [url, expr] = process.argv.slice(2);
const { page } = await open(url);
console.log(JSON.stringify(await page.evaluate(expr), null, 1)); await page.close();
