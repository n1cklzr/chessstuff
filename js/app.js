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
      if (el.name === 'animate') demoStep();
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
  let foe = ROSTER[1];  // the bot being played, or null for two players

  const turnOwner = () => (foe ? me : game.turn); // whose pieces may be moved
  const inGame = () => app.dataset.screen === 'game';
  const live = () => view === boards.length - 1;
  const canMove = () => inGame() && playing && !result && live() && game.turn === turnOwner();

  /* ---------- Bots: results against each, and who is next ---------- */
  const record = store.get('record') || {}; // rating -> { w, l, d }
  const beaten = (bot) => (record[bot.rating]?.w || 0) > 0;
  const nextBot = () => ROSTER.find((b) => !beaten(b)) || ROSTER[ROSTER.length - 1];
  const avatar = (bot) => `<span class="avatar" style="background:${bot.color}">${pieceSVG(bot.piece.toUpperCase())}</span>`;

  function noteResult() {
    if (!foe) return;
    const r = (record[foe.rating] = record[foe.rating] || { w: 0, l: 0, d: 0 });
    r[!result.winner ? 'd' : result.winner === me ? 'w' : 'l']++;
    store.set('record', record);
  }

  /* ---------- Demo: two bots play on the board behind the menus ---------- */
  const demo = { game: new Chess(), w: null, b: null, sans: [], timer: 0 };
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function demoStep() {
    clearTimeout(demo.timer);
    if (inGame() || !settings.animate || still.matches) return;
    let wait = 1300;
    if (!document.hidden) {
      if (!demo.w || demo.game.result() || demo.sans.length >= 160) {
        const i = Math.floor(Math.random() * 3); // the slower thinkers stay out
        const pair = [ROSTER[i], ROSTER[i + 1]];
        if (Math.random() < 0.5) pair.reverse();
        [demo.w, demo.b] = pair;
        demo.game = new Chess();
        demo.sans = [];
      } else {
        const m = Bot.pick(demo.game, (demo.game.turn === 'w' ? demo.w : demo.b).rating);
        demo.sans.push(demo.game.san(m));
        demo.game.play(m);
        if (demo.game.result()) wait = 4000;
      }
      drawBoard();
    }
    demo.timer = setTimeout(demoStep, wait);
  }

  // What the board shows right now: the real game, or the demo behind menus.
  function shown() {
    if (!inGame()) {
      const h = demo.game.history;
      return { board: demo.game.board, last: h.length ? h[h.length - 1].m : null, san: demo.sans[h.length - 1], ply: h.length, w: demo.w, b: demo.b };
    }
    const you = { name: 'You', piece: 'k' };
    const side = (c) => (!foe ? { name: c === 'w' ? 'White' : 'Black', piece: 'k' } : c === me ? you : foe);
    return { board: boards[view], last: view ? game.history[view - 1].m : null, san: sans[view - 1], ply: view, w: side('w'), b: side('b') };
  }

  /* ---------- Board drawing ---------- */
  const squares = {}; // screen cell index -> element
  let pieceEls = [];  // { el, p, sq }

  const cellOf = (sq) => {
    const r = sq >> 4;
    const f = sq & 7;
    return drawnFlipped ? { x: 7 - f, y: 7 - r } : { x: f, y: r };
  };
  const place = (el, sq) => {
    const { x, y } = cellOf(sq);
    el.style.transform = `translate(${x * 100}%, ${y * 100}%)`;
  };

  let drawnFlipped = null;
  function drawSquares() {
    const want = inGame() && flipped;
    if (want === drawnFlipped) return;
    drawnFlipped = want;
    $('squares').textContent = '';
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const sq = want ? (7 - y) * 16 + 7 - x : y * 16 + x;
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
    const { board } = shown();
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
      e.el.className = 'piece' + (colorOf(e.p) === turnOwner() ? ' mine' : '');
      place(e.el, e.sq);
    }
  }

  function drawMarks() {
    for (const el of Object.values(squares)) el.classList.remove('last', 'sel', 'hint', 'full', 'check', 'over');
    app.classList.toggle('can-move', canMove());
    const { board, last, san, ply } = shown();
    if (last) {
      squares[last.from].classList.add('last');
      squares[last.to].classList.add('last');
    }
    if (/[+#]$/.test(san || '')) {
      squares[board.indexOf(ply % 2 ? 'k' : 'K')].classList.add('check');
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
    const { board, ...people } = shown();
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
      const who = people[color];
      if (!who) { el.innerHTML = ''; return; } // the demo has not started
      const face = who.rating ? avatar(who) : `<span class="avatar">${pieceSVG(color === 'w' ? 'K' : 'k')}</span>`;
      el.innerHTML = `${face}<strong>${who.name}</strong>${who.rating ? `<span class="rating">${who.rating}</span>` : ''}
        <span class="taken">${taken}${lead > 0 ? `<b>+${lead}</b>` : ''}</span>`;
    };
    fill($('player-top'), drawnFlipped ? 'w' : 'b');
    fill($('player-bottom'), drawnFlipped ? 'b' : 'w');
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
    const side = (c) => (c === 'w' ? 'White' : 'Black');
    let text = !foe ? `${side(game.turn)} to move` : game.turn === me ? 'Your move' : `${foe.name} is thinking`;
    if (result) {
      text = !result.winner ? 'Draw' : !foe ? `${side(result.winner)} won`
        : result.winner === me ? `You beat ${foe.name}` : `${foe.name} won`;
      const up = foe && result.winner === me ? ROSTER[ROSTER.indexOf(foe) + 1] : null;
      $('next').hidden = !up;
      if (up) $('next').textContent = `Play ${up.name}, ${up.rating}`;
      $('rematch').classList.toggle('primary', !up);
    }
    $('status').textContent = text;
    $('over').hidden = !result;
    if (result) $('over-reason').textContent = `By ${result.reason}.`;
    $('undo').disabled = !!result || !game.history.some((h) => !foe || colorOf(h.m.piece) === me);
    $('resign').disabled = !!result;
    disarmResign();
    $('nav-first').disabled = $('nav-prev').disabled = view === 0;
    $('nav-last').disabled = $('nav-next').disabled = live();
  }

  function drawBoard() {
    drawSquares();
    drawPieces();
    drawMarks();
    drawPlayers();
  }

  function draw() {
    drawBoard();
    drawMoves();
    drawStatus();
  }

  function show(ply) {
    cancelInput();
    view = Math.max(0, Math.min(boards.length - 1, ply));
    draw();
  }

  /* ---------- Game flow ---------- */
  function newGame(opponent, color, moves = []) {
    foe = opponent;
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
      addMove(m);
    }
    result = game.result();
    view = boards.length - 1;
    go('game');
    nextTurn();
  }

  function addMove(m) {
    sans.push(game.san(m));
    game.play(m);
    boards.push(game.board.slice());
  }

  function save() {
    store.set('game', playing && !result && game.history.length
      ? { me, bot: foe ? foe.rating : null, moves: game.history.map((h) => Chess.uci(h.m)) } : null);
  }

  function commit(m) {
    const wasLive = live();
    addMove(m);
    result = game.result();
    if (result) noteResult();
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
    if (!result && foe && game.turn !== me && inGame()) {
      botTimer = setTimeout(() => commit(Bot.pick(game, foe.rating)), 500 + Math.random() * 900);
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
    } while (foe && game.turn !== me);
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
    result = { winner: other(turnOwner()), reason: 'resignation' };
    noteResult();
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
    return drawnFlipped ? (7 - y) * 16 + 7 - x : y * 16 + x;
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
      b.innerHTML = pieceSVG(game.turn === 'w' ? t.toUpperCase() : t);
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
    if (playing && !live() && inGame()) { show(boards.length - 1); return; }
    if (!canMove()) return;
    const sq = squareAt(ev);
    if (selected >= 0 && tryMove(sq)) return;
    const p = game.board[sq];
    if (!p || colorOf(p) !== turnOwner()) {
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
    if (screen === 'menu') drawMenu();
    if (screen === 'setup') drawSetup();
    clearTimeout(demo.timer);
    if (screen !== 'game') {
      drawBoard();
      demo.timer = setTimeout(demoStep, 700);
    }
    scrollTo(0, 0);
  }

  // The unfinished game, whether it is in memory or left from another visit.
  const botByRating = (r) => (r === null ? null : ROSTER.find((b) => b.rating === r) || ROSTER[1]);

  function drawMenu() {
    const saved = store.get('game') || (playing && !result && game.history.length
      ? { bot: foe ? foe.rating : null, moves: game.history } : null);
    $('continue').hidden = !saved;
    if (saved) {
      const bot = botByRating(saved.bot === undefined ? 500 : saved.bot);
      $('continue-info').textContent = `${bot ? 'Against ' + bot.name : 'Two players'}, move ${Math.floor(saved.moves.length / 2) + 1}`;
      $('continue-avatar').innerHTML = pieceSVG(bot ? bot.piece.toUpperCase() : 'K');
    }
    $('continue').classList.toggle('main', !!saved);
    $('play').classList.toggle('main', !saved);
    const won = ROSTER.filter(beaten).length;
    $('play-info').textContent = `${ROSTER.length} opponents, ${ROSTER[0].rating} to ${ROSTER[ROSTER.length - 1].rating}`;
    $('ladder-title').textContent = won === ROSTER.length ? 'You have beaten every bot'
      : won ? `${won} of ${ROSTER.length} bots beaten. Next: ${nextBot().name}` : 'Can you beat all five?';
    $('ladder').textContent = '';
    for (const bot of ROSTER) {
      const b = document.createElement('button');
      b.className = beaten(bot) ? 'beaten' : '';
      b.innerHTML = `${avatar(bot)}<span>${bot.rating}</span>`;
      b.setAttribute('aria-label', `${bot.name}, ${bot.rating}${beaten(bot) ? ', beaten' : ''}`);
      b.addEventListener('click', () => { chosen = bot; go('setup'); });
      $('ladder').append(b);
    }
  }

  let chosen = null;
  function drawSetup() {
    chosen = chosen || nextBot();
    $('bots').textContent = '';
    for (const bot of ROSTER) {
      const r = record[bot.rating];
      const label = document.createElement('label');
      label.innerHTML = `<input type="radio" name="bot" value="${bot.rating}">
        <span class="bot">${avatar(bot)}<span><strong>${bot.name}</strong> <span class="rating">${bot.rating}</span>
        <small>${bot.about}</small></span>${r ? `<small class="score">${r.w} won<br>${r.l} lost</small>` : ''}</span>`;
      const input = label.querySelector('input');
      input.checked = bot === chosen;
      input.addEventListener('change', () => { chosen = bot; });
      $('bots').append(label);
    }
  }

  function toMenu() {
    clearTimeout(botTimer);
    cancelInput();
    chosen = null;
    go('menu');
  }

  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', toMenu));
  $('play').addEventListener('click', () => go('setup'));
  $('two').addEventListener('click', () => newGame(null, 'w'));
  $('open-settings').addEventListener('click', () => go('settings'));
  $('continue').addEventListener('click', () => {
    if (playing && !result && game.history.length) {
      go('game');
      view = boards.length - 1;
      nextTurn();
      return;
    }
    const saved = store.get('game');
    newGame(botByRating(saved.bot === undefined ? 500 : saved.bot), saved.me, saved.moves);
  });
  $('start').addEventListener('click', () => {
    const c = document.querySelector('[name=color]:checked').value;
    newGame(chosen, c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c);
  });
  // A rematch swaps colors, as over a real board.
  $('rematch').addEventListener('click', () => newGame(foe, foe ? other(me) : 'w'));
  $('next').addEventListener('click', () => newGame(ROSTER[ROSTER.indexOf(foe) + 1], me));
  $('undo').addEventListener('click', undo);
  $('flip').addEventListener('click', () => {
    cancelInput();
    flipped = !flipped;
    draw();
  });
  $('nav-first').addEventListener('click', () => show(0));
  $('nav-prev').addEventListener('click', () => show(view - 1));
  $('nav-next').addEventListener('click', () => show(view + 1));
  $('nav-last').addEventListener('click', () => show(boards.length - 1));
  addEventListener('keydown', (ev) => {
    if (!inGame() || ev.target.matches('input')) return;
    if (ev.key === 'ArrowLeft') show(view - 1);
    else if (ev.key === 'ArrowRight') show(view + 1);
    else if (ev.key === 'Escape') { cancelInput(); drawMarks(); }
  });

  $('play-avatar').innerHTML = pieceSVG('N');
  $('two-avatar').innerHTML = pieceSVG('K') + pieceSVG('k');
  applySettings();
  go('menu');
})();
