(function () {
  const $ = (id) => document.getElementById(id);
  const app = document.querySelector('.app');
  const { squareName: name, colorOf, other } = Chess;
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9 };

  // Storage can be blocked (private mode, embeds), so never let it break play.
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem('chess.' + key)); } catch { return null; } },
    set(key, v) {
      try {
        if (v === null) localStorage.removeItem('chess.' + key);
        else localStorage.setItem('chess.' + key, JSON.stringify(v));
      } catch { /* not saved */ }
    },
  };

  /* ---------- Settings ---------- */
  const settings = {
    board: 'green', theme: 'system', sound: true, hints: true, coords: true,
    animate: true, autoQueen: false, ...store.get('settings'),
  };
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');

  function applySettings() {
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && darkQuery.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    $('board').dataset.board = settings.board;
    $('board').dataset.coords = settings.coords;
    $('board').dataset.animate = settings.animate;
  }
  darkQuery.addEventListener('change', applySettings);
  $('screen-settings').querySelectorAll('input').forEach((el) => {
    if (el.type === 'checkbox') el.checked = settings[el.name];
    else el.checked = settings[el.name] === el.value;
    el.addEventListener('change', () => {
      settings[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      store.set('settings', settings);
      applySettings();
      drawMarks();
      if (el.name === 'sound' && el.checked) sound('move');
    });
  });

  /* ---------- Sound: short synthesized wood taps ---------- */
  let audio;
  function tap(at, freq, volume) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, at + 0.07);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.1);
    osc.connect(gain).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.11);
  }
  function sound(kind) {
    if (!settings.sound) return;
    try {
      audio = audio || new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      const t = audio.currentTime + 0.01;
      if (kind === 'move') tap(t, 320, 0.35);
      if (kind === 'capture') { tap(t, 420, 0.4); tap(t + 0.045, 220, 0.4); }
      if (kind === 'check') { tap(t, 520, 0.35); tap(t + 0.09, 700, 0.3); }
      if (kind === 'end') { tap(t, 392, 0.35); tap(t + 0.14, 330, 0.35); tap(t + 0.28, 262, 0.4); }
    } catch { /* no audio available */ }
  }

  /* ---------- State ---------- */
  let game = new Chess();
  let me = 'w';
  let flipped = false;
  let result = null;    // { winner, reason } once finished
  let playing = false;  // a game exists (finished or not)
  let sans = [];
  let boards = [game.board.slice()]; // one snapshot per ply, for browsing
  let view = 0;         // which ply is on screen
  let legal = [];
  let selected = -1;
  let botTimer = 0;

  const live = () => view === boards.length - 1;
  const canMove = () => app.dataset.screen === 'game' && playing && !result && live() && game.turn === me;

  /* ---------- Board drawing ---------- */
  const squares = {}; // screen cell index -> element
  let pieceEls = [];  // { el, p, sq }

  const cellOf = (sq) => {
    const r = sq >> 4;
    const f = sq & 7;
    return flipped ? { x: 7 - f, y: 7 - r } : { x: f, y: r };
  };
  const place = (el, sq) => {
    const { x, y } = cellOf(sq);
    el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  };

  function drawSquares() {
    $('squares').textContent = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const sq = flipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
        const el = document.createElement('div');
        el.className = 'sq' + ((x + y) % 2 ? ' dark' : '');
        if (x === 0) el.innerHTML += `<i class="rank">${name(sq)[1]}</i>`;
        if (y === 7) el.innerHTML += `<i class="file">${name(sq)[0]}</i>`;
        squares[sq] = el;
        $('squares').append(el);
      }
    }
  }

  // Match on-screen pieces to the wanted position, moving elements where
  // possible so every kind of change (moves, castling, undo) animates.
  function drawPieces() {
    const board = boards[view];
    const need = [];
    const spare = new Set(pieceEls);
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88 || !board[sq]) continue;
      const same = pieceEls.find((e) => e.sq === sq && e.p === board[sq]);
      if (same) spare.delete(same);
      else need.push(sq);
    }
    for (const sq of need) {
      let e = [...spare].find((s) => s.p === board[sq]);
      if (e) spare.delete(e);
      else {
        const el = document.createElement('div');
        el.innerHTML = pieceSVG(board[sq]);
        e = { el, p: board[sq] };
        pieceEls.push(e);
        $('pieces').append(el);
      }
      e.sq = sq;
    }
    for (const e of spare) e.el.remove();
    pieceEls = pieceEls.filter((e) => !spare.has(e));
    for (const e of pieceEls) {
      e.el.className = 'piece' + (colorOf(e.p) === me ? ' mine' : '');
      place(e.el, e.sq);
    }
  }

  function drawMarks() {
    for (const el of Object.values(squares)) el.classList.remove('last', 'sel', 'hint', 'full', 'check', 'over');
    app.classList.toggle('can-move', canMove());
    if (view > 0) {
      const { m } = game.history[view - 1];
      squares[m.from].classList.add('last');
      squares[m.to].classList.add('last');
    }
    if (/[+#]$/.test(sans[view - 1] || '')) {
      squares[boards[view].indexOf(view % 2 ? 'k' : 'K')].classList.add('check');
    }
    if (selected >= 0) {
      squares[selected].classList.add('sel');
      if (settings.hints) {
        for (const m of legal) {
          if (m.from !== selected) continue;
          squares[m.to].classList.add('hint');
          if (m.captured) squares[m.to].classList.add('full');
        }
      }
    }
  }

  function drawPlayers() {
    const board = boards[view];
    const count = {};
    let balance = 0;
    for (let sq = 0; sq < 120; sq++) {
      const p = !(sq & 0x88) && board[sq];
      if (!p) continue;
      count[p] = (count[p] || 0) + 1;
      balance += (VALUE[p.toLowerCase()] || 0) * (colorOf(p) === 'w' ? 1 : -1);
    }
    const FULL = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const fill = (el, color) => {
      const cast = (t) => (color === 'w' ? t : t.toUpperCase()); // enemy pieces
      let taken = '';
      for (const t of 'pnbrq') taken += pieceSVG(cast(t)).repeat(Math.max(0, FULL[t] - (count[cast(t)] || 0)));
      const lead = color === 'w' ? balance : -balance;
      const isMe = color === me;
      el.innerHTML = `<span class="avatar">${pieceSVG(color === 'w' ? 'K' : 'k')}</span>
        <strong>${isMe ? 'You' : 'Beginner'}</strong>${isMe ? '' : '<span class="rating">500</span>'}
        <span class="taken">${taken}${lead > 0 ? `<b>+${lead}</b>` : ''}</span>`;
    };
    fill($('player-top'), flipped ? 'w' : 'b');
    fill($('player-bottom'), flipped ? 'b' : 'w');
  }

  function drawMoves() {
    const list = $('moves');
    list.textContent = '';
    for (let i = 0; i < sans.length; i += 2) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="num">${i / 2 + 1}.</span>`;
      for (let j = i; j < i + 2; j++) {
        const cell = document.createElement(j < sans.length ? 'button' : 'span');
        if (j < sans.length) {
          cell.textContent = sans[j];
          cell.classList.toggle('on', j + 1 === view);
          cell.addEventListener('click', () => show(j + 1));
        }
        li.append(cell);
      }
      list.append(li);
    }
    const on = list.querySelector('.on');
    if (on) {
      list.scrollTop = on.offsetTop - list.clientHeight / 2;
      list.scrollLeft = on.offsetLeft - list.clientWidth / 2;
    } else list.scrollTop = list.scrollLeft = 0;
  }

  function drawStatus() {
    let text = game.turn === me ? 'Your move' : 'Beginner is thinking';
    if (result) text = !result.winner ? 'Draw' : result.winner === me ? 'You won' : 'You lost';
    $('status').textContent = text;
    $('over').hidden = !result;
    if (result) $('over-reason').textContent = `By ${result.reason}.`;
    $('undo').disabled = !!result || !game.history.some((h) => colorOf(h.m.piece) === me);
    $('resign').disabled = !!result;
    disarmResign();
    $('nav-first').disabled = $('nav-prev').disabled = view === 0;
    $('nav-last').disabled = $('nav-next').disabled = live();
  }

  function draw() {
    drawPieces();
    drawMarks();
    drawPlayers();
    drawMoves();
    drawStatus();
  }

  function show(ply) {
    cancelInput();
    view = Math.max(0, Math.min(boards.length - 1, ply));
    draw();
  }

  /* ---------- Game flow ---------- */
  function newGame(color, moves = []) {
    clearTimeout(botTimer);
    cancelInput();
    game = new Chess();
    me = color;
    flipped = me === 'b';
    result = null;
    playing = true;
    sans = [];
    boards = [game.board.slice()];
    for (const u of moves) {
      const m = game.find(u);
      if (!m) break;
      record(m);
    }
    result = game.result();
    view = boards.length - 1;
    drawSquares();
    go('game');
    nextTurn();
  }

  function record(m) {
    sans.push(game.san(m));
    game.play(m);
    boards.push(game.board.slice());
  }

  function save() {
    store.set('game', playing && !result && game.history.length
      ? { me, moves: game.history.map((h) => Chess.uci(h.m)) } : null);
  }

  function commit(m) {
    const wasLive = live();
    record(m);
    result = game.result();
    if (wasLive || result) view = boards.length - 1;
    sound(result ? 'end' : game.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
    nextTurn();
  }

  function nextTurn() {
    selected = -1;
    legal = result ? [] : game.moves();
    save();
    draw();
    clearTimeout(botTimer);
    if (!result && game.turn !== me && app.dataset.screen === 'game') {
      botTimer = setTimeout(() => commit(Bot.pick(game, 500)), 500 + Math.random() * 900);
    }
  }

  // Take back to the player's previous decision, bot reply included.
  function undo() {
    clearTimeout(botTimer);
    cancelInput();
    do {
      game.undo();
      sans.pop();
      boards.pop();
    } while (game.turn !== me);
    view = boards.length - 1;
    nextTurn();
  }

  let resignTimer = 0;
  function disarmResign() {
    clearTimeout(resignTimer);
    $('resign').textContent = 'Resign';
  }
  $('resign').addEventListener('click', () => {
    if ($('resign').textContent === 'Resign') {
      $('resign').textContent = 'Confirm?';
      resignTimer = setTimeout(disarmResign, 3000);
      return;
    }
    result = { winner: other(me), reason: 'resignation' };
    sound('end');
    nextTurn();
  });

  /* ---------- Input: drag, or tap then tap ---------- */
  let drag = null;

  function squareAt(ev) {
    const box = $('board').getBoundingClientRect();
    const x = Math.floor(((ev.clientX - box.left) / box.width) * 8);
    const y = Math.floor(((ev.clientY - box.top) / box.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return -1;
    return flipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
  }

  function cancelInput() {
    if (drag) {
      drag.e.el.classList.remove('drag');
      place(drag.e.el, drag.e.sq);
    }
    drag = null;
    selected = -1;
    $('promo').hidden = true;
  }

  // Returns true if the target was a legal move for the selected piece.
  function tryMove(to) {
    const options = legal.filter((m) => m.from === selected && m.to === to);
    if (!options.length) return false;
    if (options.length === 1) commit(options[0]);
    else if (settings.autoQueen) commit(options.find((m) => m.promo === 'q'));
    else askPromotion(options, to);
    return true;
  }

  function askPromotion(options, to) {
    const { x, y } = cellOf(to);
    const box = $('promo');
    box.textContent = '';
    ['q', 'n', 'r', 'b'].forEach((t, i) => {
      const m = options.find((o) => o.promo === t);
      const b = document.createElement('button');
      b.innerHTML = pieceSVG(me === 'w' ? t.toUpperCase() : t);
      b.setAttribute('aria-label', { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[t]);
      b.style.left = x * 12.5 + '%';
      b.style.top = (y === 0 ? i : 7 - i) * 12.5 + '%';
      b.addEventListener('click', () => { box.hidden = true; commit(m); });
      box.append(b);
    });
    box.hidden = false;
  }
  $('promo').addEventListener('click', (ev) => {
    if (ev.target !== $('promo')) return;
    cancelInput();
    drawMarks();
  });

  $('board').addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0 || drag || !$('promo').hidden) return;
    if (playing && !live() && app.dataset.screen === 'game') { show(boards.length - 1); return; }
    if (!canMove()) return;
    const sq = squareAt(ev);
    if (selected >= 0 && tryMove(sq)) return;
    const p = game.board[sq];
    if (!p || colorOf(p) !== me) {
      selected = -1;
      drawMarks();
      return;
    }
    drag = { e: pieceEls.find((e) => e.sq === sq), id: ev.pointerId, again: selected === sq, x: ev.clientX, y: ev.clientY, moved: false };
    selected = sq;
    $('board').setPointerCapture(ev.pointerId);
    drawMarks();
  });

  $('board').addEventListener('pointermove', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 5) return;
    drag.moved = true;
    const box = $('board').getBoundingClientRect();
    const half = box.width / 16;
    drag.e.el.classList.add('drag');
    drag.e.el.style.transform = `translate(${ev.clientX - box.left - half}px, ${ev.clientY - box.top - half}px)`;
    const over = squareAt(ev);
    for (const [sq, el] of Object.entries(squares)) el.classList.toggle('over', Number(sq) === over);
  });

  $('board').addEventListener('pointerup', (ev) => {
    if (!drag || ev.pointerId !== drag.id) return;
    const { e, moved, again } = drag;
    drag = null;
    if (!moved) {
      if (again) selected = -1;
      drawMarks();
      return;
    }
    const to = squareAt(ev);
    if (!tryMove(to)) {
      e.el.classList.remove('drag');
      place(e.el, e.sq);
      drawMarks();
    } else if (!$('promo').hidden) {
      e.el.classList.remove('drag');
      place(e.el, e.sq);
    }
  });
  $('board').addEventListener('pointercancel', () => { cancelInput(); drawMarks(); });

  /* ---------- Screens ---------- */
  function go(screen) {
    app.dataset.screen = screen;
    for (const s of ['menu', 'setup', 'settings', 'game']) $('screen-' + s).hidden = s !== screen;
    if (screen === 'menu') {
      const saved = store.get('game');
      const open = (playing && !result && game.history.length > 0) || !!saved;
      $('continue').hidden = !open;
      $('play').classList.toggle('primary', !open);
      $('play').textContent = open ? 'New game' : 'Play bot';
    }
  }

  function toMenu() {
    clearTimeout(botTimer);
    cancelInput();
    drawMarks();
    go('menu');
  }

  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', toMenu));
  $('play').addEventListener('click', () => go('setup'));
  $('open-settings').addEventListener('click', () => go('settings'));
  $('continue').addEventListener('click', () => {
    if (playing && !result) { go('game'); view = boards.length - 1; nextTurn(); return; }
    const saved = store.get('game');
    newGame(saved.me, saved.moves);
  });
  $('start').addEventListener('click', () => {
    const c = document.querySelector('[name=color]:checked').value;
    newGame(c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c);
  });
  $('rematch').addEventListener('click', () => go('setup'));
  $('undo').addEventListener('click', undo);
  $('flip').addEventListener('click', () => {
    cancelInput();
    flipped = !flipped;
    drawSquares();
    draw();
  });
  $('nav-first').addEventListener('click', () => show(0));
  $('nav-prev').addEventListener('click', () => show(view - 1));
  $('nav-next').addEventListener('click', () => show(view + 1));
  $('nav-last').addEventListener('click', () => show(boards.length - 1));
  addEventListener('keydown', (ev) => {
    if (app.dataset.screen !== 'game' || ev.target.matches('input')) return;
    if (ev.key === 'ArrowLeft') show(view - 1);
    else if (ev.key === 'ArrowRight') show(view + 1);
    else if (ev.key === 'Escape') { cancelInput(); drawMarks(); }
  });

  $('setup-avatar').innerHTML = pieceSVG('p');
  applySettings();
  drawSquares();
  draw();
  go('menu');
})();
