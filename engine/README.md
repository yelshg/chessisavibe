# Chess engine

These files are **Stockfish 19** (the "lite single-threaded" WebAssembly build), unchanged, from
[Stockfish.js](https://github.com/nmrugg/stockfish.js) by Nathan Rugg, npm package `stockfish@19.0.2`.

- `stockfish-19-lite-single.js` and `stockfish-19-lite-single.wasm`: the engine.
  It runs in the visitor's browser as a background worker; the .js file loads the .wasm file next to it.
- Stockfish is by the Stockfish developers: https://github.com/official-stockfish/Stockfish
- Lite neural network by Chris Bao (sscg13): https://tests.stockfishchess.org/nns?network_name=nn-61e7af4bb97d
- License: GNU GPL version 3, see `COPYING.txt`. Source code: https://github.com/nmrugg/stockfish.js
  (release v19.0.2) and https://github.com/official-stockfish/Stockfish

The single-threaded build is used because the multi-threaded one needs cross-origin isolation headers,
which GitHub Pages can't send. When upgrading, change the file name in auth.js (`STOCKFISH_URL`) and the
`EVAL_V` number in review.html so saved reviews are redone with the new engine.
