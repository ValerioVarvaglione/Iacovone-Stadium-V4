// NX-4.1 · Baked light as it travels (scripts/nx4/pack_light.py): planes G, R−G, B−G and seats, each byte the difference from the one before, deflated. Back to the bytes of light-*.bin, identical.
export function unpackLight(b, seats) {
  const n = (b.length - seats) / 3; if (!Number.isInteger(n) || n < 1) throw new Error('luce precalcolata: misura inattesa'); const o = new Uint8Array(b.length); let g = 0, r = 0, l = 0, s = 0;
  for (let i = 0, j = 0; i < n; i++, j += 3) { g = g + b[i] & 255; r = r + b[n + i] & 255; l = l + b[2 * n + i] & 255; o[j] = g + r; o[j + 1] = g; o[j + 2] = g + l; } for (let i = 3 * n; i < b.length; i++) { s = s + b[i] & 255; o[i] = s; } return o;
}
export const inflate = async blob => new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
