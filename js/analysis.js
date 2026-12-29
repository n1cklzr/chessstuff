// Game Review and the analysis board. A game is a tree of moves: the first
// child of each node is the main line, the rest are side lines.
(function (root) {
  const { uci, other, parse } = Chess;
  const GOOD = ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'forced'];
  const MAIN_ROWS = ['brilliant', 'great', 'best', 'mistake', 'miss', 'blunder'];
  const MORE_ROWS = ['excellent', 'good', 'book', 'inaccuracy', 'forced'];

  let game = null;    // what is being looked at
  let tree = null;    // root node
  let node = null;    // the position on the board
  let mode = 'free';  // 'working' | 'summary' | 'steps' | 'free'
  let review = null;
  let running = 0;    // id of the review in progress
  let started = false; // it has begun, so leaving the page cancels it
  let retry = null;   // { node, state: 'ask' | 'right' | 'wrong', text }
  let showBest = false;
  let more = false;
  let shut = null;    // why the engine is off, if it must be
  const pref = { engine: true, ...store.get('analysis') };
  let nextId = 1;
  let byId = new Map();

  /* ---------- The tree ---------- */
  function newTree(fen) {
    const g = new Chess(fen);
    byId = new Map();
    tree = { id: 0, parent: null, kids: [], ply: 0, board: g.board.slice(), last: null, turn: g.turn, no: g.full };
    byId.set(0, tree);
    nextId = 1;
  }
  const line = (n) => { const out = []; for (let k = n; k.parent; k = k.parent) out.unshift(k.uci); return out; };
  function chessAt(n) {
    const g = new Chess(game.fen);
    for (const u of line(n)) g.play(g.find(u));
    return g;
  }
  function add(parent, g, m) {
    const u = uci(m);
    const old = parent.kids.find((k) => k.uci === u);
    if (old) { g.play(m); return old; }
    const n = { id: nextId++, parent, kids: [], uci: u, san: g.san(m), white: g.turn === 'w', no: g.full, ply: parent.ply + 1, last: { from: m.from, to: m.to } };
    g.play(m);
    n.board = g.board.slice();
    n.turn = g.turn;
    n.over = !g.moves().length ? (g.inCheck() ? 'mate' : 'draw') : null;
    n.check = g.inCheck();
    parent.kids.push(n);
    byId.set(n.id, n);
    return n;
  }
  const mainLine = () => { const out = []; for (let n = tree.kids[0]; n; n = n.kids[0]) out.push(n); return out; };
  const onMain = (n) => { for (let k = n; k.parent; k = k.parent) if (k.parent.kids[0] !== k) return false; return true; };

  /* ---------- Opening a game ---------- */
  async function open(g, { review: wantReview = false, at } = {}) {
    if (!(await Game.free())) return;
    let moves = g.moves;
    try { if (!moves) moves = PGN.fromSAN(g.san, g.fen); } catch { toast('That game could not be read.'); return; }
    running++;
    started = false;
    game = { ...g, moves };
    review = null;
    retry = null;
    showBest = false;
    newTree(g.fen);
    const c = new Chess(g.fen);
    let n = tree;
    for (const u of moves) n = add(n, c, c.find(u));
    node = at === 'end' ? n : tree;
    Board.flip(g.me === 'b');
    mode = wantReview && moves.length ? 'working' : 'free';
    const kept = wantReview && moves.length && keptReview(game);
    if (kept) apply(kept);
    if (Nav.at() === 'analysis') Nav.again();
    else Nav.go('analysis');
  }

  // Finished reviews are kept, so opening a game again is instant.
  const KEEP = 40;
  function keepReview(id, r) {
    if (id === 'free') return;
    const list = [id, ...(store.get('reviews') || []).filter((x) => x !== id)];
    for (const old of list.slice(KEEP)) store.set('rv.' + old, null);
    store.set('reviews', list.slice(0, KEEP));
    store.set('rv.' + id, { ...r, plies: r.plies.map((p) => ({ ...p, best: p.best.slice(0, 6) })) });
  }
  function keptReview(g) {
    const r = store.get('rv.' + g.id);
    return r && r.plies.length === g.moves.length && r.plies.every((p, i) => p.uci === g.moves[i]) ? r : null;
  }
  function apply(r) {
    review = r;
    mainLine().forEach((n, i) => { n.info = r.plies[i]; n.label = r.plies[i].label; n.score = r.plies[i].score; });
    tree.score = r.start;
    mode = 'summary';
  }

  async function start() {
    const id = ++running;
    mode = 'working';
    started = true;
    const g = game;
    const team = Engine.team();
    const bar = (v) => { if (id === running && $('a-progress')) { $('a-progress').value = v; $('a-percent').textContent = `${Math.round(v * 100)}%`; } };
    try {
      const book = await UI.loadBook();
      const r = await Review.review(g.moves, (list, lane) => {
        if (id !== running) throw new Error('stopped');
        return team.analyse(list, { depth: 15, time: 450, lines: 2, fen: g.fen }, lane);
      }, book, bar, { fen: g.fen, lanes: team.size, ratings: { w: g.white.rating, b: g.black.rating } });
      if (id !== running) return;
      apply(r);
      keepReview(g.id, r);
      const acc = store.get('accuracy') || {};
      const show = (v) => (v === null ? '-' : v.toFixed(1));
      acc[g.id] = { w: show(r.accuracy.w), b: show(r.accuracy.b) };
      store.set('accuracy', Object.fromEntries(Object.entries(acc).slice(-200)));
      sound('start');
    } catch (err) {
      if (id !== running) return;
      mode = 'free';
      toast('The engine could not finish the review. Try again.', { label: 'Try again', action: () => { start(); draw(); } });
    } finally {
      team.close();
    }
    if (here()) draw();
  }
  const here = () => Nav.at() === 'analysis';

  /* ---------- The engine ---------- */
  // Correspondence games on Lichess may be running while this page is open.
  // Their positions, and anything reached from them, stay without an engine.
  let liveFENs = new Set();
  async function checkFairPlay() {
    if (!Lichess.signedIn()) { liveFENs = new Set(); return; }
    const list = await Lichess.running().catch(() => []);
    liveFENs = new Set(list.map((g) => (g.fen || '').split(' ')[0]).filter(Boolean));
    if (list.some((g) => g.speed !== 'correspondence')) shut = 'A Lichess game is running.';
    if (here()) { draw(); look(); }
  }
  const placement = (n) => (n.place = n.place || chessAt(n).placement());
  function locked(n) {
    if (shut) return true;
    if (!liveFENs.size) return false;
    for (let k = n; k; k = k.parent) if (liveFENs.has(placement(k))) return true;
    return false;
  }

  let lookTimer = 0;
  function look() {
    clearTimeout(lookTimer);
    Engine.quiet();
    if (!here() || !pref.engine || mode === 'working' || mode === 'summary' || retry || node.over || locked(node) || (node.lines && node.lines.done)) return;
    lookTimer = setTimeout(async () => {
      const n = node;
      const take = (lines) => {
        n.lines = lines;
        if (!n.info) n.score = n.turn === 'w' ? lines[0] : Review.flip(lines[0]);
        if (here() && n === node) { drawLines(); drawEval(); }
      };
      try {
        const lines = await Engine.look(line(n), { depth: 20, time: 3500, lines: 3, fen: game.fen, onUpdate: take });
        if (!lines || !lines.length) return;
        lines.done = true;
        take(lines);
        grade(n);
      } catch { /* the lines box says so */ if (n === node && $('a-lines')) UI.put($('a-lines'), '<p class="soft">The engine could not load.</p>'); }
    }, 120);
  }
  // Side lines get a badge too, once both positions have been looked at.
  function grade(n) {
    for (const k of [n, ...n.kids]) {
      if (k.label || !k.parent || !k.parent.lines || !(k.lines || k.over)) continue;
      const g = chessAt(k.parent);
      k.label = Review.classify(g, g.find(k.uci), { before: k.parent.lines, after: k.over ? null : k.lines, book: false, previous: k.parent.label }).label;
    }
    if (here() && !retry) { drawBoard(); drawMoves(); if (mode === 'steps') drawCoach(); }
  }

  /* ---------- Drawing ---------- */
  function draw() {
    if (!here()) return;
    drawPanel();
    drawBoard();
    drawMoves();
    drawLines();
  }

  function drawBoard() {
    const asking = retry && retry.state === 'ask';
    const at = asking ? retry.node.parent : node;
    const label = !asking && mode !== 'summary' ? node.label : null;
    const g = chessAt(at);
    const arrows = [];
    if (!asking && showBest && node.info && !node.info.isBest) arrows.push({ uci: node.info.best[0] });
    const canPlay = mode !== 'working' && !at.over && !(retry && !asking);
    Board.show({
      board: at.board, last: at.last, turn: at.turn, legal: canPlay ? g.moves() : [], movable: canPlay ? at.turn : null, inCheck: !!at.check,
      tint: label ? UI.tint(label) : null, badge: label ? { sq: node.last.to, svg: UI.badgeArt(label) } : null, arrows,
    });
    UI.rows(game.white, game.black, at.board);
    drawEval();
  }
  function drawEval() {
    if (mode === 'working' || retry || locked(node) || (!node.score && !pref.engine)) { UI.evalbar(null); return; }
    const s = node.over === 'mate' ? { mate: 0, won: other(node.turn) } : node.over ? { cp: 0 } : node.score;
    UI.evalbar(s || undefined);
  }

  const BACK = `<a class="icon" href="#review" aria-label="All games">${icon('back')}</a>`;
  function drawPanel() {
    const el = $('panel');
    if (mode === 'working') {
      el.innerHTML = `<header class="phead">${icon('review')}<h2>Game Review</h2></header><div class="say"><span class="avatar">${UI.face({ bot: 'coach' })}</span><p class="bubble">Give me a moment. I'm going through every move.</p></div>
        <div class="working"><progress id="a-progress" max="1" value="0" aria-label="Review progress"></progress><p><span id="a-percent">0%</span></p><button class="btn" data-do="skip">Skip to analysis</button></div>`;
    } else if (mode === 'summary') drawSummary(el);
    else {
      const steps = mode === 'steps';
      el.innerHTML = `<header class="phead">${steps ? `<button class="icon" data-do="summary" aria-label="Back to the summary">${icon('back')}</button>` : BACK}${icon(steps ? 'review' : 'analysis')}<h2>${steps ? 'Game Review' : 'Analysis'}</h2>
          <label class="toggle small" title="Engine lines">Engine<input type="checkbox" name="engine" ${pref.engine ? 'checked' : ''}></label></header>
        ${steps ? '<div class="coach" id="a-coach"></div>' : ''}<div class="lines" id="a-lines"></div><p class="opening" id="a-opening"></p><div class="moves tree" id="a-moves"></div>
        ${review ? `<div class="graph small" id="a-graph">${graph()}</div>` : ''}
        <footer><div class="steps">${[['first', 'First move'], ['prev', 'Previous move'], ['next', 'Next move'], ['last', 'Last move'], ['flip', 'Flip board']].map(([a, t]) => `<button class="icon" data-do="${a}" aria-label="${t}">${icon(a)}</button>`).join('')}</div>
          ${steps ? '' : `<div class="pair">${!review && tree.kids.length ? '<button class="btn green" data-do="review">Game Review</button>' : review ? '<button class="btn green" data-do="summary">Review summary</button>' : ''}<button class="btn" data-do="load">Load game</button>${tree.kids.length ? '<button class="btn" data-do="share">Share</button>' : ''}</div>`}</footer>`;
      if (steps) drawCoach();
    }
    bindGraph();
  }

  function drawMoves() {
    const box = $('a-moves');
    if (!box) return;
    const list = mainLine();
    // Side lines, as running text that can hold further side lines.
    const text = (n, first) => {
      let out = '';
      for (let k = n, lead = first; k; k = k.kids[0], lead = false) {
        out += `${k.white ? `${k.no}. ` : lead ? `${k.no}... ` : ''}<button class="mv inline${k === node ? ' on' : ''}" data-ply="${k.id}">${k.label && !GOOD.includes(k.label) ? UI.badge(k.label) : ''}<span>${UI.moveText(k.san, k.white)}</span></button> `;
        for (const s of k.kids.slice(1)) out += `(${text(s, true)}) `;
      }
      return out;
    };
    const sides = (parent) => parent.kids.slice(1).map((s) => `<div class="var">${text(s, true)}</div>`).join('');
    const items = list.map((n) => ({ id: n.id, san: n.san, white: n.white, no: n.no, label: n.label, after: sides(n.parent) }));
    const over = game.winner !== undefined && list.length ? `<p class="outcome"><b>${game.winner === 'w' ? '1-0' : game.winner === 'b' ? '0-1' : '½-½'}</b></p>` : '';
    UI.put(box, items.length ? UI.moveRows(items, node.id) + over : `<p class="soft hint-text">Play moves on the board, or pick a game.</p>${UI.recent().length ? `<div class="pick-game" id="a-games">${UI.gameRows(UI.recent().slice(0, 12))}</div>` : ''}`);
    if ($('a-games')) UI.bindRows($('a-games'), UI.recent().slice(0, 12));
    UI.follow(box);
    const name = game.fen ? 'Custom position' : UI.openingName(line(node)) || (node.ply ? game.opening : '') || '';
    UI.put($('a-opening'), name ? `${icon('book')}<span>${escapeHTML(name)}</span>` : '');
    const now = $('a-now');
    if (now) moveMarker();
  }

  function drawLines() {
    const box = $('a-lines');
    if (!box) return;
    box.hidden = !pref.engine || !!retry;
    if (box.hidden) return;
    if (locked(node)) { UI.put(box, `<p class="soft">${icon('flag')} Engine off: ${shut || 'this position is from a Lichess game you are still playing.'}</p>`); return; }
    if (node.over) { UI.put(box, `<p class="soft">${node.over === 'mate' ? 'Checkmate' : 'Draw'}</p>`); return; }
    const lines = node.lines;
    if (!lines) { UI.put(box, `<p class="depth">Thinking</p>${'<p class="eline wait">&nbsp;</p>'.repeat(3)}`); return; }
    const g = chessAt(node);
    const rows = lines.slice(0, 3).map((l, i) => {
      const s = node.turn === 'w' ? l : Review.flip(l);
      let n = 0;
      let out = '';
      for (const u of l.pv.slice(0, 10)) {
        const m = g.find(u);
        if (!m) break;
        out += `${g.turn === 'w' ? `${g.full}. ` : n ? '' : `${g.full}... `}${UI.moveText(g.san(m), g.turn === 'w')} `;
        g.play(m);
        n++;
      }
      while (n--) g.undo();
      return `<button class="eline" data-line="${i}">${UI.scoreChip(s)}<span>${out}</span></button>`;
    });
    // Replace text inside the buttons, so a tap is never lost to an update.
    const have = box.querySelectorAll('.eline[data-line]');
    if (have.length === rows.length) {
      box.querySelector('.depth').textContent = `Depth ${lines[0].depth}`;
      rows.forEach((r, i) => { const t = document.createElement('div'); t.innerHTML = r; have[i].innerHTML = t.firstChild.innerHTML; });
      box.lastHTML = null;
    } else UI.put(box, `<p class="depth">Depth ${lines[0].depth}</p>${rows.join('')}`);
  }

  /* ---------- Summary ---------- */
  function remark() {
    const mine = game.me;
    if (!mine) return 'Here is how both sides played.';
    const acc = review.accuracy[mine];
    const count = (l) => review.plies.filter((p) => p.white === (mine === 'w') && p.label === l).length;
    const won = game.winner === mine;
    if (acc === null) return 'That was over before it began.';
    if (count('brilliant')) return `You found ${count('brilliant') > 1 ? `${count('brilliant')} brilliant moves` : 'a brilliant move'}. Let me show you!`;
    if (acc >= 90) return won ? 'Excellent game. Hardly a foot wrong.' : 'You played very well. Let us see where it turned.';
    if (count('blunder') >= 3) return won ? 'You won, with a few scares on the way. Let us look at them.' : 'A few big slips decided this one. They are easy to fix.';
    return won ? 'Nice win! Let us see what worked.' : game.winner === null ? 'A close fight. Let us find the chances you had.' : 'Good effort. Let us find the turning points.';
  }
  function drawSummary(el) {
    const n = (l, w) => review.plies.filter((p) => p.label === l && p.white === w).length;
    const row = (l) => `<tr data-label="${l}"><th scope="row">${UI.NAMES[l]}</th><td>${n(l, true)}</td><td>${UI.badge(l)}</td><td>${n(l, false)}</td></tr>`;
    const main = [...MAIN_ROWS];
    if (n('tricky', true) + n('tricky', false)) main.splice(3, 0, 'tricky');
    const acc = (v) => (v === null ? '-' : v.toFixed(1));
    const part = (k) => { const p = review.phases[k]; const b = (l) => (l ? `<span title="${UI.NAMES[l]}">${UI.badge(l)}<span class="sr">${UI.NAMES[l]}</span></span>` : '<span class="soft">-</span>'); return p.w || p.b ? `<tr><th scope="row">${k[0].toUpperCase() + k.slice(1)}</th><td>${b(p.w)}</td><td></td><td>${b(p.b)}</td></tr>` : ''; };
    el.innerHTML = `<header class="phead">${BACK}${icon('review')}<h2>Game Review</h2></header>
      <div class="summary"><div class="say"><span class="avatar">${UI.face({ bot: 'coach' })}</span><p class="bubble">${escapeHTML(remark())}</p></div>
      <div class="graph" id="a-graph">${graph()}</div>
      <table class="report"><thead><tr><th>Players</th>${['white', 'black'].map((c, i) => `<td class="${game.winner === c[0] ? 'won' : ''}"><span class="avatar">${UI.face(game[c])}</span><span class="who-name">${escapeHTML(game[c].name)}</span></td>${i ? '' : '<td></td>'}`).join('')}</tr>
        <tr><th>Accuracy</th><td><b class="acc w">${acc(review.accuracy.w)}</b></td><td></td><td><b class="acc b">${acc(review.accuracy.b)}</b></td></tr></thead>
        <tbody>${main.map(row).join('')}</tbody><tbody ${more ? '' : 'hidden'}>${MORE_ROWS.map(row).join('')}</tbody>
        <tbody><tr><td colspan="4"><button class="icon" data-do="more" aria-expanded="${more}" aria-label="${more ? 'Fewer' : 'More'} move types">${icon('down', more ? 'up' : '')}</button></td></tr></tbody>
        <tbody class="parts"><tr><th scope="row" title="An estimate from this one game">Game Rating</th><td><b class="acc w">${review.rating.w || '-'}</b></td><td></td><td><b class="acc b">${review.rating.b || '-'}</b></td></tr>${part('opening')}${part('middlegame')}${part('endgame')}</tbody></table></div>
      <footer><button class="btn green big" data-do="steps">Start Review</button></footer>`;
  }

  /* ---------- The coach, move by move ---------- */
  function drawCoach() {
    const box = $('a-coach');
    if (!box) return;
    let text;
    let label = null;
    let chip = '';
    let buttons;
    const next = '<button class="btn green" data-do="next">Next</button>';
    if (retry) {
      const side = retry.node.white ? 'White' : 'Black';
      if (retry.state === 'ask') { text = retry.text || `Find a better move for ${side}.`; buttons = '<button class="btn" data-do="solution">Show move</button><button class="btn" data-do="end-retry">Cancel</button>'; } else {
        label = retry.state === 'right' ? 'correct' : 'wrong';
        text = retry.text;
        buttons = `${retry.state === 'wrong' ? '<button class="btn green" data-do="again">Try again</button>' : ''}<button class="btn" data-do="end-retry">Continue</button>`;
      }
    } else if (!node.parent) {
      text = 'This is where it starts. Step through with Next or the arrow keys.';
      buttons = next;
    } else if (node.info) {
      label = node.label;
      text = `<b>${UI.moveText(node.san, node.white)} ${UI.PHRASE[label]}</b>${escapeHTML(speak(Review.explain(node.info)))}`;
      chip = UI.scoreChip(node.score);
      const weak = !GOOD.includes(label);
      buttons = `${!node.info.isBest && label !== 'book' && label !== 'forced' ? `<button class="btn" data-do="best" aria-pressed="${showBest}">${icon('review')}Best</button>` : ''}${weak && !locked(node) ? `<button class="btn" data-do="retry">${icon('undo')}Retry</button>` : ''}${node.kids.length ? next : '<button class="btn green" data-do="summary">Finish</button>'}`;
    } else {
      label = node.label;
      text = label ? `<b>${UI.moveText(node.san, node.white)} ${UI.PHRASE[label]}</b>` : `<b>${UI.moveText(node.san, node.white)}</b> A side line. Try things out.`;
      chip = UI.scoreChip(node.score);
      buttons = '<button class="btn green" data-do="main">Back to game</button>';
    }
    UI.put(box, `<div class="say"><span class="avatar">${UI.face({ bot: 'coach' })}</span><div class="bubble" role="status">${label ? UI.badge(label) : ''}<p>${text}</p>${chip}</div></div><div class="row-btns">${buttons}</div>`);
  }
  // Comments are written to "you"; say so only for your own moves.
  function speak(t) {
    if (!game.me || (game.me === 'w') === node.white) return t;
    return t.replace('You gave up material', 'They gave up material').replace('makes your position', 'makes their position').replace('most of your position', 'most of their position')
      .replace('lets your opponent force', 'lets you force').replace('Your opponent slipped, and this lets them off', 'You slipped, and this lets you off');
  }

  function startRetry() {
    retry = { node, state: 'ask' };
    Engine.quiet();
    draw();
  }
  async function answer(m) {
    const n = retry.node;
    const g = chessAt(n.parent);
    const u = uci(m);
    const san = g.san(m);
    const mine = retry;
    if (u === n.info.best[0]) { retry = { ...mine, state: 'right', text: `<strong>${escapeHTML(san)}</strong> is best. Well found!` }; finishRetry(m); return; }
    retry = { ...mine, state: 'ask', text: 'Checking that move.' };
    drawCoach();
    try {
      const at = [...line(n.parent), u];
      const [before, after] = [await Engine.analyse(line(n.parent), { depth: 14, time: 400, lines: 2, fen: game.fen }), await Engine.analyse(at, { depth: 14, time: 400, lines: 2, fen: game.fen })];
      if (!retry || retry.node !== n) return;
      const over = after.length ? null : after;
      const r = Review.classify(g, m, { before, after: over ? null : after, book: false, previous: null });
      const fine = GOOD.includes(r.label) || r.label === 'tricky';
      retry = { ...mine, state: fine ? 'right' : 'wrong', text: fine ? `<strong>${escapeHTML(san)}</strong> works too. ${escapeHTML(n.info.bestSan)} was the engine's pick.` : `<strong>${escapeHTML(san)}</strong> ${UI.PHRASE[r.label]}. There is something better.` };
    } catch { retry = { ...mine, state: 'ask', text: 'The engine could not check that move. Try another.' }; draw(); return; }
    finishRetry(m);
  }
  function finishRetry(m) {
    sound(retry.state === 'right' ? 'right' : 'wrong');
    drawCoach();
    const g = chessAt(retry.node.parent);
    g.play(g.find(uci(m)));
    Board.show({ board: g.board.slice(), last: { from: m.from, to: m.to }, turn: g.turn, badge: { sq: m.to, svg: UI.badgeArt(retry.state === 'right' ? 'correct' : 'wrong') } });
  }

  /* ---------- The graph ---------- */
  const W = 400;
  const H = 80;
  function graph() {
    const pts = [review.start, ...review.plies.map((p) => p.score)].map((s) => Review.chances(s));
    const x = (i) => (pts.length < 2 ? 0 : (i / (pts.length - 1)) * W);
    const y = (v) => H - (Math.max(2, Math.min(98, v)) / 100) * H;
    const path = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('');
    const dots = review.plies.map((p, i) => (['brilliant', 'great', 'tricky', 'mistake', 'miss', 'blunder'].includes(p.label) ? `<i style="left:${(x(i + 1) / W) * 100}%;top:${(y(pts[i + 1]) / H) * 100}%;background:${UI.tint(p.label)}"></i>` : '')).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Evaluation through the game"><path class="white" d="${path}L${W} ${H}L0 ${H}z"/><path class="mid" d="M0 ${H / 2}H${W}" vector-effect="non-scaling-stroke"/></svg>${dots}<b class="now" id="a-now"></b><b class="hover" hidden></b><span class="tip" hidden></span>`;
  }
  function moveMarker() {
    const all = review.plies.length || 1;
    let n = node;
    while (!onMain(n)) n = n.parent;
    $('a-now').style.left = `${(n.ply / all) * 100}%`;
  }
  function bindGraph() {
    const box = $('a-graph');
    if (!box) return;
    moveMarker();
    const at = (ev) => { const r = box.getBoundingClientRect(); return Math.max(0, Math.min(review.plies.length, Math.round(((ev.clientX - r.left) / r.width) * review.plies.length))); };
    const tip = box.querySelector('.tip');
    const bar = box.querySelector('.hover');
    box.onpointermove = (ev) => {
      const i = at(ev);
      const p = review.plies[i - 1];
      const left = `${(i / (review.plies.length || 1)) * 100}%`;
      tip.hidden = bar.hidden = false;
      bar.style.left = left;
      tip.style.left = `clamp(50px, ${left}, calc(100% - 50px))`;
      tip.innerHTML = p ? `${UI.badge(p.label)} ${mainLine()[i - 1].no}${p.white ? '.' : '...'} ${escapeHTML(p.san)} <b>${UI.scoreText(p.score)}</b>` : 'Start';
    };
    box.onpointerleave = () => { tip.hidden = bar.hidden = true; };
    box.onclick = (ev) => { const list = [tree, ...mainLine()]; if (mode === 'summary') { mode = 'steps'; node = list[at(ev)]; draw(); look(); window.scrollTo(0, 0); } else go(list[at(ev)]); };
  }

  /* ---------- Moving around ---------- */
  function go(n, quiet) {
    if (!n) return;
    const changed = n !== node;
    node = n;
    retry = null;
    showBest = false;
    if (changed && !quiet) { if (n.last) sound(n.check ? 'check' : /x/.test(n.san) ? 'capture' : 'move'); }
    drawBoard();
    drawMoves();
    drawLines();
    if (mode === 'steps') drawCoach();
    look();
  }
  function play(m) {
    if (retry) { if (retry.state === 'ask') answer(m); return; }
    if (mode === 'summary') { mode = 'free'; const g0 = chessAt(node); node = add(node, g0, g0.find(uci(m))); draw(); look(); return; }
    const g = chessAt(node);
    const first = !tree.kids.length;
    const n = add(node, g, g.find(uci(m)));
    go(n);
    if (first) drawPanel(), drawMoves(), drawLines();
  }

  const last = (n) => { while (n.kids[0]) n = n.kids[0]; return n; };
  async function act(name) {
    switch (name) {
      case 'first': go(tree); break;
      case 'prev': go(node.parent); break;
      case 'next': if (retry) { retry = null; draw(); } go(node.kids[0]); break;
      case 'last': go(last(node)); break;
      case 'flip': Board.flip(); drawBoard(); break;
      case 'skip': running++; mode = 'free'; draw(); look(); break;
      case 'review': start(); draw(); break;
      case 'summary': mode = 'summary'; retry = null; Engine.quiet(); draw(); break;
      case 'steps': mode = 'steps'; node = tree; draw(); window.scrollTo(0, 0); if (tree.kids[0]) go(tree.kids[0]); break;
      case 'more': more = !more; draw(); break;
      case 'best': showBest = !showBest; drawBoard(); drawCoach(); break;
      case 'retry': startRetry(); break;
      case 'again': retry = { node: retry.node, state: 'ask' }; draw(); break;
      case 'solution': { const n = retry.node; retry = null; node = n; showBest = true; draw(); look(); break; }
      case 'end-retry': retry = null; draw(); look(); break;
      case 'main': { let n = node; while (!onMain(n)) n = n.parent; go(n); break; }
      case 'load': loadDialog(); break;
      case 'share': shareDialog(); break;
      default:
    }
  }

  /* ---------- Loading and sharing ---------- */
  function blank(fen) {
    game = { id: 'free', white: { name: 'White', guest: true }, black: { name: 'Black', guest: true }, moves: [], fen };
    review = null;
    retry = null;
    mode = 'free';
    newTree(fen);
    node = tree;
  }
  function loadDialog() {
    const list = UI.recent().slice(0, 8);
    const box = UI.modal(`<h2>Load a game</h2><form id="load"><label for="load-text">Paste a PGN or a FEN</label><textarea id="load-text" rows="6" spellcheck="false" placeholder="1. e4 e5 2. Nf3 Nc6"></textarea><p class="error" id="load-error" role="alert" hidden></p>
      <div class="pair"><button class="btn green">Load</button><button class="btn" type="button" data-blank>Empty board</button></div></form><p class="fine">You can also bring in your Lichess and chess.com games from your profile.</p>${list.length ? `<h3>Recent games</h3><div id="load-recent">${UI.gameRows(list)}</div>` : ''}`, 'wide');
    if (list.length) { UI.bindRows($('load-recent'), list); $('load-recent').addEventListener('click', () => box.close()); }
    box.querySelector('[data-blank]').onclick = () => { box.close(); blank(); draw(); look(); };
    $('load').onsubmit = (ev) => {
      ev.preventDefault();
      const text = $('load-text').value.trim();
      try {
        if (/^[pnbrqk1-8]+(\/[pnbrqk1-8]+){7}/i.test(text)) { const fen = PGN.cleanFEN(text); box.close(); blank(fen); Board.flip(fen.split(' ')[1] === 'b'); draw(); look(); checkFairPlay(); return; }
        const g = PGN.read(text);
        const p = (n, r) => ({ name: g.tags[n] || n, rating: Number(g.tags[r]) || null });
        box.close();
        open({ id: 'pgn:' + g.moves.join('').slice(0, 60) + g.moves.length, at: Date.now(), white: p('White', 'WhiteElo'), black: p('Black', 'BlackElo'), me: null, winner: /^(1-0|0-1|1\/2-1\/2)$/.test(g.tags.Result) ? g.winner : undefined, moves: g.moves, fen: g.fen, clocks: g.clocks });
      } catch (err) { $('load-error').textContent = err.message; $('load-error').hidden = false; }
    };
  }
  function shareDialog() {
    const pgn = PGN.write({ ...game, moves: mainLine().map((n) => n.uci) });
    const box = UI.modal(`<h2>Share</h2><label for="s-fen">FEN of this position</label><div class="line"><input id="s-fen" readonly value="${escapeHTML(chessAt(node).fen())}"><button class="btn" data-copy="s-fen">Copy</button></div>
      <label for="s-pgn">PGN of the game</label><textarea id="s-pgn" readonly rows="8">${escapeHTML(pgn)}</textarea><div class="pair"><button class="btn green" data-copy="s-pgn">Copy PGN</button>${game.url ? `<a class="btn" href="${escapeHTML(game.url)}" target="_blank" rel="noopener">Open original</a>` : ''}</div>`, 'wide');
    box.onclick = async (ev) => {
      const b = ev.target.closest('[data-copy]');
      if (!b) return;
      const from = $(b.dataset.copy);
      try { await navigator.clipboard.writeText(from.value); b.textContent = 'Copied'; } catch { from.select(); }
    };
  }

  /* ---------- The page ---------- */
  Nav.add('analysis', {
    layout: 'board', tab: 'analysis', title: 'Analysis', phone: 'board',
    enter(el) {
      if (!game) blank();
      shut = null;
      Game.free().then((ok) => { if (!ok && here()) { shut = 'A Lichess game is running.'; running++; if (mode === 'working') mode = 'free'; draw(); look(); } else if (here()) checkFairPlay(); });
      UI.loadBook().then(() => { if (here()) drawMoves(); });
      Board.on.move = play;
      Board.on.click = () => { if (retry && retry.state !== 'ask') { retry = null; draw(); look(); return true; } return false; };
      el.onclick = (ev) => {
        const t = ev.target.closest('[data-do],[data-ply],[data-line]');
        if (!t) return;
        if (t.dataset.do) act(t.dataset.do);
        else if (t.dataset.ply) go(byId.get(Number(t.dataset.ply)));
        else if (node.lines && node.lines[t.dataset.line]) { const g = chessAt(node); play(g.find(node.lines[t.dataset.line].pv[0])); }
      };
      el.onchange = (ev) => { if (ev.target.name === 'engine') { pref.engine = ev.target.checked; store.set('analysis', pref); drawLines(); drawEval(); look(); } };
      if (mode === 'working') start();
      draw();
      look();
    },
    leave() { running++; if (mode === 'working' && started) mode = 'free'; retry = null; clearTimeout(lookTimer); Engine.quiet(); Board.cancel(); },
  });
  Settings.onChange(() => { if (here()) { if ($('a-moves')) $('a-moves').lastHTML = null; draw(); } });

  function openBlank() { blank(); if (here()) Nav.again(); else Nav.go('analysis'); }

  root.Analysis = { open, act, blank: openBlank, state: () => ({ mode, node, review, tree, retry }) };
})(self);
