// The analysis page: game review, engine lines, free exploring and PGN import.
(function (root) {
  const $ = (id) => document.getElementById(id);
  const esc = escapeHTML;
  const LABEL = Object.fromEntries(Review.LABELS);
  const KEY_MOMENTS = ['brilliant', 'great', 'tricky', 'miss', 'mistake', 'blunder'];

  /* ---------- Move marks: always a symbol as well as a color ---------- */
  const text = (t, size = 13) => `<text x="12" y="12.5" fill="#fff" font-size="${size}" font-weight="800" font-family="system-ui, sans-serif" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const line = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
  const MARKS = {
    brilliant: ['#0f9b8e', text('!!')], great: ['#3f74b8', text('!', 15)],
    best: ['#3f8a3c', '<path d="M12 5l2.1 4.6 5 .5-3.8 3.4 1.1 4.900L12 15.900l-4.4 2.5 1.1-4.9-3.8-3.4 5-.5z" fill="#fff"/>'],
    excellent: ['#3f8a3c', '<path d="M6 11h2.500v7H6zM9.5 11l3-6c1.2 0 1.8.9 1.6 2l-.5 2.700h3.900c.9 0 1.5.8 1.3 1.700l-1.2 5.200c-.2.8-.9 1.4-1.7 1.400H9.500z" fill="#fff"/>'],
    good: ['#6f9550', line('M7.5 12.500l3 3 6-6.5')], tricky: ['#8a4fbf', text('!?')],
    book: ['#94694a', '<path d="M11.3 8c-1.5-1-3.5-1.3-5.8-1.200v9.400c2.3-.1 4.3.2 5.8 1.200zM12.7 8c1.5-1 3.5-1.3 5.8-1.200v9.400c-2.3-.1-4.3.2-5.8 1.200z" fill="#fff"/>'],
    forced: ['#707a80', line('M6.5 12h10M13 8l4 4-4 4')], inaccuracy: ['#b98608', text('?!')], mistake: ['#cf6a1c', text('?', 15)],
    miss: ['#cc4a45', line('M8 8l8 8M16 8l-8 8')], blunder: ['#ad1f28', text('??')],
  };
  const inside = (id) => `<circle cx="12" cy="12" r="11" fill="${MARKS[id][0]}"/>${MARKS[id][1]}`;
  const mark = (id) => `<svg class="mark" viewBox="0 0 24 24" aria-hidden="true">${inside(id)}</svg>`;

  /* ---------- State ---------- */
  let job = 0;          // changes when the page closes or another game loads
  let info = null;      // the loaded game, or null for an empty board
  let main = [];        // its moves
  let report = null;    // its review
  let moves = [];       // the line on the board: the game, or a branch from it
  let at = 0;
  let game = new Chess();
  let sans = [];
  let live = null;      // engine lines for the position on the board
  let tab = 'moves';
  const cache = {};     // reviews already done in this visit

  const onMain = () => moves.length === main.length && moves.every((m, i) => m === main[i]);
  const matches = (ply) => ply <= main.length && moves.slice(0, ply).every((m, i) => m === main[i]);
  const judged = () => (report && at > 0 && matches(at) ? report.plies[at - 1] : null);

  function people() {
    const plain = (c) => ({ name: c === 'w' ? 'White' : 'Black' });
    if (!info) return { w: plain('w'), b: plain('b') };
    if (info.names) return { w: { name: info.names.w }, b: { name: info.names.b } };
    if (!info.foe) return { w: plain('w'), b: plain('b') };
    return info.me === 'w' ? { w: { name: 'You' }, b: info.foe } : { w: info.foe, b: { name: 'You' } };
  }

  const viewer = {
    game: () => game,
    shown() {
      const h = game.history;
      return { board: game.board, last: h.length ? h[h.length - 1].m : null, san: sans[at - 1], ply: at, ...people() };
    },
    play(m) {
      const uci = Chess.uci(m);
      if (moves[at] !== uci) moves = [...moves.slice(0, at), uci];
      Board.sound(m.captured ? 'capture' : 'move');
      show(at + 1);
    },
    step: (n) => show(at + n),
    close() {
      job++;
      Engine.quiet();
      $('marks').textContent = '';
      $('evalbar').hidden = true;
    },
  };

  /* ---------- Opening a game ---------- */
  function open(g) {
    job++;
    info = g;
    main = g ? g.moves : [];
    moves = main;
    report = null;
    $('an-title').textContent = g ? 'Game review' : 'Analysis';
    note('');
    Board.lend(viewer, !!g && g.me === 'b');
    pickTab(g ? 'report' : 'games');
    drawGames();
    if (g) startReview();
    else show(0);
  }

  async function startReview() {
    const mine = job;
    $('an-busy').hidden = false;
    $('an-result').hidden = true;
    $('an-busy-text').textContent = 'Reviewing every move';
    $('an-progress').value = 0;
    show(0, true);
    try {
      const key = main.join();
      if (!cache[key]) {
        const openings = await loadBook();
        const look = async (line) => {
          if (mine !== job) throw new Error('left');
          const found = await Engine.analyse(line);
          if (!found || !found[0]) throw new Error('no answer');
          return found;
        };
        cache[key] = await Review.review(main, look, openings, (p) => { if (mine === job) $('an-progress').value = p; });
      }
      if (mine !== job) return;
      report = cache[key];
      $('an-busy').hidden = true;
      $('an-result').hidden = false;
      drawReport();
      show(at);
    } catch (err) {
      if (mine !== job) return;
      $('an-busy').hidden = true;
      note('The engine could not finish this review. Check your connection, then open the game again.');
    }
  }

  let book = null;
  async function loadBook() {
    try {
      if (!book) book = Review.openingBook(await (await fetch('vendor/openings.txt')).text());
    } catch { /* a review without opening names is still useful */ }
    return book;
  }

  /* ---------- Moving through the line ---------- */
  function show(ply, quiet) {
    at = Math.max(0, Math.min(moves.length, ply));
    game = new Chess();
    sans = [];
    const rest = new Chess();
    moves.forEach((u, i) => {
      const m = rest.find(u);
      sans.push(rest.san(m));
      rest.play(m);
      if (i < at) game.play(game.find(u));
    });
    live = null;
    Board.draw();
    drawMarks();
    drawEval();
    drawCoach();
    drawLines();
    drawList();
    if (report) drawGraph();
    $('an-first').disabled = $('an-prev').disabled = at === 0;
    $('an-last').disabled = $('an-next').disabled = at === moves.length;
    if (!quiet) lookNow();
  }

  function lookNow() {
    const mine = job;
    const ply = at;
    const line = moves.slice(0, at);
    if ((info && !report) || !game.moves().length) return;
    const update = (found) => {
      if (!found || !found[0] || mine !== job || ply !== at || line.join() !== moves.slice(0, at).join()) return;
      live = found;
      drawMarks();
      drawEval();
      drawLines();
    };
    Engine.analyse(line, { depth: 18, time: 2500, lines: 3, live: true, onUpdate: update }).then(update)
      .catch(() => { if (mine === job) note('Stockfish could not load, so there are no engine lines.'); });
  }

  /* ---------- Drawing the board extras ---------- */
  const centre = (s) => { const { x, y } = Board.cell(Chess.parse(s)); return [x + 0.5, y + 0.5]; };
  function arrow(uci) {
    const [x1, y1] = centre(uci.slice(0, 2));
    const [x2, y2] = centre(uci.slice(2, 4));
    const len = Math.hypot(x2 - x1, y2 - y1);
    const [ux, uy] = [(x2 - x1) / len, (y2 - y1) / len];
    const pt = (along, side) => `${(x1 + ux * along - uy * side).toFixed(3)},${(y1 + uy * along + ux * side).toFixed(3)}`;
    return `<polygon points="${pt(0.3, 0.09)} ${pt(len - 0.35, 0.09)} ${pt(len - 0.35, 0.24)} ${pt(len, 0)} ${pt(len - 0.35, -0.24)} ${pt(len - 0.35, -0.09)} ${pt(0.3, -0.09)}" fill="#3f8a3c" fill-opacity=".78"/>`;
  }
  function drawMarks() {
    let out = live ? arrow(live[0].pv[0]) : '';
    const j = judged();
    if (j) {
      const { x, y } = Board.cell(Chess.parse(j.uci.slice(2, 4)));
      const left = Math.min(x + 0.72, 7.62);
      const top = Math.max(y - 0.16, -0.05);
      out += `<svg x="${left}" y="${top}" width=".42" height=".42" viewBox="0 0 24 24">${inside(j.label)}</svg>`;
    }
    $('marks').innerHTML = out;
  }

  // Score from White's side for the position on the board, as well as we know it.
  function scoreNow() {
    if (live) return game.turn === 'w' ? live[0] : Review.flip(live[0]);
    if (!game.moves().length) return game.inCheck() ? { mate: game.turn === 'w' ? -1 : 1, over: true } : { cp: 0 };
    const j = judged();
    return j ? j.score : at === 0 ? { cp: 20 } : null;
  }
  function format(s) {
    if (s.over) return s.mate > 0 ? '1-0' : '0-1';
    if (s.mate !== undefined) return `${s.mate < 0 ? '-' : ''}M${Math.abs(s.mate)}`;
    return `${s.cp > 0 ? '+' : s.cp < 0 ? '-' : ''}${(Math.abs(s.cp) / 100).toFixed(1)}`;
  }
  function drawEval() {
    const s = scoreNow();
    $('evalbar').hidden = false;
    $('evalbar').classList.toggle('flip', Board.flipped());
    if (!s) return; // keep the last reading until the engine answers
    const share = `${Math.max(3, Math.min(97, Review.chances(s)))}%`;
    const fill = $('evalbar').firstElementChild;
    const flat = matchMedia('(max-width: 900px), (orientation: portrait)').matches;
    fill.style.height = flat ? '' : share;
    fill.style.width = flat ? share : '';
    $('evalbar').lastElementChild.textContent = `Evaluation ${format(s)}`;
  }

  /* ---------- Moves tab ---------- */
  function sayMove(j) {
    const san = esc(j.san);
    const best = `Best was ${esc(j.bestSan)}.`;
    switch (j.label) {
      case 'brilliant': return `${san} gives up material and it works.`;
      case 'great': return `${san} was the only move that kept things this good.`;
      case 'best': return /#$/.test(j.san) ? 'Checkmate. It does not get better.' : `${san} is what the engine would play too.`;
      case 'excellent': return `Almost as good as ${esc(j.bestSan)}.`;
      case 'good': return `A solid move. ${esc(j.bestSan)} was a little stronger.`;
      case 'tricky': return `Not the engine's choice, but there is only one good reply.`;
      case 'book': return 'A known opening move.';
      case 'forced': return 'The only legal move.';
      case 'inaccuracy': return `This gives away a little. ${best}`;
      case 'mistake': return `This makes the position clearly worse. ${best}`;
      case 'miss': return `There was a chance to punish the last move. ${best}`;
      default: return `This throws away most of the position. ${best}`;
    }
  }
  function drawCoach() {
    const j = judged();
    const box = $('an-coach');
    if (j) {
      const offer = !j.isBest && !['book', 'forced'].includes(j.label);
      box.innerHTML = `${mark(j.label)}<div><strong>${esc(j.san)}, ${LABEL[j.label].toLowerCase()}</strong><p>${sayMove(j)}</p>${offer ? '<button class="btn small" id="an-best">Show the best move</button>' : ''}</div>`;
      if (offer) $('an-best').addEventListener('click', () => { moves = [...main.slice(0, at - 1), j.best[0]]; show(at); });
    } else if (info && !matches(at)) {
      box.innerHTML = '<div><strong>Your own line</strong><p>Try anything. The engine follows along.</p><button class="btn small" id="an-return">Back to the game</button></div>';
      $('an-return').addEventListener('click', () => {
        let same = 0;
        while (same < at && moves[same] === main[same]) same++;
        moves = main;
        show(Math.min(same + 1, main.length));
      });
    } else if (info) {
      box.innerHTML = `<div><strong>${report ? 'Start of the game' : 'Review in progress'}</strong><p>${report ? 'Step forward to see each move judged.' : 'Move marks appear when it is done.'}</p></div>`;
    } else {
      box.innerHTML = '<div><strong>Free board</strong><p>Move pieces for either side and see what Stockfish thinks.</p></div>';
    }
  }

  function drawLines() {
    // Buttons are updated in place: replacing them mid-tap would lose the tap.
    const box = $('an-lines');
    const lines = (live || []).filter(Boolean);
    while (box.children.length > lines.length) box.lastChild.remove();
    lines.forEach((l, i) => {
      const s = game.turn === 'w' ? l : Review.flip(l);
      const g = new Chess(game.fen());
      const words = [];
      for (const u of l.pv.slice(0, 8)) {
        const m = g.find(u);
        if (!m) break;
        if (g.turn === 'w' || !words.length) words.push(`${g.full}${g.turn === 'w' ? '.' : '...'}`);
        words.push(g.san(m));
        g.play(m);
      }
      const b = box.children[i] || box.appendChild(document.createElement('button'));
      b.dataset.move = l.pv[0];
      b.innerHTML = `<b class="${(s.mate ?? s.cp) < 0 ? 'dark' : ''}">${format(s)}</b><span>${esc(words.join(' '))}</span>`;
      b.setAttribute('aria-label', `Play ${words[1]}, evaluation ${format(s)}`);
    });
  }
  $('an-lines').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    const m = b && game.find(b.dataset.move);
    if (m) viewer.play(m);
  });

  function drawList() {
    const list = $('an-list');
    list.textContent = '';
    for (let i = 0; i < sans.length; i += 2) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="num">${i / 2 + 1}.</span>`;
      for (let k = i; k < i + 2; k++) {
        if (k >= sans.length) { li.append(document.createElement('span')); continue; }
        const b = document.createElement('button');
        const label = report && matches(k + 1) ? report.plies[k].label : null;
        b.innerHTML = `${label ? mark(label) : ''}${esc(sans[k])}`;
        if (label) b.setAttribute('aria-label', `${sans[k]}, ${LABEL[label]}`);
        b.classList.toggle('on', k + 1 === at);
        b.addEventListener('click', () => show(k + 1));
        li.append(b);
      }
      list.append(li);
    }
    const on = list.querySelector('.on');
    if (on) {
      list.scrollTop = on.offsetTop - list.clientHeight / 2;
      list.scrollLeft = on.offsetLeft - list.clientWidth / 2;
    }
  }

  /* ---------- Report tab ---------- */
  function drawReport() {
    const who = people();
    $('an-opening').textContent = report.opening || '';
    $('an-accuracy').innerHTML = ['w', 'b'].map((c) => `<div><span>${esc(who[c].name)}</span><strong>${report.accuracy[c] === null ? 'None' : report.accuracy[c].toFixed(1)}</strong><span>accuracy</span></div>`).join('');
    $('an-w').textContent = who.w.name;
    $('an-b').textContent = who.b.name;
    $('an-counts').textContent = '';
    for (const [id, name] of Review.LABELS) {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td><span class="name">${mark(id)}${name}</span></td>`;
      for (const white of [true, false]) {
        const plies = report.plies.map((p, i) => (p.label === id && p.white === white ? i + 1 : 0)).filter(Boolean);
        const td = document.createElement('td');
        if (plies.length) {
          const b = document.createElement('button');
          b.textContent = plies.length;
          b.setAttribute('aria-label', `${plies.length} ${name} by ${who[white ? 'w' : 'b'].name}, show the next one`);
          b.addEventListener('click', () => jump(plies.find((p) => p > at) || plies[0]));
          td.append(b);
        } else {
          td.textContent = '0';
          td.className = 'none';
        }
        tr.append(td);
      }
      $('an-counts').append(tr);
    }
    drawGraph();
  }

  // Winning chances after each move: White's share is the light area.
  let hover = -1;
  function drawGraph() {
    const svg = $('an-graph');
    const n = report.plies.length;
    const W = 320;
    const H = 84;
    const x = (i) => (i / n) * W;
    const y = (v) => H - (v / 100) * H;
    const values = [52, ...report.plies.map((p) => Review.chances(p.score))];
    const path = values.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
    const dots = report.plies.map((p, i) => (KEY_MOMENTS.includes(p.label)
      ? `<ellipse cx="${x(i + 1)}" cy="${Math.max(6, Math.min(H - 6, y(values[i + 1])))}" rx="4" ry="4" fill="${MARKS[p.label][0]}" stroke="#fff" stroke-width="1.5"/>` : '')).join('');
    const i = hover >= 0 ? hover : matches(at) ? at : 0;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.innerHTML = `<path d="M0 ${H}L${path}L${W} ${H}z" fill="#f4f5f4"/><path d="M0 ${H / 2}H${W}" stroke="#8d9296" stroke-width="1"/>${dots}
      <path d="M${x(i)} 0V${H}" stroke="#4a8f5b" stroke-width="2"/>`;
    const p = report.plies[i - 1];
    $('an-graph-text').textContent = p ? `${Math.ceil(i / 2)}${p.white ? '.' : '...'} ${p.san}  ${format(p.score)}  ${LABEL[p.label]}` : 'Pick a point to jump to that move';
  }
  const plyAt = (ev) => {
    const box = $('an-graph').getBoundingClientRect();
    return Math.max(0, Math.min(report.plies.length, Math.round(((ev.clientX - box.left) / box.width) * report.plies.length)));
  };
  $('an-graph').addEventListener('pointermove', (ev) => { if (report) { hover = plyAt(ev); drawGraph(); } });
  $('an-graph').addEventListener('pointerleave', () => { if (report) { hover = -1; drawGraph(); } });
  $('an-graph').addEventListener('click', (ev) => { if (report) { const p = plyAt(ev); hover = -1; moves = main; show(p); } });

  function jump(ply) {
    moves = main;
    pickTab('moves');
    show(ply);
  }

  /* ---------- Games tab ---------- */
  function drawGames() {
    const list = Board.recent();
    $('an-recent').innerHTML = list.length ? '' : '<li class="empty">Games you finish show up here.</li>';
    list.forEach((g) => {
      const li = document.createElement('li');
      const how = !g.winner ? 'Draw' : !g.foe ? `${g.winner === 'w' ? 'White' : 'Black'} won` : g.winner === g.me ? 'You won' : 'You lost';
      const when = new Date(g.at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      li.innerHTML = `<button><span class="avatar">${g.foe ? portrait(g.foe) : pieceSVG('K')}</span><span><strong>${esc(g.foe ? g.foe.name : 'Two players')}</strong><small>${how}, ${Math.ceil(g.moves.length / 2)} moves, ${when}</small></span></button>`;
      li.firstChild.addEventListener('click', () => open(g));
      $('an-recent').append(li);
    });
  }

  // Reads the main line of a PGN. Comments, side lines and symbols are skipped.
  function readPGN(source) {
    const tag = (k) => (new RegExp(`\\[${k}\\s+"([^"]*)"`).exec(source) || [])[1];
    if (tag('FEN')) throw new Error('Games that start from a custom position are not supported yet.');
    let body = source.replace(/^\s*\[[^\]]*\]\s*$/gm, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    while (/\([^()]*\)/.test(body)) body = body.replace(/\([^()]*\)/g, ' ');
    const words = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').split(/\s+/)
      .filter((w) => w && !/^(1-0|0-1|1\/2-1\/2|\*|\.+)$/.test(w));
    const plain = (s) => s.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace('=', '');
    const g = new Chess();
    const out = [];
    for (const w of words) {
      const m = g.moves().find((o) => plain(g.san(o)) === plain(w));
      if (!m) throw new Error(`Move ${Math.floor(out.length / 2) + 1} ("${w.slice(0, 12)}") does not fit the game.`);
      out.push(Chess.uci(m));
      g.play(m);
    }
    if (!out.length) throw new Error('There are no moves in that text.');
    if (out.length > 400) throw new Error('That game is too long to review here.');
    return { moves: out, me: 'w', names: { w: (tag('White') || 'White').slice(0, 30), b: (tag('Black') || 'Black').slice(0, 30) } };
  }
  $('an-import').addEventListener('submit', (ev) => {
    ev.preventDefault();
    try {
      const g = readPGN($('an-pgn').value);
      Game.unlessPlaying(false, () => {
        $('an-pgn').value = '';
        open(g);
      });
    } catch (err) {
      note(err.message);
    }
  });

  /* ---------- Tabs and buttons ---------- */
  function note(t) {
    $('an-note').textContent = t;
    $('an-note').hidden = !t;
  }
  function pickTab(name) {
    tab = name;
    for (const t of ['report', 'moves', 'games']) $('an-' + t).hidden = t !== tab;
    document.querySelectorAll('[name=an-tab]').forEach((el) => {
      el.checked = el.value === tab;
      if (el.value === 'report') el.closest('label').hidden = !info;
    });
    if (tab === 'moves') drawList();
  }
  document.querySelectorAll('[name=an-tab]').forEach((el) => el.addEventListener('change', () => { note(''); pickTab(el.value); }));
  $('an-first').addEventListener('click', () => show(0));
  $('an-prev').addEventListener('click', () => show(at - 1));
  $('an-next').addEventListener('click', () => show(at + 1));
  $('an-last').addEventListener('click', () => show(moves.length));
  $('an-flip').addEventListener('click', () => { Board.flip(); show(at); });

  root.Analysis = { open, readPGN };
})(self);
