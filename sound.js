// Chess Is A Vibe: sound. Part 1: the four packs made for this club (Classic, Minimal, Crystal, Vibe Signature), approved 2026-12-24.
// Calculated here: no recordings, no files, nothing taken from another site.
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
    start:     { name: 'Game start', group: 'game', dB: -1, rank: 50, len: .6, hint: 'Also reminds you to make your first move' },
    nextgame:  { name: 'New game', group: 'game', dB: 1, rank: 52, len: 1.5, hint: 'With the curtain over the board. Also silent while Game start is off' },
    checkmate: { name: 'Checkmate', group: 'board', dB: 2, rank: 60, len: .8, hint: 'The king falls. Replaces the check sound' },
    win:       { name: 'You win', group: 'game', dB: 0, rank: 70, len: 1.1 },
    loss:      { name: 'You lose', group: 'game', dB: -2, rank: 70, len: 1 },
    draw:      { name: 'Draw', group: 'game', dB: -1, rank: 70, len: .9 },
    end:       { name: 'Game over', group: 'game', dB: -1, rank: 65, len: .7, hint: 'Neutral, for games you only watch' },
    open:      { name: 'App opens', group: 'game', rank: 50, by: 'Universfield' },                    // a recording, the same in every pack (sounds/open.mp3); only in the installed app
    lowtime:   { name: 'Low time', group: 'game', dB: 0, rank: 55, len: .4 },
    timeout:   { name: 'Time is up', group: 'game', dB: 1, rank: 68, len: .5 },
    correct:   { name: 'Right move', group: 'learn', dB: -2, rank: 35, len: .5, hint: 'The move and the answer in one sound' },
    wrong:     { name: 'Wrong move', group: 'learn', dB: -4, rank: 35, len: .35 },
    solved:    { name: 'Puzzle solved', group: 'learn', dB: -1, rank: 45, len: .9 },
    lesson:    { name: 'Lesson finished', group: 'learn', dB: -1, rank: 48, len: 1.2 },
    brilliant: { name: 'Brilliant move', group: 'learn', dB: 1, rank: 46, len: 1.9, hint: 'In Game Review. The move and the sparkle in one sound' },
    practice:  { name: 'Exercise done', group: 'learn', dB: -1, rank: 45, same: 'solved', hint: 'Same sound as a solved puzzle' }
  };
  const chime = (b, at, f, v = 1) => strike(b, at, { modes: bar(f).map(([h, a, d]) => [h, a, d * 2.4]), touch: 1.3, rub: [.08, 1800, 1], v });   // a tuned wooden bar that rings on
  // A cut stone catching the light: glass that rings on. long: how much longer than a plain glass rod
  const gem = (b, at, n, v, long = 1) => strike(b, at, { modes: rod(659 * st(n)).map(([h, a, d], i) => [h, i > 1 ? a * .6 : a, d * long]), touch: 1.1, v });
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
    nextgame:  (b, t, r) => { [[0, .4], [.1, .5], [.19, .65], [.27, .8]].forEach(([a, v]) => t.tap(b, a, { r, v, p: .88 })); [[147, 1], [220, .8], [294, .45]].forEach(([f, v]) => chime(b, .38, f, v)); },
    checkmate: (b, t, r) => { t.tap(b, 0, { r, h: 1.2 }); t.note(b, .1, t.low, .7); [[.2, .6], [.275, .4], [.33, .27], [.368, .17], [.395, .1]].forEach(([a, v]) => t.tap(b, a, { r, v, p: 1.1, dry: true, ring: .8 })); },
    win:       (b, t) => { t.note(b, 0, t.motif[0], .8); t.note(b, .13, t.motif[1], .85); t.note(b, .26, t.motif[2], 1); },
    loss:      (b, t) => { t.note(b, 0, t.motif[1], .7); t.note(b, .2, t.motif[0], .7); t.note(b, .2, t.low, .45); },
    draw:      (b, t) => { t.note(b, 0, t.motif[0], .8); t.note(b, .18, t.motif[0], .65); t.note(b, .18, t.motif[1], .45); },
    end:       (b, t, r) => { t.tap(b, 0, { r, v: .8 }); t.note(b, .12, t.motif[0], .8); },
    lowtime:   (b, t, r) => [0, .13, .26].forEach((a, i) => t.clack(b, a, { r, p: i % 2 ? .84 : 1, v: .8, ring: .7 })),
    timeout:   (b, t, r) => { t.clack(b, 0, { r, v: .7 }); t.tap(b, .09, { r, p: .85, h: 1 }); t.note(b, .09, t.low, .5); },
    correct:   (b, t, r) => { t.tap(b, 0, { r, v: .8 }); t.note(b, .075, t.motif[1], .7); },
    wrong:     (b, t, r) => { t.tap(b, 0, { r, v: .8, p: .85, h: .7, dry: true }); t.tap(b, .1, { r, v: .6, p: .76, h: .7, ring: .7, dry: true }); },
    brilliant: (b, t, r) => { t.tap(b, 0, { r, v: 1.1 }); [[.1, 0, .34], [.15, 4, .38], [.2, 7, .42], [.25, 11, .46]].forEach(([a, n, v]) => gem(b, a, n, v, .8)); gem(b, .32, 14, .62, 2.6); gem(b, .32, 7, .3, 2.4); chime(b, .32, 330, .34); gem(b, .5, 19, .16, 1.6); gem(b, .62, 23, .09, 1.4); },   // the piece lands, then a run of glass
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
    const E = EVENTS[ev]; if (E.by) return new Float32Array(1); if (E.same) return render(pack, E.same, take);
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

