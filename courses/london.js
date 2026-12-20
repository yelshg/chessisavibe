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
    }
  ]
};
