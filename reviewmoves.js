// How the pieces move in Game Review on phones (review.html). Every other board keeps the plain glide of board.js.
// A move takes about a tenth of a second, however long it is: the piece leans the way it goes and leaves a short streak, rocks
// once as it lands, a soft circle spreads over its square, and a captured piece rises behind it and fades away.
// It all happens on a layer between the board and the arrows. The real piece stays hidden under it until the end, so the page
// can redraw the board (new results from the engine) without breaking the movement.
function phoneMoves(board, arrows, on) {
  const GO = 130, LAND = 95, ALL = 620, EASE = 'cubic-bezier(.3,.65,.3,1)', FILES = 'abcdefgh';
  const layer = document.createElement('div'); layer.className = 'mv-fx'; layer.setAttribute('aria-hidden', 'true'); arrows.before(layer);
  const render = board.render.bind(board), slide = board.slide.bind(board);
  let hidden = [], timer = 0, turned = '', before = null;
  const real = sq => board.el.querySelector(`[data-sq="${sq}"] .cb-pc`);
  const at = sq => { const f = FILES.indexOf(sq[0]), r = 8 - +sq[1]; return board.orientation === 'black' ? [7 - f, 7 - r] : [f, r]; };
  const box = (sq, cls) => { const d = document.createElement('div'), [x, y] = at(sq); d.className = cls; d.style.left = x * 12.5 + '%'; d.style.top = y * 12.5 + '%'; layer.append(d); return d; };
  const copy = img => { const c = img.cloneNode(); c.removeAttribute('style'); return c; };
  const hide = () => hidden.forEach(sq => { const p = real(sq); if (p) p.style.opacity = '0'; });
  function end(now) {
    clearTimeout(timer); timer = 0; if (!hidden.length && !layer.firstChild) return;
    hidden.forEach(sq => { const p = real(sq); if (p) p.style.opacity = ''; }); hidden = [];
    if (now) return layer.replaceChildren();
    const old = [...layer.children]; requestAnimationFrame(() => old.forEach(x => x.remove()));   // the real piece is painted first: no blink
  }

  board.render = () => {
    if (hidden.length && turned !== board.orientation) end(true);
    // What stands on the squares now: a piece that is gone after the move was captured
    const a = board.anim; before = a && on() ? { to: real(a.to), pass: a.from[0] !== a.to[0] ? real(a.to[0] + a.from[1]) : null, passSq: a.to[0] + a.from[1] } : null;
    render(); hide();
  };

  board.slide = a => {
    const seen = before; before = null; end(true);
    const put = board.dropped === a.from + a.to;   // you put the piece there yourself
    if (!on() || put || window.fastMoves || !layer.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return slide(a);
    board.anim = null; board.dropped = ''; turned = board.orientation;
    const p = board.chess.get(a.to), forward = !!board.last && !a.back && board.last.to === a.to && board.last.from === a.from;

    // The arrows and marks of the move before fade out, the new ones fade in
    const was = arrows.cloneNode(true); was.removeAttribute('id'); was.classList.add('mv-old'); layer.append(was);
    was.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, fill: 'forwards' });
    arrows.animate([{ opacity: 0 }, { opacity: 0, offset: .2 }, { opacity: 1 }], { duration: 190 });

    if (forward && !a.castle) {
      const c = box(a.to, 'mv-land'), dot = document.createElement('i'); c.append(dot);
      dot.animate([{ transform: 'scale(.45)', opacity: .5 }, { transform: 'scale(1.45)', opacity: .5, offset: .55 }, { transform: 'scale(1.45)', opacity: 0 }], { duration: ALL - LAND, delay: LAND, fill: 'forwards', easing: 'ease-out' });
      const color = p && (p.color === 'w' ? 'b' : 'w'), gone = seen && (seen.to || (p && p.type === 'p' ? seen.pass : null));
      if (gone && color) {
        const g = copy(gone); box(seen.to ? a.to : seen.passSq, 'mv-gone').append(g);
        g.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-22%) scale(1.14)', opacity: .5, offset: .5 }, { transform: 'translateY(-42%) scale(1.28)', opacity: 0 }], { duration: 340, delay: GO + 20, fill: 'both', easing: 'linear' });
      }
    }

    const move = (from, to) => {
      const img = real(to); if (!img || from === to) return;
      const q = board.chess.get(to), [fx, fy] = at(from), [tx, ty] = at(to), dx = tx - fx, dy = ty - fy, far = Math.hypot(dx, dy);
      const b = box(to, 'mv-go'), pc = copy(img), lean = Math.sign(dx) * Math.min(12, 3 + 3 * Math.abs(dx));
      const tail = document.createElement('i'); tail.className = q && q.color === 'b' ? 'k' : '';
      tail.style.width = Math.min(1.5, far * .75) * 100 + '%'; tail.style.transform = `rotate(${Math.atan2(-dy, -dx)}rad)`;
      b.append(tail, pc); hidden.push(to);
      b.animate([{ transform: `translate(${-dx * 100}%,${-dy * 100}%)` }, { transform: 'none' }], { duration: GO, easing: EASE });
      tail.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: .8, offset: .5 }, { opacity: 0 }], { duration: GO + 25, fill: 'forwards' });
      if (lean) pc.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${lean}deg)`, offset: .1 }, { transform: `rotate(${lean}deg)`, offset: .27 }, { transform: `rotate(${-lean * .95}deg)`, offset: .48 }, { transform: `rotate(${-lean * .4}deg)`, offset: .68 }, { transform: 'rotate(0)' }], { duration: 290, easing: 'linear' });
    };
    if (a.castle) for (const [x, y] of [a.castle.king, a.castle.rook]) a.back ? move(y, x) : move(x, y);   // Chess960
    else {
      move(a.from, a.to);
      if (p && p.type === 'k' && a.from[1] === a.to[1] && Math.abs(FILES.indexOf(a.from[0]) - FILES.indexOf(a.to[0])) === 2) {
        const rank = a.to[1], short = a.from[0] === 'g' || a.to[0] === 'g', home = (short ? 'h' : 'a') + rank, in_ = (short ? 'f' : 'd') + rank;
        a.from[0] === 'e' ? move(home, in_) : move(in_, home);
      }
    }
    hide(); timer = setTimeout(end, ALL);
  };
  board.el.addEventListener('pointerdown', () => end(true), true);   // picking up a piece: everything is in its place at once
}