// ==================================================================================================
// Part 2. The one sound system of the website: which sounds exist, what the member chose, and playing it.
// Pages only say what happened: playMoveSound(move, about), playSound(event), playResult(outcome, reason).
// Load before board.js. The settings are in soundpanel.js.
// ==================================================================================================
(() => {
  const PACK = window.SoundPacks, EVENTS = PACK.EVENTS, SOUND_EVENTS = Object.keys(EVENTS);
  const OURS = 'Chess Is A Vibe', ENIG = { by: 'Enigmahack, Lichess', license: 'AGPLv3+', kind: 'file', group: 'old' }, OWN = { by: OURS, license: 'own', kind: 'synth', group: 'old' };
  // The new Classic is saved as "wood": "classic" has always meant the first Classic wood in members' saved choices
  const SOUND_SETS = {
    wood:       { label: 'Classic', by: OURS, license: 'own', kind: 'pack', pack: 'classic', group: 'new' },
    minimal:    { label: 'Minimal', by: OURS, license: 'own', kind: 'pack', pack: 'minimal', group: 'new' },
    crystal:    { label: 'Crystal', by: OURS, license: 'own', kind: 'pack', pack: 'crystal', group: 'new' },
    vibe:       { label: 'Vibe Signature', by: OURS, license: 'own', kind: 'pack', pack: 'vibe', group: 'new' },
    classic:    { label: 'Classic wood (original)', ...OWN },
    tournament: { label: 'Tournament (heavy)', ...OWN },
    club:       { label: 'Club (bright)', ...OWN },
    felt:       { label: 'Felt pieces', ...OWN },
    sfx:        { label: 'SFX', ...ENIG, local: true },
    nes:        { label: 'NES', ...ENIG },
    piano:      { label: 'Piano', ...ENIG },
    futuristic: { label: 'Futuristic', ...ENIG },
    none:       { label: 'Silent', by: '', license: '', kind: 'none', group: 'off' }
  };
  // The recorded sets are much louder than the rest: turned down a little, so changing packs needs no change of volume (dB)
  const TRIM = { sfx: -6, nes: -7, piano: -4.5, futuristic: -6 };
  const defaultSet = () => window.newHere && newHere() ? 'crystal' : 'classic', DEFAULT_VOL = { all: 80, board: 100, learn: 100, note: 100 };
  // The events the older sets have always had. Everything else follows one of these until it is chosen on its own
  const SIX = ['move', 'capture', 'castle', 'check', 'end', 'lowtime'];
  const FOLLOWS = { opponent: 'move', premove: 'move', promote: 'move', illegal: 'move', checkmate: 'check', start: 'end', nextgame: 'start', open: 'end', win: 'end', loss: 'end', draw: 'end', timeout: 'lowtime',
    correct: 'move', wrong: 'move', brilliant: 'move', solved: 'move', lesson: 'move', practice: 'move' };
  // What an older set plays for an event it has no sound for: a close sound of its own, or else the new Classic
  const OWN_STANDIN = { opponent: 'move', premove: 'move', checkmate: 'check', win: 'end', loss: 'end', draw: 'end' }, STANDIN_SET = 'wood';
  const BUS = { board: 'board', game: 'note', learn: 'learn' }, busOf = ev => BUS[EVENTS[ev].group];

  // ---------- What the member chose ----------
  // localStorage soundPick: { event: set, vol: { all, board, learn, note }, off: [events] }; sound: 'off' silences everything.
  // Both follow the member to other devices (auth.js). A choice saved before the new packs came reads the same as ever
  let raw = null, P = null;
  function prefs() {
    let s = null; try { s = localStorage.getItem('soundPick'); } catch {}
    if (P && s === raw) return P;
    raw = s; let p = {}; try { p = JSON.parse(s || '{}') || {}; } catch {}
    const set = {}, vol = { ...DEFAULT_VOL };
    for (const ev of SOUND_EVENTS) if (typeof p[ev] === 'string' && Object.hasOwn(SOUND_SETS, p[ev])) set[ev] = p[ev];
    if (p.vol) for (const k in vol) if (Number.isFinite(p.vol[k])) vol[k] = Math.max(0, Math.min(100, Math.round(p.vol[k])));
    return P = { set, vol, off: Array.isArray(p.off) ? SOUND_EVENTS.filter(ev => p.off.includes(ev)) : [] };
  }
  function store(p) {
    const out = { ...p.set }; for (const ev of SIX) out[ev] = out[ev] || defaultSet();
    if (Object.keys(DEFAULT_VOL).some(k => p.vol[k] !== DEFAULT_VOL[k])) out.vol = p.vol;
    if (p.off.length) out.off = p.off;
    try { localStorage.setItem('soundPick', JSON.stringify(out)); } catch {}
    changed();
  }
  const setFor = (ev, p = prefs()) => p.set[ev] || (FOLLOWS[ev] ? setFor(FOLLOWS[ev], p) : defaultSet());
  const getSoundPick = () => Object.fromEntries(SOUND_EVENTS.map(ev => [ev, setFor(ev)]));
  const soundPack = () => { const v = Object.values(getSoundPick()); return v.every(x => x === v[0]) ? v[0] : 'mixed'; };
  function setSoundPack(id) { if (SOUND_SETS[id]) { const p = prefs(); store({ ...p, set: Object.fromEntries(SIX.map(ev => [ev, id])) }); } }
  function setSoundFor(ev, id) {
    if (!EVENTS[ev] || !SOUND_SETS[id]) return; const p = prefs(), set = { ...p.set };
    for (const x in FOLLOWS) if (FOLLOWS[x] === ev && !set[x]) set[x] = setFor(x);      // what followed this one stays as it was
    set[ev] = id; store({ ...p, set });
  }
  const soundVolume = k => prefs().vol[k];
  function setSoundVolume(k, v) { const p = prefs(); if (k in DEFAULT_VOL) store({ ...p, vol: { ...p.vol, [k]: Math.max(0, Math.min(100, Math.round(v))) } }); }
  const soundMuted = ev => prefs().off.includes(ev);
  function setSoundMuted(ev, on) { const p = prefs(); if (EVENTS[ev]) store({ ...p, off: on ? [...new Set([...p.off, ev])] : p.off.filter(x => x !== ev) }); }
  const soundOn = () => { try { return localStorage.getItem('sound') !== 'off'; } catch { return true; } };
  function setSound(on) { try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch {} changed(); }
  const soundState = () => ({ pick: localStorage.getItem('soundPick'), sound: localStorage.getItem('sound') });
  function restoreSounds(s) { for (const [k, v] of [['soundPick', s && s.pick], ['sound', s && s.sound]]) v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); changed(); }   // without s: the defaults
  function changed() { P = null; levels(); warm(); dispatchEvent(new CustomEvent('soundprefs')); }
  // Changed in another tab, or on another device
  addEventListener('storage', e => { if (e.key === null || e.key === 'soundPick' || e.key === 'sound') changed(); });
  addEventListener('accountsync', e => { if ((e.detail || []).some(k => k === 'soundPick' || k === 'sound')) changed(); });

  // Which sound a set really plays for an event: [set, event], or null for silence
  function source(set, ev) {
    const S = SOUND_SETS[set]; if (!S || S.kind === 'none') return null;
    if (EVENTS[ev].by) return [set, ev];
    if (S.kind === 'pack' || SIX.includes(ev)) return [set, ev];
    return OWN_STANDIN[ev] ? [set, OWN_STANDIN[ev]] : [STANDIN_SET, ev];
  }

  // ---------- Output: one volume per kind of sound, one for everything, and a limiter that only acts on peaks ----------
  let ctx = null, main = null; const bus = {}, gain = v => (v / 100) ** 2;
  function open() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
      try { ctx = new C({ latencyHint: 'interactive' }); } catch { return null; }
      // Straight up to 0.8, then rounded off: normal sounds pass untouched and without delay, and nothing can clip
      const lim = ctx.createWaveShaper(), into = ctx.createGain(), curve = new Float32Array(8193);
      for (let i = 0; i < curve.length; i++) { const x = (i / 4096 - 1) * 4, a = Math.abs(x); curve[i] = a <= .8 ? x : Math.sign(x) * (.8 + .18 * Math.tanh((a - .8) / .18)); }
      lim.curve = curve; into.gain.value = .25;
      main = ctx.createGain(); main.connect(into).connect(lim).connect(ctx.destination);
      for (const k of ['board', 'learn', 'note']) { bus[k] = ctx.createGain(); bus[k].connect(main); }
      levels(true);
    }
    return ctx;
  }
  // 80 is the loudness the site always had
  function levels(now) {
    if (!ctx) return; const v = prefs().vol, put = (n, x) => now ? n.gain.value = x : n.gain.setTargetAtTime(x, ctx.currentTime, .012);
    put(main, (v.all / 80) ** 2); for (const k in bus) put(bus[k], gain(v[k]));
  }
  // Browsers allow sound only after the page was touched. The work waits until the press itself has been dealt with
  const wake = () => { if (soundOn() && open() && ctx.state !== 'running') ctx.resume().catch(() => {}); };
  for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => setTimeout(wake), { capture: true, passive: true });
  for (const t of ['pointerup', 'touchend', 'click']) addEventListener(t, wake, { capture: true, passive: true });   // at once: an iPhone allows sound only inside the touch itself
  // Run f when sound can be heard. Too late is worse than silent: a sound that would come long after its move is dropped
  function heard(f, patience) {
    if (!open()) return; if (ctx.state === 'running') return f();
    const t = performance.now(); ctx.resume().then(() => { if (performance.now() - t < patience) f(); }, () => {});
  }

  // ---------- The new packs: worked out once, then only played ----------
  const bufs = {}, turn = {};
  function packBuffer(pack, ev, take) {
    ev = EVENTS[ev].same || ev; const k = pack + '/' + ev + '/' + take; if (bufs[k]) return bufs[k];
    const x = PACK.render(pack, ev, take), b = ctx.createBuffer(1, x.length, PACK.SR); b.copyToChannel(x, 0); return bufs[k] = b;
  }

  // ---------- The sets by Enigmahack: files, read once and kept ----------
  const LICHESS = 'https://cdn.jsdelivr.net/gh/lichess-org/lila@master/public/sound/', LICHESS2 = 'https://raw.githubusercontent.com/lichess-org/lila/master/public/sound/';
  const LFILE = { move: 'Move', capture: 'Capture', castle: 'Move', check: 'Check', end: 'GenericNotify', lowtime: 'LowTime' }, files = {};
  const HERE = document.currentScript ? new URL('.', document.currentScript.src).href : '';
  const fileURL = (set, ev) => ev === 'open' ? HERE + 'sounds/open.mp3' : SOUND_SETS[set].local ? HERE + 'sounds/' + (ev === 'castle' ? 'move' : ev) + '.mp3' : LICHESS + set + '/' + LFILE[ev] + '.mp3';
  const decode = data => new Promise((ok, no) => { const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, p = new C(1, 1, 44100).decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
  const get = url => fetch(url).then(r => { if (!r.ok) throw r.status; return r.arrayBuffer(); }).then(decode);
  function file(url) {   // { p: promise, b: the sound once it is here }
    if (files[url]) return files[url]; const f = files[url] = { b: null };
    f.p = get(url).catch(e => { if (url.startsWith(LICHESS)) return get(url.replace(LICHESS, LICHESS2)); throw e; }).then(b => f.b = b);
    f.p.catch(() => { delete files[url]; }); return f;
  }

  // ---------- The older sets made here (Classic wood, Tournament, Club, Felt): exactly as they were, now with a volume ----------
  function tone(c, at, o) {
    const osc = c.createOscillator(), g = c.createGain(), t = c.currentTime + at, d = o.dur || .08;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol || .3, t + (o.attack || .003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    osc.connect(g).connect(o.out); osc.start(t); osc.stop(t + d + .02);
  }
  let noiseBuf = null;
  function noise(c, at, o) {
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * .4, c.sampleRate);
      const ch = noiseBuf.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    }
    const src = c.createBufferSource(), flt = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at, d = o.dur || .05;
    src.buffer = noiseBuf; flt.type = 'bandpass'; flt.frequency.value = o.fq || 1200; flt.Q.value = o.Q || 1;
    g.gain.setValueAtTime(o.vol || .4, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    src.connect(flt).connect(g).connect(o.out); src.start(t); src.stop(t + d + .02);
  }
  // A short tap, a few wood resonances and a low thump from the board, through a little room echo. One room per volume
  const rooms = new Map();
  function roomOut(c, to) {
    if (rooms.has(to)) return rooms.get(to);
    const input = c.createGain(), dry = c.createGain(), wet = c.createGain(), conv = c.createConvolver(), comp = c.createDynamicsCompressor();
    const len = Math.floor(c.sampleRate * .35), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.5); }
    conv.buffer = ir; wet.gain.value = .18;
    input.connect(dry).connect(comp); input.connect(conv).connect(wet).connect(comp); comp.connect(to);
    rooms.set(to, input); return input;
  }
  function knock(c, at, o) {
    const out = o.out, p = o.pitch || 1, v = o.vol || 1, dec = o.decay || 1;
    noise(c, at, { fq: 2600 * (o.bright || 1), Q: .8, dur: .012, vol: .55 * v, out });
    for (const [f, a, d] of [[720, 1, .07], [1340, .55, .05], [2150, .3, .035], [3300, .15, .02]])
      tone(c, at, { f: f * p, dur: d * dec, vol: .22 * a * v, attack: .001, out });
    tone(c, at, { f: 150 * p, f2: 95 * p, dur: .07 * dec, vol: .35 * v * (o.body ?? 1), attack: .002, out });
  }
  const woodSet = k => {
    const m = (x, out) => ({ ...k, ...x, out, vol: (k.vol || 1) * (x.vol || 1), pitch: (k.pitch || 1) * (x.pitch || 1), bright: (k.bright || 1) * (x.bright || 1) });
    return {
      move:    (c, o, t) => knock(c, t, { ...k, out: o }),
      capture: (c, o, t) => { knock(c, t, m({ vol: 1.25, bright: 1.3, pitch: 1.08 }, o)); knock(c, t + .028, m({ vol: .7, pitch: 1.25, body: .3 }, o)); },
      castle:  (c, o, t) => { knock(c, t, m({ vol: .85 }, o)); knock(c, t + .13, m({ pitch: .94 }, o)); },
      check:   (c, o, t) => { knock(c, t, m({ vol: 1.1 }, o)); knock(c, t + .085, m({ pitch: 1.35, vol: .8, body: .2 }, o)); },
      end:     (c, out, t0) => [[659, 0], [880, .13]].forEach(([f, t]) => { tone(c, t0 + t, { f, dur: .6, vol: .12, attack: .004, out }); tone(c, t0 + t, { f: f * 2, dur: .3, vol: .04, attack: .004, out }); }),
      lowtime: (c, o, t) => { knock(c, t, m({ pitch: 1.6, vol: .5, body: 0, decay: .6 }, o)); knock(c, t + .16, m({ pitch: 1.35, vol: .5, body: 0, decay: .6 }, o)); }
    };
  };
  const SYNTH = {
    classic:    woodSet({}),
    tournament: woodSet({ pitch: .78, body: 1.5, decay: 1.3, bright: .8, vol: 1.1 }),
    club:       woodSet({ pitch: 1.2, body: .6, decay: .8, bright: 1.25 }),
    felt:       woodSet({ pitch: .9, body: .9, decay: .6, bright: .5, vol: .9 })
  };

  // ---------- Playing ----------
  let voices = [];
  function voice(b, to, delay, g, from = 0) {
    const src = ctx.createBufferSource(), v = ctx.createGain(); v.gain.value = g; src.buffer = b; src.connect(v).connect(to); src.start(ctx.currentTime + delay, from);
    const me = { src, v }; voices.push(me); src.onended = () => { voices = voices.filter(x => x !== me); v.disconnect(); };
    if (voices.length > 8) { const old = voices.shift(); old.v.gain.setTargetAtTime(0, ctx.currentTime, .008); try { old.src.stop(ctx.currentTime + .05); } catch {} }
  }
  // set and ev: what to play; kind: the volume it follows
  function emit(set, ev, kind, delay = 0, patience = 500) {
    const S = SOUND_SETS[set];
    if (S.kind === 'file' || EVENTS[ev].by) {
      const f = file(fileURL(set, ev)), t = performance.now(), go = () => heard(() => voice(f.b, bus[kind], Math.max(0, delay - (performance.now() - t) / 1000), ev === 'open' ? 1 : 10 ** ((TRIM[set] || 0) / 20)), patience);
      return f.b ? go() : f.p.then(() => { if (performance.now() - t < Math.max(patience, 400)) go(); }, () => {});
    }
    heard(() => {
      if (S.kind === 'synth') return SYNTH[set][ev](ctx, roomOut(ctx, bus[kind]), delay);
      const n = EVENTS[ev].takes || 1, k = set + ev, take = turn[k] = ((turn[k] ?? -1) + 1) % n;
      voice(packBuffer(S.pack, ev, take), bus[kind], delay, 1);
    }, patience);
  }
  // Listening to a sound in the settings: also while the sound is off
  function previewSound(set, ev) { const s = source(set, ev); if (s) emit(s[0], s[1], busOf(ev), 0, 4000); }
  let demo = [];
  const stopPreview = () => { demo.forEach(clearTimeout); demo = []; };
  function previewPack(set, done) {
    stopPreview(); ['move', 'opponent', 'capture', 'castle', 'check', 'win'].forEach((ev, i) => demo.push(setTimeout(() => previewSound(set, ev), i * 430)));
    if (done) demo.push(setTimeout(done, 3300));
  }

  // Can this event be heard at all with the member's choices?
  function audible(ev) { const v = prefs().vol; return soundOn() && !soundMuted(ev) && v.all > 0 && v[busOf(ev)] > 0 && setFor(ev) !== 'none'; }
  // Moves follow each other: a premove answers in the same instant, so its sound waits until the first tap is over.
  // Anything else gives way to something more important in the same moment, and is never said twice
  const ONMOVE = new Set(['move', 'opponent', 'capture', 'castle', 'promote', 'check', 'premove', 'checkmate', 'correct', 'wrong', 'brilliant', 'solved']), last = {};
  let nextMove = 0, top = { t: -1e9, rank: 0 };
  function play(ev, onMove) {
    const now = performance.now(), rank = EVENTS[ev].rank; let delay = 0;
    if (onMove) { delay = Math.max(0, nextMove - now); if (delay > 220) return; nextMove = now + delay + 95; }
    else {
      if (now - (last[ev] ?? -1e9) < (ev === 'illegal' ? 300 : 120) || (now - top.t < 100 && top.rank > rank)) return;
      top = { t: now, rank };
    }
    last[ev] = now; const [set, e] = source(setFor(ev), ev); emit(set, e, busOf(ev), delay / 1000, onMove ? 500 : 1500);   // a move's sound is useless when late; the start or a result is not
  }
  // Something happened. True if it could be heard
  function playSound(ev) { if (!EVENTS[ev] || !audible(ev)) return false; play(ev); return true; }
  // The app's opening. The sound rises and then strikes, and the strike belongs to the knight's landing (.434 s): at() says how far the
  // knight is, in seconds, and the sound joins in there. Too late (after LAST) it stays silent. Resolves to true if it is heard; an iPhone
  // allows it only after a touch
  const LAST = .75;
  function playOpening(at, patience = 400) {
    if (!audible('open') || !open()) return Promise.resolve(false);
    return new Promise(ok => {
      const t = performance.now(), f = file(fileURL('', 'open')), no = () => ok(false);
      const go = () => { const from = Math.max(0, at()), now = performance.now() - t < patience && from < LAST; if (now) voice(f.b, bus[busOf('open')], 0, 1, from); ok(now); };
      const run = () => { if (ctx.state === 'running') go(); else ctx.resume().then(go, no); };
      if (f.b) run(); else f.p.then(run, no); setTimeout(no, patience + 20);
    });
  }
  // Resolves to true once sound may be played. Called inside a touch it asks for just that; elsewhere it finds out (an iPhone says no).
  // Also true when there is nothing to be heard anyway: sounds switched off, or a browser without sound
  playOpening.allowed = (ms = 400) => !audible('open') || !open() || ctx.state === 'running' ? Promise.resolve(true)
    : Promise.race([ctx.resume().then(() => ctx.state === 'running', () => false), new Promise(r => setTimeout(() => r(ctx.state === 'running'), ms))]);
  let fetched = !(window.appOpening && audible('open')); playOpening.ready = () => fetched;   // here, or not coming
  if (!fetched) { const yes = () => { fetched = true; }; file(fileURL('', 'open')).p.then(yes, yes); }
  // A chess.js move makes one sound: the most important thing about it.
  // about: { mine: false for the opponent's move, premove: it was one, as: 'correct', 'wrong' or 'solved' in learning, 'brilliant' in Game Review }
  function playMoveSound(move, about = {}) {
    if (!move || window.fastMoves) return;
    if (about.as && ONMOVE.has(about.as) && audible(about.as)) return play(about.as, true);   // with learning sounds off the move is still heard
    const san = move.san || '', ev = san.includes('#') ? 'checkmate' : san.includes('+') ? 'check' : move.promotion || san.includes('=') ? 'promote'
      : /^O-O/.test(san) ? 'castle' : move.captured || san.includes('x') ? 'capture' : about.premove ? 'premove' : about.mine === false ? 'opponent' : 'move';
    if (audible(ev)) play(ev, true);
  }
  // The end of a game: 'win', 'loss' or 'draw' for a player, nothing for someone who watches. The last move, or the clock, is heard first
  function playResult(outcome, reason) {
    const time = /^time/.test(reason || ''); if (time) playSound('timeout');
    setTimeout(() => playSound(EVENTS[outcome] ? outcome : 'end'), reason === 'checkmate' ? 650 : time ? 550 : 250);
  }

  // Have the member's sounds ready before they are needed, a little at a time while the page is idle
  let warming = 0; const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 3000 }) : f => setTimeout(f, 80);
  function warm() {
    const my = ++warming; if (!soundOn()) return;
    idle(open);   // made ready, still switched off: making it after the first press could hold up that very move
    const list = []; for (const ev of SOUND_EVENTS) { const s = soundMuted(ev) || ev === 'open' ? null : source(setFor(ev), ev); if (s) for (let i = 0; i < (SOUND_SETS[s[0]].kind === 'pack' && EVENTS[s[1]].takes || 1); i++) list.push([...s, i]); }
    const next = () => {
      const x = my === warming && list.shift(); if (!x) return; const S = SOUND_SETS[x[0]];
      if (S.kind === 'file') file(fileURL(x[0], x[1])); else if (S.kind === 'pack') ctx ? packBuffer(S.pack, x[1], x[2]) : PACK.render(S.pack, x[1], x[2]); else if (ctx) { roomOut(ctx, bus.board); roomOut(ctx, bus.note); }
      idle(next);
    };
    idle(next);
  }
  warm();

  // The settings open on any page, over a game too: soundpanel.js is fetched the first time
  let panel = null; const mine = document.currentScript && document.currentScript.src;
  function soundPanel() {
    if (window.SoundPanel) return Promise.resolve(window.SoundPanel);
    return panel = panel || new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('soundpanel.js?v=3', mine || location.href).href; s.onload = () => ok(window.SoundPanel); s.onerror = () => { panel = null; no(); }; document.head.append(s); });
  }
  const openSoundSettings = () => soundPanel().then(p => p.open(), () => { location.href = 'sounds'; });

  Object.assign(window, { SOUND_SETS, defaultSet, SOUND_EVENTS, playSound, playOpening, playMoveSound, playResult, soundOn, setSound, previewSound, previewPack, stopPreview, getSoundPick, soundPack, setSoundPack, setSoundFor,
    soundVolume, setSoundVolume, soundMuted, setSoundMuted, soundState, restoreSounds, soundSource: source, soundPanel, openSoundSettings });
})();
