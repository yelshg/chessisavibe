// SAMPLES FOR APPROVAL (phase E, step 1). Not used by the website yet.
// Four original sound packs, calculated here: no recordings, no files, nothing taken from another site.
// Every sound is a strike: a very short push sets a few resonances ringing (wood, glass or a small click), the way a real piece does.
// A sound is worked out once, brought to its set loudness, and then only played back, so playing it costs next to nothing.
(() => {
  const SR = 44100;

  // ---------- Building blocks ----------
  const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // One strike into buffer b. modes: [Hz, strength, seconds until it has died away]; touch: length of the contact in ms (shorter is brighter);
  // rub: noise of the two surfaces meeting, [strength, Hz, width]
  function strike(b, at, { modes, v = 1, p = 1, touch = .5, rub, ring = 1, rand }) {
    const i0 = Math.round(at * SR), n = Math.max(3, Math.round(touch / 1000 * SR)), push = new Float32Array(n);
    let sum = 0; for (let i = 0; i < n; i++) sum += push[i] = Math.sin(Math.PI * (i + .5) / n) ** 2;
    for (let i = 0; i < n; i++) push[i] /= sum;
    for (const [f0, a, t] of modes) {
      const f = f0 * p * (rand ? 1 + (rand() - .5) * .024 : 1); if (f > 15000) continue;
      const w = 2 * Math.PI * f / SR, r = Math.exp(-6.91 / (t * ring * SR)), c1 = 2 * r * Math.cos(w), c2 = r * r, g = v * a * (rand ? 1 + (rand() - .5) * .22 : 1) * Math.sin(w);
      let y1 = 0, y2 = 0; const end = Math.min(b.length, i0 + n + Math.ceil(t * ring * 1.25 * SR));
      for (let i = i0; i < end; i++) { const k = i - i0, y = (k < n ? push[k] * g : 0) + c1 * y1 - c2 * y2; y2 = y1; y1 = y; b[i] += y; }
    }
    if (rub) {
      const [a, f, q] = rub, rnd = rand || rng(7), w = 2 * Math.PI * Math.min(f * p, 15000) / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al, len = Math.round(n * 3 + SR * .004);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < len && i0 + i < b.length; i++) {
        const env = (i < n ? Math.sin(Math.PI / 2 * i / n) : Math.exp(-(i - n) / (SR * .0016))), x = (rnd() * 2 - 1) * env;
        const y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; b[i0 + i] += y * a * v;
      }
    }
  }
  const st = n => 2 ** (n / 12);

  // ---------- Materials ----------
  // A turned wooden piece on a thick wooden board: a low body, a cluster of dull board tones, a little piece on top
  const BOARD = [[228, .3, .07], [356, .42, .066], [548, .8, .062], [796, 1, .056], [1130, .95, .046], [1590, .72, .036], [2260, .5, .026], [3150, .32, .018], [4550, .17, .012]];
  // Heavier: felt under the piece, a dense board. Rounder, deeper, a short clear centre
  const DENSE = [[196, .36, .08], [294, .5, .08], [440, 1, .078], [628, .95, .066], [905, .75, .05], [1330, .5, .036], [1960, .32, .025], [3050, .18, .014]];
  const CLACK = [[1180, .5, .03], [1890, .9, .026], [2740, .7, .02], [3900, .45, .014], [5600, .22, .009]];          // wood against wood, high and dry
  const GLASS = [[1568, 1, .15], [1575, .4, .13], [3630, .5, .085], [6420, .22, .05], [9300, .09, .03], [520, .55, .03], [905, .4, .026]];   // small and solid, not a wine glass
  const CLICK = [[1450, 1, .012], [760, .7, .015], [2900, .35, .008]];
  const bar = f => [[f, 1, .34], [f * 3.93, .2, .09], [f * 9.2, .05, .03], [f * .5, .12, .1]];                                  // a tuned wooden bar
  const rod = f => [[f, 1, .42], [f * 1.003, .35, .38], [f * 2.76, .26, .16], [f * 5.4, .09, .07]];                              // a tuned glass rod
  const dot = f => [[f, 1, .075], [f * 2, .16, .04]];                                                                              // a soft, tiny note

  // Every pack brings the same tools: tap (a piece lands), clack (piece against piece), note (tuned, for results), and its own small habits
  const TOOLS = {
    classic: {
      tap: (b, at, o = {}) => { const v = o.v ?? 1; strike(b, at, { modes: BOARD, touch: .55 / (o.h ?? 1), rub: [.5 * (o.h ?? 1), 2600, .9], rand: o.r, ...o, v }); if (!o.dry) strike(b, at + .021, { modes: BOARD.slice(2), touch: .5, rub: [.2, 2900, 1], rand: o.r, ...o, v: v * .13 }); },
      clack: (b, at, o = {}) => strike(b, at, { modes: CLACK, touch: .3, rub: [.35, 4200, 1], rand: o.r, ...o, v: (o.v ?? 1) * .8 }),
      note: (b, at, n, v = 1, r) => strike(b, at, { modes: [[523 * st(n), 1, .12], [523 * st(n) * 2.42, .4, .05], [523 * st(n) * 5.1, .13, .02], [240, .35, .06]], touch: .7, rub: [.18, 2400, 1], v, rand: r }),   // a wood block
      motif: [0, 5, 9], low: -5
    },
    minimal: {
      tap: (b, at, o = {}) => strike(b, at, { modes: CLICK, touch: .35 / (o.h ?? 1), rub: [.12, 3500, .8], ...o, v: o.v ?? 1 }),
      clack: (b, at, o = {}) => strike(b, at, { modes: [[2350, 1, .009], [3900, .5, .006], [1200, .5, .01]], touch: .22, ...o, v: (o.v ?? 1) * .8 }),
      note: (b, at, n, v = 1) => strike(b, at, { modes: dot(698 * st(n)), touch: .9, v }),
      motif: [0, 5, 12], low: -7
    },
    crystal: {
      tap: (b, at, o = {}) => strike(b, at, { modes: GLASS, touch: .42 / (o.h ?? 1), rub: [.12, 5200, 1.2], rand: o.r, ...o, v: o.v ?? 1 }),
      clack: (b, at, o = {}) => strike(b, at, { modes: [[2350, .8, .09], [2362, .3, .08], [5100, .6, .05], [8300, .25, .03]], touch: .24, rand: o.r, ...o, v: (o.v ?? 1) * .75 }),
      note: (b, at, n, v = 1) => strike(b, at, { modes: rod(784 * st(n)), touch: .9, v }),
      motif: [0, 4, 11], low: -8
    },
    vibe: {
      tap: (b, at, o = {}) => { const v = o.v ?? 1; strike(b, at, { modes: DENSE, touch: .7 / (o.h ?? 1), rub: [.34 * (o.h ?? 1), 1500, .8], rand: o.r, ...o, v }); strike(b, at + .004, { modes: CLACK.slice(0, 3), touch: .5, rand: o.r, ...o, v: v * .17 }); },
      clack: (b, at, o = {}) => strike(b, at, { modes: [[930, .7, .034], [1510, 1, .028], [2280, .6, .02], [3400, .3, .012]], touch: .4, rub: [.3, 2800, 1], rand: o.r, ...o, v: (o.v ?? 1) * .85 }),
      note: (b, at, n, v = 1) => strike(b, at, { modes: bar(440 * st(n)), touch: 1.3, rub: [.1, 1800, 1], v }),
      motif: [0, 7, 14], low: -5                                                       // two fifths, one on top of the other: the club's own signature
    }
  };

  // ---------- Events ----------
  // dB: how loud against a normal move, so important things stand out a little and feedback stays quiet.
  // rank: which one is heard when several happen at once (higher wins). len: seconds of room. kind: which volume it follows.
  const EVENTS = {
    move:      { name: 'Your move', group: 'board', dB: 0, rank: 10, len: .2, takes: 3 },
    opponent:  { name: 'Opponent\'s move', group: 'board', dB: -1, rank: 10, len: .2, takes: 3, hint: 'A shade darker than yours' },
    capture:   { name: 'Capture', group: 'board', dB: 2, rank: 20, len: .26, takes: 2 },
    castle:    { name: 'Castling', group: 'board', dB: 0, rank: 25, len: .34 },
    promote:   { name: 'Promotion', group: 'board', dB: 1, rank: 30, len: .6 },
    check:     { name: 'Check', group: 'board', dB: 2, rank: 40, len: .45, hint: 'Also when the move is a capture' },
    premove:   { name: 'Premove played', group: 'board', dB: -2, rank: 10, len: .2, hint: 'Lighter than a normal move' },
    illegal:   { name: 'Illegal move', group: 'board', dB: -4, rank: 5, len: .2 },
    start:     { name: 'Game start', group: 'game', dB: -1, rank: 50, len: .6 },
    checkmate: { name: 'Checkmate', group: 'game', dB: 2, rank: 60, len: .8, hint: 'The king falls. Replaces the check sound' },
    win:       { name: 'You win', group: 'game', dB: 0, rank: 70, len: 1.1 },
    loss:      { name: 'You lose', group: 'game', dB: -2, rank: 70, len: 1 },
    draw:      { name: 'Draw', group: 'game', dB: -1, rank: 70, len: .9 },
    end:       { name: 'Game over', group: 'game', dB: -1, rank: 65, len: .7, hint: 'Neutral, for games you only watch' },
    lowtime:   { name: 'Low time', group: 'game', dB: 0, rank: 55, len: .4 },
    timeout:   { name: 'Time is up', group: 'game', dB: 1, rank: 68, len: .5 },
    correct:   { name: 'Right move', group: 'learn', dB: -2, rank: 35, len: .5, hint: 'The move and the answer in one sound' },
    wrong:     { name: 'Wrong move', group: 'learn', dB: -4, rank: 35, len: .35 },
    solved:    { name: 'Puzzle solved', group: 'learn', dB: -1, rank: 45, len: .9 },
    lesson:    { name: 'Lesson finished', group: 'learn', dB: -1, rank: 48, len: 1.2 },
    practice:  { name: 'Exercise done', group: 'learn', dB: -1, rank: 45, same: 'solved', hint: 'Same sound as a solved puzzle' }
  };
  const SCORE = {
    move:      (b, t, r) => t.tap(b, 0, { r }),
    opponent:  (b, t, r) => t.tap(b, 0, { r, p: .9, h: .85 }),
    capture:   (b, t, r) => { t.clack(b, 0, { r }); t.tap(b, .034, { r, p: .95, h: 1.15 }); },
    castle:    (b, t, r) => { t.tap(b, 0, { r, v: .85, p: 1.03 }); t.tap(b, .125, { r, p: .93 }); },
    promote:   (b, t, r) => { t.tap(b, 0, { r }); t.note(b, .1, t.motif[0], .75); t.note(b, .2, t.motif[1], .8); },
    check:     (b, t, r) => { t.tap(b, 0, { r, h: 1.15 }); t.clack(b, .085, { r, v: .55, p: .92 }); t.note(b, .085, t.motif[1], .6); },
    premove:   (b, t, r) => t.tap(b, 0, { r, v: .8, p: 1.12, dry: true, ring: .75 }),
    illegal:   (b, t, r) => { t.tap(b, 0, { r, p: .82, h: .7, ring: .55, dry: true }); t.tap(b, .07, { r, v: .6, p: .76, h: .7, ring: .6, dry: true }); },
    start:     (b, t, r) => { t.tap(b, 0, { r, v: .7 }); t.tap(b, .15, { r, v: .9, p: .94 }); t.note(b, .15, t.motif[0], .45); },
    checkmate: (b, t, r) => { t.tap(b, 0, { r, h: 1.2 }); t.note(b, .1, t.low, .7); [[.2, .6], [.275, .4], [.33, .27], [.368, .17], [.395, .1]].forEach(([a, v]) => t.tap(b, a, { r, v, p: 1.1, dry: true, ring: .8 })); },
    win:       (b, t) => { t.note(b, 0, t.motif[0], .8); t.note(b, .13, t.motif[1], .85); t.note(b, .26, t.motif[2], 1); },
    loss:      (b, t) => { t.note(b, 0, t.motif[1], .7); t.note(b, .2, t.motif[0], .7); t.note(b, .2, t.low, .45); },
    draw:      (b, t) => { t.note(b, 0, t.motif[0], .8); t.note(b, .18, t.motif[0], .65); t.note(b, .18, t.motif[1], .45); },
    end:       (b, t, r) => { t.tap(b, 0, { r, v: .8 }); t.note(b, .12, t.motif[0], .8); },
    lowtime:   (b, t, r) => [0, .13, .26].forEach((a, i) => t.clack(b, a, { r, p: i % 2 ? .84 : 1, v: .8, ring: .7 })),
    timeout:   (b, t, r) => { t.clack(b, 0, { r, v: .7 }); t.tap(b, .09, { r, p: .85, h: 1 }); t.note(b, .09, t.low, .5); },
    correct:   (b, t, r) => { t.tap(b, 0, { r, v: .8 }); t.note(b, .075, t.motif[1], .7); },
    wrong:     (b, t, r) => { t.tap(b, 0, { r, v: .8, p: .85, h: .7, dry: true }); t.tap(b, .1, { r, v: .6, p: .76, h: .7, ring: .7, dry: true }); },
    solved:    (b, t, r) => { t.tap(b, 0, { r, v: .55 }); t.note(b, .06, t.motif[0], .75); t.note(b, .17, t.motif[2], .85); },
    lesson:    (b, t) => { t.note(b, 0, t.motif[0], .7); t.note(b, .15, t.motif[1], .75); t.note(b, .3, t.motif[2], .8); t.note(b, .3, t.motif[0], .45); }
  };
  const PACKS = {
    classic: { label: 'Classic', line: 'A wooden piece, set down on a wooden board.' },
    minimal: { label: 'Minimal', line: 'Short, dry clicks that stay out of the way.' },
    crystal: { label: 'Crystal', line: 'Small, solid glass. Clear, never shrill.' },
    vibe:    { label: 'Vibe Signature', line: 'A weighted piece on dense hardwood, with tuned wooden notes for the moments that matter.' }
  };

  // ---------- Loudness ----------
  // The ear hears middle and high tones as louder than low ones (the K-curve of broadcast metering), and a click by its loudest 40 ms
  function weigh(x) {
    const y = new Float32Array(x.length);
    let a = 0, b = 0, c = 0, d = 0;                      // +4 dB shelf above about 1.7 kHz
    for (let i = 0; i < x.length; i++) { const v = 1.53512485958697 * x[i] - 2.69169618940638 * a + 1.19839281085285 * b + 1.69065929318241 * c - .73248077421585 * d; b = a; a = x[i]; d = c; c = v; y[i] = v; }
    a = b = c = d = 0;                                     // and nothing below about 40 Hz
    for (let i = 0; i < y.length; i++) { const s = y[i], v = s - 2 * a + b + 1.99004745483398 * c - .99007225036621 * d; b = a; a = s; d = c; c = v; y[i] = v; }
    return y;
  }
  function loudness(x) {
    const y = weigh(x), n = Math.round(.04 * SR); let e = 0, top = 0;
    for (let i = 0; i < y.length; i++) { e += y[i] * y[i]; if (i >= n) e -= y[i - n] * y[i - n]; if (e > top) top = e; }
    return 10 * Math.log10(top / n + 1e-12);
  }
  const peak = x => { let m = 0; for (const v of x) m = Math.max(m, Math.abs(v)); return m; };
  const LEVEL = -23, CEIL = .72;                          // a normal move; and no sample ever above about -3 dB

  const made = {};
  function render(pack, ev, take = 0) {
    const E = EVENTS[ev]; if (E.same) return render(pack, E.same, take);
    const key = pack + '/' + ev + '/' + (take %= E.takes || 1); if (made[key]) return made[key];
    const seed = [...key].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261), b = new Float32Array(Math.ceil(E.len * SR));
    SCORE[ev](b, TOOLS[pack], rng(seed));
    const g = 10 ** ((LEVEL + E.dB - loudness(b)) / 20); for (let i = 0; i < b.length; i++) b[i] *= g;
    // Very short clicks can have a high tip: round it off gently instead of cutting it
    const top = peak(b); if (top > CEIL) { const k = CEIL * .6; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); if (v > k) b[i] = Math.sign(b[i]) * (k + (CEIL - k) * Math.tanh((v - k) / (CEIL - k))); } }
    let end = b.length; const quiet = peak(b) * .0012; while (end > 1 && Math.abs(b[end - 1]) < quiet) end--;
    const out = b.slice(0, Math.min(b.length, end + 220)), f = Math.min(220, out.length); for (let i = 0; i < f; i++) out[out.length - 1 - i] *= i / f;
    return made[key] = out;
  }
  window.SoundPacks = { SR, PACKS, EVENTS, render, loudness, peak };
})();
