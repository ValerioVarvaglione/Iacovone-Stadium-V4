/* R3 recovery sequence (TASK 3). Pure decisions + a tiny sessionStorage record, unit-tested in test/r3-recovery.test.js (fake storage).

   normal attempt (level 0) --failure--> reload at level 1 --failure--> reload at level 2 --failure--> 2D mode with a "Riprova 3D" button
   * at most MAX_ATTEMPTS (2) automatic recovery attempts per cycle: no endless loop. "Riprova 3D" (a user action) opens ONE new cycle.
   * the scene is rebuilt by a page reload: it frees the GPU memory of a broken context (iOS keeps very few), and the GLB comes from the HTTP cache.
   * the seat selection (and the sector) travel in the record, so a recovery or a retry never loses the seats chosen so far.
   * stale deploy (chunk / asset 404): ONE plain reload first (re-validates index.html); recovery levels would not help against a missing file.
   * WebGL2 absent: nothing to simplify, straight to the 2D mode.
   * a tab that was killed while loading (iOS memory pressure leaves no error): the record still says "loading" at the next boot -> next level. */
import { RECOVERY_KEY, MAX_RECOVERY } from './release-config.js';

export const MAX_ATTEMPTS = 2;
export const STALE_CAUSES = new Set(['asset-missing', 'import']);
export const NO_RECOVERY_CAUSES = new Set(['no-webgl2', 'no-wasm']);      // nothing to simplify: the GLB is Meshopt-compressed (WebAssembly required) and three.js r181 needs WebGL2
/** cause -> short user-facing text (italian) and a technical meaning for the report */
export const CAUSE_TEXT = {
  'no-webgl2': 'Questo browser non offre WebGL2: la vista 3D non è disponibile.',
  'no-wasm': 'Questo browser non esegue WebAssembly (necessario per decomprimere il modello 3D): la vista 3D non è disponibile.',
  'renderer-create': 'Il browser non ha creato il motore grafico 3D.',
  'import': 'Un file dell’applicazione non è stato scaricato (versione in cache non aggiornata o rete).',
  'asset-missing': 'Il modello 3D non è stato trovato sul server.',
  'glb': 'Il modello 3D non è stato scaricato o letto correttamente.',
  'startScene': 'La scena 3D non è partita (errore del browser nell’avvio).',
  'onModel': 'Errore durante la preparazione del modello 3D.',
  'context-lost': 'Il contesto grafico è andato perso e non è tornato.',
  'processing-timeout': 'La preparazione del modello 3D ha richiesto troppo tempo.',
  'tab-crash': 'La pagina si è interrotta durante il caricamento 3D (memoria del dispositivo).',
  'voluntary': 'Hai scelto di continuare senza 3D.',
  'scene-off': 'Vista 3D disattivata dall’indirizzo (?scene=0).',
};

/** failure -> cause (pure, tested). stage: 'import' | 'startScene' | 'glb' | 'onModel' | 'context-lost' | 'prepare' */
export function classify(error, stage) {
  const text = String(error?.message ?? error ?? ''), code = error?.code;
  if (code === 'no-webgl2') return 'no-webgl2';
  if (code === 'renderer-create') return 'renderer-create';
  if (/setMeshoptDecoder|meshopt|WebAssembly/i.test(text) && stage !== 'import') return 'no-wasm';
  if (stage === 'context-lost') return 'context-lost';
  if (stage === 'import') return 'import';
  if (stage === 'prepare') return 'processing-timeout';
  if (stage === 'onModel') return 'onModel';
  if (stage === 'startScene') return 'startScene';
  return /\b404\b|not found|<!doctype|unexpected token '?<|is not valid json/i.test(text) ? 'asset-missing' : 'glb';
}

const blank = () => ({ level: 0, attempts: 0, status: 'idle', causes: [], selection: [], sector: null, staleReloaded: false, restore: false, lastGood: null, ts: 0 });
export function read(storage) { try { const raw = storage?.getItem(RECOVERY_KEY); return { ...blank(), ...(raw ? JSON.parse(raw) : {}) }; } catch { return blank(); } }
/** @returns true only if the record can be read back: without a working storage a reload could never remember its own level, so the caller must NOT reload (endless-loop guard) */
export function write(storage, record) { try { const text = JSON.stringify({ ...record, ts: Date.now() }); storage.setItem(RECOVERY_KEY, text); return storage.getItem(RECOVERY_KEY) === text; } catch { return false; } }
export function clear(storage) { try { storage?.removeItem(RECOVERY_KEY); } catch { /* ignore */ } }

/** boot decision from the stored record. `urlLevel` (?recovery=N) is a manual override for tests. */
export function bootPlan(record, { urlLevel = null } = {}) {
  if (urlLevel !== null && urlLevel !== undefined && Number.isFinite(urlLevel)) return { level: Math.min(MAX_RECOVERY, Math.max(0, urlLevel)), crashSuspected: false, restore: false, record: { ...record, status: 'idle' } };
  // the previous page died while loading, without any error or pagehide: treat as a crash and go one level lower
  if (record.status === 'loading') {
    const level = Math.min(MAX_RECOVERY, record.level + 1);
    return { level, crashSuspected: true, restore: true, record: { ...record, level, attempts: record.attempts + 1, causes: [...record.causes, 'tab-crash'] } };
  }
  if (record.status === 'reloading') return { level: record.level, crashSuspected: false, restore: true, record };      // our own recovery / retry reload
  const fresh = { ...record, attempts: 0, staleReloaded: false, causes: [] };            // a new visit in the same session: a new cycle
  if (record.status === 'ok' || record.status === 'left') return { level: record.lastGood ?? 0, crashSuspected: false, restore: false, record: fresh };
  return { level: 0, crashSuspected: false, restore: false, record: fresh };
}

/** what to do after a failure of the 3D scene. Returns { action: 'flat' | 'reload', level, plain }. */
export function decide({ cause, record }) {
  if (NO_RECOVERY_CAUSES.has(cause)) return { action: 'flat', level: record.level, why: 'nothing to simplify' };
  if (STALE_CAUSES.has(cause)) return record.staleReloaded ? { action: 'flat', level: record.level, why: 'stale-reload already done' } : { action: 'reload', level: record.level, plain: true, why: 'one plain reload for a stale or missing file' };
  if (record.attempts >= MAX_ATTEMPTS || record.level >= MAX_RECOVERY) return { action: 'flat', level: record.level, why: 'recovery attempts exhausted' };
  return { action: 'reload', level: record.level + 1, plain: false, why: `recovery level ${record.level + 1}` };
}

/** record to store just before the reload */
export function beforeReload(record, decision, { cause, selection = [], sector = null } = {}) {
  return { ...record, level: decision.level, attempts: decision.plain ? record.attempts : record.attempts + 1, staleReloaded: record.staleReloaded || !!decision.plain, status: 'reloading', causes: [...record.causes, cause].slice(-6), selection, sector, restore: true };
}
/** user pressed "Riprova 3D": one new cycle, from level 1 if automatic attempts already failed at 0 (we know 0 does not work here), from 0 after a voluntary skip */
export function manualRetry(record, { selection = [], sector = null, voluntary = false } = {}) {
  const level = voluntary ? 0 : Math.min(MAX_RECOVERY, Math.max(1, record.level >= MAX_RECOVERY ? MAX_RECOVERY - 1 : record.level));
  return { ...record, level, attempts: 0, staleReloaded: false, status: 'reloading', selection, sector, restore: true };
}
