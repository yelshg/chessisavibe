// Small boards of tournament games: an evaluation bar for finished games, and live boards that follow the moves.
// Used by event.html (knockouts) and tournament.html (arenas, Swiss, club battles).
// A game that is still being played never gets a bar: a player could look at this page on another device.
// The scores are worked out on the visitor's own device, one board at a time, only for boards on the screen.
(function () {
  const PREF = 'gameBars', STORE = 'gameBarScores', KEEP = 1000, GO = 'go depth 16 nodes 200000 movetime 4000';
  let on = true, scores = {}, wait = [], busy = null, eng = null, rest = 0;
  try { on = localStorage.getItem(PREF) !== '0'; scores = JSON.parse(localStorage.getItem(STORE)) || {}; } catch {}
  const look = () => document.documentElement.classList.toggle('gb-off', !on); look();
  const white = cp => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
  const words = cp => Math.abs(cp) >= 9000 ? (cp > 0 ? 'White' : 'Black') + ' mates' : (cp > 0 ? '+' : cp < 0 ? '−' : '') + (Math.abs(cp) / 100).toFixed(1);
  const style = cp => `--e:${white(cp).toFixed(1)}%`;

  // The board with room for the bar beside it. g: a game with id, status and fen
  function wrap(g, board) {
    if (g.status !== 'finished') return `<div class="gb" data-live="${g.id}">${board}</div>`;
    const cp = scores[g.id], known = typeof cp === 'number';
    return `<div class="gb">${board}<span class="gb-bar${known ? ' in' : ''}" data-gb="${g.id}" data-fen="${escapeHTML(g.fen || '')}"${known ? ` style="${style(cp)}" title="${words(cp)}"` : ''}><i></i></span></div>`;
  }
  function show(id, cp) { document.querySelectorAll(`[data-gb="${id}"]`).forEach(e => { e.style.setProperty('--e', white(cp).toFixed(1) + '%'); e.title = words(cp); e.classList.add('in'); }); }
  function save() { try { const k = Object.keys(scores); if (k.length > KEEP) k.sort((a, b) => a - b).slice(0, k.length - KEEP).forEach(i => delete scores[i]); localStorage.setItem(STORE, JSON.stringify(scores)); } catch {} }

  // ---------- The engine: started when the first bar is needed, closed when there is nothing left to do ----------
  function open() {
    eng = makeStockfish(); eng.postMessage('uci');
    eng.onmessage = e => {
      const l = e.data; if (!busy || typeof l !== 'string') return;
      const m = / score (cp|mate) (-?\d+)/.exec(l);
      if (m && !/ (lower|upper)bound/.test(l)) { const n = +m[2]; busy.cp = (m[1] === 'cp' ? n : n > 0 ? 10000 - n : -10000 - n) * busy.sign; }
      else if (l.startsWith('bestmove')) { const j = busy; busy = null; if (j.cp != null) { scores[j.id] = j.cp; show(j.id, j.cp); save(); } next(); }
    };
  }
  function next() {
    if (busy) return;
    clearTimeout(rest);
    const j = on && !document.hidden ? wait.shift() : null;
    if (!j) { if (eng) rest = setTimeout(() => { if (!busy && eng) { eng.terminate(); eng = null; } }, 15000); return; }
    if (!eng) open();
    busy = { ...j, cp: null, sign: / b /.test(j.fen) ? -1 : 1 };
    eng.postMessage('position fen ' + j.fen); eng.postMessage(GO);
  }
  const eye = new IntersectionObserver(list => {
    for (const x of list) {
      const id = x.target.dataset.gb, at = wait.findIndex(j => j.id === id);
      if (!x.isIntersecting) { if (at >= 0) wait.splice(at, 1); continue; }
      if (at < 0 && !(id in scores) && !(busy && busy.id === id) && x.target.dataset.fen) wait.push({ id, fen: x.target.dataset.fen });
    }
    next();
  }, { rootMargin: '150px' });
  // Call after new boards were put on the page
  function fill(box) { if (on) box.querySelectorAll('.gb-bar:not(.in)').forEach(e => eye.observe(e)); }

  // The switch "Evaluation bar"
  function control(input, box) {
    input.checked = on;
    input.addEventListener('change', () => { on = input.checked; try { localStorage.setItem(PREF, on ? '1' : '0'); } catch {} look(); if (on) fill(box); else { eye.disconnect(); wait = []; } });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) next(); });

  // ---------- Live boards: ask for the positions every two seconds and change only the boards that moved ----------
  // o.when(): is there something to follow?  o.ids(): tournaments  o.known(): the live games shown  o.board(fen): the small board
  // o.changed(): a game has started or ended, load the list again
  function follow(o) {
    let asking = false, skip = 0;
    setInterval(async () => {
      if (asking || document.hidden || !o.when()) return;
      if (skip) { skip--; return; }
      const ids = o.ids(); if (!ids.length) return;
      asking = true;
      try {
        const { data, error } = await sb.from('games').select('id, fen').in('tournament_id', ids).eq('status', 'active').order('created_at', { ascending: false }).limit(o.max);
        if (error) { skip = 5; return; }
        const old = new Map(o.known().map(g => [g.id, g]));
        if (data.length !== old.size || data.some(g => !old.has(g.id))) { await o.changed(); return; }
        for (const g of data) {
          const was = old.get(g.id); if (was.fen === g.fen) continue;
          was.fen = g.fen; document.querySelectorAll(`[data-live="${g.id}"]`).forEach(e => { e.innerHTML = o.board(g.fen); });
        }
      } catch { skip = 5; } finally { asking = false; }
    }, 2000);
  }
  window.GameBars = { wrap, fill, control, follow };
})();