// The game on the board: against a bot, two players on one device, or a
// Lichess opponent. Lichess games never touch the engine.
(function (root) {
  const { uci, other, parse } = Chess;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  const NO_HELP = { takebacks: false, hints: false, eval: false, feedback: false };
  let cur = null;

  /* ---------- Position keeping ---------- */
  function fresh(base) {
    const g = new Chess(base.fen);
    return { view: null, over: null, say: '', sans: [], boards: [g.board.slice()], lasts: [null], labels: [], spent: [], looks: new Map(), chat: [], turnId: 0, ...base, g };
  }
  const moves = () => cur.g.history.map((h) => uci(h.m));
  const active = () => !!cur && Nav.at() === 'game';
  const mineToMove = () => !cur.over && (cur.kind === 'pass' || cur.g.turn === cur.me);

  function forward(m) {
    cur.sans.push(cur.g.san(m));
    cur.g.play(m);
    cur.boards.push(cur.g.board.slice());
    cur.lasts.push({ from: m.from, to: m.to });
  }
  function back() {
    cur.g.undo();
    cur.sans.pop();
    cur.boards.pop();
    cur.lasts.pop();
    cur.labels.length = Math.min(cur.labels.length, cur.sans.length);
    cur.spent.length = Math.min(cur.spent.length, cur.sans.length);
  }

  /* ---------- Clocks of games on this device ---------- */
  const left = (c) => { const k = cur.clock; return Math.max(0, k[c] - (k.running === c ? Date.now() - k.at : 0)); };
  function press(color) {
    const k = cur.clock;
    if (!k || cur.kind === 'lichess') return;
    k[color] = left(color) + (k.running === color ? k.inc : 0);
    k.running = other(color);
    k.at = Date.now();
    cur.spent.push(k[color] / 1000);
  }
  function pause() {
    const k = cur && cur.clock;
    if (!k || cur.kind === 'lichess' || !k.running) return;
    k[k.running] = left(k.running);
    k.paused = k.running;
    k.running = null;
  }
  function unpause() {
    const k = cur.clock;
    if (!k || !k.paused || cur.over) return;
    k.running = k.paused;
    k.paused = null;
    k.at = Date.now();
  }
  // A side with only a king cannot win on time.
  const canWin = (c) => cur.g.board.some((p) => p && Chess.colorOf(p) === c && p.toLowerCase() !== 'k');

  let warned = false;
  setInterval(() => {
    if (!active()) return;
    if (cur.clock) {
      UI.clocks({ w: left('w'), b: left('b') }, cur.clock.running);
      const run = cur.clock.running;
      if (run && cur.me === run && left(run) < 10000 && !warned && !cur.over) { warned = true; sound('low'); }
      if (run && left(run) <= 0 && cur.kind !== 'lichess' && !cur.over) finish(canWin(other(run)) ? { winner: other(run), reason: 'timeout' } : { winner: null, reason: 'timeout against a lone king' });
    }
    if (cur.gone || cur.firstMove) drawOffer();
  }, 100);

  /* ---------- Drawing ---------- */
  function draw() {
    if (!active()) return;
    const n = cur.sans.length;
    const ply = cur.view === null ? n : cur.view;
    const now = ply === n;
    const label = cur.labels[ply - 1];
    const last = cur.lasts[ply];
    const can = now && !cur.over;
    Board.show({
      board: cur.boards[ply], last, turn: cur.g.turn, legal: can ? cur.g.moves() : [],
      movable: !can ? null : cur.kind === 'pass' ? 'both' : cur.me, premove: can && cur.kind !== 'pass', inCheck: can && cur.g.inCheck(),
      tint: label ? UI.tint(label) : null, badge: now && cur.hint && cur.hint.full && cur.hint.kind === 'brilliant' ? { sq: parse(cur.hint.uci.slice(2, 4)), svg: UI.badgeArt('brilliant') } : label && last ? { sq: last.to, svg: UI.badgeArt(label) } : null,
      checked: now && cur.hint ? cur.hint.from : -1, arrows: now && cur.hint && cur.hint.full ? [{ uci: cur.hint.uci, color: cur.hint.kind && cur.hint.kind !== 'plain' && UI.tint('brilliant') }] : [],
    });
    UI.rows(cur.white, cur.black, cur.boards[ply], { clocks: !!cur.clock });
    if (cur.clock) UI.clocks({ w: left('w'), b: left('b') }, cur.clock.running);
    const look = cur.scores && cur.scores[ply];
    if (cur.help.eval) UI.evalbar(look || cur.lastScore || undefined);
    else UI.evalbar(null);
    drawPanel();
  }

  const coached = () => /^coach\b/.test(cur.bot || '');
  const title = () => (cur.kind === 'bot' ? (coached() ? 'Play Coach' : 'Play Bots') : cur.kind === 'pass' ? 'Pass & Play' : 'Play Online');
  const headIcon = () => ({ bot: coached() ? 'coach' : 'bot', pass: 'handshake', lichess: 'bolt' }[cur.kind]);

  function drawPanel() {
    if (!$('g-moves')) return;
    const bot = cur.bot && findBot(cur.bot);
    $('g-say').classList.toggle('coaching', coached() || !!(bot && bot.gifts)); // their words matter, so make room
    UI.put($('g-say'), bot ? `<span class="avatar">${UI.face({ bot: cur.bot })}</span><p class="bubble" role="status">${escapeHTML(cur.say || bot.hi)}</p>` : '');
    const name = cur.fen ? 'Custom position' : UI.openingName(moves());
    if (name) cur.opening = name;
    UI.put($('g-opening'), cur.opening || cur.fen ? `${icon('book')}<span>${escapeHTML(name || cur.opening)}</span>` : '');
    const start = new Chess(cur.fen);
    const whiteFirst = start.turn === 'w';
    const items = cur.sans.map((san, i) => {
      const k = i + (whiteFirst ? 0 : 1);
      return { id: i + 1, san, white: k % 2 === 0, no: start.full + Math.floor(k / 2), label: cur.labels[i] };
    });
    const at = cur.view === null ? cur.sans.length : cur.view;
    const [w, b] = cur.over && !cur.over.void ? (cur.over.winner === 'w' ? '1-0' : cur.over.winner === 'b' ? '0-1' : '½-½').split('-') : [];
    if (UI.put($('g-moves'), UI.moveRows(items, at) + (w ? `<p class="outcome"><b>${w}-${b}</b> ${escapeHTML(verdict(cur.over).line)}</p>` : ''))) UI.follow($('g-moves'));
    drawOffer();
    drawChat();
    drawActions();
  }

  function drawActions() {
    const box = $('g-actions');
    const n = cur.sans.length;
    const at = cur.view === null ? n : cur.view;
    const b = (act, ic, text, more = '') => `<button class="act" data-act="${act}" ${more}>${icon(ic)}<span>${text}</span></button>`;
    let main;
    if (cur.over) {
      main = `<div class="done">${n > 1 && !cur.over.void ? '<button class="btn green big" data-act="review">Game Review</button>' : ''}<div class="pair"><button class="btn" data-act="new">${cur.kind === 'bot' ? 'New Bot' : 'New Game'}</button>${rematchable() ? '<button class="btn" data-act="rematch">Rematch</button>' : ''}</div></div>`;
    } else if (cur.kind === 'lichess') {
      main = `<div class="acts">${b('draw', 'draw', cur.drawAsk === 'you' ? 'Draw offered' : 'Draw', cur.drawAsk === 'you' || n < 2 ? 'disabled' : '')}${b('resign', n < 2 ? 'close' : 'flag', n < 2 ? 'Abort' : 'Resign')}${b('takeback', 'undo', cur.backAsk === 'you' ? 'Asked' : 'Takeback', cur.backAsk === 'you' || n < 2 ? 'disabled' : '')}</div>`;
    } else if (cur.kind === 'bot') {
      main = `<div class="acts">${b('resign', 'flag', 'Resign')}${cur.help.hints ? b('hint', 'hint', cur.thinkingHint === 'hint' ? 'Thinking' : 'Hint', mineToMove() && !cur.thinkingHint ? '' : 'disabled') + b('brilliant', 'brilliant', cur.thinkingHint === 'brilliant' ? 'Hunting' : 'Brilliant', mineToMove() && !cur.thinkingHint ? 'title="Hunts for a brilliant move, or a way to get one"' : 'disabled') : ''}${cur.help.takebacks ? b('undo', 'undo', 'Undo', n > (cur.me === cur.first ? 0 : 1) ? '' : 'disabled') : ''}</div>`;
    } else main = `<div class="acts">${b('resign', 'flag', 'Resign')}${b('agree', 'draw', 'Draw')}${b('undo', 'undo', 'Undo', n ? '' : 'disabled')}</div>`;
    const nav = (act, ic, text, off) => `<button class="icon" data-act="${act}" aria-label="${text}" ${off ? 'disabled' : ''}>${icon(ic)}</button>`;
    UI.put(box, `<div class="steps">${nav('first', 'first', 'First move', !at)}${nav('prev', 'prev', 'Previous move', !at)}${nav('next', 'next', 'Next move', at === n)}${nav('last', 'last', 'Last move', at === n)}${nav('flip', 'flip', 'Flip board')}</div>${main}`);
  }

  // One line above the buttons for whatever needs an answer.
  function drawOffer() {
    const box = $('g-offer');
    if (!box || !cur) return;
    let html = '';
    const secs = (t) => Math.max(0, Math.ceil((t - Date.now()) / 1000));
    const ask = (text, act) => `<span>${text}</span><button class="btn small green" data-act="${act}-yes">Accept</button><button class="btn small" data-act="${act}-no">Decline</button>`;
    if (cur.over) html = '';
    else if (cur.failed) html = `<span class="spin"></span><span>Connection lost. Reconnecting.</span>`;
    else if (cur.drawAsk === 'them') html = ask('Your opponent offers a draw.', 'draw');
    else if (cur.backAsk === 'them') html = ask('Your opponent asks to take back a move.', 'takeback');
    else if (cur.gone) html = secs(cur.gone) ? `<span>Your opponent left. You can claim the win in ${secs(cur.gone)} s.</span>` : '<span>Your opponent left.</span><button class="btn small green" data-act="claim">Claim win</button>';
    else if (cur.firstMove && cur.sans.length < 2) html = `<span>${mineToMove() ? 'Make your first move' : 'Waiting for the first move'}: ${secs(cur.firstMove)} s</span>`;
    else if (cur.hint && cur.hint.kind && cur.view === null) html = `${UI.badge({ brilliant: 'brilliant', setup: 'tricky', plain: 'best' }[cur.hint.kind])}<span>${huntNote(cur.hint)}</span>`;
    UI.put(box, html);
    box.hidden = !html;
  }

  function drawChat() {
    const box = $('g-chat');
    box.hidden = !(cur.kind === 'lichess' && settings.chat && !cur.foeAI);
    if (box.hidden) return;
    const lines = $('g-lines');
    if (UI.put(lines, cur.chat.map((c) => `<p><b>${escapeHTML(c.name)}</b> ${escapeHTML(c.text)}</p>`).join('') || '<p class="soft">Say hello. Be kind.</p>')) lines.scrollTop = lines.scrollHeight;
  }

  /* ---------- Playing ---------- */
  function commit(m) {
    if (!cur || cur.over || !mineToMove()) return;
    const color = cur.g.turn;
    const gift = cur.looks.get(`gift ${moves().join()}`);
    cur.hint = null;
    cur.view = null;
    cur.missed = !!gift && gift !== uci(m);
    forward(m);
    press(color);
    if (gift && !cur.missed) {
      cur.labels[cur.sans.length - 1] = 'brilliant';
      const { lines } = findBot(cur.bot);
      cur.say = lines.wow[Math.floor(Math.random() * lines.wow.length)];
    }
    if (cur.kind === 'lichess') {
      cur.pending = uci(m);
      cur.drawAsk = cur.drawAsk === 'them' ? null : cur.drawAsk;
      sound.forMove(m, cur.g, !!localEnd());
      draw();
      send(cur, cur.pending, cur.sans.length);
      return;
    }
    settle(m);
  }

  // After any move of a game on this device.
  function settle(m) {
    const end = cur.g.result();
    sound.forMove(m, cur.g, !!end);
    if (end) { finish(end); return; }
    save();
    draw();
    next();
  }
  // On Lichess only a finished position is certain; the rest is its call.
  function localEnd() {
    const r = cur.g.result();
    return r && ['checkmate', 'stalemate'].includes(r.reason) ? r : null;
  }

  function next() {
    const game = cur;
    const id = ++cur.turnId;
    if (cur.kind !== 'bot' || cur.over) return;
    const alive = () => game === cur && id === cur.turnId && !cur.over && active();
    if (cur.g.turn !== cur.me) {
      (async () => {
        if (cur.help.feedback || cur.help.eval) { await judge(game); if (!alive()) return; }
        await botMove(alive);
      })();
    } else {
      if (cur.help.feedback || cur.help.eval) judge(game);
      const m = Board.takePremove();
      if (m) setTimeout(() => { if (alive()) commit(m); }, 60);
    }
  }

  // The engine's opinion of a position in this game, asked once.
  function lookAt(game, ply) {
    const line = game.g.history.slice(0, ply).map((h) => uci(h.m));
    const key = line.join();
    if (!game.looks.has(key)) game.looks.set(key, Engine.analyse(line, { depth: 14, time: 350, lines: 2, fen: game.fen }).catch(() => null));
    return game.looks.get(key);
  }

  // Assisted games: score the position and grade your last move.
  async function judge(game) {
    const ply = game.sans.length;
    const stillHere = () => game === cur && game.sans.length >= ply;
    const after = await lookAt(game, ply);
    if (!stillHere()) return;
    if (!after) {
      if (!game.told) { game.told = true; toast('The engine could not load, so move feedback is off.'); }
      return;
    }
    if (!after.length) return;
    const white = (game.g.turn === 'w') === ((game.sans.length - ply) % 2 === 0);
    game.scores = game.scores || {};
    game.scores[ply] = game.lastScore = white ? after[0] : Review.flip(after[0]);
    const played = ply && game.g.history[ply - 1].m;
    if (game.help.feedback && played && Chess.colorOf(played.piece) === game.me) {
      const before = await lookAt(game, ply - 1);
      if (!stillHere()) return;
      if (before && before.length) {
        const g = new Chess(game.fen);
        for (const h of game.g.history.slice(0, ply - 1)) g.play(g.find(uci(h.m)));
        const m = g.find(uci(played));
        const book = !game.fen && UI.openingName(moves()) && ply <= 10 && inBook(ply);
        const r = Review.classify(g, m, { before, after, book, previous: null });
        const granted = game.labels[ply - 1] === 'brilliant';
        if (!granted) game.labels[ply - 1] = r.label;
        if (findBot(game.bot)?.coach) {
          const plies = game.g.history.slice(0, ply).map((h, i) => ({ uci: uci(h.m), score: (game.scores || {})[i + 1] }));
          Object.assign(plies[ply - 1], { label: r.label, loss: r.loss, best: before[0].pv, reply: after[0].pv[0], why: Review.reasons(g, m, before, after), score: game.scores[ply] });
          const told = Insight.game(plies, { fen: game.fen, book: theory, start: (game.scores || {})[0] });
          game.voice = game.voice || Coaches.speaker(Coaches.byId(findBot(game.bot).coach), game.id);
          game.say = `${game.sans[ply - 1]} ${UI.PHRASE[r.label]}. ${game.voice.comment(told[ply - 1], game.me)}`;
        }
      }
    }
    draw();
  }
  const inBook = (ply) => { const b = bookDepth(moves().slice(0, ply)); return b >= ply; };
  let bookDepth = () => 0;
  let theory = null;
  fetchBook();
  function fetchBook() { UI.loadBook().then((b) => { if (b) { theory = b; bookDepth = (list) => b(list).depth; if (active()) draw(); } }); }

  /* ---------- Bots ---------- */
  // Adaptive bots start from a stored level and lean with the game.
  const levelOf = (bot) => (bot.coach ? 'coach' : bot.id); // all coaches share one
  function strength(bot) {
    if (cur.power) return cur.power;
    if (bot.group === 'adaptive' || bot.coach) {
      const base = (store.get('adapt') || {})[levelOf(bot)] || bot.rating;
      const lead = cur.g.board.reduce((n, p) => n + (p ? ({ p: 1, n: 3, b: 3, r: 5, q: 9 }[p.toLowerCase()] || 0) * (Chess.colorOf(p) === cur.me ? 1 : -1) : 0), 0);
      return Math.max(100, Math.min(3000, base + Math.max(-250, Math.min(250, lead * 50))));
    }
    return bot.power || bot.rating;
  }
  function adapt(bot, score) {
    if (!(bot.group === 'adaptive' || bot.coach)) return;
    const all = store.get('adapt') || {};
    all[levelOf(bot)] = Math.max(100, Math.min(3000, (all[levelOf(bot)] || bot.rating) + (score === 1 ? 100 : score === 0 ? -100 : 0)));
    store.set('adapt', all);
  }

  async function botMove(alive) {
    const bot = findBot(cur.bot);
    const began = Date.now();
    const power = strength(bot);
    const hurry = cur.clock ? Math.min(1, left(cur.g.turn) / 60000) : 1;
    let m = bot.habit && !cur.fen ? Bot.habit(bot.habit, cur.g) : null;
    let show = null; // what a brilliant-seeker thinks of its own move
    if (!m && (power === 'max' || power > 1400 || bot.gifts)) {
      try {
        const list = moves();
        if (bot.gifts) {
          Engine.quiet();
          const fen = cur.fen;
          show = await Brilliant.grant(new Chess(cur.g.fen()), (o, extra = []) => (alive() ? Engine.analyse([...list, ...extra], { ...o, fen }) : null), { hurry });
          if (!alive()) return;
        }
        if (bot.brilliant) {
          Engine.quiet();
          show = await Brilliant.choose(new Chess(cur.g.fen()), (o) => (alive() ? Engine.analyse(list, { ...o, fen: cur.fen }) : null),
            () => (alive() ? Engine.move(list, bot.brilliant, Math.max(60, 300 * hurry), cur.fen) : null), hurry);
          if (!alive()) return;
        }
        const best = show ? show.uci : await Engine.move(moves(), power, Math.max(60, (cur.think || (power === 'max' ? 1000 : 400)) * hurry), cur.fen);
        if (!alive()) return;
        m = cur.g.find(best);
      } catch {
        if (!alive()) return;
        if (!cur.told) { cur.told = true; toast('Stockfish could not load, so a weaker bot is filling in.'); }
      }
    }
    await wait(Math.max(0, (450 + Math.random() * 900) * hurry - (Date.now() - began)));
    if (!alive()) return;
    if (!m) m = Bot.pick(cur.g, power === 'max' ? 1400 : Math.min(1400, power), Math.random, bot.style || {});
    const color = cur.g.turn;
    forward(m);
    press(color);
    if (show && show.kind === 'brilliant') cur.labels[cur.sans.length - 1] = 'brilliant';
    if (show && show.gift) cur.looks.set(`gift ${moves().join()}`, show.gift);
    chatter(bot, m, show);
    settle(m);
  }

  function chatter(bot, m, show) {
    if (!bot.lines || bot.coach) return;
    const say = (k) => { if (bot.lines[k]) cur.say = any(bot.lines[k]); };
    const mine = cur.g.history[cur.g.history.length - 2];
    if (show && show.kind !== 'plain') say(show.skipped ? 'skip' : show.kind);
    else if (cur.missed) say('missed');
    else if (cur.g.inCheck()) say('check');
    else if (m.captured && m.captured.toLowerCase() !== 'p') say('take');
    else if (mine && mine.m.captured && mine.m.captured.toLowerCase() !== 'p' && !m.captured) say('ouch');
  }

  async function hint() {
    const game = cur;
    const ply = cur.sans.length;
    if (cur.hint && !cur.hint.kind) { cur.hint.full = true; draw(); return; }
    cur.hint = null;
    cur.thinkingHint = 'hint';
    draw();
    const look = await lookAt(game, ply);
    game.thinkingHint = false;
    if (game !== cur) return;
    if (look && look.length && cur.sans.length === ply) {
      const u = look[0].pv[0];
      cur.hint = { uci: u, from: parse(u.slice(0, 2)), full: false };
    } else if (!look) toast('The engine could not load, so there is no hint.');
    draw();
  }

  // The second hint: hunts for a brilliant move, or for a way to get one.
  function huntNote(h) {
    const more = h.full ? '' : ' Tap again to see it.';
    if (h.kind === 'brilliant') return `There is a brilliant move here!${more}`;
    if (h.kind === 'plain') return h.mate ? `No brilliant, but you have checkmate in 1.${more}` : `No brilliant within reach yet. Here is a good move.${more}`;
    const odds = h.likely >= 0.6 ? 'Good chance it works.' : h.likely >= 0.25 ? 'Fair chance it works.' : 'A long shot.';
    return `${h.costs >= 12 ? 'Bait! A bad move on purpose, to get a brilliant next.' : 'This can set up a brilliant next.'} ${odds}${h.mate ? ' You also have checkmate in 1.' : ''}${more}`;
  }
  // Its own engines, so it can look at many moves at once. Closed when idle.
  let team = null;
  let teamTimer = 0;
  function hunters() {
    clearTimeout(teamTimer);
    teamTimer = setTimeout(() => { if (team) team.close(); team = null; }, 60000);
    team = team || Engine.team();
    return team;
  }
  async function hunt() {
    const game = cur;
    const line = moves();
    if (cur.hint && cur.hint.kind) { cur.hint.full = true; draw(); return; }
    cur.hint = null;
    cur.thinkingHint = 'brilliant';
    draw();
    const same = () => game === cur && !cur.over && moves().join() === line.join();
    const key = `brilliant ${line.join()}`;
    const gift = game.looks.get(`gift ${line.join()}`);
    let found = game.looks.get(key) || (gift && { uci: gift, kind: 'brilliant' });
    let failed = false;
    if (!found) {
      try {
        const bot = findBot(game.bot);
        const power = strength(bot);
        const crew = hunters();
        found = await Brilliant.advise(new Chess(game.g.fen()), (o, extra = [], lane = 0) => {
          if (!same()) return null;
          const { fen, ...rest } = o;
          return crew.analyse(fen ? [] : [...line, ...extra], { ...rest, fen: fen || game.fen }, lane);
        }, {
          lanes: crew.size,
          budget: game.clock ? Math.min(5000, left(game.me) / 25) : 5000,
          guess: power !== 'max' && power <= 1200 && !bot.gifts ? (g) => Bot.pick(g, power, Math.random, bot.style || {}) : null,
        });
      } catch { failed = true; }
      if (found && same()) game.looks.set(key, found);
    }
    game.thinkingHint = false;
    if (game !== cur) return;
    if (found && same()) cur.hint = { ...found, from: parse(found.uci.slice(0, 2)), full: false };
    else if (failed) toast('The engine could not load, so there is no hint.');
    draw();
  }

  function undo() {
    cur.turnId++;
    cur.hint = null;
    cur.view = null;
    Board.clearPremoves();
    if (cur.kind === 'pass') back();
    else do back(); while (cur.sans.length && cur.g.turn !== cur.me);
    const k = cur.clock;
    if (k) { if (k.running) k[k.running] = left(k.running); k.running = cur.sans.length ? cur.g.turn : null; k.at = Date.now(); }
    sound('move');
    save();
    draw();
    if (cur.kind === 'bot') next();
  }

  /* ---------- Endings ---------- */
  function verdict(r) {
    if (r.void) return { head: 'Game Aborted', line: 'This game does not count' };
    const by = { agreement: 'by agreement', abandonment: 'by abandonment', 'a fair play decision': 'by a fair play decision', Lichess: 'on Lichess' }[r.reason] || `by ${r.reason}`;
    if (r.winner === null) return { head: 'Draw', line: `Game drawn ${by}` };
    const won = cur.me === r.winner;
    const name = r.winner === 'w' ? 'White' : 'Black';
    return { head: cur.me ? (won ? 'You Won!' : `${(r.winner === 'w' ? cur.white : cur.black).name} Won`) : `${name} Won`, line: `${name} won ${r.reason === 'timeout' ? 'on time' : by}` };
  }

  function finish(result) {
    if (!cur || cur.over) return;
    if (cur.clock && cur.kind !== 'lichess') { pause(); cur.clock.paused = null; }
    cur.over = result;
    cur.turnId++;
    cur.hint = null;
    cur.view = null;
    Board.clearPremoves();
    if (cur.kind !== 'lichess') store.set('game', null);
    sound('end');
    const score = !cur.me || result.void ? null : result.winner === null ? 0.5 : result.winner === cur.me ? 1 : 0;
    const bot = cur.bot && findBot(cur.bot);
    if (bot) {
      const all = store.get('record') || {};
      const r = (all[bot.id] = { w: 0, l: 0, d: 0, crowns: 0, ...all[bot.id] });
      r[score === 1 ? 'w' : score === 0 ? 'l' : 'd']++;
      if (score === 1) r.crowns = Math.max(r.crowns, cur.crowns || 0);
      store.set('record', all);
      adapt(bot, score);
      if (bot.lines) cur.say = any(bot.lines[score === 1 ? 'lose' : score === 0 ? 'win' : 'none']);
    }
    if (cur.sans.length > 1 && !result.void) {
      const slim = ({ id, name, title: t, rating, cc, bot: b, ai, guest, you }) => ({ id, name, title: t, rating, cc, bot: b, ai, guest, you });
      cur.saved = { id: cur.id, at: cur.at, white: slim(cur.white), black: slim(cur.black), me: cur.me, winner: result.winner, reason: result.reason, moves: moves(), fen: cur.fen,
        clocks: cur.kind !== 'lichess' && cur.spent.length === cur.sans.length ? cur.spent : null, speed: cur.speed, url: cur.url };
      UI.keepGame(cur.saved);
    }
    draw();
    const game = cur;
    setTimeout(() => { if (game === cur && active()) showEnd(); }, 700);
  }

  function showEnd() {
    const v = verdict(cur.over);
    const won = cur.me && cur.over.winner === cur.me;
    const side = (who, c) => `<div class="${cur.over.winner === c ? 'won' : ''}"><span class="avatar">${UI.face(who)}</span><b>${escapeHTML(who.name)}</b></div>`;
    const crowns = won && cur.crowns ? `<p class="crowns">${icon('crown').repeat(cur.crowns)}</p>` : '';
    const box = UI.modal(`<header class="${won ? 'win' : ''}">${won ? `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="left:${(i * 37) % 100}%;background:${['#fff', '#f7c631', '#26c2a3', '#ff7769', '#a9d4f5'][i % 5]};animation-delay:${(i % 9) * 0.09}s"></i>`).join('')}</div>` : ''}<h2>${escapeHTML(v.head)}</h2><p>${escapeHTML(v.line)}</p></header>
      <div class="versus">${side(cur.white, 'w')}<span class="score">${cur.over.void ? 'vs' : cur.over.winner === 'w' ? '1 - 0' : cur.over.winner === 'b' ? '0 - 1' : '½ - ½'}</span>${side(cur.black, 'b')}</div>${crowns}
      <p id="end-rating">${ratingLine()}</p>
      ${cur.saved ? '<button class="btn green big" data-act="review">Game Review</button>' : ''}
      <div class="pair"><button class="btn" data-act="new">${cur.kind === 'bot' ? 'New Bot' : 'New Game'}</button>${rematchable() ? '<button class="btn" data-act="rematch">Rematch</button>' : ''}</div>`, 'end');
    box.onclick = (ev) => { const b = ev.target.closest('[data-act]'); if (b) { box.close(); act(b.dataset.act); } };
  }
  const ratingLine = () => (cur.diff === undefined ? '' : `Your rating: <b>${cur.newRating || ''}</b> <span class="${cur.diff < 0 ? 'down' : 'up'}">${cur.diff < 0 ? '−' : '+'}${Math.abs(cur.diff)}</span>`);
  const rematchable = () => cur.kind !== 'lichess' || cur.foeAI || (!!cur.foe.id && !!cur.tc && Lichess.canChallenge(cur.tc));

  function rematch() {
    const c = cur;
    if (c.kind === 'pass') return startPass({ tc: c.tc });
    if (c.kind === 'bot') return startBot({ bot: c.bot, color: other(c.me), help: c.help, crowns: c.crowns, power: c.power, think: c.think, tc: c.tc });
    const color = c.me === 'w' ? 'black' : 'white';
    const go = c.foeAI ? Lichess.computer(c.foeAI, c.tc, color) : Lichess.challenge(c.foe.name, c.tc, { rated: c.rated, color });
    if (!c.foeAI) Nav.go('play/online');
    return Promise.resolve(go).then((r) => { if (r === 'sent') toast(`Challenge sent to ${c.foe.name}. The bell tells you when they answer.`); }).catch((err) => toast(err.message));
  }

  /* ---------- Buttons ---------- */
  function look(ply) {
    const n = cur.sans.length;
    const to = Math.max(0, Math.min(n, ply));
    cur.view = to === n ? null : to;
    sound('move');
    draw();
  }
  // Sends something to Lichess and says so if it is refused.
  const tell = (promise) => promise.catch((err) => toast(err.message));
  async function act(name) {
    if (!cur) return;
    const at = cur.view === null ? cur.sans.length : cur.view;
    const t = cur.t;
    switch (name) {
      case 'first': look(0); break;
      case 'prev': if (at) look(at - 1); break;
      case 'next': if (at < cur.sans.length) look(at + 1); break;
      case 'last': look(cur.sans.length); break;
      case 'flip': Board.flip(); draw(); break;
      case 'undo': if (!cur.over && cur.sans.length) undo(); break;
      case 'hint': if (mineToMove()) hint(); break;
      case 'brilliant': if (cur.kind === 'bot' && cur.help.hints && mineToMove() && !cur.thinkingHint) hunt(); break;
      case 'agree': if (await UI.confirm('Agree to a draw?', 'Draw')) finish({ winner: null, reason: 'agreement' }); break;
      case 'resign': {
        const game = cur;
        const abort = game.kind === 'lichess' && game.sans.length < 2;
        if (settings.confirmResign && !(await UI.confirm(abort ? 'Abort this game?' : 'Resign this game?', abort ? 'Abort' : 'Resign', { danger: true }))) break;
        if (game !== cur || cur.over) break;
        if (cur.kind === 'lichess') tell(Lichess.remote.resign(t, cur.sans.length));
        else finish({ winner: other(cur.me || cur.g.turn), reason: 'resignation' });
        break;
      }
      case 'draw': {
        const game = cur;
        if (settings.confirmResign && !(await UI.confirm('Offer a draw?', 'Offer draw'))) break;
        if (game === cur && !cur.over) tell(Lichess.remote.draw(t, true));
        break;
      }
      case 'draw-yes': tell(Lichess.remote.draw(t, true)); break;
      case 'draw-no': cur.drawAsk = null; draw(); tell(Lichess.remote.draw(t, false)); break;
      case 'takeback': case 'takeback-yes': tell(Lichess.remote.takeback(t, true)); break;
      case 'takeback-no': cur.backAsk = null; draw(); tell(Lichess.remote.takeback(t, false)); break;
      case 'claim': tell(Lichess.remote.claimWin(t)); break;
      case 'review': if (cur.saved) Analysis.open(cur.saved, { review: true }); break;
      case 'new': Nav.go(cur.kind === 'bot' ? (coached() ? 'play/coach' : 'play/bots') : cur.kind === 'pass' ? 'play/pass' : 'play/online'); break;
      case 'rematch': rematch(); break;
      default:
    }
  }

  /* ---------- Starting ---------- */
  // Online clock games come first: Lichess bans engine help, bots included.
  async function free() {
    const b = await Lichess.busy();
    if (!b) return true;
    toast(`Finish your Lichess game against ${b.name} first. Engine help is not allowed during it.`, { label: 'Go to game', action: () => Lichess.open(b.id), ms: 8000 });
    return false;
  }
  // Leaves a game on this device, asking first if it is under way.
  async function clearTable() {
    if (!cur || cur.over || !cur.sans.length) return true;
    if (cur.kind === 'lichess') return true;
    return UI.confirm('You have an unfinished game. Start a new one?', 'Start new', { no: 'Keep playing' });
  }
  function begin(game) {
    if (cur && cur.t) Lichess.remote.leave(cur.t);
    cur = game;
    warned = false;
    Board.clearPremoves();
    Board.flip(cur.me === 'b');
    sound('start');
    save();
    if (Nav.at() === 'game') Nav.again();
    else Nav.go('game');
  }
  const clockFor = (tc) => (tc ? { w: tc.min * 60000, b: tc.min * 60000, inc: (tc.inc || 0) * 1000, running: null, at: Date.now() } : null);
  const newId = () => 'local:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  async function startBot({ bot: id, color = 'random', help = NO_HELP, crowns = 3, power, think, tc = null, fen }) {
    if (!(await free()) || !(await clearTable())) return;
    const bot = findBot(id);
    const me = color === 'random' ? any(['w', 'b']) : color[0];
    const shown = power && power !== 'max' ? power : power === 'max' ? null : (bot.group === 'adaptive' || bot.coach) ? (store.get('adapt') || {})[levelOf(bot)] || bot.rating : bot.rating;
    const foe = { bot: id, name: bot.name, rating: shown, cc: bot.cc };
    const you = UI.me();
    begin(fresh({ kind: 'bot', id: newId(), at: Date.now(), bot: id, me, white: me === 'w' ? you : foe, black: me === 'w' ? foe : you, help: { ...NO_HELP, ...help }, crowns, power, think, tc, clock: clockFor(tc), fen, speed: 'bot',
      first: fen ? fen.split(' ')[1] : 'w', say: bot.lines ? any(bot.lines.hi) : bot.hi }));
  }
  async function startPass({ tc = null, fen } = {}) {
    if (!(await clearTable())) return;
    begin(fresh({ kind: 'pass', id: newId(), at: Date.now(), me: null, white: { name: 'White', guest: true }, black: { name: 'Black', guest: true }, help: NO_HELP, tc, clock: clockFor(tc), fen, speed: 'pass' }));
  }

  function save() {
    if (!cur || cur.kind === 'lichess') return;
    if (cur.over || !cur.sans.length) { store.set('game', null); return; }
    const { kind, id, at, bot, me, white, black, help, crowns, power, think, tc, fen, speed, first, say, spent } = cur;
    const k = cur.clock;
    store.set('game', { v: 2, kind, id, at, bot, me, white, black, help, crowns, power, think, tc, fen, speed, first, say, spent, moves: moves(),
      clock: k && { w: left('w'), b: left('b'), inc: k.inc, running: null, paused: k.running || k.paused, at: 0 } });
  }
  function restore() {
    const s = store.get('game');
    if (!s || s.v !== 2 || (s.bot && !findBot(s.bot))) { if (s) store.set('game', null); return; }
    try {
      const { moves: list, v, ...rest } = s;
      cur = fresh(rest);
      for (const u of list) forward(cur.g.find(u));
    } catch { cur = null; store.set('game', null); }
  }
  window.addEventListener('pagehide', save);

  /* ---------- Lichess ---------- */
  function startRemote(t, info) {
    const foe = info.me === 'w' ? info.black : info.white;
    if (cur && cur.kind !== 'lichess' && !cur.over) { pause(); save(); }
    if (cur && cur.t && cur.t !== t) Lichess.remote.leave(cur.t);
    (info.me === 'w' ? info.white : info.black).you = true;
    cur = fresh({ kind: 'lichess', id: 'lichess:' + t.id, url: `${Lichess.HOST}/${t.id}`, at: Date.now(), t, help: NO_HELP, foe, foeAI: foe.ai, clock: info.tc && !info.tc.days ? { w: info.tc.min * 60000, b: info.tc.min * 60000, running: null, at: Date.now() } : null, ...info });
    for (const u of info.moves) { const m = cur.g.find(u); if (!m) break; forward(m); }
    warned = false;
    Engine.quiet();
    Board.clearPremoves();
    Board.flip(info.me === 'b');
    sound('start');
    if (Nav.at() === 'game') Nav.again();
    else Nav.go('game');
  }

  // Keeps trying while the connection is down; a refusal undoes the move.
  async function send(game, u, ply) {
    for (let i = 0; ; i++) {
      try {
        await Lichess.remote.move(game.t, u);
        return;
      } catch (err) {
        if (game !== cur || cur.pending !== u || cur.sans.length !== ply || cur.over) return;
        if (err.offline) { await wait(Math.min(5000, 700 * 2 ** i)); if (game !== cur || cur.pending !== u) return; continue; }
        cur.pending = null;
        back();
        draw();
        toast(err.message);
        return;
      }
    }
  }

  function sync(list) {
    const have = moves();
    // Our own move may simply not have come back yet.
    if (cur.pending && list.length === have.length - 1 && list.every((u, i) => u === have[i])) return;
    cur.pending = null;
    let same = 0;
    while (same < list.length && same < have.length && list[same] === have[same]) same++;
    if (same === list.length && same === have.length) return;
    while (cur.sans.length > same) back();
    let m = null;
    for (const u of list.slice(same)) {
      m = cur.g.find(u);
      if (!m) { toast('This game got out of step. Reload the page to fix it.'); break; }
      forward(m);
    }
    cur.view = null;
    if (m) sound.forMove(m, cur.g, false);
    else { sound('move'); Board.clearPremoves(); }
  }

  function remote(t, p) {
    if (!cur || cur.t !== t) return;
    if (p.moves) sync(p.moves);
    if ('failed' in p) cur.failed = p.failed;
    if ('draw' in p) cur.drawAsk = p.draw;
    if ('takeback' in p) cur.backAsk = p.takeback;
    if ('firstMove' in p) cur.firstMove = p.firstMove;
    if ('gone' in p) cur.gone = p.gone;
    if (p.chat && !cur.chat.some((c) => c.name === p.chat.name && c.text === p.chat.text && Date.now() - c.at < 3000)) cur.chat.push({ ...p.chat, at: Date.now() });
    if (p.clock && cur.clock) cur.clock = { ...p.clock, at: Date.now() };
    if ('diff' in p) {
      cur.diff = p.diff;
      cur.newRating = p.rating ? p.rating + p.diff : null; // Lichess sends the rating from before
      if ($('end-rating')) $('end-rating').innerHTML = ratingLine();
    }
    if (p.result && !cur.over) finish(p.result);
    draw();
    if (p.moves && !cur.over && cur.g.turn === cur.me && !cur.pending && active()) {
      const m = Board.takePremove();
      if (m) commit(m);
    }
  }

  /* ---------- The page ---------- */
  Nav.add('game', {
    layout: 'board', tab: 'play', title: 'Game', phone: 'board',
    enter(el) {
      if (!cur) { Nav.go('play', { replace: true }); return; }
      el.innerHTML = `<header class="phead"><a class="icon phone-only" href="#home" aria-label="Leave the board">${icon('back')}</a>${icon(headIcon())}<h2>${title()}</h2><button class="icon end phone-only" data-act="flip" aria-label="Flip board">${icon('flip')}</button></header><div class="say" id="g-say"></div><p class="opening" id="g-opening"></p>
        <div class="moves" id="g-moves"></div><div class="chat" id="g-chat" hidden><div id="g-lines" role="log"></div><form><input name="text" maxlength="140" placeholder="Send a message" aria-label="Message" autocomplete="off"></form></div>
        <div class="offer" id="g-offer" role="status" hidden></div><footer id="g-actions"></footer>`;
      for (const id of ['g-say', 'g-opening', 'g-moves', 'g-lines', 'g-offer', 'g-actions']) $(id).lastHTML = '';
      el.onclick = (ev) => {
        const mv = ev.target.closest('[data-ply]');
        const b = ev.target.closest('[data-act]');
        if (mv) look(Number(mv.dataset.ply));
        else if (b) act(b.dataset.act);
      };
      el.onsubmit = (ev) => {
        ev.preventDefault();
        const box = ev.target.elements.text;
        const text = box.value.trim();
        if (text && cur.t) tell(Lichess.remote.chat(cur.t, text));
        box.value = '';
      };
      Board.on.move = commit;
      Board.on.click = () => { if (cur.view === null) return false; cur.view = null; draw(); return true; };
      Board.flip(cur.me === 'b');
      unpause();
      draw();
      if (!cur.over) next();
    },
    leave() {
      if (!cur) return;
      cur.turnId++;
      Board.cancel();
      pause();
      save();
      Engine.quiet();
    },
  });

  Settings.onChange(() => { if (active()) { $('g-moves').lastHTML = ''; draw(); } });

  root.Game = { startBot, startPass, startRemote, remote, restore, act, free, commit, live: () => !!cur && !cur.over && (cur.kind === 'lichess' || cur.sans.length > 0), current: () => cur, clearTable };
})(self);
