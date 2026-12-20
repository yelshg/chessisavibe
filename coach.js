// Chess Is A Vibe: the club's characters. They play against you on "Play the computer" (each at its own
// strength and style) and three of them coach you through Game Review. All characters and lines are the
// club's own. Window globals, like board.js: CHARACTERS, COACH_IDS, charAvatar, getCoach/setCoach,
// coachSay, coachIntro, botSay.
(function () {
  // level: the Stockfish strength (1–8) on Play the computer. style: how the bot picks among good moves.
  //   blunder: chance per move of a human-type slip (a plausible but worse move)
  //   spread: how far (centipawns) below the best move it will still happily play
  //   likes: 'captures' | 'checks' | 'quiet' | 'trades' | null, which kinds of moves it prefers
  const CHARACTERS = {
    pip:    { name: 'Pip',    level: 1, elo: 400, color: '#f2a93b', title: 'Brand-new player', blurb: 'Just learned how the knight moves. Very excited about it.', blunder: .30, spread: 400, likes: 'captures' },
    bea:    { name: 'Bea',    level: 2, elo: 700, color: '#e06c9f', title: 'Park regular', blurb: 'Plays every Saturday in the park and loves trading pieces.', blunder: .2, spread: 220, likes: 'trades' },
    rosa:   { name: 'Rosa',   level: 3, elo: 1000, color: '#3f9a8c', title: 'Patient teacher', blurb: 'A kind club coach. Plays fair, explains everything.', blunder: .12, spread: 150, likes: null, coach: true },
    dex:    { name: 'Dex',    level: 4, elo: 1300, color: '#ff7a2f', title: 'Hype attacker', blurb: 'All gas, no brakes. Goes for your king every game.', blunder: .1, spread: 120, likes: 'checks', coach: true },
    mei:    { name: 'Mei',    level: 5, elo: 1650, color: '#5b8def', title: 'Calm strategist', blurb: 'Quiet, solid and patient. Waits for you to slip.', blunder: .06, spread: 60, likes: 'quiet' },
    tariq:  { name: 'Tariq',  level: 6, elo: 1950, color: '#9b6bd6', title: 'Tactics wizard', blurb: 'Loves sharp positions, sacrifices and traps.', blunder: .04, spread: 45, likes: 'captures' },
    viktor: { name: 'Viktor', level: 7, elo: 2250, color: '#7a8594', title: 'Old master', blurb: 'Fifty years of tournaments. Says exactly what he thinks.', blunder: .02, spread: 25, likes: null, coach: true },
    nova:   { name: 'Nova',   level: 8, elo: 2700, color: '#2b2f3a', title: 'The prodigy', blurb: 'Nobody knows where Nova learned. Rarely talks, rarely loses.', blunder: 0, spread: 0, likes: null }
  };
  for (const id in CHARACTERS) CHARACTERS[id].id = id;
  const COACH_IDS = ['rosa', 'dex', 'viktor'];
  // Each strength level (1–8) belongs to one character, so saved games that only kept the level still show who it was
  const charByLevel = lv => Object.values(CHARACTERS).find(c => c.level === +lv) || CHARACTERS.rosa;

  // A round portrait (avatars/<id>.jpg) over the character's colour and initial, which show if the picture can't load
  function charAvatar(id, px) {
    const c = CHARACTERS[id] || CHARACTERS.rosa; px = px || 40;
    const dark = c.color === '#2b2f3a';
    return `<span class="char-av has-img" style="width:${px}px;height:${px}px;font-size:${Math.round(px * .46)}px;background:radial-gradient(circle at 30% 25%, ${shade(c.color, 28)}, ${c.color} 62%, ${shade(c.color, -22)});${dark ? 'box-shadow:inset 0 0 0 2px #8f7bff;' : ''}" aria-hidden="true">${c.name[0]}<img src="avatars/${c.id}.jpg?v=1" alt="" loading="lazy" decoding="async" onerror="this.remove()"></span>`;
  }
  function shade(hex, pct) {
    const n = parseInt(hex.slice(1), 16), f = pct / 100;
    const ch = s => { const v = (n >> s) & 255; return Math.round(f > 0 ? v + (255 - v) * f : v * (1 + f)); };
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
  }

  const getCoach = () => { const c = localStorage.getItem('coach'); return c === 'off' ? 'off' : COACH_IDS.includes(c) ? c : 'rosa'; };
  const setCoach = c => localStorage.setItem('coach', c);

  // ---------- Words ----------
  const PIECE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  // Same lines each time a move is shown (the pick depends on the move, not on chance)
  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] != null ? v[k] : '');
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // Lines per coach. Words in {braces} are filled in: {move} the move played, {best} Stockfish's move,
  // {piece} a piece name, {reply} the opponent's best answer, {n} a number, {you}/{You}/{your} the player
  // (written so they read right for "you" and for a name: "Black's queen", "Black played").
  const L = {
    rosa: {
      best: ['{move} — exactly what I would have played. Lovely.', 'Perfect. {move} is the engine\'s first choice too.', 'Yes! {move} is the best move here. Well spotted.', 'That\'s the one. {move} keeps everything under control.'],
      excellent: ['{move} is a very strong move. Nicely done.', 'Good thinking. {move} is nearly as good as the best move.', '{move} works well. You can feel good about that one.'],
      good: ['{move} is fine. {best} was a little more precise.', 'A solid move. If you want to polish it, {best} was slightly better.', 'Not bad at all. {best} would have squeezed out a bit more.'],
      inaccuracy: ['{move} is a small slip. {best} was more accurate.', 'Hmm, {move} gives away a little. Try to look for {best} in spots like this.', '{move} isn\'t terrible, but {best} kept more of the advantage.'],
      mistake: ['Careful — {move} is a mistake. {best} was the move.', '{move} lets things slip. Take a breath before moves like this; {best} held on.', 'Oh dear, {move} costs quite a bit. {best} was much better.'],
      blunder: ['Ouch. {move} is a blunder. {best} was needed here.', 'Let\'s learn from this one: {move} is a big mistake. {best} was the move.', 'That\'s a costly slip. {move} throws a lot away; {best} was much safer.'],
      miss: ['So close! There was something better: {best}.', '{move} is okay, but {you} missed a chance with {best}.'],
      forced: ['Only one legal move here, so nothing to think about.', 'Forced. No choice in this position.'],
      hung: [' The problem: after {reply}, {your} {piece} is lost.', ' It leaves {your} {piece} hanging to {reply}.'],
      badTrade: [' After {reply} and the recapture, {you} have given up a {piece} for a {for}. That\'s not a good trade.'],
      mateMiss: [' There was checkmate in {n}, starting with {best}! Always look at checks first.', ' {best} would have started a forced mate in {n}. Checks, captures, threats — in that order.'],
      mate1Miss: [' {best} was checkmate right away!', ' Look again — {best} was mate in one.'],
      allowsMate: [' Now there\'s a forced mate against {you}. Always ask what the opponent threatens.', ' This allows a forced checkmate. Before moving, check what your opponent can do next.'],
      punish: [' The move before was an error, and {best} would have punished it.'],
      bestTakes: [' {best} would have won the {piece}.', ' {best} picks up the {piece}.'],
      bestCheck: [' {best} — with check — was stronger.'],
      castle: [' Castling early keeps the king safe. Great habit.', ' King tucked away safely. Good.'],
      earlyQueen: [' Be careful bringing the queen out this early — it can get chased around.'],
      develop: [' Getting the pieces out early is exactly right.'],
      kingWalk: [' Moving the king this early can be risky. Castling is usually safer.'],
      checkmate: [' And that\'s checkmate! Well played.'],
      gotMated: ['{name} finishes it with {move}, checkmate. That one stings, but every lost game teaches something.'],
      winning: [' {You} are winning now — trade pieces and keep it simple.'],
      losing: [' Things are tough, but keep fighting. Look for tricks.'],
      startSelf: ['Hi! I\'m Rosa. Let\'s go through your game together, one move at a time.', 'Hello again! Let\'s see what we can learn from this game.'],
      sumGood: ['Lovely game: {acc}% accuracy is really solid.', 'You played well — {acc}% accuracy.'],
      sumOk: ['{acc}% accuracy. Some good ideas, and a few moments to look at.'],
      sumBad: ['{acc}% accuracy. Don\'t worry, everyone has games like this — let\'s find the turning points.'],
      tipBlunders: ['Before every move, ask: "What can my opponent take or threaten next?" That alone will save a lot of points.'],
      tipMisses: ['You missed a few chances. When your opponent errs, slow down and look for checks and captures.'],
      tipClean: ['No blunders at all — that\'s a big deal. Keep it up!'],
      endWin: ['Congratulations on the win!'], endLoss: ['Not this time, but there\'s plenty to learn here.'], endDraw: ['A hard-fought draw.'],
      oppGood: ['{name} answered with {move}, a good move. Your turn to think carefully.', '{move} from {name} — solid.', '{name} played {move}. Nothing wrong with that.'],
      oppBad: ['{name} slipped with {move}! The way to punish it was {reply}.', '{move} is an error by {name}. Did you spot {reply}?', 'Here\'s your chance: {move} was a mistake, and {reply} takes advantage.'],
      oppBadNoReply: ['{name} slipped with {move}. Look for a way to take advantage.'],
      oppMeh: ['{name} played {move}. Not the most accurate, but there\'s nothing big to punish yet.', '{move} from {name} is a little loose. Keep an eye out for chances.'],
      opening: ['This is the {opening}. {idea}', 'We\'re in the {opening} now. {idea}', 'That\'s the {opening}. {idea}'],
      book: ['{move} is a standard move in the {opening}. Good to know your theory!', 'Still following known {opening} theory. {move} is a main move here.'],
      great: ['{move}! The only good move here, and you found it.', 'Great find! {move} was the one move that holds everything together.'],
      oppGreat: ['{name} found the only good move, {move}. Impressive.', 'Careful, {name} is sharp: {move} was the only move, and they found it.'],
      leftBook: ['That takes us out of known opening theory. ', 'Now we\'re past the opening book. '],
      bookRisky: ['The engine isn\'t a big fan, though: {best} is more solid.', 'It\'s known, but risky: {best} is the safer choice.'],
      ignored: [' The {thing} was under attack, and this move leaves it there.', ' The {thing} needed help: it was attacked and nothing was protecting it.'],
      looseMade: [' It leaves the {thing} without protection.', ' Watch the {thing}: after this it\'s attacked and not defended.'],
      dblMade: [' It also doubles {your} pawns on the {file}-file, and doubled pawns are harder to defend.'],
      isoMade: [' It also leaves the pawn on {sq} isolated: no neighbouring pawn can ever protect it.'],
      dblAllowed: [' After the trade that follows, {your} pawns end up doubled on the {file}-file.'],
      isoAllowed: [' After the trade that follows, the pawn on {sq} is left isolated.'],
      bestRook: [' {best} would have brought the rook to the {file}-file, where it has room to work.'],
      bestPressure: [' {best} puts pressure on the {thing}.', ' With {best}, the {thing} comes under real pressure.'],
      passedMade: [' And now {you} have a passed pawn on {sq}. Nothing can stop it but pieces!']
    },
    dex: {
      best: ['{move}!! LET\'S GO! That\'s the top engine move!', 'Boom. {move}. Absolute cinema.', '{move}? Chef\'s kiss. Best move, no notes.', 'Ice cold. {move} is THE move.'],
      excellent: ['{move} — big brain energy. Love it.', 'Yesss, {move} is strong. Keep that pressure on!', '{move} slaps. Nearly perfect.'],
      good: ['{move} works! {best} was a tiny bit spicier though.', 'Solid. But {best} was the real heater.', 'Fine move. {best} had a bit more juice.'],
      inaccuracy: ['Eh, {move} is a little sleepy. {best} was the vibe.', '{move}? Slight wobble. {best} kept the momentum.', 'Not your cleanest — {best} was the move.'],
      mistake: ['Ooof, {move}. That\'s a mistake, fam. {best} was it.', 'Hold up — {move} leaks a lot. {best} was right there!', '{move}... we don\'t talk about {move}. {best} was way better.'],
      blunder: ['NOOO. {move} is a blunder! {best} was the play!', 'Bro. {move}?! That one hurts. {best} saves the day.', 'Big oof. {move} throws it. {best} was the move.'],
      miss: ['Wait wait wait — {best} was RIGHT THERE!', 'You had a shot with {best} and walked past it!'],
      forced: ['Only one move. Easy.', 'Forced. Nothing to see here.'],
      hung: [' {reply} just eats {your} {piece}. Yikes.', ' After {reply}, {your} {piece} is just free. Nooo.'],
      badTrade: [' After {reply}, that\'s a {piece} for a {for}. Bad deal!'],
      mateMiss: [' There was MATE IN {n} starting with {best}! Go for the king!', ' {best} = forced mate in {n}. Always look for checks!'],
      mate1Miss: [' {best} was MATE IN ONE. Hunt that king!', ' {best} ends the game on the spot!'],
      allowsMate: [' Uh oh — now there\'s a forced mate against {you}. Watch your king!', ' That opens the door to checkmate. Defense matters too!'],
      punish: [' They slipped up just before — {best} punishes it!'],
      bestTakes: [' {best} grabs the {piece}. Free stuff!', ' {best} wins the {piece}!'],
      bestCheck: [' {best} with check was the aggressive play.'],
      castle: [' King safe, now attack!', ' Castled. Now let\'s cook.'],
      earlyQueen: [' Queen out early is fun, but she\'ll get chased. Careful!'],
      develop: [' Pieces out, let\'s get this party started.'],
      kingWalk: [' King on a walk already? Risky business.'],
      checkmate: [' CHECKMATE! GG!'],
      gotMated: ['{move} — and that\'s mate. Brutal! Run it back and we\'ll get \'em next time.'],
      winning: [' {You} are crushing — keep it clean and close it out!'],
      losing: [' Down bad, but games flip all the time. Find a trick!'],
      startSelf: ['Yo! Dex here. Let\'s break down this game!', 'Alright, let\'s see the highlights!'],
      sumGood: ['{acc}% accuracy?! You were cooking!', 'Heater game — {acc}% accuracy!'],
      sumOk: ['{acc}% accuracy. Some bangers, some oofs. Let\'s look.'],
      sumBad: ['{acc}% accuracy. Rough one, but every loss is a lesson. Let\'s go!'],
      tipBlunders: ['Quick tip: before you move, scan what they can take. Blunder check, every move!'],
      tipMisses: ['You left some free stuff on the board. When they slip, pounce!'],
      tipClean: ['Zero blunders. Clean as it gets!'],
      endWin: ['W! Nice dub.'], endLoss: ['L for now. Run it back!'], endDraw: ['Draw. Respect.'],
      oppGood: ['{name} hits back with {move}. Respect.', '{move} from {name} — decent. Your move!', '{name} plays {move}. Solid stuff.'],
      oppBad: ['{name} fumbled with {move}! {reply} was the punish!', 'WAIT. {move} is a gift — {reply} cashes in!', '{move}?! Free chance for you: {reply}!'],
      oppBadNoReply: ['{name} fumbled with {move}! Time to pounce.'],
      oppMeh: ['{move} from {name}? Kinda sloppy. Stay sharp!', '{name} plays {move}. Loose, but no free stuff yet.'],
      opening: ['{opening}! {idea}', 'Ooh, the {opening}. {idea}'],
      book: ['{move}, straight out of the {opening} playbook.', 'Textbook {opening} stuff. {move}, nice.'],
      great: ['{move}!! Only move and you NAILED it!', 'Clutch! {move} was the only way, and you saw it!'],
      oppGreat: ['{name} found {move}, the only move. Respect!', 'Ooh, {move} was the only move and {name} found it!'],
      leftBook: ['Out of book, freestyle time! ', 'No more theory, now it\'s real chess! '],
      bookRisky: ['Spicy! The engine likes {best} more, but hey.', 'Risky line! {best} is the engine\'s pick.'],
      ignored: [' The {thing} was under fire and you left it hanging out there!', ' Yo, the {thing} was being attacked. It needed backup!'],
      looseMade: [' Now the {thing} is just chilling with zero protection.', ' The {thing} has no bodyguard now. Risky!'],
      dblMade: [' Plus doubled pawns on the {file}-file. Not a great look.'],
      isoMade: [' And the pawn on {sq} is isolated now, all alone out there.'],
      dblAllowed: [' After the trade, doubled pawns on the {file}-file. Meh.'],
      isoAllowed: [' After the trade, the pawn on {sq} ends up all alone.'],
      bestRook: [' {best} gets the rook rolling on the {file}-file!'],
      bestPressure: [' {best} piles on the {thing}!', ' {best} turns up the heat on the {thing}!'],
      passedMade: [' Passed pawn on {sq}! Let it run!']
    },
    viktor: {
      best: ['{move}. Correct.', '{move}. The best move. Good.', 'Yes. {move}. As it should be.', '{move}. No complaints.'],
      excellent: ['{move}. Strong.', '{move} is a good move. Almost the best.', 'Acceptable. {move} is strong.'],
      good: ['{move}. Playable. {best} was more exact.', '{move} is fine. A master plays {best}.', 'Not bad. {best} was cleaner.'],
      inaccuracy: ['{move}? Imprecise. {best}.', '{move} is a small inaccuracy. {best} was the move.', 'Careless. {best} was better.'],
      mistake: ['{move}? A mistake. {best} was obvious.', 'No. {move} is wrong. {best}.', '{move} spoils the position. {best} was needed.'],
      blunder: ['{move}?? A blunder. {best}.', '{move}. Terrible. {best} was necessary.', '{move} throws the game away. {best} was the move.'],
      miss: ['{best} was winning. You did not see it.', 'A missed chance. {best}.'],
      forced: ['Forced.', 'Only move.'],
      hung: [' {reply} wins {your} {piece}.', ' After {reply}, the {piece} is gone.'],
      badTrade: [' After {reply}, a {piece} for a {for}. A bad trade.'],
      mateMiss: [' Mate in {n} with {best}. Calculate.', ' {best} mates in {n}. You must see this.'],
      mate1Miss: [' {best} is mate. In one move.', ' Mate in one with {best}. Look at the board.'],
      allowsMate: [' Now it is forced mate. Look at your king.', ' This allows mate.'],
      punish: [' The previous move was an error. {best} punishes it.'],
      bestTakes: [' {best} simply wins the {piece}.'],
      bestCheck: [' {best}, check, was stronger.'],
      castle: [' Castling. Good.', ' The king is safe.'],
      earlyQueen: [' The queen out so early. Amateur.'],
      develop: [' Develop the pieces. Yes.'],
      kingWalk: [' The king does not walk in the opening.'],
      checkmate: [' Checkmate.'],
      gotMated: ['{move}. Mate. Study the moves before it; the loss happened there.'],
      winning: [' Winning. Now technique.'],
      losing: [' Lost position. Resist.'],
      startSelf: ['Viktor. We look at your game.', 'Sit. Let us see.'],
      sumGood: ['{acc}% accuracy. Respectable.'],
      sumOk: ['{acc}% accuracy. Too many errors.'],
      sumBad: ['{acc}% accuracy. We have work to do.'],
      tipBlunders: ['You leave pieces undefended. Before each move: what does the opponent take?'],
      tipMisses: ['When the opponent errs, you must punish. Look for forcing moves.'],
      tipClean: ['No blunders. Good discipline.'],
      endWin: ['A win.'], endLoss: ['A loss. Study it.'], endDraw: ['A draw.'],
      oppGood: ['{name}: {move}. Reasonable.', '{move}. Your opponent knows something.', '{name} plays {move}. Fine.'],
      oppBad: ['{move}? An error. {reply} punishes it.', '{name} errs with {move}. {reply} was the answer.'],
      oppBadNoReply: ['{move}? An error by {name}.'],
      oppMeh: ['{move}. Imprecise from {name}.', '{name} plays {move}. Not best, but not punishable.'],
      opening: ['The {opening}. {idea}', '{opening}. {idea}'],
      book: ['{move}. Theory.', 'Book move. Still the {opening}.'],
      great: ['{move}! The only move. Well found.', 'Only move. {move}. Good.'],
      oppGreat: ['{move}. The only move, and {name} found it.', '{name} finds {move}. Accurate.'],
      leftBook: ['Out of book. ', 'Theory ends here. '],
      bookRisky: ['Dubious, though. {best} is better.', 'Known, but unsound. {best}.'],
      ignored: [' The {thing} was attacked. You ignored it.', ' The {thing} needed defending.'],
      looseMade: [' The {thing} is now undefended.'],
      dblMade: [' Doubled pawns on the {file}-file. A permanent weakness.'],
      isoMade: [' The pawn on {sq} is isolated. A target for the rest of the game.'],
      dblAllowed: [' After the exchange, doubled pawns on the {file}-file.'],
      isoAllowed: [' After the exchange, an isolated pawn on {sq}.'],
      bestRook: [' {best}. The rook belongs on the {file}-file.'],
      bestPressure: [' {best} attacks the {thing}.'],
      passedMade: [' A passed pawn on {sq}. Good.']
    }
  };

  // What a coach says about one move. ctx:
  //   kind (best…blunder, miss), forced, mine (the viewer played it), name ("White"/"Black"/a username),
  //   move, best (SAN), reply (opponent's best answer, SAN), hungPiece, bestCaptures, bestChecks,
  //   mateIn (missed mate), allowsMate, punish, castled, earlyQueen, develop, kingWalk, checkmate,
  //   afterCp (mover's view, centipawns), seed
  function coachSay(coachId, ctx) {
    const T = L[coachId] || L.rosa, s = ctx.seed || 0;
    const v = { move: '<b>' + ctx.move + '</b>', best: ctx.best ? '<b>' + ctx.best + '</b>' : 'another move', reply: '<b>' + (ctx.reply || '') + '</b>',
      you: 'you', You: 'You', your: 'your', name: ctx.name, n: ctx.mateIn || ctx.allowsMate || '' };
    const bad = ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(ctx.kind);
    if (ctx.checkmate) return ctx.mine ? cap(fill(pick(T.best, s), v) + fill(pick(T.checkmate, s), v)) : cap(fill(pick(T.gotMated, s), v));
    if (ctx.forced) return fill(pick(T.forced, s), v);
    // Still in a known opening: name it and explain the idea (a known-but-risky line also gets the engine's view)
    if (ctx.opening) {
      v.opening = '<b>' + ctx.opening.name + '</b>'; v.idea = ctx.opening.idea;
      const intro = fill(pick(ctx.opening.isNew ? T.opening : T.book, s), v);
      return cap(['mistake', 'blunder', 'miss'].includes(ctx.kind) && ctx.best ? intro + ' ' + fill(pick(T.bookRisky, s), v) : intro);
    }
    // First move after the known opening: say so, then the usual comment
    const lead = ctx.leftBook ? pick(T.leftBook, s) : '';
    // The opponent's moves: a short note, or a nudge to punish their mistake
    if (!ctx.mine) return lead + cap(fill(pick(ctx.kind === 'great' ? T.oppGreat : ctx.kind === 'inaccuracy' ? T.oppMeh : !bad ? T.oppGood : ctx.reply ? T.oppBad : T.oppBadNoReply, s), v));
    let out = fill(pick(T[ctx.kind] || T.good, s), v);
    if (ctx.mateIn === 1) out += fill(pick(T.mate1Miss, s), v);
    else if (ctx.mateIn) out += fill(pick(T.mateMiss, s), v);
    else if (ctx.allowsMate) out += fill(pick(T.allowsMate, s), v);
    else if (ctx.punish) out += fill(pick(T.punish, s), v);
    else if (bad && badWhy()) out += badWhy();
    else if (!bad && ctx.themes && ctx.themes.passedMade) out += fill(pick(T.passedMade, s), { ...v, sq: ctx.themes.passedMade });
    else if (!bad && ctx.castled) out += pick(T.castle, s);
    else if (ctx.earlyQueen) out += pick(T.earlyQueen, s);
    else if (ctx.kingWalk) out += pick(T.kingWalk, s);
    else if (!bad && ctx.develop) out += pick(T.develop, s);
    else if (!bad && ctx.afterCp >= 500 && s % 3 === 0) out += fill(pick(T.winning, s), v);
    else if (ctx.afterCp <= -500 && s % 3 === 0) out += fill(pick(T.losing, s), v);
    return lead + cap(out.trim());

    // For a bad move: what went wrong (one thing), then what Stockfish's move does (one thing)
    function badWhy() {
      const t = ctx.themes || {};
      let why = '';
      if (ctx.hungPiece && ctx.hungFor) why = fill(pick(T.badTrade, s), { ...v, piece: PIECE[ctx.hungPiece], for: PIECE[ctx.hungFor] });
      else if (ctx.hungPiece) why = fill(pick(T.hung, s), { ...v, piece: PIECE[ctx.hungPiece] });
      else if (t.ignored) why = fill(pick(T.ignored, s), { ...v, thing: t.ignored });
      else if (t.looseMade) why = fill(pick(T.looseMade, s), { ...v, thing: t.looseMade });
      else if (t.dblMade) why = fill(pick(T.dblMade, s), { ...v, file: t.dblMade });
      else if (t.isoMade) why = fill(pick(T.isoMade, s), { ...v, sq: t.isoMade });
      else if (t.dblAllowed) why = fill(pick(T.dblAllowed, s), { ...v, file: t.dblAllowed });
      else if (t.isoAllowed) why = fill(pick(T.isoAllowed, s), { ...v, sq: t.isoAllowed });
      let idea = '';
      if (ctx.bestCaptures && VALUE[ctx.bestCaptures] >= 3) idea = fill(pick(T.bestTakes, s), { ...v, piece: PIECE[ctx.bestCaptures] });
      else if (ctx.bestChecks && !why) idea = fill(pick(T.bestCheck, s), v);
      else if (t.bestRook) idea = fill(pick(T.bestRook, s), { ...v, file: t.bestRook });
      else if (t.bestPressure) idea = fill(pick(T.bestPressure, s), { ...v, thing: t.bestPressure });
      // A missing piece already explains it; don't stack a second reason on top
      // A lost piece already explains it, so only add the better move's idea when that idea wins material
      return why + (ctx.hungPiece && !ctx.bestCaptures ? '' : idea);
    }
  }

  // The coach's opening words on the summary: accuracy, the main lesson, the result.
  //   acc (the viewer's, or null), blunders, misses, outcome ('win' | 'loss' | 'draw' | null)
  function coachIntro(coachId, o) {
    const T = L[coachId] || L.rosa, s = Math.round((o.acc || 0) * 10);
    let out = pick(T.startSelf, s) + ' ';
    if (o.acc != null) out += fill(pick(o.acc >= 85 ? T.sumGood : o.acc >= 65 ? T.sumOk : T.sumBad, s), { acc: o.acc.toFixed(1) }) + ' ';
    out += pick(o.blunders >= 2 ? T.tipBlunders : o.misses >= 2 ? T.tipMisses : o.blunders === 0 ? T.tipClean : T.tipBlunders, s);
    if (o.outcome) out += ' ' + pick(o.outcome === 'win' ? T.endWin : o.outcome === 'loss' ? T.endLoss : T.endDraw, s);
    return out;
  }

  // ---------- Voices: the browser's own speech (free, runs on the device, nothing is sent anywhere) ----------
  // Each character gets a voice type, pitch and speed. The voices themselves come with the device, so they
  // sound a bit different on Windows, Mac, iPhone and Android.
  // Small pitch changes only: big ones make any voice sound synthetic. Speed carries most of the personality.
  // prefer: voice names that suit the character when the device has them (Edge's natural voices, Apple's voices)
  const VOICE = {
    pip:    { type: 'f', pitch: 1.2,  rate: 1.1,  prefer: ['ana', 'maisie', 'ivy', 'samantha'] },
    bea:    { type: 'f', pitch: 1.08, rate: 1.04, prefer: ['emma', 'libby', 'karen'] },
    rosa:   { type: 'f', pitch: 1,    rate: .96,  prefer: ['jenny', 'samantha', 'sonia', 'google us english'] },
    dex:    { type: 'm', pitch: 1.05, rate: 1.12, prefer: ['andrew', 'guy', 'aaron'] },
    mei:    { type: 'f', pitch: .97,  rate: .93,  prefer: ['michelle', 'moira', 'natasha', 'tessa'] },
    tariq:  { type: 'm', pitch: 1,    rate: 1.04, prefer: ['christopher', 'ryan', 'rishi', 'daniel'] },
    viktor: { type: 'm', pitch: .88,  rate: .9,   prefer: ['roger', 'thomas', 'arthur', 'fred', 'george'] },
    nova:   { type: 'f', pitch: 1.02, rate: 1,    prefer: ['ava', 'aria', 'serena', 'emily'] }
  };
  const FEMALE = /female|zira|aria|jenny|samantha|victoria|karen|moira|tessa|susan|hazel|libby|sonia|serena|fiona|\bava\b|allison|emma|michelle|natasha|clara|catherine|joanna|salli|kendra|kimberly|ivy|\bana\b|maisie|emily|molly|leah|neerja|google us english/i;
  const MALE = /\bmale|david|guy|mark|daniel|alex\b|fred|tom\b|thomas|george|ryan|christopher|eric|rishi|prabhat|aaron|arthur|oliver|james|william|brian|matthew|justin|joey|liam|andrew|roger|steffan|connor|mitchell/i;
  // Voices that sound like people: Edge "Online (Natural)", Chrome's Google voices, Apple "Enhanced"/"Premium"
  const NATURAL = /natural|neural|online|enhanced|premium|siri/i;
  const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  let voices = [];
  const loadVoices = () => { voices = canSpeak ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []; };
  if (canSpeak) { loadVoices(); speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', loadVoices); }
  function voiceFor(id) {
    if (!voices.length) loadVoices();
    if (!voices.length) return null;
    const V = VOICE[id] || VOICE.rosa, want = V.type;
    // Position in the character's list of favourite voices (-1: not a favourite)
    const pref = v => V.prefer.findIndex(w => new RegExp('\\b' + w + '\\b', 'i').test(v.name));
    const gender = v => /female/i.test(v.name) ? 'f' : FEMALE.test(v.name) ? 'f' : MALE.test(v.name) ? 'm' : null;
    // Quality first (a natural voice of the wrong kind is never picked over one of the right kind, though),
    // then the character's favourite voices, then American/British English
    const score = v => {
      const g = gender(v);
      return (g === want ? 40 : g ? -60 : 0)
        + (NATURAL.test(v.name) ? 30 : /google/i.test(v.name) ? 22 : 0)
        + (pref(v) >= 0 ? 14 - pref(v) : 0)
        + (/^en[-_](US|GB)/i.test(v.lang) ? 2 : 0);
    };
    const sorted = voices.slice().sort((a, b) => score(b) - score(a));
    // Characters of the same kind shouldn't all share one voice: spread them over the best matches
    // (a character's favourite voice still wins when the device has it)
    if (pref(sorted[0]) >= 0) return sorted[0];
    const good = sorted.filter(v => score(v) >= score(sorted[0]) - 3);
    const n = Object.keys(VOICE).filter(k => VOICE[k].type === want).indexOf(id);
    return good[Math.max(0, n) % good.length] || sorted[0];
  }
  const voiceOn = () => canSpeak && localStorage.getItem('coachVoice') === 'on';
  const setVoiceOn = on => { localStorage.setItem('coachVoice', on ? 'on' : 'off'); if (!on) stopSpeaking(); };
  const stopSpeaking = () => { if (canSpeak) speechSynthesis.cancel(); };
  // Say a line out loud as the character (cuts off whatever was being said). force: speak even when voice is off.
  function speak(id, text, force) {
    if (!canSpeak || (!voiceOn() && !force) || !text) return;
    const plain = String(text).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&[a-z#0-9]+;/gi, ' ')
      // Read chess moves the way people say them: "Nf6" → "knight f6", "exd5" → "e takes d5"
      .replace(/\bO-O-O\b/g, 'castles long').replace(/\bO-O\b/g, 'castles')
      .replace(/\b([KQRBN])([a-h]?[1-8]?)(x?)([a-h][1-8])(=([QRBN]))?([+#]?)/g, (m, p, from, x, to, _, promo, chk) =>
        `${PIECE[p.toLowerCase()]} ${from ? from + ' ' : ''}${x ? 'takes ' : ''}${to}${promo ? ' promotes to ' + PIECE[promo.toLowerCase()] : ''}${chk === '#' ? ', checkmate' : chk ? ', check' : ''}`)
      .replace(/\b([a-h])x([a-h][1-8])(=([QRBN]))?([+#]?)/g, (m, f, to, _, promo, chk) =>
        `${f} takes ${to}${promo ? ' promotes to ' + PIECE[promo.toLowerCase()] : ''}${chk === '#' ? ', checkmate' : chk ? ', check' : ''}`)
      .replace(/\b([a-h][1-8])(=([QRBN]))?([+#])/g, (m, to, _, promo, chk) => `${to}${promo ? ' promotes to ' + PIECE[promo.toLowerCase()] : ''}${chk === '#' ? ', checkmate' : ', check'}`)
      .replace(/\?\?|\?!|!\?/g, '').replace(/—/g, ', ').replace(/\s+/g, ' ').replace(/\s*,(\s*,)+/g, ',').replace(/\s+([,.!?])/g, '$1').replace(/\b(checkmate|check)\b[,.]?\s+\1\b/gi, '$1').trim();
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(plain), V = VOICE[id] || VOICE.rosa, v = voiceFor(id);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
    // Natural voices sound worse when their pitch is pushed, so they get only a hint of it
    const natural = v && (NATURAL.test(v.name) || /google/i.test(v.name));
    u.pitch = natural ? 1 + (V.pitch - 1) * .35 : V.pitch; u.rate = V.rate;
    speechSynthesis.speak(u);
  }

  const coachHello = id => pick((L[id] || L.rosa).startSelf, 0) + ' Step through the moves with the arrows below, and I\'ll tell you what I think of each one.';

  // ---------- Bots talking during a game ----------
  const B = {
    pip:    { hello: ['Hi!! I just learned chess! Let\'s play!', 'Ooh, a game! I love the horsey piece.'], yourBlunder: ['Wait, can I take that? I\'m taking it!', 'Free piece? Yay!'], myBlunder: ['Oops! I didn\'t see that.', 'Uh oh. Was that bad?'], goodMove: ['Whoa, how did you see that?', 'That was cool!'], check: ['Check! I think? Yes, check!'], win: ['I WON?! I actually won!'], lose: ['Good game! Can we play again?'], draw: ['A draw! Is that good?'] },
    bea:    { hello: ['Lovely day for chess. Let\'s have a nice game.', 'Hello, dear. Shall we?'], yourBlunder: ['Oh, thank you for that piece!', 'I\'ll just tidy that up for you.'], myBlunder: ['Oh my, I left that hanging, didn\'t I?', 'My eyes aren\'t what they used to be.'], goodMove: ['Ooh, very nice.', 'You\'ve been practising!'], check: ['Check, dear.'], win: ['Good game! Better luck next time.'], lose: ['Well played! You got me.'], draw: ['A draw. How civilised.'] },
    rosa:   { hello: ['Hi! Let\'s have a good game. I\'ll go easy… mostly.', 'Ready when you are. Have fun!'], yourBlunder: ['Hmm, careful there — that one costs you.', 'Check what you leave undefended!'], myBlunder: ['Oh, good catch!', 'Well spotted, you got me there.'], goodMove: ['Nice move!', 'That\'s a strong idea.'], check: ['Check!'], win: ['Good game! Want to review it together?'], lose: ['Well played! You earned that.'], draw: ['A draw — well fought.'] },
    dex:    { hello: ['Let\'s gooo! I\'m coming for your king!', 'Buckle up. Full attack mode.'], yourBlunder: ['FREE REAL ESTATE!', 'Thanks for the gift!'], myBlunder: ['Nooo, I got too excited!', 'Okay okay, that was a bit much.'], goodMove: ['Okay, I see you!', 'Sheesh, nice move.'], check: ['Check! Run, king, run!', 'Check! The pressure is ON.'], win: ['GG! Rematch?'], lose: ['You cooked me. GG!'], draw: ['Draw? I\'ll take it. This time.'] },
    mei:    { hello: ['Good luck. Let\'s play a clean game.', 'Take your time.'], yourBlunder: ['That was a mistake.', 'I think that loses something.'], myBlunder: ['Hm. My error.', 'I misjudged that.'], goodMove: ['Precise.', 'Good move.'], check: ['Check.'], win: ['Good game.'], lose: ['Well played. Thank you.'], draw: ['A fair result.'] },
    tariq:  { hello: ['Let\'s make this sharp. Watch out for traps!', 'I hope you like tactics.'], yourBlunder: ['Gotcha! Did you see the trap?', 'Tactics, my friend.'], myBlunder: ['Ah, my combination doesn\'t work!', 'I sacrificed too much there.'], goodMove: ['Ooh, nice tactic!', 'Very sharp.'], check: ['Check! Now the fun begins.'], win: ['Good game! That was a fun one.'], lose: ['Brilliant play. You out-tricked me.'], draw: ['Perpetual chaos, eh? Draw.'] },
    viktor: { hello: ['We play. Do not waste my time.', 'Sit. Begin.'], yourBlunder: ['A gift. Thank you.', 'You did not calculate.'], myBlunder: ['Hm. Unusual for me.', 'An old man\'s mistake.'], goodMove: ['Not bad.', 'Good. You think.'], check: ['Check.'], win: ['As expected.'], lose: ['Well played. I mean it.'], draw: ['A draw. Acceptable.'] },
    nova:   { hello: ['…', 'Begin.'], yourBlunder: ['Noted.', '…'], myBlunder: ['Interesting.'], goodMove: ['Correct.'], check: ['Check.'], win: ['Game over.'], lose: ['Impressive.'], draw: ['Draw.'] }
  };
  function botSay(id, event, seed) {
    const T = B[id] || B.rosa, list = T[event];
    return list ? pick(list, seed == null ? Math.floor(Math.random() * 97) : seed) : '';
  }

  Object.assign(window, { CHARACTERS, COACH_IDS, charByLevel, charAvatar, getCoach, setCoach, coachSay, coachIntro, coachHello, botSay, speak, stopSpeaking, voiceOn, setVoiceOn, canSpeak, PIECE_VALUE: VALUE });
})();
