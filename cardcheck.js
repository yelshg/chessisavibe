// Checks a member's own finished games for their player card, unseen and one at a time, on the home page and on their profile.
// Each game is checked by the review page itself (review.html, "quiet") in a frame nobody sees, so the numbers are the same as in
// Game Review. One engine only. Nothing runs while the member plays a live game (guard.js pauses every engine).
// On phones and tablets it waits for a button, because the engine uses the battery.
(() => {
  const LAST = 20, QUIET_FOR = 600e3;   // as many games as the card counts; a frame that says nothing for ten minutes is given up (one position may take four)
  const handheld = /Android|iPhone|iPad|iPod|Mobi/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const skipKey = 'cardSkip', skipped = () => { try { return JSON.parse(sessionStorage.getItem(skipKey)) || []; } catch { return []; } };
  const skip = id => { try { sessionStorage.setItem(skipKey, JSON.stringify([...new Set([...skipped(), id])])); } catch {} };
  let running = null;

  // Cards change once a day, at midnight US Eastern (as the tournaments' times). They count the games that ended before that moment
  const ny = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  const clock = t => { const o = {}; ny.formatToParts(t).forEach(p => { o[p.type] = +p.value; }); return o; };
  function cut(now = Date.now()) {
    const c = clock(now), t = Math.floor(now / 1000) * 1000 - ((c.hour * 60 + c.minute) * 60 + c.second) * 1000, h = clock(t).hour;
    return h === 0 ? t : h > 12 ? t + 36e5 : t - 36e5;   // the two days a year when the clocks change
  }

  // The member's last games that the card can't count yet, newest first. null: the database can't keep the numbers yet (before update 048)
  async function waiting(me) {
    const { data, error } = await sb.from('games').select('id, moves, review_parts').or(`white.eq.${me},black.eq.${me}`).eq('status', 'finished').lt('ended_at', new Date(cut()).toISOString()).order('ended_at', { ascending: false }).limit(LAST);
    if (error || !data) return null;
    const no = skipped(); return data.filter(g => g.review_parts === null && g.moves.length > 1 && !no.includes(g.id)).map(g => g.id);
  }
  function one(id, say) {
    return new Promise(ok => {
      const f = document.createElement('iframe'); let t;
      const end = good => { clearTimeout(t); removeEventListener('message', hear); f.remove(); if (!good) skip(id); ok(good); };
      const wait = () => { clearTimeout(t); t = setTimeout(() => FairPlay.held || (handheld && document.hidden) ? wait() : end(false), QUIET_FOR); };   // paused is not stuck
      const hear = e => {
        if (e.origin !== location.origin || e.source !== f.contentWindow || !e.data || e.data.cardcheck !== id) return;
        if (e.data.pct != null) say(e.data.pct);
        if (e.data.failed) end(false); else if (e.data.done) end(!!e.data.saved); else wait();
      };
      addEventListener('message', hear);
      f.title = 'Game check'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.inert = true;
      f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:800px;border:0;visibility:hidden;pointer-events:none';
      f.src = `/review?id=${id}&quiet=1`; wait(); document.body.append(f);
    });
  }
  // say({ at, of, pct }) while it works, say({ saved: id }) after each game, say(null) at the end
  async function work(me, say) {
    for (let at = 0, of = 0, list; (list = await waiting(me)) && list.length; ) {   // asked again each time: a new game goes first
      await FairPlay.clear(); of = Math.max(of, at + list.length); say({ at: ++at, of, pct: 0 });
      if (await one(list[0], pct => say({ at, of, pct }))) say({ saved: list[0] });
      await new Promise(ok => setTimeout(ok, 400));
    }
  }
  // Only one page of this browser works at a time; another open page takes over when that one is closed
  function run(me, say = () => {}) {
    if (running) return running;
    const go = () => work(me, say), all = navigator.locks ? navigator.locks.request('cardcheck', go) : go();
    return running = all.catch(() => {}).then(() => { running = null; say(null); });
  }
  window.CardCheck = { handheld, waiting, run, cut };
  // Home page: start once the page has settled, on computers only
  if (siteNav.page === 'index' || siteNav.page === 'home' || siteNav.page === '') addEventListener('load', () => setTimeout(async () => {
    if (handheld) return; const { session } = await getMyProfile(); if (session) run(session.user.id);
  }, 6000));
})();