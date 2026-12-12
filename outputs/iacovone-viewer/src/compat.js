/* R3: runtime APIs the bundle uses that older phones lack. Vite only lowers SYNTAX, never APIs.
   Array/TypedArray/String.prototype.at (sector-geometry.js, urban-policy.js, called while the model is prepared) arrived in Safari/iOS 15.4 (2022-03): on iOS 15.0-15.3 the model preparation threw a
   TypeError, which the page reported as "model not loaded" and answered with the 2D mode. Imported FIRST by main-premium.js. */
const at = { value(index) { const n = Math.trunc(index) || 0, i = n < 0 ? this.length + n : n; return i < 0 || i >= this.length ? undefined : this[i]; }, writable: true, configurable: true };
for (const C of [Array, String, Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array]) if (C && !C.prototype.at) Object.defineProperty(C.prototype, 'at', at);
export {};
