// Chess Is A Vibe: which of the 960 starting positions is it? Numbers 0 to 959 as everywhere in Chess960, 518 is the normal one.
// The number is worked out from the starting position that is saved with the game. It says nothing about good moves.
import { start960 } from './chess960.js?v=1';
const board = fen => String(fen || '').trim().split(/\s+/)[0], known = new Map();
let all = null;
// { n, row } or null when it isn't one of the 960 (a position someone set up)
function find960(fen) {
  const b = board(fen); if (!b) return null;
  if (!known.has(b)) {
    if (!all) { all = new Map(); for (let n = 0; n < 960; n++) all.set(board(start960(n)), n); }
    known.set(b, all.has(b) ? { n: all.get(b), row: b.split('/')[0].toUpperCase().split('').join(' ') } : null);
  }
  return known.get(b);
}
const label960 = fen => { const p = find960(fen); return p ? `Chess960 position ${p.n}` : 'Chess960'; };
// For titles: a click shows the back row in letters
let open = false;
function tag960(fen) {
  const p = find960(fen); if (!p) return 'Chess960';
  return `<button type="button" data-n960 aria-expanded="${open}" title="Back row: ${p.row}" style="padding:8px 0;margin:-8px 0;border:0;background:none;color:inherit;font:inherit;cursor:pointer;text-decoration:underline dotted;text-underline-offset:3px">Chess960 position ${p.n}</button><span data-r960${open ? '' : ' hidden'}> <span style="white-space:nowrap">(${p.row})</span></span>`;
}
document.addEventListener('click', e => {
  if (!e.target.closest('[data-n960]')) return;
  open = !open;
  document.querySelectorAll('[data-n960]').forEach(b => b.setAttribute('aria-expanded', open));
  document.querySelectorAll('[data-r960]').forEach(s => { s.hidden = !open; });
});
// For menus on phones, where there is no title: number and back row in one line
const line960 = fen => { const p = find960(fen); return p ? `Chess960 position ${p.n}: ${p.row}` : 'Chess960'; };

export { find960, label960, tag960, line960 };
