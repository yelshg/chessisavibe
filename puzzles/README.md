# Puzzles

These puzzles come from the [Lichess puzzle database](https://database.lichess.org/#puzzles),
which Lichess releases into the public domain under [CC0](https://creativecommons.org/publicdomain/zero/1.0/).
Thank you to Lichess and its players.

Each file holds the puzzles for one theme (`all.json` is a mix): a list of
`[id, fen, moves, rating, themes]`. `fen` is the position before the opponent's last move;
`moves` are in UCI notation, and the first one is the opponent's move that sets up the puzzle.
`index.json` lists the themes with their names and counts.

Only popular, well-tested puzzles were kept (popularity 85+, 300+ plays), spread across ratings 400–2900.
