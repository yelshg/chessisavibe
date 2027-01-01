// Chess Is A Vibe: the Share window in game review (link, PGN + FEN, image, animated GIF, embed code).
// GIFs are made in the browser with gifenc by Matt DesLauriers (MIT licence, github.com/mattdesl/gifenc).
import { Chess, is960 } from './chess960.js?v=1';
const GIFENC = 'https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js';

const $ = (root, sel) => root.querySelector(sel);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const COPY_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>';
const DL_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';

// ---------- Small helpers ----------
const absURL = rel => new URL(window.cleanURL ? cleanURL(rel) : rel, document.baseURI).href;
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'player';
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function copyText(text, btn) {
  try { await navigator.clipboard.writeText(text); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
  }
  flash(btn);
}
function flash(btn, label = 'Copied') {
  if (!btn) return;
  btn.classList.add('done'); btn.dataset.tip = label;
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('done'); delete btn.dataset.tip; }, 1400);
}
const pgnDate = d => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, '0')}.${String(x.getDate()).padStart(2, '0')}` : '????.??.??'; };
const isoDate = d => { const x = d ? new Date(d) : null; return x && !isNaN(x) ? x.toISOString().slice(0, 10) : ''; };
function clk(ms) {
  const t = Math.max(0, Math.round(ms / 100)) / 10, h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}
const REASONS = { checkmate: 'Normal', resign: 'Normal', resignation: 'Normal', timeout: 'Time forfeit', stalemate: 'Normal', insufficient: 'Normal',
  threefold: 'Normal', fifty: 'Normal', agreement: 'Normal', draw: 'Normal', abandoned: 'Abandoned' };

// The link that opens this game for anyone: member games by id, other games carry their moves in the link
export function shareLink(game) {
  if (game.share && game.share.link) return absURL(game.share.link);
  const p = new URLSearchParams({ moves: game.moves.join('.'), w: game.white.username, b: game.black.username, r: game.result || '*' });
  if (game.reason) p.set('why', game.reason);
  const d = isoDate(game.share && game.share.date); if (d) p.set('d', d);
  if (game.orientation === 'black') p.set('o', 'b');
  if (game.start) p.set('f', game.start);   // Chess960, or a position someone set up
  return absURL('review?' + p);
}

// ---------- PGN ----------
export function buildPGN(game, withClocks) {
  const s = game.share || {}, tags = [
    ['Event', 'Chess Is A Vibe: ' + (s.event || 'Game')], ['Site', 'chessisavibe.com'], ['Date', pgnDate(s.date)], ['Round', '-'],
    ['White', game.white.username], ['Black', game.black.username], ['Result', game.result || '*']
  ];
  if (s.whiteElo) tags.push(['WhiteElo', String(s.whiteElo)]);
  if (s.blackElo) tags.push(['BlackElo', String(s.blackElo)]);
  tags.push(['TimeControl', s.timeControl || '-']);
  if (game.reason) tags.push(['Termination', REASONS[game.reason] || 'Normal']);
  if (game.start) tags.push(...(is960(game.start) ? [['Variant', 'Chess960']] : []), ['SetUp', '1'], ['FEN', game.start]);
  tags.push(['Link', shareLink(game)]);
  const head = tags.map(([k, v]) => `[${k} "${String(v).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"]`).join('\n');
  const tokens = [], t0 = (game.start || '').split(' '), off = (Math.max(1, +t0[5] || 1) - 1) * 2 + (t0[1] === 'b' ? 1 : 0);   // half-moves before the first one
  game.moves.forEach((san, i) => {
    const k = i + off;
    if (k % 2 === 0) tokens.push((k / 2 + 1) + '.');
    else if (!i || withClocks && s.clocks) tokens.push((Math.floor(k / 2) + 1) + '...');
    tokens.push(san);
    if (withClocks && s.clocks) tokens.push(`{[%clk ${clk(s.clocks[i])}]}`);
  });
  tokens.push(game.result || '*');
  // Wrap the move text at about 80 characters, as PGN files usually are
  const lines = []; let line = '';
  for (const t of tokens) { if (line && (line + ' ' + t).length > 80) { lines.push(line); line = t; } else line = line ? line + ' ' + t : t; }
  if (line) lines.push(line);
  return head + '\n\n' + lines.join('\n') + '\n';
}

// ---------- Drawing a position on a canvas (for the image and the GIF) ----------
const pieceCache = {};
function loadPieces(set) {
  if (pieceCache[set]) return pieceCache[set];
  const codes = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP', 'bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];
  return pieceCache[set] = Promise.all(codes.map(code => new Promise(res => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => res([code, img]);
    img.onerror = () => {
      if (img.src.includes('cdn.jsdelivr.net/gh/lichess-org')) img.src = img.src.replace('https://cdn.jsdelivr.net/gh/lichess-org/lila@master/', 'https://raw.githubusercontent.com/lichess-org/lila/master/');
      else res([code, null]);
    };
    img.src = window.pieceSrc(code, set);
  }))).then(Object.fromEntries);
}
function drawBoard(ctx, size, fen, o) {
  const sq = size / 8, board = new Chess(fen).board(), flip = o.orientation === 'black';
  const files = 'abcdefgh';
  if (o.wood) ctx.drawImage(o.wood, 0, 0, size, size);
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    const file = flip ? 7 - f : f, rank = flip ? r : 7 - r;   // what square sits at row r, column f
    const light = (file + rank) % 2 === 1, name = files[file] + (rank + 1);
    ctx.fillStyle = light ? o.theme.l : o.theme.d;
    if (!o.wood) ctx.fillRect(f * sq, r * sq, sq, sq);
    if (o.lastMove && (o.lastMove.from === name || o.lastMove.to === name)) { ctx.fillStyle = 'rgba(255,190,60,.5)'; ctx.fillRect(f * sq, r * sq, sq, sq); }
    const p = board[7 - rank][file];
    if (p) { const img = o.pieces[p.color + p.type.toUpperCase()]; if (img) ctx.drawImage(img, f * sq, r * sq, sq, sq); }
    if (o.coords) {
      ctx.font = `700 ${Math.round(sq * .2)}px system-ui, sans-serif`;
      const co = window.coordColors(o.theme), marked = o.lastMove && (o.lastMove.from === name || o.lastMove.to === name);
      ctx.fillStyle = marked ? '#17191a' : light ? co.l : co.d;
      if (f === 0) { ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(rank + 1, f * sq + sq * .06, r * sq + sq * .05); }
      if (r === 7) { ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillText(files[file], f * sq + sq * .95, r * sq + sq * .97); }
    }
  }
}

// ---------- The window ----------
let dlg = null;
export async function openShare(ctx) {
  // ctx: { game, fens, lit (each move's squares), view(): { fen, lastMove, ply } }
  const { game } = ctx;
  if (dlg) dlg.remove();
  const prefs = window.getBoardPrefs(), link = shareLink(game);
  const theme = window.BOARD_THEMES[prefs.board];
  const view = ctx.view();
  const hasClocks = !!(game.share && game.share.clocks);
  const privateLink = !(game.share && game.share.link);
  const tag = `${slug(game.white.username)}-vs-${slug(game.black.username)}`;

  dlg = document.createElement('dialog');
  dlg.className = 'sh-dlg';
  dlg.setAttribute('aria-label', 'Share this game');
  dlg.innerHTML = `
    <div class="sh-top"><h2>Share</h2><button type="button" class="sh-x" data-close aria-label="Close">×</button></div>
    <div class="sh-body">
      <div class="sh-field"><input readonly value="${esc(link)}" aria-label="Link to this game" id="shLink"><button type="button" class="sh-copy" data-copy="shLink" title="Copy link" aria-label="Copy link">${COPY_ICON}</button></div>
      ${privateLink ? '<p class="sh-hint">This link holds the game\'s moves, so anyone can open it and review it.</p>' : ''}
      <div class="sh-tabs" role="tablist">
        ${['PGN', 'Image', 'GIF', 'Embed'].map((t, i) => `<button type="button" role="tab" data-tab="${t}" aria-selected="${i === 0}">${t}</button>`).join('')}
      </div>
      <section data-pane="PGN">
        <label class="sh-label" for="shFen">FEN <span>(the position on the board now)</span></label>
        <div class="sh-field"><input readonly id="shFen" value="${esc(view.fen)}"><button type="button" class="sh-copy" data-copy="shFen" title="Copy FEN" aria-label="Copy FEN">${COPY_ICON}</button></div>
        <div class="sh-row"><label class="sh-label" for="shPgn">PGN</label>
          ${hasClocks ? '<label class="sh-check"><input type="checkbox" id="shClocks" checked> Clock times</label>' : ''}</div>
        <div class="sh-area"><textarea readonly id="shPgn" spellcheck="false"></textarea><button type="button" class="sh-copy" data-copy="shPgn" title="Copy PGN" aria-label="Copy PGN">${COPY_ICON}</button></div>
      </section>
      <section data-pane="Image" hidden>
        <div class="sh-preview"><canvas id="shImg" width="640" height="640" aria-label="Picture of the position"></canvas></div>
        <p class="sh-hint">The position on the board now${view.ply ? ` (after move ${Math.ceil(view.ply / 2)})` : ''}, with your board and pieces from Settings.</p>
      </section>
      <section data-pane="GIF" hidden>
        <div class="sh-preview" id="shGifBox"><div class="sh-wait" id="shGifWait">Making your GIF…</div></div>
        <p class="sh-hint">The whole game, one move a second.</p>
      </section>
      <section data-pane="Embed" hidden>
        <label class="sh-label" for="shEmbed">Embed code</label>
        <div class="sh-field"><input readonly id="shEmbed"><button type="button" class="sh-copy" data-copy="shEmbed" title="Copy embed code" aria-label="Copy embed code">${COPY_ICON}</button></div>
        <p class="sh-hint">Paste this into a website or blog to show the game with its moves.</p>
        <div class="sh-embed">
          <iframe id="shEmbedPreview" title="Embed preview" loading="lazy"></iframe>
          <div class="sh-opts">
            <label class="sh-label" for="shBoard">Board</label>
            <select id="shBoard">${Object.entries(window.BOARD_THEMES).map(([k, t]) => `<option value="${k}"${k === prefs.board ? ' selected' : ''}>${esc(t.label)}</option>`).join('')}</select>
            <label class="sh-label" for="shPieces">Pieces</label>
            <select id="shPieces">${Object.entries(window.PIECE_SETS).map(([k, s]) => `<option value="${k}"${k === prefs.pieces ? ' selected' : ''}>${esc(s.label)}</option>`).join('')}</select>
            <label class="sh-check"><input type="checkbox" id="shCoords"${prefs.coords ? ' checked' : ''}> Coordinates</label>
            <label class="sh-check"><input type="checkbox" id="shAtMove"${view.ply ? ' checked' : ''}> Start at this move</label>
          </div>
        </div>
      </section>
      <button type="button" class="btn sh-dl" id="shDownload">${DL_ICON} <span>Download PGN</span></button>
    </div>`;
  document.body.appendChild(dlg);
  dlg.showModal();
  const close = () => { dlg.close(); };
  dlg.addEventListener('close', () => { dlg.remove(); dlg = null; });
  dlg.addEventListener('click', e => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();   // a click on the dimmed backdrop closes it
    const c = e.target.closest('[data-copy]');
    if (c) copyText($(dlg, '#' + c.dataset.copy).value, c);
    const t = e.target.closest('[data-tab]');
    if (t) showTab(t.dataset.tab);
  });

  // PGN
  const drawPGN = () => { $(dlg, '#shPgn').value = buildPGN(game, hasClocks && $(dlg, '#shClocks').checked); };
  drawPGN();
  if (hasClocks) $(dlg, '#shClocks').onchange = drawPGN;

  // Image of the position on the board now
  let pieces = null;
  const piecesReady = loadPieces(prefs.pieces).then(p => pieces = p);
  const drawImage = async () => {
    await piecesReady;
    // A board with a picture (the GIF keeps its two colours: 256 colours are too few for wood)
    const wood = theme.img && await new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = theme.img; });
    const cv = $(dlg, '#shImg');
    drawBoard(cv.getContext('2d'), cv.width, view.fen, { orientation: ctx.orientation, lastMove: view.lastMove, coords: prefs.coords, theme, pieces, wood });
  };

  // GIF of the whole game (made once, when the tab is first opened)
  let gifBlob = null, gifJob = null;
  const makeGIF = () => gifJob || (gifJob = (async () => {
    const [{ GIFEncoder, quantize, applyPalette }] = await Promise.all([import(GIFENC), piecesReady]);
    const size = 400, cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c2 = cv.getContext('2d', { willReadFrequently: true });
    const gif = GIFEncoder(); let palette = null;
    for (let i = 0; i < ctx.fens.length; i++) {
      drawBoard(c2, size, ctx.fens[i], { orientation: ctx.orientation, lastMove: i ? ctx.lit[i - 1] : null, coords: prefs.coords, theme, pieces });
      const { data } = c2.getImageData(0, 0, size, size);
      if (!palette) palette = quantize(data, 256);
      const last = i === ctx.fens.length - 1;
      gif.writeFrame(applyPalette(data, palette), size, size, i === 0 ? { palette, delay: 1200 } : { delay: last ? 4000 : 1000 });
      if (i % 4 === 3) {
        const w = $(dlg || document, '#shGifWait'); if (w) w.textContent = `Making your GIF… ${Math.round(i / ctx.fens.length * 100)}%`;
        await new Promise(r => setTimeout(r));
      }
    }
    gif.finish();
    gifBlob = new Blob([gif.bytes()], { type: 'image/gif' });
    if (dlg) $(dlg, '#shGifBox').innerHTML = `<img src="${URL.createObjectURL(gifBlob)}" alt="Animated GIF of the game">`;
  })().catch(() => { gifJob = null; if (dlg) $(dlg, '#shGifBox').innerHTML = '<div class="sh-wait">Couldn\'t make the GIF. Please try again.</div>'; }));

  // Embed code and live preview
  const embedURL = () => {
    const p = new URLSearchParams({ moves: game.moves.join('.'), w: game.white.username, b: game.black.username, r: game.result || '*',
      board: $(dlg, '#shBoard').value, pieces: $(dlg, '#shPieces').value, coords: $(dlg, '#shCoords').checked ? '1' : '0' });
    if (ctx.orientation === 'black') p.set('o', 'b');
    if (game.start) p.set('f', game.start);
    if ($(dlg, '#shAtMove').checked && view.ply) p.set('ply', view.ply);
    return absURL('embed?' + p);
  };
  const drawEmbed = () => {
    const url = embedURL();
    $(dlg, '#shEmbed').value = `<iframe src="${url}" width="400" height="500" style="border:0;max-width:100%" title="Chess game: ${esc(game.white.username)} vs ${esc(game.black.username)}" loading="lazy"></iframe>`;
    $(dlg, '#shEmbedPreview').src = url;
  };
  ['#shBoard', '#shPieces', '#shCoords', '#shAtMove'].forEach(s => $(dlg, s).onchange = drawEmbed);

  // Tabs and the download button
  let tab = 'PGN';
  const DL = { PGN: 'Download PGN', Image: 'Download image', GIF: 'Download GIF', Embed: '' };
  function showTab(name) {
    tab = name;
    dlg.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === name));
    dlg.querySelectorAll('[data-pane]').forEach(p => p.hidden = p.dataset.pane !== name);
    $(dlg, '#shDownload').hidden = !DL[name];
    $(dlg, '#shDownload span').textContent = DL[name];
    if (name === 'Image') drawImage();
    if (name === 'GIF') makeGIF();
    if (name === 'Embed' && !$(dlg, '#shEmbed').value) drawEmbed();
  }
  $(dlg, '#shDownload').onclick = async () => {
    if (tab === 'PGN') download(new Blob([$(dlg, '#shPgn').value], { type: 'application/x-chess-pgn' }), tag + '.pgn');
    if (tab === 'Image') { await drawImage(); $(dlg, '#shImg').toBlob(b => b && download(b, `${tag}-move-${Math.ceil(view.ply / 2)}.png`), 'image/png'); }
    if (tab === 'GIF') { await makeGIF(); if (gifBlob) download(gifBlob, tag + '.gif'); }
  };
}
