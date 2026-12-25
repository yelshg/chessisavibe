// Are the prepared learning lists still the same as the lessons they describe? The site shows them without loading every lesson:
// courses/list.json and map.json (openings), endgame-lessons/boards.json and index.js (endgames), practice-positions.js.
// Run it before publishing: open design/check-lists.html on a local server, or let .github/workflows/check-lists.yml do it.
// checkLists(read, run, Chess, quick) -> { counts, problems }. read(path): the file's text; run(text): runs a data file, results land on window. quick: without playing through every line
export async function checkLists(read, run, Chess, quick) {
  const problems = [], bad = (...x) => problems.push(x.join(' ')), json = async p => JSON.parse(await read(p)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const page = await read('course.html');
  for (const m of page.matchAll(/src="(courses\/[\w-]+\.js)/g)) run(await read(m[1]));
  run(await read('endgame-lessons/index.js')); run(await read('practice-positions.js'));
  const C = window.COURSES, list = await json('courses/list.json'), map = await json('courses/map.json'), sans = l => l.moves.replace(/\{[^}]*\}/g, ' ').trim().split(/\s+/);
  if (!same(list.map(c => c.id).sort(), Object.keys(C).sort())) bad('list.json: other courses than the course files:', list.map(c => c.id));
  if (!same(map.map(c => c.id).sort(), Object.keys(C).sort())) bad('map.json: other courses than the course files');
  let nLines = 0;
  for (const L of list) {
    const c = C[L.id]; if (!c) continue;
    const lines = c.chapters.flatMap((ch, k) => ch.lines.map(l => ({ ...l, g: c.families ? ch.family : k }))), groups = c.families || c.chapters; nLines += lines.length;
    for (const k of ['name', 'side', 'blurb']) if (L[k] !== c[k]) bad(L.id, 'list.json', k + ':', L[k], '| course:', c[k]);
    if (L.n !== lines.length || L.ids !== lines.map(l => l.id).join(' ')) bad(L.id, 'list.json: other lines than the course');
    if (new Set(lines.map(l => l.id)).size !== lines.length) bad(L.id, 'two lines with the same id');
    if (L.v !== groups.length) bad(L.id, 'list.json: variations', L.v, '| course:', groups.length);
    if (L.lv && !same(L.lv, ['b', 'i', 'a'].map(k => lines.filter(l => l.level === k).length))) bad(L.id, 'list.json: levels', L.lv);
    const pos = new Chess(); for (const m of L.line.replace(/\d+\./g, '').split(' ')) pos.move(m);
    if (pos.fen().split(' ').slice(0, 2).join() !== L.fen.split(' ').slice(0, 2).join()) bad(L.id, 'list.json: position does not follow', L.line);
    if (!quick) {   // play every line; lines side by side share their first moves
      const g = new Chess(); let at = [];
      for (const [m, l] of lines.map(l => [sans(l), l]).sort((x, y) => x[0].join(' ') < y[0].join(' ') ? -1 : 1)) {
        let k = 0; while (k < at.length && at[k] === m[k]) k++;
        while (at.length > k) { g.undo(); at.pop(); }
        try { for (; k < m.length; k++) { g.move(m[k]); at.push(m[k]); } } catch { bad(L.id, l.id, 'has an illegal move:', m[k]); }
      }
    }
    const M = map.find(x => x.id === L.id); if (!M) continue;
    if (M.name !== c.name || M.side !== c.side || !lines.some(l => sans(l).join(' ').startsWith(M.t.join(' ')))) bad(L.id, 'map.json: name, side or first moves');
    if (!same(M.f, groups.map((g, k) => [g.name, g.move || '', lines.filter(l => l.g === k).map(l => l.id).join(' ')]))) bad(L.id, 'map.json: branches differ from the course');
  }
  const boards = await json('endgame-lessons/boards.json'), E = window.ENDGAMES; let nEx = 0;
  if (!same(Object.keys(boards).sort(), E.map(t => t.id).sort())) bad('boards.json: other lessons than index.js');
  for (const t of E) {
    const l = await json(`endgame-lessons/${t.id}.json`); nEx += l.ex.length;
    if (l.ex.length !== t.n) bad(t.id, 'index.js: exercises', t.n, '| lesson:', l.ex.length);
    if (boards[t.id] !== l.demo.fen) bad(t.id, 'boards.json: other position than the lesson');
    for (const f of [l.demo, l.guide, ...l.ex]) { try { const g = new Chess(f.fen); for (const m of f.moves || []) g.move(m[0]); } catch { bad(t.id, 'position or move not legal:', f.fen); } }
  }
  const P = window.PRACTICE || [];
  for (const p of P) try { new Chess(p.fen); } catch { bad(p.id, 'practice position not legal'); }
  if (!P.length) bad('no practice positions found');
  if (new Set(P.map(p => p.id)).size !== P.length) bad('two practice positions with the same id');
  return { counts: { courses: list.length, lines: nLines, lessons: E.length, exercises: nEx, practice: P.length }, problems };
}
