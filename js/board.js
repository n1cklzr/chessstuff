// The board on screen: drawing, dragging, premoves, arrows and move badges.
// It knows nothing about who is playing; pages call Board.show() and get
// moves back through Board.on.
(function (root) {
  const { squareName, colorOf, parse, other } = Chess;
  const host = $('board');
  const EMPTY = { board: new Array(128).fill(null), last: null, movable: null, turn: 'w', legal: [], premove: false, badge: null, tint: null, arrows: [], stars: [], checked: -1 };
  const on = { move() {}, click: null };
  let s = EMPTY;
  let flipped = false;
  let drawnFlipped = null;
  let selected = -1;
  let drag = null;
  let pre = [];           // queued premoves: { from, to }
  let marks = new Set();  // right-clicked squares
  let arrows = [];        // drawn by the player: 'e2e4'
  const cells = {};       // square -> element
  let pieces = [];        // { el, p, sq }

  const cellOf = (sq) => {
    const r = sq >> 4;
    const f = sq & 7;
    return flipped ? { x: 7 - f, y: 7 - r } : { x: f, y: r };
  };
  const place = (el, sq) => {
    const { x, y } = cellOf(sq);
    el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  };

  // The position with any queued premoves already carried out.
  function virtual() {
    if (!pre.length) return s.board;
    const b = s.board.slice();
    for (const { from, to } of pre) {
      const p = b[from];
      if (!p) continue;
      if (p.toLowerCase() === 'k' && Math.abs(to - from) === 2) {
        const [a, z] = to > from ? [from + 3, from + 1] : [from - 4, from - 1];
        b[z] = b[a];
        b[a] = null;
      }
      b[to] = p.toLowerCase() === 'p' && (to >> 4 === 0 || to >> 4 === 7) ? (p === 'P' ? 'Q' : 'q') : p;
      b[from] = null;
    }
    return b;
  }

  // Could this piece ever make this move? That is all a premove has to satisfy.
  function reaches(p, from, to) {
    const dx = Math.abs((to & 7) - (from & 7));
    const dy = (to >> 4) - (from >> 4);
    const ay = Math.abs(dy);
    if (!dx && !dy) return false;
    switch (p.toLowerCase()) {
      case 'n': return dx * ay === 2;
      case 'b': return dx === ay;
      case 'r': return !dx || !dy;
      case 'q': return dx === ay || !dx || !dy;
      case 'k': return (dx < 2 && ay < 2) || (!dy && dx === 2 && (from & 7) === 4 && [0, 7].includes(from >> 4));
      default: {
        const fwd = p === 'P' ? -1 : 1;
        return (dy === fwd && dx < 2) || (!dx && dy === 2 * fwd && from >> 4 === (p === 'P' ? 6 : 1));
      }
    }
  }

  const myTurn = () => s.movable === 'both' || s.movable === s.turn;
  const premoving = () => s.premove && settings.premoves && s.movable && !myTurn();
  const mine = (p) => !!p && (s.movable === 'both' ? colorOf(p) === s.turn : colorOf(p) === s.movable) && (myTurn() || premoving());

  /* ---------- Drawing ---------- */
  function drawSquares() {
    if (flipped === drawnFlipped) return;
    drawnFlipped = flipped;
    const box = $('squares');
    box.textContent = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const sq = flipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
        const el = document.createElement('div');
        el.className = 'sq' + ((x + y) % 2 ? ' dark' : '');
        if (x === 0) el.innerHTML += `<i class="rank">${squareName(sq)[1]}</i>`;
        if (y === 7) el.innerHTML += `<i class="file">${squareName(sq)[0]}</i>`;
        cells[sq] = el;
        box.append(el);
      }
    }
  }

  // Match on-screen pieces to the wanted position, moving elements where
  // possible so every kind of change (moves, castling, undo) animates.
  function drawPieces(still) {
    const board = virtual();
    const need = [];
    const spare = new Set(pieces);
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88 || !board[sq]) continue;
      const same = pieces.find((e) => e.sq === sq && e.p === board[sq]);
      if (same) spare.delete(same);
      else need.push(sq);
    }
    for (const sq of need) {
      const same = [...spare].filter((e) => e.p === board[sq]);
      let e = same.find((x) => s.last && x.sq === s.last.from && sq === s.last.to) || same[0];
      if (e) spare.delete(e);
      else {
        const el = document.createElement('div');
        el.innerHTML = pieceSVG(board[sq]);
        e = { el, p: board[sq] };
        pieces.push(e);
        $('pieces').append(el);
      }
      e.sq = sq;
    }
    for (const e of spare) e.el.remove();
    pieces = pieces.filter((e) => !spare.has(e));
    for (const e of pieces) {
      if (drag && drag.moved && drag.e === e) continue;
      e.el.className = 'piece' + (mine(e.p) ? ' mine' : '') + (e === still || e.still ? ' still' : '');
      e.still = false;
      place(e.el, e.sq);
    }
  }

  function targets() {
    if (selected < 0) return [];
    if (!premoving()) return s.legal.filter((m) => m.from === selected).map((m) => ({ to: m.to, full: !!m.captured }));
    const board = virtual();
    const out = [];
    for (let sq = 0; sq < 120; sq++) if (!(sq & 0x88) && reaches(board[selected], selected, sq)) out.push({ to: sq, full: !!board[sq] });
    return out;
  }

  function drawMarks() {
    for (const el of Object.values(cells)) {
      el.className = el.className.includes('dark') ? 'sq dark' : 'sq';
      el.style.removeProperty('--tint');
    }
    host.classList.toggle('can-move', myTurn() || !!premoving());
    if (s.last) {
      for (const sq of [s.last.from, s.last.to]) {
        cells[sq].classList.add('last');
        if (s.tint) { cells[sq].classList.add('tint'); cells[sq].style.setProperty('--tint', s.tint); }
      }
    }
    for (const sq of marks) cells[sq].classList.add('marked');
    for (const { from, to } of pre) { cells[from].classList.add('pre'); cells[to].classList.add('pre'); }
    if (s.checked >= 0) cells[s.checked].classList.add('hinted');
    if (selected >= 0) {
      cells[selected].classList.add('sel');
      if (settings.hints) for (const { to, full } of targets()) cells[to].classList.add('hint', full ? 'full' : 'dot');
    }
  }

  const centre = (sq) => { const { x, y } = cellOf(sq); return [x + 0.5, y + 0.5]; };
  function arrow(uci, color) {
    const from = parse(uci.slice(0, 2));
    const to = parse(uci.slice(2, 4));
    const [x1, y1] = centre(from);
    const [x2, y2] = centre(to);
    const dx = x2 - x1;
    const dy = y2 - y1;
    // Knights turn a corner, everything else goes straight.
    const bent = Math.abs(dx * dy) === 2;
    const [cx, cy] = !bent ? [x1, y1] : Math.abs(dx) > Math.abs(dy) ? [x2, y1] : [x1, y2];
    const len = Math.hypot(x2 - cx, y2 - cy);
    const [ux, uy] = [(x2 - cx) / len, (y2 - cy) / len];
    const first = Math.hypot(cx - x1, cy - y1) || 1;
    const start = bent ? `${x1 + (cx - x1) / first * 0.35} ${y1 + (cy - y1) / first * 0.35}L${cx} ${cy}` : `${x1 + ux * 0.35} ${y1 + uy * 0.35}`;
    const head = 0.36;
    const [bx, by] = [x2 - ux * head, y2 - uy * head];
    return `<g fill="${color}" stroke="${color}" opacity=".8"><path d="M${start}L${bx} ${by}" fill="none" stroke-width=".2" stroke-linejoin="miter"/><path stroke="none" d="M${x2} ${y2}L${bx - uy * 0.26} ${by + ux * 0.26}L${bx + uy * 0.26} ${by - ux * 0.26}z"/></g>`;
  }

  function drawOverlay() {
    let out = s.arrows.map((a) => arrow(a.uci, a.color || '#81b64c')).join('') + arrows.map((a) => arrow(a, '#ffaa00')).join('');
    for (const sq of s.stars) { const { x, y } = cellOf(sq); out += `<svg class="star" x="${x + 0.18}" y="${y + 0.18}" width=".64" height=".64" viewBox="0 0 24 24"><path fill="#f7c631" stroke="#a87c0c" stroke-width="1.2" stroke-linejoin="round" d="M12 2l3 6.6 7 .8-5.200 4.800 1.4 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z"/></svg>`; }
    if (s.badge) {
      const { x, y } = cellOf(s.badge.sq);
      out += `<svg class="pop" x="${Math.min(x + 0.72, 7.6)}" y="${Math.max(y - 0.2, -0.02)}" width=".44" height=".44" viewBox="0 0 24 24">${s.badge.svg}</svg>`;
    }
    if ($('overlay').lastHTML !== out) { $('overlay').lastHTML = out; $('overlay').innerHTML = out; }
  }

  function draw(still) {
    drawSquares();
    drawPieces(still);
    drawMarks();
    drawOverlay();
  }

  /* ---------- What pages use ---------- */
  function show(next) {
    const moved = next.board !== s.board;
    s = { ...EMPTY, ...next };
    if (!s.movable || !s.premove || !settings.premoves) pre = [];
    const at = selected >= 0 ? virtual()[selected] : null;
    if (selected >= 0 && !(at && mine(at))) dropAll();
    if (moved) { closePromotion(); if (next.board !== EMPTY.board) clearDrawings(); }
    draw();
  }

  function dropAll() {
    if (drag) drag.e.el.classList.remove('drag');
    drag = null;
    selected = -1;
    closePromotion();
  }
  function clearDrawings() { marks = new Set(); arrows = []; }

  // The next queued premove, if it turned out to be legal. If not, all go.
  function takePremove() {
    if (!pre.length) return null;
    const { from, to } = pre.shift();
    const options = s.legal.filter((m) => m.from === from && m.to === to);
    if (!options.length) { pre = []; draw(); return null; }
    return options.find((m) => m.promo === 'q') || options[0];
  }

  // Flash the king when a move would leave it in check.
  function warn() {
    const king = s.board.indexOf(s.turn === 'w' ? 'K' : 'k');
    if (king < 0) return;
    const el = cells[king];
    el.classList.remove('warn');
    void el.offsetWidth;
    el.classList.add('warn');
    sound('illegal');
  }

  /* ---------- Input: drag, or tap then tap ---------- */
  function squareAt(ev) {
    const box = host.getBoundingClientRect();
    const x = Math.floor(((ev.clientX - box.left) / box.width) * 8);
    const y = Math.floor(((ev.clientY - box.top) / box.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
    return flipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
  }

  // Returns true if the target was a fine place for the selected piece.
  function tryMove(to, dropped) {
    if (to < 0 || selected < 0) return false;
    if (premoving()) {
      if (!reaches(virtual()[selected], selected, to)) return false;
      pre.push({ from: selected, to });
      selected = -1;
      sound('premove');
      if (dropped) dropped.still = true;
      draw();
      return true;
    }
    const options = s.legal.filter((m) => m.from === selected && m.to === to);
    if (!options.length) {
      if (to !== selected && s.inCheck && reaches(s.board[selected], selected, to)) warn();
      return false;
    }
    if (dropped) dropped.still = true;
    const send = (m) => { selected = -1; on.move(m); };
    if (options.length === 1) send(options[0]);
    else if (settings.autoQueen) send(options.find((m) => m.promo === 'q'));
    else askPromotion(options, to, send);
    return true;
  }

  function closePromotion() { $('promo').hidden = true; }
  function askPromotion(options, to, send) {
    const { x, y } = cellOf(to);
    const box = $('promo');
    const down = y === 0;
    box.innerHTML = `<div class="choices${down ? '' : ' up'}" style="left:${x * 12.5}%">${['q', 'n', 'r', 'b'].map((t) => `<button data-promo="${t}" aria-label="${{ q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[t]}">${pieceSVG(s.turn === 'w' ? t.toUpperCase() : t)}</button>`).join('')}<button class="cancel" aria-label="Cancel">${icon('close')}</button></div>`;
    box.hidden = false;
    box.onclick = (ev) => {
      const b = ev.target.closest('[data-promo]');
      closePromotion();
      if (b) send(options.find((m) => m.promo === b.dataset.promo));
      else { selected = -1; draw(); }
    };
  }

  let sketch = -1; // where a right-button drag began
  host.addEventListener('contextmenu', (ev) => ev.preventDefault());
  host.addEventListener('pointerdown', (ev) => {
    if (!$('promo').hidden) return;
    const sq = squareAt(ev);
    if (sq < 0) return;
    if (ev.button === 2) {
      if (drag) { cancelDrag(); return; }
      if (pre.length) { pre = []; draw(); return; }
      sketch = sq;
      return;
    }
    if (ev.button !== 0 || drag) return;
    if (marks.size || arrows.length) { clearDrawings(); draw(); }
    if (on.click && on.click()) return;
    if (selected >= 0 && selected !== sq && tryMove(sq)) return;
    const p = virtual()[sq];
    if (!mine(p)) {
      if (selected < 0 && pre.length) pre = [];
      selected = -1;
      draw();
      return;
    }
    drag = { e: pieces.find((e) => e.sq === sq), id: ev.pointerId, again: selected === sq, x: ev.clientX, y: ev.clientY, moved: false };
    selected = sq;
    host.setPointerCapture(ev.pointerId);
    drawMarks();
  });

  host.addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 4) return;
    drag.moved = true;
    const box = host.getBoundingClientRect();
    const half = box.width / 16;
    drag.e.el.classList.add('drag');
    const x = Math.max(0, Math.min(box.width, ev.clientX - box.left));
    const y = Math.max(0, Math.min(box.height, ev.clientY - box.top));
    drag.e.el.style.transform = `translate(${x - half}px, ${y - half}px)`;
    const over = squareAt(ev);
    for (const [sq, el] of Object.entries(cells)) el.classList.toggle('over', Number(sq) === over);
  });

  function cancelDrag() {
    if (!drag) return;
    const { e } = drag;
    drag = null;
    e.el.classList.remove('drag');
    place(e.el, e.sq);
    drawMarks();
  }

  host.addEventListener('pointerup', (ev) => {
    if (ev.button === 2 && sketch >= 0) {
      const from = sketch;
      const to = squareAt(ev);
      sketch = -1;
      if (to === from) { if (!marks.delete(from)) marks.add(from); }
      else if (to >= 0) {
        const a = squareName(from) + squareName(to);
        arrows = arrows.includes(a) ? arrows.filter((x) => x !== a) : [...arrows, a];
      }
      draw();
      return;
    }
    if (!drag || ev.pointerId !== drag.id) return;
    const { e, moved, again } = drag;
    if (!moved) {
      drag = null;
      if (again) selected = -1;
      drawMarks();
      return;
    }
    const to = squareAt(ev);
    drag = null;
    e.el.classList.remove('drag');
    if (!tryMove(to, e)) { e.el.classList.add('still'); place(e.el, e.sq); drawMarks(); }
    else if (!$('promo').hidden) { e.el.classList.add('still'); place(e.el, parseCell(to)); }
  });
  const parseCell = (sq) => sq;
  host.addEventListener('pointercancel', () => { sketch = -1; cancelDrag(); });

  Settings.onChange(() => { if (!settings.premoves) pre = []; draw(); });

  root.Board = {
    show,
    on,
    takePremove,
    warn,
    clearPremoves() { if (pre.length) { pre = []; draw(); } },
    premoves: () => pre.length,
    cancel() { dropAll(); draw(); },
    flip(to = !flipped) { if (to !== flipped) { dropAll(); flipped = to; draw(); } },
    flipped: () => flipped,
    other,
  };
})(self);
