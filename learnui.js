/* Chess Is A Vibe: the parts all learning pages share (Learn, openings, puzzles, endgames, practice, review).
   One place for: difficulty marks, progress, small boards, the "next for you" strip, course navigation, lesson headers,
   board controls, goals, hints, feedback and the screen after a lesson. The look is in learn.css; colours come from design.css.
   Every part takes plain data and gives back HTML, so a new kind of lesson only has to describe itself:
     LearnUI.row({ fen, name, text, level, prog, href, act })
   Rules: orange is what to do next, teal is progress and "right", brass is mastered. Load after board.js. */
(function () {
  const P = {
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', hint: '<path d="M9 17.5h6M10 21h4M8.5 14.5a6 6 0 1 1 7 0V17h-7z"/>', book: '<path d="M3.5 6.5c2.8-1 5.6-.8 8.5 1v12c-2.9-1.8-5.7-2-8.5-1zM20.5 6.5c-2.8-1-5.6-.8-8.5 1v12c2.9-1.8 5.7-2 8.5-1z"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', again: '<path d="M4 4v6h6"/><path d="M4.6 10a8 8 0 1 1-.4 4.5"/>', flip: '<path d="M7 20V4M3 8l4-4 4 4M17 4v16M13 16l4 4 4-4"/>',
    first: '<path d="M6 5v14M18 5l-8 7 8 7"/>', prev: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', last: '<path d="M18 5v14M6 5l8 7-8 7"/>', play: '<path d="M7 4.5v15l12-7.5z"/>', pause: '<path d="M8 5v14M16 5v14"/>',
    eye: '<path d="M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>', analysis: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.500 5 5M7.800 12.500l2-2.300 1.700 1.600 2.300-3"/>',
    explore: '<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>', bot: '<path d="M5 9h14v10H5zM12 9V4.500M9 13.500v1.500M15 13.500v1.500"/><circle cx="12" cy="3.800" r="1.200"/>', board: '<path d="M4 4h16v16H4zM12 4v16M4 12h16"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
    sound: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11"/>', mute: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/>', settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
    share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M5 12v8h14v-8"/>', save: '<path d="M6 4h12v16l-6-4-6 4z"/>', plus: '<path d="M12 5v14M5 12h14"/>', list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', down: '<path d="m5 9 7 7 7-7"/>',
    tick: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', star: '<path d="m12 3.800 2.500 5.300 5.800.7-4.300 4 1.100 5.700L12 16.700l-5.100 2.800L8 13.800l-4.300-4 5.800-.7z" fill="currentColor"/>', cross: '<path d="M6.500 6.500l11 11M17.500 6.500l-11 11"/>'
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = k => `<svg class="cv-ic" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
  const many = (n, one, more) => `${n} ${n === 1 ? one : more || one + 's'}`;

  // ---------- Difficulty: one, two or three filled squares, and the word ----------
  const NAMES = ['', 'Beginner', 'Intermediate', 'Advanced'], NUM = { b: 1, i: 2, a: 3, beginner: 1, intermediate: 2, advanced: 3 };
  const levelNo = l => NUM[l] || +l || 0, levelName = l => NAMES[levelNo(l)] || '';
  const level = (l, word) => { const n = levelNo(l); return n ? `<span class="lu-lv"><span aria-hidden="true">${[1, 2, 3].map(i => `<i${i <= n ? ' class="on"' : ''}></i>`).join('')}</span>${word === undefined ? NAMES[n] : word}</span>` : ''; };
  const levels = a => a ? a.map((n, i) => n ? level(i + 1, many(n, NAMES[i + 1].toLowerCase() + ' line', NAMES[i + 1].toLowerCase() + ' lines')) : '').join('') : '';

  // ---------- Progress ----------
  // p: { done, star, total }. done counts everything finished, star the ones of them that are mastered
  const bar = (p, label) => `<span class="lu-bar" role="img" aria-label="${esc(label || `${p.done} of ${p.total} done${p.star ? `, ${p.star} mastered` : ''}`)}"><i class="m" style="width:${(p.star || 0) / p.total * 100}%"></i><i style="width:${(p.done - (p.star || 0)) / p.total * 100}%"></i></span>`;
  const count = (p, word) => `<span class="lu-n"><b>${p.done.toLocaleString('en-US')}</b> of ${p.total.toLocaleString('en-US')} ${word}</span>${p.star ? `<span class="lu-ms">${p.star} mastered</span>` : ''}`;
  // One mark per step: list of '', 'on' or 'star'
  const steps = (list, label) => `<span class="cv-steps" role="img" aria-label="${esc(label || '')}">${list.map(s => `<i class="${s}"></i>`).join('')}</span>`;

  // ---------- Small boards, in the member's own colours and pieces ----------
  // o: { flip, last: 'e2e4', files, ranks }. files and ranks cut a part out of the board
  function squares(fen, o = {}, only) {
    const last = (o.last || '').match(/../g) || [], at = {}; let files = [...(o.files || 'abcdefgh')], ranks = [...(o.ranks || '87654321')];
    if (o.flip) { files = files.reverse(); ranks = ranks.reverse(); }
    fen.split(' ')[0].split('/').forEach((row, r) => { let f = 0; for (const c of row) if (+c) f += +c; else at['abcdefgh'[f++] + (8 - r)] = c; });
    return { cols: files.length, rows: ranks.length, html: ranks.map(r => files.map(f => { const s = f + r, p = only !== 'sq' && at[s], im = p ? (p < 'a' ? 'w' : 'b') + p.toUpperCase() : ''; return `<span class="${('abcdefgh'.indexOf(f) + +r) % 2 ? 'd' : 'l'}${only !== 'men' && last.includes(s) ? ' last' : ''}">${im ? (only === 'men' ? pieceImg(im, 'sh') : '') + pieceImg(im) : ''}</span>`; }).join('')).join('') };
  }
  const grid = (fen, o, cls = '', only) => { const g = squares(fen, o, only); return `<span class="cv-board ${cls}" style="--cols:${g.cols};--rows:${g.rows}">${g.html}</span>`; };
  const board = (fen, o) => `<span class="lu-bd" aria-hidden="true">${grid(fen, o)}</span>`;
  // The one lit board of a page
  const light = (fen, o) => `<div class="cv-light" aria-hidden="true">${grid(fen, o, 'dim', 'sq')}${grid(fen, o, 'lit', 'sq')}${grid(fen, o, 'men', 'men')}</div>`;

  // ---------- Lists ----------
  // o: { fen, flip, name, text, meta: html, level, prog, unit, href, act, main, due: { href, text }, badge: '' | 'done' | 'star', badgeText, starText }
  function row(o) {
    const mark = o.badge ? `<span class="lu-badge ${o.badge}">${icon(o.badge === 'star' ? 'star' : 'tick')}${o.badge === 'star' ? o.starText || 'Mastered' : o.badgeText || 'Completed'}</span>` : '';
    return `<li class="lu-row">${o.fen ? board(o.fen, o) : ''}<div class="lu-txt"><h3><a href="${esc(o.href)}">${esc(o.name)}</a></h3>${o.text ? `<p>${esc(o.text)}</p>` : ''}${o.level || o.meta || mark ? `<div class="lu-meta">${o.level ? level(o.level) : ''}${o.meta || ''}${mark}</div>` : ''}</div>
      <div class="lu-side">${o.prog && o.prog.done ? `${bar(o.prog)}<span class="lu-num">${count(o.prog, o.unit || 'done')}</span>` : o.state ? `<span class="lu-num">${o.state}</span>` : ''}${o.due ? `<a class="cv-link" href="${esc(o.due.href)}">${esc(o.due.text)}</a>` : ''}</div>
      <span class="cv-btn small lu-act${o.main ? ' main' : ''}" aria-hidden="true">${esc(o.act)}</span></li>`;
  }
  // The strip with the one thing to go on with. o: { fen, flip, label, name, text, href, act, more: html }
  const next = o => `${o.fen ? board(o.fen, o) : ''}<div><p class="lab">${esc(o.label || 'Next for you')}</p><h2 class="cv-h3">${esc(o.name)}</h2>${o.text ? `<p class="cv-sub">${o.text}</p>` : ''}<div class="lu-go"><a class="cv-btn main" href="${esc(o.href)}">${esc(o.act)}</a>${o.more || ''}</div></div>`;
  // Course navigation: levels, categories, chapters. items: [{ id, name, done, total, star }], at: the chosen one
  const nav = (items, at, controls) => items.map(c => `<button type="button" role="tab" id="t-${c.id}" data-id="${c.id}" aria-selected="${c.id === at}" aria-controls="${controls}" tabindex="${c.id === at ? 0 : -1}"><span>${esc(c.name)}</span><small class="${c.star === c.total ? 'star' : c.done === c.total ? 'ok' : ''}">${c.done} of ${c.total}</small></button>`).join('');
  // Tabs answer to the arrow keys, Home and End as well
  function tabs(el, pick) {
    el.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) pick(b.dataset.id); });
    el.addEventListener('keydown', e => {
      const L = [...el.querySelectorAll('[role=tab]')], i = L.indexOf(document.activeElement); if (i < 0) return;
      const n = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: L.length - 1 }[e.key]; if (n === undefined) return;
      e.preventDefault(); const id = L[(n + L.length) % L.length].dataset.id; pick(id); const b = el.querySelector(`[data-id="${id}"]`); if (b) b.focus();
    });
  }
  // Learning order. items: [{ name, text, state: '' | 'ok' | 'star' | 'next', attrs, tag, act, open: html under it, quiet: no button }]
  const path = items => items.map((x, i) => `<li class="${x.state === 'star' ? 'ok star' : x.state || ''}"><span class="n">${x.state === 'ok' ? icon('tick') : x.state === 'star' ? icon('star') : x.n || i + 1}</span><button type="button" ${x.attrs || ''}><span><b>${esc(x.name)}</b>${x.text ? `<small>${x.text}</small>` : ''}</span>${x.state === 'next' && !x.quiet ? `<span class="cv-btn main small">${x.act || 'Learn'}</span>` : x.tag ? `<small class="tag ${x.tagClass || ''}">${x.tag}</small>` : ''}</button>${x.open || ''}</li>`).join('');

  // ---------- The lesson screen ----------
  // A board control: picture and name. With href it is a link
  const tool = (id, k, name, o = {}) => `<${o.href ? `a href="${esc(o.href)}"` : 'button type="button"'} class="cv-tool${o.cls ? ' ' + o.cls : ''}" id="${id}" title="${o.tip || name}" aria-label="${o.tip || name}"${o.extra ? ' ' + o.extra : ''}>${icon(k)}${o.bare ? '' : `<span>${name}</span>`}</${o.href ? 'a' : 'button'}>`;
  const goal = (text, label = 'Goal') => `<div class="ls-goal"><p class="lab">${esc(label)}</p><p>${text}</p></div>`;
  // Feedback always has a symbol and words, never only a colour. tone: good, bad, warn, learn or ''
  const SIGN = { good: 'tick', bad: 'cross', warn: 'undo', learn: 'hint' };
  const say = (tone, head, text = '') => `<div class="ls-say ${tone}">${SIGN[tone] ? icon(SIGN[tone]) : ''}<div>${head ? `<b>${head}</b>` : ''}${text ? `<p>${text}</p>` : ''}</div></div>`;
  // A moment worth another look (practice, game review). o: { attrs, mark: html, name: html, text, change, better: html }
  const moment = o => `<button type="button" class="lu-moment" ${o.attrs || ''}>${o.mark || ''}<span class="m"><b>${o.name}</b>${o.text ? ` ${o.text}` : ''}</span><span>${o.change || ''}</span>${o.better ? `<span class="w">Better: <b>${o.better}</b></span>` : ''}</button>`;
  // After a lesson. o: { star, title, text, stats: [[value, name]], main: html, more: html }
  const finish = o => `<div class="ls-fin${o.star ? ' star' : ''}"><span class="sq" aria-hidden="true">${icon(o.star ? 'star' : 'tick')}</span><div><h2 class="cv-h3">${o.title}</h2>${o.text ? `<p>${o.text}</p>` : ''}</div>${o.stats ? `<dl>${o.stats.map(([v, n]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}${o.main ? `<div class="ls-acts">${o.main}</div>` : ''}${o.more ? `<div class="ls-more">${o.more}</div>` : ''}</div>`;
  // The sound button on a lesson: a click turns sound on or off, and the picture shows which
  function soundButton(b) {
    const draw = () => { const on = soundOn(); b.innerHTML = icon(on ? 'sound' : 'mute') + (b.dataset.name === undefined ? '' : '<span>Sound</span>'); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on'); b.title = b.getAttribute('aria-label'); };
    b.addEventListener('click', () => { setSound(!soundOn()); draw(); }); addEventListener('soundprefs', draw); draw();
  }
  // Which section of a long page is on screen
  function spy(links) {
    const secs = links.map(a => document.getElementById(a.getAttribute('href').slice(1)));
    const mark = () => { let k = 0; secs.forEach((s, i) => { if (s && s.offsetParent && s.getBoundingClientRect().top < innerHeight * .35) k = i; }); links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
    addEventListener('scroll', mark, { passive: true }); mark(); return mark;
  }
  // Saved progress of a course or module, as this browser has it
  const saved = id => { try { const p = JSON.parse(localStorage.getItem('learn:' + id)); return p && typeof p === 'object' ? p : {}; } catch { return {}; } };
  const latest = p => Math.max(0, ...Object.values(p).map(x => +(x && x.t) || (x && x.l ? 1 : 0)));
  // A course from courses/list.json with this member's progress. Mastered: played from memory without a mistake at least twice, as in the course
  function course(c) {
    const p = saved(c.id), ids = c.ids.split(' ');
    return { p, t: latest(p), done: ids.filter(i => p[i] && p[i].l).length, star: ids.filter(i => mastered(p[i])).length, total: ids.length, due: ids.filter(i => window.reviewDue && reviewDue(p[i])).length };
  }
  const mastered = r => !!(r && r.l && (r.p || 0) >= 2);

  window.LearnUI = { icon, esc, many, level, levels, levelName, levelNo, bar, count, steps, board, light, row, next, nav, tabs, path, tool, goal, say, moment, finish, soundButton, spy, saved, latest, course, mastered };
})();
