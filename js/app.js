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
  let foe = null;       // a bot, an online friend, or null for two players here

  // The analysis page borrows the board: it supplies what to show and takes moves.
  let viewer = null;
  const current = () => (viewer ? viewer.game() : game);
  const turnOwner = () => (viewer ? current().turn : foe ? me : game.turn); // whose pieces may be moved
  const inGame = () => app.dataset.screen === 'game';
  const live = () => view === boards.length - 1;
  const canMove = () => (viewer ? app.dataset.screen === 'analysis' : inGame() && playing && !result && live() && game.turn === turnOwner());

  /* ---------- Results against each bot ---------- */
  const OLD_IDS = { 250: 'pip', 500: 'milo', 800: 'nora', 1100: 'otto', 1400: 'vera' }; // from the first version
  const record = {}; // bot id -> { w, l, d }
  for (const [id, r] of Object.entries(store.get('record') || {})) record[OLD_IDS[id] || id] = r;
  const beaten = (bot) => (record[bot.id]?.w || 0) > 0;
  const avatar = (who) => `<span class="avatar">${portrait(who)}</span>`;

  function noteResult() {
    if (!foe || foe.online) return;
    const r = (record[foe.id] = record[foe.id] || { w: 0, l: 0, d: 0 });
    r[!result.winner ? 'd' : result.winner === me ? 'w' : 'l']++;
    store.set('record', record);
    Friends.saveBots(record);
  }

  /* ---------- Characters talk ---------- */
  let chat = '';
  function say(kind, chance = 1) {
    const lines = foe && foe.lines && foe.lines[kind];
    if (lines && Math.random() < chance) chat = lines[Math.floor(Math.random() * lines.length)];
  }

  // What the board shows: the game, or a still board behind the settings.
  function shown() {
    if (viewer) return viewer.shown();
    const you = { name: 'You' };
    const side = (c) => (!foe ? { name: c === 'w' ? 'White' : 'Black' } : c === me ? you : foe);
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
    const want = flipped;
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
      const face = who.rating ? avatar(who) : `<span class="avatar">${pieceSVG(color === 'w' ? 'K' : 'k')}</span>`;
      el.innerHTML = `${face}<strong>${escapeHTML(who.name)}</strong>${who.rating ? `<span class="rating">${who.rating}</span>` : ''}
        <span class="taken">${taken}${lead > 0 ? `<b>+${lead}</b>` : ''}</span><span class="clock" data-color="${color}" hidden></span>`;
    };
    fill($('player-top'), drawnFlipped ? 'w' : 'b');
    fill($('player-bottom'), drawnFlipped ? 'b' : 'w');
    drawClocks();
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
    if (link && link.failed && !result) text = 'Reconnecting';
    if (result) {
      text = result.void ? 'Game cancelled' : !result.winner ? 'Draw' : !foe ? `${side(result.winner)} won`
        : result.winner === me ? `You beat ${foe.name}` : `${foe.name} won`;
    }
    const up = result && foe && !foe.online && result.winner === me ? nextUp(foe) : null;
    $('next').hidden = !up;
    if (up) $('next').textContent = `Play ${up.name}, ${up.rating}`;
    $('rematch').classList.toggle('primary', !up);
    $('rematch').textContent = foe && foe.remote ? 'New opponent' : 'Rematch';
    $('status').textContent = text;
    $('chat').textContent = notice || chat;
    $('chat').hidden = !(notice || chat);
    $('over').hidden = !result;
    $('review').hidden = game.history.length < 2;
    if (result) $('over-reason').textContent = `By ${result.reason}.`;

    const online = !!(foe && foe.online);
    const offered = online && link && link.state.draw;
    $('undo').hidden = online;
    $('undo').disabled = !!result || !game.history.some((h) => !foe || colorOf(h.m.piece) === me);
    $('draw').hidden = !!foe && !online; // bots do not discuss draws
    $('draw').disabled = !!result || offered === 'you';
    if ($('draw').textContent !== 'Sure?' || result || offered) $('draw').textContent = offered === 'you' ? 'Offered' : offered === 'them' ? 'Accept draw' : 'Draw';
    $('draw').classList.toggle('waiting', offered === 'them');
    if (offered === 'them' && !result) $('status').textContent = `${foe.name} offers a draw`;
    const claim = link && link.gone && !result;
    $('claim').hidden = !claim;
    if (claim) {
      const wait = Math.ceil((link.gone - Date.now()) / 1000);
      $('claim').disabled = wait > 0;
      $('claim').textContent = wait > 0 ? `They left. Claim the win in ${wait}s` : 'Claim the win';
    }
    $('resign').disabled = !!result;
    if ($('resign').textContent !== 'Sure?' || result) $('resign').textContent = foe && foe.remote && game.history.length < 2 ? 'Abort' : 'Resign';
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

  // The next stronger character. Mittens and the engine have no "next".
  function nextUp(bot) {
    const i = CHARACTERS.indexOf(bot);
    return i > 0 ? CHARACTERS[i + 1] || null : null;
  }

  function show(ply) {
    cancelInput();
    view = Math.max(0, Math.min(boards.length - 1, ply));
    draw();
  }

  /* ---------- Game flow ---------- */
  function newGame(opponent, color, moves = []) {
    kept = false;
    closeLink();
    foe = opponent;
    chat = '';
    notice = '';
    thinking++;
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
    result = verdict();
    view = boards.length - 1;
    if (!moves.length) say('hi');
    go('game');
    nextTurn();
  }

  function addMove(m) {
    sans.push(game.san(m));
    game.play(m);
    boards.push(game.board.slice());
  }

  // Finished games stay on this device so they can be reviewed later.
  let kept = false;
  const recent = () => store.get('recent') || [];
  function keepGame() {
    if (kept || !result || result.void || game.history.length < 2) return;
    kept = true;
    const moves = uciMoves();
    const list = recent().filter((g) => g.moves.join() !== moves.join());
    const other = foe ? { id: foe.id, name: foe.name, rating: foe.rating } : null;
    list.unshift({ at: Date.now(), me: foe ? me : null, foe: other, winner: result.winner, reason: result.reason, moves });
    store.set('recent', list.slice(0, 30));
  }

  let saved = store.get('game'); // the unfinished game on this device
  function save() {
    if (foe && foe.online) return; // friends' games live on the server
    saved = playing && !result && game.history.length
      ? { me, bot: foe ? foe.id : null, power: foe && foe.custom ? foe.power : undefined, time: foe ? foe.time : undefined, moves: uciMoves() } : null;
    store.set('game', saved);
  }
  const uciMoves = () => game.history.map((h) => Chess.uci(h.m));

  // On Lichess only a finished position ends the game here; the rest is its call.
  const verdict = () => {
    const r = game.result();
    return r && foe && foe.remote && !['checkmate', 'stalemate'].includes(r.reason) ? null : r;
  };

  function commit(m) {
    const wasLive = live();
    const byMe = game.turn === me;
    addMove(m);
    result = verdict();
    if (result) {
      noteResult();
      say(!result.winner ? 'none' : result.winner === me ? 'lose' : 'win');
    } else if (!byMe && game.inCheck()) say('check', 0.8);
    else if (!byMe && m.captured) say('take', 0.6);
    else if (byMe && m.captured && m.captured.toLowerCase() !== 'p') say('ouch', 0.7);
    if (wasLive || result) view = boards.length - 1;
    sound(result ? 'end' : game.inCheck() ? 'check' : m.captured ? 'capture' : 'move');
    nextTurn();
    if (byMe && link && !link.applying) sync();
  }

  var thinking = 0; // changes whenever a pending bot move becomes stale
  var notice = '';  // a problem worth telling the player about
  function nextTurn() {
    selected = -1;
    legal = result ? [] : game.moves();
    save();
    keepGame();
    draw();
    clearTimeout(botTimer);
    thinking++;
    if (!result && foe && !foe.online && game.turn !== me && inGame()) botMove(thinking);
  }

  async function botMove(id) {
    const pause = 500 + Math.random() * 900;
    const started = Date.now();
    const power = foe.power || foe.rating;
    let m = null;
    if (power === 'max' || power > 1400) {
      try {
        const best = await Engine.move(uciMoves(), power, foe.time || (power === 'max' ? 1000 : 400));
        if (id !== thinking) return;
        m = game.find(best);
      } catch {
        if (id !== thinking) return;
        notice = 'Stockfish could not load, so a weaker bot is filling in.';
      }
    }
    botTimer = setTimeout(() => {
      if (id === thinking) commit(m || Bot.pick(game, power === 'max' ? 1400 : power, Math.random, foe.style));
    }, Math.max(0, pause - (Date.now() - started)));
  }

  /* ---------- Online games: the server holds the moves, this keeps up ---------- */
  var link = null; // { id, state, timer, busy, again, failed }

  function closeLink() {
    if (link) {
      clearTimeout(link.timer);
      clearInterval(link.ticker);
      if (link.remote) Lichess.remote.leave(link.remote);
    }
    link = null;
  }

  function startOnline(g) {
    newGame({ online: true, id: 'friend:' + g.id, name: g.foe.name, rating: g.foe.rating }, g.you, g.moves);
    link = { id: g.id, state: g, timer: 0 };
    drawStatus();
    sync();
  }

  // `act` is an optional extra call to make first, such as resigning.
  async function sync(act) {
    const l = link;
    if (!l) return;
    if (l.remote) { tellLichess(l, act); return; }
    if (l.busy) { l.again = act || l.again || 'game_get'; return; }
    l.busy = true;
    clearTimeout(l.timer);
    const call = (fn, args) => Net.call(fn, { p_game: l.id, ...args });
    try {
      let s = await call(act || 'game_get');
      if (l !== link) return;
      const local = uciMoves();
      if (s.moves.some((u, i) => i < local.length && u !== local[i])) { startOnline(s); return; } // played elsewhere too
      while (s.moves.length > game.history.length) {
        const m = result ? null : game.find(s.moves[game.history.length]);
        if (!m) { s = await call('game_confirm', { p_ok: false }); break; }
        commit(m);
      }
      if (l !== link) return;
      if (s.status === 'active' && game.history.length > s.moves.length) {
        const i = s.moves.length;
        const end = i + 1 === game.history.length ? result : null;
        s = await call('game_move', { p_ply: i, p_move: uciMoves()[i], p_over: !!end, p_winner: end ? end.winner : null, p_reason: end ? end.reason : null });
      }
      if (s.status === 'claimed' && s.claimed === 'them') {
        s = await call('game_confirm', { p_ok: !!result && (result.winner || null) === s.winner });
      }
      if (l !== link) return;
      l.state = s;
      l.failed = false;
      if ((s.status === 'done' || s.status === 'void') && !result) {
        result = { winner: s.winner, reason: s.reason || 'your friend', void: s.status === 'void' };
        sound('end');
        nextTurn();
      }
    } catch (err) {
      if (l !== link) return;
      if (err.signedOut) { toMenu(); return; }
      l.failed = true;
    } finally {
      l.busy = false;
    }
    if (l !== link) return;
    drawStatus();
    if (l.again) {
      const next = l.again;
      l.again = null;
      sync(next);
    } else if (!['done', 'void', 'claimed'].includes(l.state.status)) {
      l.timer = setTimeout(sync, document.hidden ? 5000 : l.failed ? 3000 : 1500);
    }
  }

  /* ---------- Lichess games: it streams the state, we send moves ---------- */
  function startRemote(opponent, color, moves, t) {
    newGame({ online: true, remote: true, ...opponent }, color, moves);
    link = { remote: t, state: { draw: null }, clock: null };
    link.ticker = setInterval(drawClocks, 100);
    draw();
  }

  async function tellLichess(l, act) {
    const t = l.remote;
    const over = game.result();
    const plies = game.history.length;
    try {
      if (act === 'game_resign') await Lichess.remote.resign(t, plies);
      else if (act === 'game_draw') await Lichess.remote.draw(t, !!over);
      else {
        l.pending = plies;
        const m = uciMoves()[plies - 1];
        for (let i = 0; ; i++) { // a lost connection should not lose the move
          try { await Lichess.remote.move(t, m); break; } catch (err) {
            if (l !== link) return;
            if (i === 2 || !err.offline) throw err;
            await new Promise((r) => setTimeout(r, 700 * (i + 1)));
            if (l !== link || l.pending !== plies) return; // it did arrive
          }
        }
      }
      notice = '';
    } catch (err) {
      if (l !== link) return;
      notice = err.message;
      if (!act && l.last) { l.pending = 0; matchRemote(l, l.last); } // back to what Lichess has
    }
    if (l === link) drawStatus();
  }

  function matchRemote(l, moves) {
    const local = uciMoves();
    const same = local.every((u, i) => u === moves[i] || (i >= moves.length && l.pending === local.length && i === local.length - 1));
    if (!same) { // a takeback, a refused move, or moves made elsewhere
      const ply = moves.length;
      game = new Chess();
      sans = [];
      boards = [game.board.slice()];
      for (const u of moves) addMove(game.find(u));
      result = verdict();
      view = ply;
      nextTurn();
      return;
    }
    l.applying = true;
    while (game.history.length < moves.length) {
      const m = game.find(moves[game.history.length]);
      if (!m) break;
      commit(m);
    }
    l.applying = false;
    if (moves.length >= l.pending) l.pending = 0;
  }

  function remoteState(t, s) {
    const l = link;
    if (!l || l.remote !== t) return;
    if (s.failed !== undefined) l.failed = s.failed;
    if (s.gone !== undefined) l.gone = s.gone;
    if (s.moves) {
      l.last = s.moves;
      l.state = { draw: s.draw };
      matchRemote(l, s.moves);
      l.clock = { ...s.clock, at: performance.now() };
      if (s.result) {
        clearInterval(l.ticker);
        const ended = !!result;
        result = s.result;
        if (!ended) sound('end');
        nextTurn();
      }
    }
    drawPlayers();
    drawStatus();
  }

  function clockText(color) {
    const c = link && link.clock;
    if (!c || c[color] === undefined) return null;
    const left = Math.max(0, c[color] - (c.running === color ? performance.now() - c.at : 0));
    const sec = Math.floor(left / 1000);
    const pad = (n) => String(n).padStart(2, '0');
    const h = Math.floor(sec / 3600);
    return { low: left < 20000, on: c.running === color,
      text: left < 10000 ? `0:0${(left / 1000).toFixed(1)}` : h ? `${h}:${pad(Math.floor(sec / 60) % 60)}:${pad(sec % 60)}` : `${Math.floor(sec / 60)}:${pad(sec % 60)}` };
  }
  function drawClocks() {
    for (const el of document.querySelectorAll('.clock')) {
      const c = clockText(el.dataset.color);
      el.hidden = !c;
      if (!c) continue;
      el.textContent = c.text;
      el.classList.toggle('low', c.low);
      el.classList.toggle('on', c.on);
    }
    if (link && link.gone && !result) drawStatus();
  }

  // Take back to the player's previous decision, bot reply included.
  function undo() {
    clearTimeout(botTimer);
    thinking++;
    cancelInput();
    do {
      game.undo();
      sans.pop();
      boards.pop();
    } while (foe && game.turn !== me);
    view = boards.length - 1;
    nextTurn();
  }

  // Buttons that end the game ask once more before they act.
  function askTwice(button, act) {
    let timer = 0;
    button.addEventListener('click', () => {
      if (button.textContent === 'Sure?') {
        clearTimeout(timer);
        act();
        return;
      }
      const label = button.textContent;
      button.textContent = 'Sure?';
      timer = setTimeout(() => { if (button.textContent === 'Sure?') button.textContent = label; }, 3000);
    });
  }
  askTwice($('resign'), () => {
    if (link) { sync('game_resign'); drawStatus(); return; }
    result = { winner: other(turnOwner()), reason: 'resignation' };
    noteResult();
    say('win');
    sound('end');
    nextTurn();
  });
  askTwice($('draw'), () => {
    if (link) { sync('game_draw'); drawStatus(); return; }
    result = { winner: null, reason: 'agreement' };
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
    const play = viewer ? viewer.play : commit;
    if (options.length === 1) play(options[0]);
    else if (settings.autoQueen) play(options.find((m) => m.promo === 'q'));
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
      b.innerHTML = pieceSVG(current().turn === 'w' ? t.toUpperCase() : t);
      b.setAttribute('aria-label', { q: 'Queen', n: 'Knight', r: 'Rook', b: 'Bishop' }[t]);
      b.style.left = x * 12.5 + '%';
      b.style.top = (y === 0 ? i : 7 - i) * 12.5 + '%';
      b.addEventListener('click', () => { box.hidden = true; (viewer ? viewer.play : commit)(m); });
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
    const p = current().board[sq];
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
    if (screen !== 'analysis' && viewer) {
      viewer.close();
      viewer = null;
      flipped = me === 'b';
    }
    app.dataset.screen = screen;
    for (const s of ['menu', 'bots', 'friends', 'settings', 'game', 'analysis', 'lichess']) $('screen-' + s).hidden = s !== screen;
    if (screen === 'menu') $('continue').hidden = !saved;
    if (screen === 'bots') drawBots();
    if (screen === 'settings') drawBoard();
    Friends.shown(screen);
    Lichess.shown(screen);
    scrollTo(0, 0);
  }

  function toMenu() {
    clearTimeout(botTimer);
    thinking++;
    cancelInput();
    const wasOnline = !!link;
    const wasRemote = wasOnline && !!link.remote;
    if (wasOnline) {
      closeLink();
      playing = false;
    }
    go(wasRemote ? 'lichess' : wasOnline ? 'friends' : 'menu');
  }

  /* ---------- Choosing a bot ---------- */
  let chosen = findBot(store.get('chosen')) || CHARACTERS[1];
  const custom = { power: 1500, time: 400, ...store.get('stockfish') };

  function drawBots() {
    const card = (bot) => `<label class="${beaten(bot) ? 'beaten' : ''}"><input type="radio" name="bot" value="${bot.id}"${bot === chosen ? ' checked' : ''}>
      <span class="card">${avatar(bot)}<strong>${bot.name}</strong><span class="rating">${bot.custom ? 'Any level' : bot.rating}</span></span></label>`;
    $('bots-characters').innerHTML = CHARACTERS.map(card).join('');
    $('bots-creators').innerHTML = CREATORS.map(card).join('');
    $('bots-stockfish').innerHTML = card(STOCKFISH);
    $('screen-bots').querySelectorAll('[name=bot]').forEach((el) => el.addEventListener('change', () => {
      chosen = findBot(el.value);
      store.set('chosen', chosen.id);
      drawChosen();
    }));
    drawChosen();
    freshRatings();
  }

  function drawChosen() {
    const r = record[chosen.id];
    $('pick-face').innerHTML = portrait(chosen);
    $('pick-name').textContent = chosen.name;
    $('pick-rating').textContent = chosen.custom ? '' : chosen.rating;
    $('pick-about').textContent = chosen.about;
    $('pick-record').textContent = r ? `You: ${r.w} won, ${r.l} lost, ${r.d} drawn` : '';
    $('pick-custom').hidden = !chosen.custom;
    drawPower();
  }

  // The slider runs over Stockfish's own range, plus one last step: no limit.
  const power = $('power');
  const STEP = 10;
  power.min = Engine.MIN;
  power.max = Engine.MAX + STEP;
  power.step = STEP;
  power.value = custom.power === 'max' ? power.max : custom.power;
  function drawPower() {
    const full = Number(power.value) > Engine.MAX;
    $('power-value').textContent = full ? 'Full power' : power.value;
    power.setAttribute('aria-valuetext', $('power-value').textContent);
    custom.power = full ? 'max' : Number(power.value);
  }
  power.addEventListener('input', () => { drawPower(); store.set('stockfish', custom); });
  document.querySelectorAll('[name=time]').forEach((el) => {
    el.checked = Number(el.value) === custom.time;
    el.addEventListener('change', () => { custom.time = Number(el.value); store.set('stockfish', custom); });
  });
  const stockfishAt = (level, time) => ({ ...STOCKFISH, power: level, time, rating: level === 'max' ? 'Full power' : level });

  // Ask chess.com for each creator's current blitz rating, at most once a day.
  async function freshRatings() {
    const cache = store.get('ratings') || { at: 0, list: {} };
    const apply = () => CREATORS.forEach((c) => { if (Number.isInteger(cache.list[c.id])) c.rating = cache.list[c.id]; });
    apply();
    if (Date.now() - cache.at < 864e5) return;
    cache.at = Date.now();
    store.set('ratings', cache);
    for (const c of CREATORS) { // one at a time, as chess.com asks
      try {
        const res = await fetch(`https://api.chess.com/pub/player/${c.id}/stats`);
        const now = (await res.json()).chess_blitz?.last?.rating;
        if (Number.isInteger(now)) cache.list[c.id] = now;
      } catch { // refused or offline: keep the saved numbers, retry in an hour
        cache.at = Date.now() - 828e5;
        break;
      }
    }
    store.set('ratings', cache);
    apply();
    for (const c of CREATORS) {
      const el = document.querySelector(`[name=bot][value="${c.id}"] + .card .rating`);
      if (el) el.textContent = c.rating;
    }
    if (CREATORS.includes(chosen)) $('pick-rating').textContent = chosen.rating;
  }

  // Engine help during a Lichess game is cheating, so the engine stays shut.
  let lockTimer = 0;
  async function unlessPlaying(realTimeOnly, then) {
    const g = await Lichess.busy(realTimeOnly);
    if (g) {
      $('locked-text').textContent = `Your Lichess game against ${g.name} is still running. Finish it first: engine help there is cheating.`;
      $('locked-open').onclick = () => {
        $('locked').hidden = true;
        go('lichess');
        Lichess.open(g.id);
      };
      $('locked').hidden = false;
      clearTimeout(lockTimer);
      lockTimer = setTimeout(() => { $('locked').hidden = true; }, 12000);
    } else then();
  }

  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', toMenu));
  $('play').addEventListener('click', () => go('bots'));
  $('open-friends').addEventListener('click', () => go('friends'));
  $('two').addEventListener('click', () => newGame(null, 'w'));
  $('open-settings').addEventListener('click', () => {
    if (!playing || result) { // show a fresh board as the preview
      playing = false;
      result = null;
      game = new Chess();
      boards = [game.board.slice()];
      sans = [];
      view = 0;
      flipped = false;
    }
    go('settings');
  });
  $('continue').addEventListener('click', () => {
    const id = saved.bot === undefined ? 'milo' : OLD_IDS[saved.bot] || saved.bot;
    const bot = id === 'stockfish' ? stockfishAt(saved.power, saved.time) : id === null ? null : findBot(id) || CHARACTERS[1];
    newGame(bot, saved.me, saved.moves);
  });
  $('start').addEventListener('click', () => {
    const c = document.querySelector('[name=color]:checked').value;
    unlessPlaying(true, () => newGame(chosen.custom ? stockfishAt(custom.power, custom.time) : chosen, c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c));
  });
  // A rematch swaps colors, as over a real board.
  $('rematch').addEventListener('click', () => {
    if (foe && foe.remote) { toMenu(); return; }
    if (foe && foe.online) { Friends.challenge(foe.name); toMenu(); return; }
    newGame(foe, foe ? other(me) : 'w');
  });
  $('review').addEventListener('click', () => {
    const g = recent()[0];
    const moves = uciMoves();
    const here = g && g.moves.join() === moves.join() ? g
      : { me: foe ? me : null, foe: foe && { id: foe.id, name: foe.name, rating: foe.rating }, winner: result.winner, reason: result.reason, moves };
    unlessPlaying(true, () => { closeLink(); Analysis.open(here); });
  });
  $('open-analysis').addEventListener('click', () => unlessPlaying(false, () => Analysis.open(null)));
  $('open-lichess').addEventListener('click', () => go('lichess'));
  $('claim').addEventListener('click', () => { if (link && link.remote) Lichess.remote.claimWin(link.remote).catch((err) => { notice = err.message; drawStatus(); }); });
  $('next').addEventListener('click', () => newGame(nextUp(foe), me));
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
    if (viewer && !ev.target.matches('input, textarea')) {
      if (ev.key === 'ArrowLeft') viewer.step(-1);
      else if (ev.key === 'ArrowRight') viewer.step(1);
      return;
    }
    if (!inGame() || ev.target.matches('input')) return;
    if (ev.key === 'ArrowLeft') show(view - 1);
    else if (ev.key === 'ArrowRight') show(view + 1);
    else if (ev.key === 'Escape') { cancelInput(); drawMarks(); }
  });

  // The board, as the analysis page sees it.
  self.Board = {
    lend(v, flip) {
      clearTimeout(botTimer);
      thinking++;
      cancelInput();
      playing = false;
      result = null;
      flipped = flip;
      viewer = v;
      go('analysis');
    },
    draw() {
      cancelInput();
      legal = viewer.game().moves();
      drawBoard();
    },
    flip() { flipped = !flipped; },
    flipped: () => flipped,
    cell: cellOf,
    sound,
    recent,
  };
  self.Game = { go, unlessPlaying, startRemote, remote: remoteState, startOnline, inGame, bots: () => record, keepBots: () => store.set('record', record) };
  applySettings();
  drawSquares();
  Friends.start();
  go('menu');
  Lichess.start();
})();
