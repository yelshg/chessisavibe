# Puzzles

These puzzles come from the [Lichess puzzle database](https://database.lichess.org/#puzzles),
which Lichess releases into the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
Thank you to Lichess and its players.

Each puzzle is stored once, in `db/`, in the file for its rating (`db/1200.json` holds ratings 1200 to 1399;
the first and last files also hold the few below and above). A puzzle is
`[id, fen, moves, rating, themes, others]`:

- `fen` is the position before the opponent's last move.
- `moves` are in UCI notation; the first one is the opponent's move that sets up the puzzle.
- `themes` lists every theme the puzzle belongs to.
- `others` is only there when another move is just as good: `{ "step": [moves] }`, where `step` is the
  position of the move in `moves`. Playing one of these also solves the puzzle.

`themes.json` lists the themes: name, group, a one-line explanation, how many puzzles, and their rating range.
Themes with `"goal": "draw"` are puzzles where the aim is to save a draw.

The first 14,397 puzzles were chosen for popularity (85+) and plays (300+). The themes that Lichess doesn't label
(windmill, desperado, Greek gift and others) were found by replaying the solutions and checking the pattern.
Every puzzle added for those themes was also checked with Stockfish.

Puzzles whose id starts with `civ-` are not from Lichess. They are classic textbook fortresses, set up by hand and
checked with endgame tablebases and Stockfish. Their ratings are estimates.

`daily/` holds the puzzle of the day for 840 dates, 35 to a file, copied from this library (every solution replayed).
The site picks by date (`puzzle.js`), so everybody gets the same one.
