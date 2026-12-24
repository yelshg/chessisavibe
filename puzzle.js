// What the puzzle page and the homepage share: the saved progress, judging a move, and the puzzle of the day.
// A puzzle is [id, position, moves, rating, themes, other good moves]: see puzzles/README.md.
import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/dist/esm/chess.js';

// ---------- Saved progress ----------
// Kept in this browser, and for members in their account too (auth.js, SYNC_KEYS)
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
export const readStats = () => Object.assign({ r: 1000, n: 0, s: 0, streak: 0, best: 0, th: {}, failed: [], hist: [] }, read('puzzleStats', {}));
export const readSeen = () => new Set(read('puzzleSeen', []));
let timer = null;
export function saveStats(stats, seen) {
  try {
    localStorage.setItem('puzzleStats', JSON.stringify(stats));
    localStorage.setItem('puzzleSeen', JSON.stringify([...seen].slice(-6000)));
  } catch {}
  clearTimeout(timer);
  timer = setTimeout(() => { if (window.saveSettingsToAccount) saveSettingsToAccount(); }, 1500);
}
// The first try at a puzzle: changes stats and seen, saves them, and says how much the puzzle rating moved.
// Every puzzle moves the rating once only. What is saved is read again right here, because another tab, another page or another
// device may have counted this puzzle since the page opened. Counted before: null, and the rating stays as it is
export function score(stats, seen, p, win) {
  const saved = readStats(); if (saved.n >= stats.n) Object.assign(stats, saved);
  readSeen().forEach(id => seen.add(id));
  if (seen.has(p[0])) {
    if (win && stats.failed.includes(p[0])) { stats.failed = stats.failed.filter(id => id !== p[0]); saveStats(stats, seen); }   // solved after all
    return null;
  }
  seen.add(p[0]);
  const exp = 1 / (1 + Math.pow(10, (p[3] - stats.r) / 400));
  const k = stats.n < 20 ? 40 : stats.n < 60 ? 24 : 16;
  const delta = Math.round(k * ((win ? 1 : 0) - exp));
  stats.r = Math.max(100, stats.r + delta); stats.n++;
  if (win) { stats.s++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); }
  else stats.streak = 0;
  (p[4] || []).forEach(key => { const t = stats.th[key] || [0, 0]; t[1]++; if (win) t[0]++; stats.th[key] = t; });
  stats.failed = stats.failed.filter(id => id !== p[0]);
  if (!win) stats.failed.push(p[0]);
  stats.failed = stats.failed.slice(-150);
  stats.hist = [...stats.hist, win ? 1 : 0].slice(-10);
  saveStats(stats, seen);
  return delta;
}

// ---------- Judging a move ----------
export const moveOf = u => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] || undefined });
// Plays the move on the board and says: ok, whether it ends the puzzle, and the main line's move when another good one was played
export function answer(p, step, chess, { from, to, promotion }, isDraw) {
  const sol = p[2].split(' '), before = chess.fen(), m = chess.move({ from, to, promotion });
  if (!m) return null;
  const u = from + to + (promotion || '');
  // Any checkmate counts, even if it isn't the move in the database; in a drawing puzzle any draw on the spot does too
  const done = chess.isCheckmate() || (!!isDraw && chess.isDraw());
  // Another move that is just as good (checked with Stockfish) also solves it
  const other = u !== sol[step] && !done && !!p[5] && (p[5][step] || []).includes(u);
  const ok = u === sol[step] || done || other;
  return { move: m, ok, solved: ok && (step + 1 >= sol.length || done || other), instead: other ? new Chess(before).move(moveOf(sol[step])).san : '' };
}

// ---------- The puzzle of the day ----------
// The same one for everybody on the same date, by the player's own calendar. Chosen beforehand from the library
// (design/build-home.py): 840 different puzzles, then the list starts again. Monday's is the easiest, Sunday's the hardest
const DAYS = 840, PER = 35;
export const dayOf = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % DAYS;
export async function daily(d) {
  const n = dayOf(d), r = await fetch(`puzzles/daily/${Math.floor(n / PER)}.json`);
  if (!r.ok) throw new Error('daily puzzle');
  return (await r.json())[n % PER];
}
