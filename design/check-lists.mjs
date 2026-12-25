// The same check without a browser: npm install --no-save chess.js@1.4.0, then: node design/check-lists.mjs
import { readFile } from 'node:fs/promises';
import { Chess } from 'chess.js';
const file = p => readFile(new URL('../' + p, import.meta.url), 'utf8');
const { checkLists } = await import('data:text/javascript,' + encodeURIComponent(await file('design/check-lists.js')));
globalThis.window = globalThis;
const r = await checkLists(file, t => (0, eval)(t), Chess);
console.log(r.counts); for (const p of r.problems) console.error('::error::' + p);
process.exit(r.problems.length ? 1 : 0);
