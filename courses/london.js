// Chess Is A Vibe: the London System course (White). Lines and explanations are the club's own.
// Each line is written like a PGN: moves, with {an explanation} right after the move it explains.
// Every White move was checked with Stockfish before it went in.
(window.COURSES = window.COURSES || {}).london = {
  id: 'london',
  name: 'London System',
  side: 'w',
  coach: 'rosa',
  blurb: 'One calm setup you can play against almost anything: pawns on d4, e3 and c3, the bishop out to f4, then castle and get going.',
  chapters: [
    {
      name: 'The London setup',
      intro: 'Start here. These lines teach the setup itself: which pieces go where, and in what order.',
      lines: [
        { id: 'setup-main', name: 'The main setup',
          moves: `d4 {We start by taking the centre with the d-pawn.} d5
            Bf4 {This is the London move. The dark-squared bishop comes out BEFORE we play e3, so it doesn't get locked in behind our pawns.} Nf6
            e3 {Now e3 is safe: the bishop is already outside the pawn chain. This pawn also supports d4.} e6
            Nf3 {The knight heads to its best square, covering e5 and protecting the king's side.} Bd6
            Bg3 {Black offers to trade bishops. We step back to g3 and keep our good bishop. If Black takes, our h-pawn recaptures and the h-file opens for our rook.} O-O
            Nbd2 {The other knight goes to d2, not c3. On c3 it would block our c-pawn, and we want to play c3 next.} c5
            c3 {The pawn pyramid is complete: c3, d4, e3. The d4 pawn is rock solid now.} Nc6
            Bd3 {The last piece comes out, aiming at Black's king. Next we castle, and the setup is ready.}` },
        { id: 'setup-c5', name: 'Black hits the centre with ...c5',
          moves: `d4 d5 Bf4 Nf6 e3 c5 {Black attacks our d4 pawn straight away.}
            c3 {We answer by supporting d4 with the c-pawn. Our centre stays solid.} Nc6
            Nd2 {A useful move order: the knight goes to d2 first, so our queen can come to b3 or a4 later if Black's queen attacks b2.} e6
            Ngf3 {Now the other knight comes out to its natural square.} Bd6
            Bg3 {Same idea as before: we keep our bishop and let Black decide whether to trade.} O-O
            Bd3 {The setup is complete. Castling comes next.}` },
        { id: 'setup-b6', name: 'Black fianchettoes with ...b6',
          moves: `d4 Nf6 {Black starts with the knight instead of the d-pawn. Our plan doesn't change.}
            Bf4 e6 e3 b6 {Black wants to put a bishop on b7, aiming at the long diagonal.}
            Nf3 Bb7
            h3 {A handy little move: it gives our bishop a safe square on h2, so Black can never chase it with ...Nh5.} Be7
            Bd3 c5
            c3 {The pyramid again: c3, d4, e3. We hold the centre calmly.} O-O
            Nbd2 {Everything is developed. We'll castle next and think about Ne5 or a quick e4.}` }
      ]
    },
    {
      name: 'When Black plays ...Bd6',
      intro: 'Black\'s most common try is to put a bishop on d6 and challenge ours. Here is what to do about it.',
      lines: [
        { id: 'bd6-ne5', name: 'Keep the bishop, then Ne5',
          moves: `d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6
            Bg3 {We keep our bishop and avoid an early trade.} O-O
            Bd3 {Develop and aim at the king.} b6
            Nbd2 Bb7
            Ne5 {The knight jumps to a strong central square. From e5 it eyes f7 and c6, and it's hard for Black to chase away.}` },
        { id: 'bd6-trade', name: 'Black trades on g3',
          moves: `d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3
            Bxg3 {Black trades bishops.}
            hxg3 {Usually we take back toward the centre, but here hxg3 is great: it opens the h-file for our rook, and that can turn into a real attack.} Nbd7
            Nbd2 c5 c3 Qc7 {Black's queen looks at our g3 pawn.}
            Bd3 {No need to worry about g3: the f2 pawn protects it. The bishop comes out aiming at h7, and with the h-file open, our rook can join the attack later.}` },
        { id: 'bd6-early', name: 'An early ...Bd6',
          moves: `d4 d5 Bf4 e6 e3 Bd6 {Black challenges our bishop before developing the knight.}
            Bg3 {We step back and keep the bishop. Trading on d6 would just help Black's queen come out.} Nf6
            Nd2 {Knight to d2 first, keeping c3 free for the pawn.} O-O
            Ngf3 c5
            c3 Nc6
            Bd3 {Same setup, same plans. That's the beauty of the London: you know where your pieces go.}` }
      ]
    },
    {
      name: 'When Black plays ...c5 and ...Qb6',
      intro: 'Black\'s queen loves to come to b6 and attack our b2 pawn. Here you\'ll learn when to guard it, when to offer it, and the knight trick on b5 that punishes a greedy queen.',
      lines: [
        { id: 'qb6-qb3', name: 'Queen to b3, then chase the bishop',
          moves: `d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 {Black's queen attacks our b2 pawn. This is Black's most popular way to bother the London.}
            Qb3 {We meet queen with queen. Now b2 is protected, and if Black swaps on b3, we take back with the a-pawn and our rook gets the open a-file.} c4 {Black kicks our queen and grabs space.}
            Qc2 {The queen steps back to a great square. From c2 it watches f5, so Black's light-squared bishop can't come out there.} Nf6
            Nd2 Bg4 {The bishop comes out on the other side instead.}
            Ngf3 e6
            Nh4 {The knight takes the f5 square away from the bishop and gets ready to chase it.} Bh5 {The bishop moves back before h3 can hit it.}
            h3 {Now g4 is coming. The bishop would have to go to g6, where our knight takes it, and we would win the bishop pair.}` },
        { id: 'qb6-swap', name: 'Black swaps queens on b3',
          moves: `d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3
            Qxb3 {Black swaps queens.}
            axb3 {We take back with the a-pawn. Our rook on a1 now looks straight down the open a-file at Black's a7 pawn, and our b3 pawn controls the c4 square.} e6
            Nd2 Nf6 Ngf3 Be7
            Bd3 {With the queens gone there is no danger to our king. We have the open a-file and an easy, comfortable game.}` },
        { id: 'qb6-nd2', name: 'Knight to d2 first, then e4',
          moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
            Nd2 {Knight to d2 before f3. It keeps the b3 square covered and gets ready to support a later e4.} Qb6
            Qb3 {Queen meets queen again.} c4
            Qc2 {The queen is safe on c2, and b2 is no longer attacked.} g6 {Black prepares ...Bf5, this time with the g-pawn ready to support it.}
            e4 {With Black's pawn on c4, it no longer presses on d4, so we strike in the centre. Our knight and queen both support the push.}` },
        { id: 'qb6-qc1', name: 'Knight to f3 first: guard b2 with Qc1',
          moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
            Nf3 Qb6 {b2 is under attack again.}
            Qc1 {A calm answer: the queen simply guards b2 and keeps the queens on the board.} Bg4
            Nbd2 {Now if Black takes on f3, we take back with the knight and our pawns stay healthy.} e6
            Be2 {A modest square, but a useful one: the bishop also protects the f3 knight.} Be7
            O-O {Castled and solid. Every piece has a job, and Black's early queen move hasn't achieved much.}` },
        { id: 'qb6-early', name: 'An early ...Qb6: the knight trick',
          moves: `d4 d5 Bf4 c5 e3 Qb6 {Black's queen attacks b2 before any of Black's knights come out.}
            Nc3 {We don't defend b2. We develop! If Black takes it, Nb5 threatens Nc7+, forking the king and the rook.} e6
            Nb5 {The knight jumps forward, eyeing the c7 square. Black has to defend it.} Na6 {The knight covers c7, but from the edge of the board it doesn't do much.}
            Nf3 Nf6
            a4 {Our a-pawn marches on. Next comes a5, pushing Black's queen away. Black's queen and knight are getting in each other's way.}` },
        { id: 'qb6-trap', name: 'Trap: the poisoned b2 pawn',
          moves: `d4 Nf6 Bf4 c5 e3 Qb6
            Nc3 {Again we offer the b2 pawn instead of defending it.} Qxb2 {Black grabs it. This is very risky for Black.}
            Nb5 {Threatening Nc7+, forking the king and the rook on a8.} Na6 {Black covers c7. It looks safe, but...}
            a3 {...now the queen is in a cage! Next comes Rb1, driving the queen toward the corner, where it can get trapped. Black is already in big trouble.}` },
        { id: 'cxd4-main', name: 'Black swaps on d4',
          moves: `d4 d5 Bf4 c5 e3 cxd4 {Black swaps pawns in the centre.}
            exd4 {We take back with the e-pawn. Our bishop is already outside the pawn chain, and the e-file opens up for our pieces.} Nc6
            c3 {The pyramid returns, with c3 supporting d4.} Bf5
            Nd2 e6 Ngf3 Bd6
            Bxd6 {This time we trade. Black's bishop was a strong defender, and our bishop has done its job.} Qxd6
            Bb5 {The bishop pins the c6 knight to Black's king and gets us ready to castle.}` },
        { id: 'cxd4-qb6', name: '...cxd4, then ...Qb6',
          moves: `d4 d5 Bf4 c5 e3 cxd4 exd4 Qb6 {Black's queen hits b2 and d4 at the same time.}
            Nc3 {We develop and let Black decide. Our queen already guards d4, and if Black takes on b2, Nb5 and Rb1 make the queen's life miserable.} Nf6
            Nb5 {Our favourite trick again: the knight eyes c7, threatening Nc7+.} Na6
            a4 {The a-pawn joins in.} g6
            a5 {The pawn kicks the queen, and it has to step back. Our pieces are more active, and Black is on the defence.}` }
      ]
    },
    {
      name: 'When Black plays ...Bf5',
      intro: 'Black copies us and brings the light-squared bishop out to f5. It looks harmless, but it leaves b7 without its defender. Here you\'ll learn how to trade that bishop off and how to aim at b7.',
      lines: [
        { id: 'bf5-cxd3', name: 'Trade bishops, take back with the c-pawn',
          moves: `d4 d5 Bf4 Nf6 e3 Bf5 {Black copies us: the bishop comes out before ...e6, just like ours did.}
            Bd3 {We offer to trade light-squared bishops. Black's bishop on f5 is one of its best pieces.} Bxd3
            cxd3 {A surprising recapture! Taking with the c-pawn opens the c-file for our rook, and the pawn on d3 guards the c4 and e4 squares.} e6
            Nc3 c6
            Rc1 {The rook goes straight to the half-open c-file.} Bd6
            Bxd6 Qxd6
            Nf3 {Everything is developed. Next we castle, then push on the queenside with our rook on c1 behind it.}` },
        { id: 'bf5-hfile', name: '...e6 first: c4, then the h-file',
          moves: `d4 d5 Bf4 Bf5 e3 e6
            c4 {With Black's bishop out on f5, the b7 pawn has lost its defender. c4 adds pressure on d5 and gets ready for Qb3.} Nf6
            Nf3 Bd6
            Bg3 {Same idea as always: we keep our bishop and let Black decide whether to trade.} c6
            Nbd2 Bxg3
            hxg3 {Our h-pawn takes back, and the h-file opens for our rook.}` },
        { id: 'bf5-qb3', name: 'Queen to b3: aim at b7',
          moves: `d4 d5 Bf4 Nf6 e3 Bf5 c4 e6
            Nc3 {More pressure on d5.} c6 {Black makes d5 rock solid.}
            Qb3 {Our queen attacks b7, which Black's bishop used to protect from c8. Black has to spend a move defending it.} Qc8 {The queen defends b7, but on c8 it's rather passive.}
            Nf3 {We develop calmly and keep the pressure. Later, Nh4 can chase Black's bishop on f5.}` },
        { id: 'bf5-c5', name: '...c5 too early: take it and keep it',
          moves: `d4 d5 Bf4 Nf6 e3 Bf5 Nf3 c5 {Black hits our centre straight away.}
            dxc5 {We take the pawn. Black needs time to win it back: first ...e6, then ...Bxc5.} e6
            b4 {We use that time: the b-pawn protects our extra pawn on c5.} Be7
            Bb5+ {A check that slows Black down. Black has to block it, and its pieces get in each other's way.} Nbd7
            Nbd2 {We're a pawn up with a safe position. Next we castle and keep everything protected.}` },
        { id: 'bf5-bd6', name: '...Bd6 after c4: trade on d6',
          moves: `d4 d5 Bf4 Nf6 e3 Bf5 c4 e6 Nf3 Bd6
            Bxd6 {This time we trade. Black takes back with the c-pawn and gets two pawns on the d-file for a moment.} cxd6
            Nc3 dxc4
            Bxc4 {Our bishop takes back and lands on an active square.} O-O
            O-O {Both kings are safe. Black's pawns aren't doubled any more, but we're ahead in development and our pieces are well placed.}` },
        { id: 'bf5-qxd3', name: 'Bd3 and Qxd3: the normal recapture',
          moves: `d4 d5 Bf4 Bf5 e3 e6
            Bd3 {We offer the bishop trade again.} Bxd3
            Qxd3 {This time we take back with the queen. On d3 it watches the long diagonal toward Black's h7 pawn.} Nf6
            Nf3 Bd6
            Bg3 O-O
            Nbd2 c5
            c3 {The familiar London setup. With the light-squared bishops gone, Black has fewer ways to cause trouble.}` }
      ]
    },
    {
      name: 'When Black plays ...Nh5',
      intro: 'Our bishop on f4 is the soul of the London, so Black sometimes sends a knight to h5 to hunt it. Here you\'ll learn when to grab a free knight, when to keep the bishop, and when to let it go for a good reason.',
      lines: [
        { id: 'nh5-free', name: 'A free knight on h5',
          moves: `d4 d5 Bf4 Nf6 e3 Nh5 {Black goes after our bishop straight away. But look at the line from our queen on d1 to h5: nothing is in the way.}
            Qxh5 {Free knight! Before you play Nf3, always check whether a knight landing on h5 can simply be taken.} c5
            Nc3 e6
            Qd1 {The queen goes home safely. We're a whole piece up.}` },
        { id: 'nh5-free-c5', name: 'The same trick after ...c5',
          moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6
            Nd2 {This time we develop the queen's knight first, so the d1–h5 line stays open.} Nh5
            Qxh5 {The same idea: the knight on h5 isn't protected, and our queen takes it.}` },
        { id: 'nh5-early', name: '...Nh5 on move two: step back to h4',
          moves: `d4 Nf6 Bf4 Nh5 {Very early! Our queen can't reach h5 yet, because the e-pawn is still on e2.}
            Bg5 {The bishop steps away and attacks Black's e7 pawn.} h6
            Bh4 {We keep the bishop on the same diagonal, out of the knight's reach.} g6
            e3 Bg7
            Be2 {Now the bishop on e2 eyes the knight on h5, so it has to move again.} Nf6
            c4 {Black's knight has spent three moves going to h5 and back. We use the time to grab space.}` },
        { id: 'nh5-be5', name: 'Be5, then let it take on g3',
          moves: `d4 d5 Bf4 Nf6 e3 e6 Nf3 Nh5 {Our knight on f3 now blocks the queen, so there's no free piece this time.}
            Be5 {The bishop dodges with tempo, eyeing g7. Black can kick it with ...f6, but that weakens e6.} f6
            Bg3 g6
            c4 {Black can take our bishop when it likes. We get on with grabbing space.} Nxg3
            hxg3 {Our h-pawn takes back, and the h-file opens for our rook. Black's pawn on f6 has also left e6 weak.} Bg7
            Nc3 O-O
            ` },
        { id: 'nh5-g4', name: 'Trade on d6, then chase the knight',
          moves: `d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 Nh5 {Black hits our bishop on g3.}
            c4 {First some space in the centre.} c6
            Bxd6 {We swap bishops on our terms, so the knight on h5 doesn't get to take ours.} Qxd6
            g4 {Now the knight on h5 has few good squares. The g-pawn chases it away.} Nf6
            g5 {And chases it again!} Ne4 {The knight finds a square in the centre, but our pawns have gained a lot of space.}` },
        { id: 'nh5-h3', name: 'h3 first: a safe square on h2',
          moves: `d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nf3 e6
            h3 {A useful little move: our bishop now has a safe square on h2.} Nh5
            Bh2 {The bishop steps back, and the knight on h5 finds nothing to hit.} Bd6
            dxc5 {Black offers a bishop trade on h2. We take on c5 instead, and Black's bishop spends another move taking back.} Bxc5
            c4 {We take space in the centre. The knight on h5 is still far from the action.}` },
        { id: 'nh5-castled', name: 'Full setup: swap on d6 and castle',
          moves: `d4 d5 Bf4 Nf6 e3 e6 Nf3 Bd6 Bg3 O-O Bd3 c5 c3 Nc6 Nbd2 Nh5 {The knight hunts our bishop once everything else is developed.}
            Bxd6 {We trade first. Now Black's knight is offside on h5 with nothing to take.} Qxd6
            O-O {Our king is safe and everything is developed. Black has to spend a move bringing the knight back.}` }
      ]
    },
    {
      name: 'King\'s Indian setup: ...g6, ...Bg7, ...d6',
      intro: 'Black puts the bishop on g7, keeps the pawn on d6 and waits to strike with ...e5 or ...c5. Our setup changes a little: h3 gives the bishop a safe home on h2, and Be2 keeps things solid.',
      lines: [
        { id: 'kid-setup', name: 'The calm setup: h3, Be2 and a4',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6
            h3 {Against the King's Indian, h3 comes early. If a black knight jumps to h5 or g4, our bishop can step back to h2.} O-O
            Be2 {On e2 the bishop is solid and stops ...Ng4. Black's long bishop on g7 bites on granite: our pawn on d4.} Nbd7
            O-O b6
            a4 {We grab space on the queenside. If Black ever pushes ...e5, we're ready.}` },
        { id: 'kid-e5', name: '...e5 too early: win a pawn',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 h3 O-O Be2 Nbd7 O-O
            e5 {Black strikes in the centre, but a little too soon.}
            dxe5 {We take first.} dxe5
            Nxe5 {And again! The e5 pawn was attacked by our bishop and knight, and defended only once.} Nh5 {Black hits our bishop to win the pawn back...}
            Bxh5 {...but we take the knight first.} Nxe5
            Be2 {The bishop goes home. We've come out a clean pawn up.}` },
        { id: 'kid-c5', name: '...c5 and ...Qb6: take on c5',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 h3 O-O Be2 c5
            O-O Qb6 {The familiar queen attack on b2.}
            Nbd2 {The knight develops. If Black grabs on b2, our pieces come out with tempo.} Be6
            dxc5 {We take on c5, so Black's queen has to spend another move taking back.} Qxc5
            c3 {Now b2 is safe and our centre is solid.}` },
        { id: 'kid-qc1', name: 'Early ...Qb6: guard b2 with the queen',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 c5 O-O Qb6
            Qc1 {The simplest answer: our queen protects b2, and from c1 it also supports the bishop on f4.} Nc6
            c3 d5
            h3 {The usual safety move. Now our bishop has h2 if Black ever chases it.}` },
        { id: 'kid-nc6', name: '...Nc6 and ...Ne4: tuck the bishop on h2',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 h3 O-O Be2 Nc6
            c3 {This blunts Black's bishop on g7 and keeps the knight out of b4 and d4.} Ne4
            Bh2 {Here's why h3 helps: the bishop sits safely on h2, still aiming at Black's queenside.} e5
            a4 {Calm. We take queenside space and let Black decide what to do in the centre.}` },
        { id: 'kid-nh5', name: '...Nh5 before castling: Bg5 and h3',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 d6 c3 Nh5 {The knight comes after our bishop, as in the last chapter.}
            Bg5 {The bishop dodges forward and attacks the e7 pawn.} O-O
            h3 {A useful waiting move: it keeps Black's pieces off g4, and later g4 can kick the knight on h5, which is still offside.} Qe8 {Black's queen guards e7.}
            Nbd2 {We finish developing. Black's pieces look clumsy.}` }
      ]
    },
    {
      name: 'Grünfeld style: ...g6 with ...d5',
      intro: 'Black fianchettoes the bishop but also puts a pawn on d5. Now the fight is about the long diagonal and the d5 pawn. Often the best answer is an early c4, hitting d5 before Black is ready.',
      lines: [
        { id: 'gr-c4', name: 'Hit d5 with c4, then Rc1',
          moves: `d4 d5 Bf4 Nf6 e3 g6
            c4 {Black's bishop isn't on g7 yet, so we hit d5 straight away.} Bg7
            Nc3 {More pressure on d5.} O-O
            Rc1 {The rook goes to the c-file early, behind our c-pawn. It will be useful when the file opens.} dxc4
            Bxc4 c5
            dxc5 {We take, and our rook on c1 now supports the c5 pawn.} Qa5 {Black pins our knight and plans to win the pawn back.}
            Nf3 {We just develop. Black has to work to regain the pawn, and we're ahead in development.}` },
        { id: 'gr-dxc4', name: '...dxc4: take back and swap queens',
          moves: `d4 d5 Bf4 Nf6 e3 g6 c4 dxc4 {Black gives up the centre to grab the pawn.}
            Bxc4 {We take back with a developing move.} Bg7
            Nc3 O-O
            Nf3 c5
            dxc5 {We grab the pawn.} Nc6
            Qxd8 {Queens come off.} Nxd8 {We keep the extra pawn on c5 for now, and Black has to spend time winning it back.}` },
        { id: 'gr-slav', name: '...c6: Ng5 and Qb3',
          moves: `d4 d5 Bf4 Nf6 e3 g6 c4 c6 {Black holds d5 with the c-pawn.}
            Nc3 Bg7
            Nf3 O-O
            Rc1 Be6 {Black adds a defender to d5.}
            Ng5 {Our knight attacks the bishop on e6.} Bg4
            Qb3 {Now our queen hits b7 and adds pressure on d5. Black has to be careful.}` },
        { id: 'gr-calm', name: 'Calm setup: h3, then Bh2',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d5
            O-O c5
            c3 {Our usual pawn triangle: c3, d4 and e3 keep the long diagonal blocked.} Nc6
            h3 Bf5
            Nbd2 Ne4
            Rc1 h6 {Black wants ...g5 to trap our bishop.}
            Bh2 {Here's why h3 helps: the bishop has a safe home on h2.}` },
        { id: 'gr-e5', name: '...Nd7 and ...e5: trade the knights',
          moves: `d4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d5 O-O c5 c3 Nc6 h3
            Nd7 {Black opens the long diagonal and gets ready for ...e5.}
            Nbd2 e5
            dxe5 Ndxe5
            Nxe5 Nxe5
            Nf3 {We challenge the knight in the centre. After a trade on e5, Black's d5 pawn will be on its own.}` },
        { id: 'gr-h3', name: '1...d5 move order: the solid setup',
          moves: `d4 d5 Bf4 Nf6 e3 g6
            h3 {We don't have to play c4. h3 is the calm choice: the bishop gets its safe square on h2.} Bg7
            Nf3 O-O
            Be2 c5
            c3 b6
            O-O {A solid position with no weaknesses. Next we can play Nbd2 and Ne5, or a4 for queenside space.} Bb7` }
      ]
    },
    {
      name: 'The Dutch: ...f5',
      intro: 'Black answers with ...f5 to control e4 and plan a kingside attack. The price is a weaker e6 square and a slightly airy king. We aim our pieces at those weaknesses, and often grab space with c4.',
      lines: [
        { id: 'du-classic', name: 'Classical Dutch: c4 and a3',
          moves: `d4 f5 Bf4 Nf6 e3 e6 Nf3 b6 {Black plans ...Bb7 to aim at e4.}
            c4 {We take space and make it harder for Black to play ...d5.} Be7
            Nc3 O-O
            a3 {A useful little move: it stops ...Bb4 pinning our knight, and gives us the option of b4 later.}` },
        { id: 'du-oo', name: '...Bb4+ and ...Nh5: castle and let it go',
          moves: `d4 f5 Bf4 Nf6 e3 e6
            Be2 Bb4+
            c3 {A pawn blocks the check and asks the bishop what it's doing.} Be7
            Nf3 Nh5 {The knight hunts our bishop.}
            O-O {We castle instead of running. Our king safety matters more than the bishop.} Nxf4
            exf4 {The pawn takes back. Now our f4 pawn controls e5, and the e-file is open for our rook.} O-O
            Re1 {The rook lands on the open file, aiming down at Black's weak e6 pawn.}` },
        { id: 'du-stone', name: 'Stonewall: c4, Bd3 and Rc1',
          moves: `d4 f5 Bf4 Nf6 e3 e6 Nf3 d5 {The Stonewall: Black's pawns on d5, e6 and f5 make a wall, but leave a big hole on e5.}
            c4 {We hit the wall from the side.} Bd6
            Nc3 O-O
            Bd3 {The bishop aims at f5 and the kingside.} c6
            O-O Ne4 {Black's knight lands on its dream square...}
            Rc1 {...and we calmly bring the rook to the c-file. Black's light-squared bishop on c8 is stuck behind its own pawns. Stockfish likes White here.}` },
        { id: 'du-d5f5', name: '1...d5 then ...f5: the same plan',
          moves: `d4 d5 Bf4 f5 {Black goes for a Stonewall by a different move order.}
            e3 e6
            c4 {Same idea: hit d5 from the side.} Bd6
            Nc3 Nf6
            Nf3 O-O
            Rc1 {The rook goes to the c-file early. If Black ever trades on c4, our rook is ready.}` },
        { id: 'du-lenin', name: 'Leningrad: h4 and Qg3',
          moves: `d4 f5 Bf4 Nf6 e3 g6 {The Leningrad: ...f5 and ...g6 together. Black's kingside is full of holes.}
            h4 {We go straight for it. The h-pawn wants to reach h5 and break open g6.} h6
            Nc3 d6
            Qf3 {The queen joins in, eyeing the long diagonal and g4.} Nbd7
            Qg3 {Now our queen hits g6. Black's king has to step up and defend it.} Kf7
            O-O-O {We castle the other way and get ready for h5. Black's king is stuck in the middle of the action.}` },
        { id: 'du-bc4', name: '...d6 and ...g6: aim the bishop at e6',
          moves: `d4 f5 Bf4 Nf6 e3 d6 Nf3 g6
            Bc4 {After ...f5, the a2–g8 diagonal is weak. Our bishop aims at e6 and Black's king.} e6 {Black blocks the diagonal...}
            Bb3 {...so the bishop steps back, still aiming that way.} Bg7
            c4 O-O
            Nc3 {Every piece is developed and our bishop on b3 keeps Black's king under watch.}` }
      ]
    },
    {
      name: 'Traps and quick wins',
      intro: 'Short lines where Black slips up early, and one trap to avoid yourself. Learn the pattern once and you\'ll spot it in your games.',
      lines: [
        { id: 'tr-bf5', name: '...Bf5?? in the ...Qb6 line: free bishop',
          moves: `d4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4
            Qc2 {Our queen steps back, still watching the b1–h7 diagonal.} Bf5 {A natural-looking developing move... but look at f5.}
            Qxf5 {Free bishop! Our queen was already aiming at f5. Before you play a natural-looking move like ...Bf5, check what the enemy queen can see.}` },
        { id: 'tr-englund', name: 'Englund Gambit (1...e5): don\'t block with the queen',
          moves: `d4 e5 {A cheeky gambit: Black gives a pawn straight away.}
            dxe5 Nc6
            Nf3 Qe7
            Bf4 {We protect the extra pawn. Black is hoping for one famous mistake.} Qb4+
            Bd2 {Block with the bishop! Blocking with the queen (Qd2??) loses to ...Qxb2 and our rook on a1 falls.} Qxb2
            Nc3 {Now Black's queen is the one in danger. Our pieces come out with tempo.} Bb4
            Rb1 {The rook chases the queen.} Qa3
            Nd5 {Our knight jumps in, hitting b4 and c7. White is clearly better.}` },
        { id: 'tr-e5', name: '2...e5?: take the pawn, then h3',
          moves: `d4 d5 Bf4 e5 {Black tries to kick our bishop with a pawn, but it isn't protected.}
            Bxe5 {Free pawn.} Nc6
            Bg3 {The bishop steps back to safety.} h5 {Black threatens ...h4 to trap our bishop.}
            h3 {Our favourite trick: now the bishop can always hide on h2. We're a clean pawn up.}` },
        { id: 'tr-nb4', name: '...Nb4 chasing c2: kick it with a3',
          moves: `d4 d5 Bf4 Nc6 e3 Nb4 {Black's knight eyes c2 and a2, hoping we'll get careless.}
            a3 {One pawn move sends the knight back.} Nc6
            c4 {Black has spent two moves going nowhere, and we use the time to hit the centre.} e6
            Nc3 Nf6
            Nf3 {We're ahead in development. Stockfish rates White more than a pawn better.}` },
        { id: 'tr-qxb7', name: 'A trap to avoid: don\'t grab b7',
          moves: `d4 d5 Bf4 Nf6 e3 Bf5 c4 e6 Qb3 Nc6 {Black leaves b7 hanging on purpose. If Qxb7?, then ...Nb4 threatens ...Nc2+ and ...Rb8, and our queen is in trouble.}
            a3 {Don't take the bait! a3 stops ...Nb4 first.} dxc4
            Bxc4 Bd6
            Bxd6 cxd6
            Ne2 {A normal, safe position. Not every free pawn is free.}` }
      ]
    }
  ]
};
