// Homepage first screen (preview): a chess position standing in a dark room, seen from low down, with one window of light on it.
// It is built from the member's own board colours and pieces. Three small positions, each with exactly one mate in one.
(() => {
  const POS = [
    { fen: '6rk/6pp/7N/8/8/8/5PPP/6K1', from: 'h6', to: 'f7', ok: 'f7 g4 f5 g8', ask: 'Your knight. One move ends it.', no: 'Not yet. Find a check he cannot run from.' },
    { fen: '6k1/5ppp/8/8/3R4/8/5PPP/6K1', from: 'd4', to: 'd8', ok: 'd8 d7 d6 d5 h4 g4 f4 e4 c4 b4 a4 d3 d2 d1', ask: 'Your rook. His own pawns shut him in.', no: 'Not yet. Look at the row his king is stuck on.' },
    { fen: '7k/3R4/5N2/8/8/8/5PPP/6K1', from: 'd7', to: 'h7', ok: 'd8 h7 g7 f7 e7 c7 b7 a7 d6 d5 d4 d3 d2 d1', ask: 'Your rook, with a knight to help.', no: 'Not yet. The knight can guard more than you think.' }
  ];
  const hero = document.getElementById('hero'), world = document.getElementById('world'), say = document.getElementById('heroSay'), show = document.getElementById('heroShow'), next = document.getElementById('heroNext');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let i = 0, done = false, busy = 0;
  const xy = s => ['abcdefgh'.indexOf(s[0]) * 12.5, (8 - s[1]) * 12.5], put = s => { const [x, y] = xy(s); return `left:${x}%;top:${y}%`; };
  function draw() {
    const P = POS[i], men = []; done = false; clearTimeout(busy); world.classList.remove('won');
    P.fen.split('/').forEach((row, r) => { let f = 0; for (const c of row) if (+c) f += +c; else men.push(['abcdefgh'[f++] + (8 - r), c]); });
    const floor = k => `<div class="cv-board ${k}">${Array.from({ length: 64 }, (_, n) => `<span class="${(n % 8 + (n >> 3)) % 2 ? 'd' : 'l'}"></span>`).join('')}</div>`;
    world.innerHTML = `<div class="rim"></div>${floor('dim')}${floor('lit')}` + men.map(([s, c]) => {
      const me = s === P.from, inner = man(c, 'low') + man(c, 'up');
      return me ? `<button type="button" class="m me" style="${put(s)}" aria-label="White ${NAMES[c.toLowerCase()]} on ${s}. Choose it to see its moves">${inner}</button>` : `<div class="m${c === 'k' ? ' king' : ''}" data-s="${s}" style="${put(s)}">${inner}</div>`;
    }).join('') + P.ok.split(' ').map(s => `<button type="button" class="to" data-to="${s}" style="${put(s)}" aria-label="Move to ${s}" hidden></button>`).join('');
    say.textContent = P.ask; show.hidden = false; next.hidden = true;
  }
  const dots = on => world.querySelectorAll('.to').forEach(d => d.hidden = !on);
  function move(s) {
    const P = POS[i], me = world.querySelector('.me'), [x, y] = xy(s), [x0, y0] = xy(P.from); if (done) return;
    dots(false); me.classList.remove('hop'); void me.offsetWidth; me.classList.add('hop'); me.style.left = x + '%'; me.style.top = y + '%';
    const hit = world.querySelector(`[data-s="${s}"]`); if (hit && s === P.to) setTimeout(() => hit.remove(), 300);
    if (s === P.to) {
      done = true; show.hidden = true;
      busy = setTimeout(() => { world.classList.add('won'); say.textContent = 'Checkmate. Welcome to the club.'; next.hidden = false; }, calm.matches ? 0 : 520);
    } else busy = setTimeout(() => { say.textContent = P.no; me.style.left = x0 + '%'; me.style.top = y0 + '%'; }, 800);
  }
  world.addEventListener('click', e => {
    const to = e.target.closest('.to'); if (to) return move(to.dataset.to);
    if (e.target.closest('.me') && !done) dots(world.querySelector('.to').hidden); else dots(false);
  });
  show.addEventListener('click', () => move(POS[i].to));
  next.addEventListener('click', () => { i = (i + 1) % POS.length; draw(); });
  document.addEventListener('cv-look', draw);
  draw();

  // The camera follows the pointer a little; on phones it tilts as the page scrolls. Nothing runs while nothing moves
  const AT = { x: 64, z: -30 }, now = { ...AT }, goal = { ...AT }; let raf = 0;
  const set = () => { world.style.setProperty('--rx', now.x.toFixed(2) + 'deg'); world.style.setProperty('--rz', now.z.toFixed(2) + 'deg'); };
  const step = () => { let more = false; for (const k in now) { const d = goal[k] - now[k]; now[k] += d * .07; if (Math.abs(d) > .02) more = true; } set(); raf = more ? requestAnimationFrame(step) : 0; };
  const go = () => { if (!raf) raf = requestAnimationFrame(step); };
  set();
  if (!calm.matches) {
    hero.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = hero.getBoundingClientRect(); goal.z = AT.z + ((e.clientX - r.left) / r.width - .5) * 9; goal.x = AT.x - ((e.clientY - r.top) / r.height - .5) * 6; go(); });
    hero.addEventListener('pointerleave', () => { Object.assign(goal, AT); go(); });
    if (matchMedia('(pointer:coarse)').matches) addEventListener('scroll', () => { const t = Math.min(1, scrollY / hero.offsetHeight); goal.x = AT.x - t * 16; goal.z = AT.z + t * 12; if (t < 1) go(); }, { passive: true });
    new IntersectionObserver(([e]) => hero.classList.toggle('away', !e.isIntersecting)).observe(hero);
  }
})();
