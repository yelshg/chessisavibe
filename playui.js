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

  window.PlayUI = { icon, tool, menu, ask, clock, over, tag: r => r ? `<span class="pg-tag ${r}">${RESULT[r]}</span>` : '' };
})();
