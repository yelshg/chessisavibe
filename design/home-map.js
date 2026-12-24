// Makes courses/map.json, the branches the homepage's course map draws. Not part of the website (see _config.yml).
// After adding or changing a course: open /openings, paste this into the browser's console, save what it copies.
copy(JSON.stringify(Object.values(COURSES).map(c => {
  const clean = s => s.replace(/\{[^}]*\}/g, ' ').replace(/\$\d+/g, '').replace(/\d+\.+/g, ' ').split(/\s+/).filter(x => x && !/^(1-0|0-1|\*)$/.test(x));
  const lines = c.chapters.flatMap((x, i) => x.lines.map(l => ({ id: l.id, f: c.families ? x.family : i, m: clean(l.moves) })));
  let k = 0; while (lines.every(l => l.m[k] && l.m[k] === lines[0].m[k])) k++;   // the moves every line shares
  return { id: c.id, name: c.name, side: c.side, t: lines[0].m.slice(0, Math.min(k, 6)), f: (c.families || c.chapters).map((f, i) => [f.name, f.move || '', lines.filter(l => l.f === i).map(l => l.id).join(' ')]) };
})));
