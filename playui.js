/* Chess Is A Vibe: what games against members (game.html) and against the club's bots (computer.html) share:
   the tools under the moves, the game menu, asking before you resign, the clocks and the screen after a game.
   Load after nav.js, board.js and playview.js. The look is in play.css. */
(function () {
  const P = {
    draw: '<path d="M7 19 17 5M5 6.5 7.500 5v6M13.500 15a2.200 2.200 0 1 1 3.800 1.600L13.500 20h5"/>', resign: '<path d="M5 21V4M5 4h12l-2.5 4.5L17 13H5"/>',
    flip: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>', chat: '<path d="M4 5h16v11H9l-5 4z"/>', more: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    abort: '<path d="M6 6l12 12M18 6 6 18"/>', undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>', berserk: '<path d="M13 2.5 5 13.500h6l-1 8 8-11h-6z"/>',
    board: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>'
  };
  const icon = k => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const tool = (id, k, name, tip = name, extra = '') => `<button class="cv-tool" type="button" id="${id}" title="${tip}" aria-label="${tip}" ${extra}>${icon(k)}<span>${name}</span></button>`;

  // ---------- The game menu: sound, board, premoves, and the way to the rest of the site ----------
  // more: switches of the page's own: [[id, name, on, change(on)]]
  function menu(more = []) {
    const p = getBoardPrefs(), sw = (id, n, on) => `<label class="cv-switch">${n}<input type="checkbox" data-m="${id}"${on ? ' checked' : ''}></label>`;
    const d = siteNav.sheet('Game menu', `${sw('sound', 'Sound', soundOn())}${sw('premove', 'Premoves', p.premove)}${sw('confirmResign', 'Ask before resigning', p.confirmResign !== false)}${more.map(m => sw(m[0], m[1], m[2])).join('')}
      <div class="cv-all pg-more"><button type="button" data-act="look">Board, pieces and premove colour</button><button type="button" data-act="sound">Sounds and volume</button><button type="button" data-act="menu">Everything on the site</button></div>`);
    soundPanel().catch(() => {});   // have the sound settings ready
    d.addEventListener('change', e => {
      const k = e.target.dataset.m, on = e.target.checked, own = more.find(m => m[0] === k); if (!k) return;
      if (own) own[3](on); else if (k === 'sound') setSound(on); else setBoardPrefs({ [k]: on });
    });
    return d;
  }

  // ---------- "Resign this game?" in place of the tools. The button that keeps playing lies where Resign was, so pressing twice by accident is safe ----------
  function ask(box, words, yes, onYes, onNo) {
    box.innerHTML = `<div class="pg-ask" role="alertdialog" aria-label="${words}"><p>${words}</p><button type="button" class="cv-btn small" data-no>Keep playing</button><button type="button" class="cv-btn small bad" data-yes>${yes}</button></div>`;
    let done = false; const end = f => { if (done) return; done = true; clearTimeout(t); f(); }, t = setTimeout(() => end(onNo), 8000);
    box.querySelector('[data-no]').onclick = () => end(onNo); box.querySelector('[data-yes]').onclick = () => end(onYes);
    box.firstChild.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); end(onNo); } });
    box.querySelector('[data-no]').focus({ preventScroll: true, focusVisible: false });
    return () => { if (!done) { done = true; clearTimeout(t); } };   // the game ended meanwhile
  }

  // ---------- Clocks ----------
  // on: this side is to move. turn: the element that shows whose turn it is
  function clock(el, ms, on, turn) {
    const t = ms == null ? '' : formatClock(ms);
    if (el.textContent !== t) { el.textContent = t; el.classList.toggle('long', t.length > 5); }
    el.classList.toggle('on', on); el.classList.toggle('low', ms != null && ms < 20000);
    if (turn) turn.classList.toggle('on', on);
  }

  // ---------- After the game ----------
  // tone: won, lost or draw. rating: { now, change } or a sentence. actions: buttons and links as HTML, the first ones large
  const RESULT = { won: 'Won', lost: 'Lost', draw: 'Draw' };
  const over = ({ title, why, rating, main, more = '', note = '' }) => `<div class="pg-res"><div><h2 class="cv-h3">${title}</h2><p>${why}</p></div>${rating && rating.now != null
      ? `<p class="pg-rate" aria-label="Your new rating is ${rating.now}, ${rating.change < 0 ? 'down' : 'up'} ${Math.abs(rating.change)}"><b>${rating.now}</b><span class="${rating.change < 0 ? 'down' : 'up'}">${rating.change < 0 ? '−' : '+'}${Math.abs(rating.change)}</span></p>` : ''}</div>
    ${typeof rating === 'string' ? `<p class="pg-note">${rating}</p>` : ''}<div class="pg-acts">${main}</div>${more ? `<div class="pg-links">${more}</div>` : ''}${note}`;

  // ---------- A game begins ----------
  // The card is written on a curtain of two halves. They meet in the middle of the board, and open up and down onto the new game.
  // It moves like cloth: the middle of each edge goes first and the sides follow, so the edge bends on the way and is straight again at the end.
  // It lets clicks through and leaves by itself, or at the first move
  const cover = () => document.getElementById('startCard'), still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden; let timer = 0;
  // Close it: moving, or shut at once
  function curtain(shut) {
    clear(); const e = document.createElement('div'); e.id = 'startCard'; e.className = 'pg-start wait' + (shut ? ' shut' : ''); e.setAttribute('role', 'status');
    e.innerHTML = `<svg class="pg-cur" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${'<path class="sh"/>'.repeat(8)}<path class="cl"/><path class="cl"/><path class="ed"/><path class="ed"/></svg><div class="pg-in"></div>`;
    document.getElementById('board').parentElement.append(e); if (shut) drapeAt(e, 1, 1); else sway(e, 460, true); return e;
  }
  // side and mid: how far the curtain is closed at the sides and in the middle, 0 to 1
  function drapeAt(e, side, mid) {
    const y = side * 50.3, c = 2 * mid * 50.3 - y, p = e.firstChild.children, open = Math.min(1, (1 - Math.min(side, mid)) * 12);
    [y, 100 - y].forEach((v, i) => { const k = i ? 100 - c : c, line = `M0 ${v}Q50 ${k} 100 ${v}`; for (const j of [0, 2, 4, 6, 10]) p[i + j].setAttribute('d', line); p[i + 8].setAttribute('d', `M0 ${i * 100}V${v}Q50 ${k} 100 ${v}V${i * 100}Z`); });
    for (const x of p) if (!x.classList.contains('cl')) x.style.opacity = open;
  }
  function sway(e, ms, closing) {
    const t0 = performance.now(), lag = .11, soft = t => { t = Math.max(0, Math.min(1, t)); return closing ? 1 - (1 - t) ** 2.4 : 1 - (1 - t ** 1.7) ** 3; };   // gently off, and a long, quiet finish
    cancelAnimationFrame(sway.f); (function step() {
      const t = Math.min(1, (performance.now() - t0) / ms), mid = soft(t / (1 - lag)), side = soft((t - lag) / (1 - lag));
      drapeAt(e, closing ? side : 1 - side, closing ? mid : 1 - mid); if (t < 1 && e.isConnected) sway.f = requestAnimationFrame(step);
    })();
  }
  // white and black: { pic, name }. mid: the points, or nothing for "vs". hold: how long it stays closed
  function card({ title, white, black, mid = 'vs', line, hold = 1500 }) {
    const now = cover(), e = now && now.classList.contains('wait') ? now : curtain(true); cancelAnimationFrame(sway.f); drapeAt(e, 1, 1);   // quite closed while the boards change, also on a slow phone
    const side = (p, c) => `<div class="pg-vs-p ${c.toLowerCase()}">${p.pic}<b>${escapeHTML(p.name)}</b><small>${c}</small></div>`;
    e.classList.remove('wait'); e.lastChild.innerHTML = `<h2>${title}</h2>
      <div class="pg-vs">${side(white, 'White')}<strong class="cv-num">${mid}</strong>${side(black, 'Black')}</div>
      <p>${line}</p>`;
    if (!soundMuted('start')) playSound('nextgame');   // someone who switched the start sound off wants silence here too
    timer = setTimeout(uncover, hold);
  }
  // Open it. While it is closed and the new game is still on its way (wait) it stays, unless force is true
  function uncover(force) {
    const e = cover(); if (!e || e.classList.contains('out') || (e.classList.contains('wait') && force !== true)) return;
    clearTimeout(timer); e.classList.add('out'); if (still()) return e.remove();
    setTimeout(() => sway(e, 1000), 200); setTimeout(() => e.remove(), 1250);
  }
  function clear() { clearTimeout(timer); cancelAnimationFrame(sway.f); const e = cover(); if (e) e.remove(); }

  window.PlayUI = { icon, tool, menu, ask, clock, over, curtain, card, uncover, clear, still, tag: r => r ? `<span class="pg-tag ${r}">${RESULT[r]}</span>` : '' };
})();
