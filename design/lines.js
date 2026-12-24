// Sample course data for the previews. Names, moves, texts and line counts are those of the site's Italian Game course; the progress is made up
const FAM = [
  { r: '3...Bc5', n: 'Giuoco Piano', m: '4.c3 and 5.d4', d: 15, t: 15, s: 6 },
  { r: '3...Bc5', n: 'Giuoco Pianissimo', m: 'with d3', d: 8, t: 25, s: 2, now: 1 },
  { r: '3...Bc5', n: 'Evans Gambit Accepted', m: '4.b4 Bxb4', d: 0, t: 10, s: 0 },
  { r: '3...Bc5', n: 'Evans Gambit Declined', m: '4.b4 Bb6', d: 0, t: 5, s: 0 },
  { r: '3...Nf6', n: '4.Ng5 and the Fried Liver', m: '4.Ng5', d: 3, t: 20, s: 0 },
  { r: '3...Nf6', n: 'Modern 4.d3', m: '4.d3', d: 0, t: 13, s: 0 },
  { r: '3...Nf6', n: '4.d4 and the Scotch Gambit', m: '4.d4', d: 0, t: 10, s: 0 },
  { r: 'Other', n: 'Hungarian Defence', m: '3...Be7', d: 0, t: 5, s: 0 },
  { r: 'Other', n: 'Blackburne Shilling Gambit', m: '3...Nd4', d: 0, t: 5, s: 0 },
  { r: 'Other', n: 'Sidelines and Rare Replies', m: 'other moves', d: 0, t: 11, s: 0 }
];
// The opening drawn as a route map: thicker where there is more to learn, teal where it is learned, orange where you are now
function routeMap(el) {
  const draw = () => {
    const W = el.clientWidth, small = W < 560, row = small ? 46 : 50, H = FAM.length * row + 14, y = i => 7 + row * (i + .5);
    const groups = ['3...Bc5', '3...Nf6', 'Other'].map(r => { const ix = FAM.map((f, i) => f.r === r ? i : -1).filter(i => i >= 0); return { r, ix, y: ix.reduce((s, i) => s + y(i), 0) / ix.length }; });
    const x1 = small ? 6 : 14, x2 = small ? 42 : W * .28, x3 = small ? 104 : W * .52, x4 = small ? 128 : W * .6, mid = groups[0].y + 40;
    const elbow = (xa, ya, xb, yb) => { const d = Math.min(Math.abs(yb - ya), (xb - xa) * .45), k = Math.sign(yb - ya); return `M${xa} ${ya}V${yb - k * d}L${xa + d} ${yb}H${xb}`; };
    const ln = (d, c, w) => `<path d="${d}" fill="none" stroke="var(--cv-${c})" stroke-width="${w}"/>`, col = f => f.now ? 'orange' : f.d ? 'teal' : 'line';
    let s = ln(`M${x1} ${mid}H${x2}`, 'teal', small ? 7 : 9);
    groups.slice().reverse().forEach(g => { s += ln(elbow(x2, mid, x3, g.y), g.ix.some(i => FAM[i].d) ? 'teal' : 'line', 7); });
    groups.forEach(g => g.ix.slice().sort((a, b) => (FAM[a].d > 0) - (FAM[b].d > 0) || !!FAM[a].now - !!FAM[b].now).forEach(i => { s += ln(elbow(x3, g.y, x4, y(i)), col(FAM[i]), 2 + FAM[i].t / 5); }));
    FAM.forEach((f, i) => { const all = f.d === f.t; s += `<rect x="${x4 - 7}" y="${y(i) - 7}" width="14" height="14" fill="var(--cv-${all ? 'teal' : 'ink'})" stroke="var(--cv-${col(f) === 'line' ? 'dust' : col(f)})" stroke-width="3"/>`; });
    if (!small) ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'].forEach((m, i) => { const x = x1 + (x2 - x1 - 26) * i / 4; s += `<rect x="${x - 6}" y="${mid - 6}" width="12" height="12" fill="var(--cv-ink)" stroke="var(--cv-teal)" stroke-width="3"/><text x="${x}" y="${mid + (i % 2 ? 32 : -20)}" text-anchor="middle" class="rm-m">${m}</text>`; });
    el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true">${s}${small ? '' : groups.map(g => `<text x="${x3 - 8}" y="${g.y - 13}" text-anchor="end" class="rm-m">${g.r === 'Other' ? 'Other moves' : g.r}</text>`).join('')}</svg><ul>${FAM.map((f, i) => `<li style="left:${x4 + 20}px;top:${y(i)}px"${f.now ? ' class="now"' : ''}><b>${f.n}</b><small>${f.now ? 'You are here, ' : ''}${f.d === f.t ? 'all ' + f.t + ' learned' : f.d ? f.d + ' of ' + f.t : f.t + ' lines'}</small></li>`).join('')}</ul>`;
    el.style.height = H + 'px';
  };
  draw(); let w = el.clientWidth; new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; draw(); } }).observe(el);
}
