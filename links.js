// Clean addresses: /event/9 instead of /event?id=9. Loaded first on every page, together with <base href="/">.
// Old addresses keep working: they are read as before and shown the clean way. The server side is cloudflare/links-worker.js;
// without it, 404.html opens the old address. The list below must be the same in both files.
// Someone who opens the site for the first time starts with the new board, pieces and sounds ("start" 2). Whoever was here before
// keeps the old ones (1). For members auth.js decides by the day they joined
try { if (!localStorage.getItem('start')) localStorage.setItem('start', localStorage.length ? '1' : '2'); } catch {}
window.newHere = () => { try { return localStorage.getItem('start') === '2'; } catch { return false; } };
(() => {
  const MAIN = { event: 'id', tournament: 'id', game: 'id', review: 'id', player: 'u', club: 'c', course: 'c', endgame: 't', messages: 'u', practice: 'p', saved: 'c' };
  const OK = /^\w[\w.-]*$/, parts = path => path.split('/').filter(Boolean);
  // /event?id=9&new=1#games -> /event/9?new=1#games. Anything else comes back as it was
  function cleanURL(url) {
    let u; try { u = new URL(url, document.baseURI); } catch { return url; }
    const p = parts(u.pathname), page = (p[0] || '').replace(/\.html$/, ''), key = MAIN[page], v = key && u.searchParams.get(key);
    if (u.origin !== location.origin || p.length !== 1 || !v || !OK.test(v)) return url;
    u.searchParams.delete(key); return `/${page}/${v}` + (u.searchParams.size || [...u.searchParams].length ? '?' + u.searchParams : '') + u.hash;
  }
  // /event/9?new=1 -> /event?id=9&new=1, or nothing if it isn't one of these
  function oldURL(url) {
    const u = new URL(url, location.origin), p = parts(u.pathname), page = (p[0] || '').toLowerCase(), key = MAIN[page];
    if (!key || p.length !== 2 || !OK.test(p[1])) return null;
    const rest = u.search.slice(1); return `/${page}?${key}=${p[1]}` + (rest ? '&' + rest : '') + u.hash;
  }
  // What the address says, whichever way it is written
  function pageQuery() { const old = oldURL(location.href); return new URLSearchParams(old ? old.split('#')[0].split('?')[1] : location.search); }

  // The address bar. A change of only the part after # stays on this page (with <base> it would lead to the home page)
  for (const name of ['pushState', 'replaceState']) {
    const was = history[name];
    history[name] = function (state, title, url) {
      if (url !== undefined && url !== null) url = String(url)[0] === '#' ? location.pathname + location.search + url : cleanURL(String(url));
      return url === undefined || url === null ? was.call(this, state, title) : was.call(this, state, title, url);
    };
  }
  const now = cleanURL(location.href); if (now !== location.href) history.replaceState(history.state, '', now);

  // Links on the page: clean as soon as the pointer or the keyboard reaches them, so that opening and copying gives the clean address
  const link = e => e.target.closest && e.target.closest('a[href]');
  const tidy = e => { const a = link(e), h = a && a.getAttribute('href'); if (h && h[0] !== '#') { const c = cleanURL(h); if (c !== h) a.setAttribute('href', c); } };
  for (const t of ['pointerover', 'pointerdown', 'focusin', 'click']) document.addEventListener(t, tidy, true);
  window.addEventListener('click', e => {
    const a = link(e), h = a && a.getAttribute('href');
    if (!h || h[0] !== '#' || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || a.target) return;
    e.preventDefault(); if (h === '#') return;
    if (location.hash === h) { const el = document.getElementById(h.slice(1)); if (el) el.scrollIntoView(); } else location.hash = h;
  });
  Object.assign(window, { cleanURL, oldURL, pageQuery });
})();

// Phones: while a page is still landing (nav.css), the browser holds back taps. A tap ends the landing at once and still counts.
addEventListener('pagereveal', e => {
  const v = e.viewTransition; if (!v) return;
  let on = true; const end = () => { on = false; }; v.finished.then(end, end);
  addEventListener('click', c => {
    if (!on || !c.isTrusted || c.target !== document.documentElement) return;
    v.skipTransition(); v.finished.then(() => { const a = document.elementFromPoint(c.clientX, c.clientY); if (a && a !== document.documentElement) (a.closest('a,button,label,input,select') || a).click(); }, () => {});
  }, true);
});
