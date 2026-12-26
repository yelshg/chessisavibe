// The Winners podium of arenas and knockout events: medals, ribbons and blocks, drawn here as SVG.
// winnersHTML(list, title): list = the first one to three, best first, each { profile, points, lines: [text], data } where data is the player's id
(() => {
  const METAL = {
    1: { hi: '#fff2ad', mid: '#f6c02c', lo: '#a96c08', in1: '#c98a14', in2: '#6f4306', rib: ['#e3202b', '#94080f'], stripe: '#f8d24a' },
    2: { hi: '#ffffff', mid: '#b9c0ca', lo: '#646c78', in1: '#8a929e', in2: '#474e59', rib: ['#1f79e0', '#0a3f92'], stripe: '#dfe9f7' },
    3: { hi: '#ffd9b0', mid: '#d4854a', lo: '#80431b', in1: '#a65f2d', in2: '#5a2d10', rib: ['#24a03a', '#0b5a1b'], stripe: '#f0c33c' }
  };
  const BASE = 'M-26 40h52q4 0 4 4v4h-60v-4q0-4 4-4zM-33 50h66q3 0 3 3v8h-72v-8q0-3 3-3z';
  // King, knight and rook, around the middle of the medal
  const PIECE = {
    1: 'M-4-66h8v8h8v8h-8v8h-8v-8h-8v-8h8zM-23-36Q0-47 23-36L15-10h-30zM-19-8h38q3 0 3 3.500T19-1h-38q-3 0-3-3.500T-19-8zM-12 1h24C13 18 17 29 23 38h-46C-17 29-13 18-12 1z',
    2: 'M24 38C30 14 32-14 17-34 10-43 2-47-5-48L-9-62-17-49C-25-42-28-34-32-25-35-17-43-9-43-1c0 7 6 11 12 9 4-1 5-4 8-5 4-1 9 0 13-1 3-1 5-3 7-6C-3 12-22 18-24 38z',
    3: 'M-26-50h11v9h9v-9H6v9h9v-9h11v21l-7 7h-38l-7-7zM-17-20h34C18 8 20 26 25 38h-50C-20 26-18 8-17-20z'
  };
  // One branch of a wreath: pairs of leaves along an arc, mirrored for the other side
  const LEAF = 'M0 0C3-5 11-6 16 0 11 4 4 4 0 0z';
  const branch = (r, from, to, n, size) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = from + (to - from) * i / (n - 1), rad = a * Math.PI / 180, x = (r * Math.cos(rad)).toFixed(1), y = (r * Math.sin(rad)).toFixed(1), k = (size * (1 - .3 * i / n)).toFixed(2);
      s += `<path d="${LEAF}" transform="translate(${x} ${y}) rotate(${a + 62}) scale(${k})"/><path d="${LEAF}" transform="translate(${x} ${y}) rotate(${a + 122}) scale(${k})"/>`;
    }
    return s;
  };
  const wreath = (r, from, to, n, size) => { const b = branch(r, from, to, n, size); return `<g>${b}</g><g transform="scale(-1 1)">${b}</g>`; };
  const side = branch(46, 118, 222, 6, .95);
  const twig = flip => `<svg class="wn-twig" viewBox="-60 -46 52 98" aria-hidden="true"><g fill="currentColor"${flip ? ' transform="translate(-68 0) scale(-1 1)"' : ''}>${side}</g></svg>`;
  const stop = (o, c) => `<stop offset="${o}" stop-color="${c}"/>`;

  function medal(n) {
    const m = METAL[n], id = 'wn' + n;
    return `<svg class="wn-medal" viewBox="0 0 220 268" aria-hidden="true"><defs>
      <linearGradient id="${id}r" x1="0" y1="0" x2="1" y2="1">${stop(0, m.hi)}${stop(.35, m.mid)}${stop(.62, m.lo)}${stop(.82, m.mid)}${stop(1, m.hi)}</linearGradient>
      <linearGradient id="${id}e" x1="1" y1="1" x2="0" y2="0">${stop(0, m.hi)}${stop(.5, m.lo)}${stop(1, m.mid)}</linearGradient>
      <radialGradient id="${id}d" cx=".4" cy=".32" r=".8">${stop(0, m.in1)}${stop(1, m.in2)}</radialGradient>
      <linearGradient id="${id}p" x1=".1" y1="0" x2=".8" y2="1">${stop(0, m.hi)}${stop(.45, m.mid)}${stop(1, m.lo)}</linearGradient>
      <linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1">${stop(0, m.rib[0])}${stop(1, m.rib[1])}</linearGradient>
      <radialGradient id="${id}s"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="${m.hi}" stop-opacity=".75"/><stop offset="1" stop-color="${m.hi}" stop-opacity="0"/></radialGradient></defs>
      <path d="M18 2H202L158 92H62z" fill="url(#${id}b)"/><path d="M50 2h16l32 90H84zM170 2h-16l-32 90h14z" fill="${m.stripe}"/><path d="M18 2H202l-3 6H21z" fill="#fff" opacity=".22"/>
      <g transform="translate(110 160)"><ellipse cy="5" rx="104" ry="103" fill="#000" opacity=".45"/>
        <circle r="103" fill="url(#${id}r)"/><circle r="91" fill="url(#${id}e)"/><circle r="86" fill="url(#${id}d)"/>
        <g fill="#000" opacity=".35" transform="translate(1.500 2.500)">${wreath(67, 112, 206, 7, 1.12)}</g><g fill="url(#${id}p)">${wreath(67, 112, 206, 7, 1.12)}</g>
        <g transform="translate(0 2) scale(1.02)"><path d="${PIECE[n]}${BASE}" fill="#000" opacity=".4" transform="translate(3 4)"/><path d="${PIECE[n]}${BASE}" fill="url(#${id}p)" stroke="${m.hi}" stroke-opacity=".55" stroke-width="1.200" stroke-linejoin="round"/>
          ${n === 2 ? `<path d="M-19-31q5-5 9-2-3 5-9 2z" fill="${m.in2}"/><path d="M-5-47C9-38 17-24 17-6 17 10 14 24 11 38" fill="none" stroke="${m.lo}" stroke-width="2.500" opacity=".7"/><circle cx="-36" cy="-2" r="1.800" fill="${m.in2}"/>` : ''}</g></g>
      <g transform="translate(40 92)"><circle r="26" fill="url(#${id}s)"/><path d="M0-32Q.8-2.500 5-5 2.500-.8 32 0 2.500.8 5 5 .8 2.500 0 32-.8 2.500-5 5-2.500.8-32 0-2.500-.8-5-5-.8-2.500 0-32z" fill="#fff"/></g></svg>`;
  }
  const cup = `<svg class="wn-cup" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="wnc" x1="0" y1="0" x2="1" y2="1">${stop(0, '#fff2ad')}${stop(.4, '#f6c02c')}${stop(1, '#a96c08')}</linearGradient></defs>
    <path d="M17 13H7c0 13 5 20 14 21M47 13h10c0 13-5 20-14 21" fill="none" stroke="url(#wnc)" stroke-width="4.500" stroke-linecap="round"/><path d="M15 6h34c0 20-4 31-13 35v7h6q3 0 3 3v2H19v-2q0-3 3-3h6v-7C19 37 15 26 15 6zM16 55h32v4H16z" fill="url(#wnc)"/></svg>`;

  const PLACE = ['1st', '2nd', '3rd'];
  function winnersHTML(list, title) {
    const card = (w, i) => {
      const p = w.profile || {}, name = escapeHTML(p.username || 'Player');
      return `<li class="wn-p wn-${i + 1}"${w.data ? ` data-p="${escapeHTML(w.data)}"` : ''}>${medal(i + 1)}
        <div class="wn-block"><div class="wn-front">${twig(false)}<span class="wn-place"><b>${PLACE[i]}</b><span>Place</span></span>${twig(true)}</div></div>
        <div class="wn-who">${avatarHTML(p, 48)}<div class="wn-text"><span class="wn-name"><a class="ar-name" title="${name}" href="${playerURL(p.username || '')}">${name}</a>${flagHTML(p.country, 14)}</span>
          ${w.points ? `<b class="wn-pts">${w.points}</b>` : ''}${(w.lines || []).map(x => `<span class="wn-line">${x}</span>`).join('')}</div></div></li>`;
    };
    return `<div class="wn"><div class="wn-head">${cup}<h2>Winners</h2><span class="wn-title">${twig(false)}<span>${escapeHTML(title)}</span>${twig(true)}</span></div>
      <ol class="wn-stage" data-n="${list.length}">${list.map(card).join('')}</ol></div>`;
  }
  Object.assign(window, { winnersHTML });
})();
