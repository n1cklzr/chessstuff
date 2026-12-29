// Puzzles from Lichess's open collection: rated, Puzzle Rush, and the daily one.
(function (root) {
  const { uci, parse } = Chess;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const me = { rating: 1000, best: 1000, solved: 0, tried: 0, streak: 0, rush: {}, daily: {}, seen: [], ...store.get('puzzles') };
  const keep = () => store.set('puzzles', me);
  // Lichess serves these levels around its middle rating of 1500.
  const LEVELS = [['easiest', 900], ['easier', 1200], ['normal', 1500], ['harder', 1800], ['hardest', 2100]];
  const stock = {};
  let run = 0;     // changes whenever the page or the puzzle does
  let p = null;    // { g, solution, at, me, rating, id, state, missed }

  function build(raw) {
    const list = PGN.fromSAN(raw.game.pgn.split(' ').slice(0, raw.puzzle.initialPly + 1));
    const g = new Chess();
    for (const u of list.slice(0, -1)) g.play(g.find(u));
    return { id: raw.puzzle.id, rating: raw.puzzle.rating, themes: raw.puzzle.themes || [], solution: raw.puzzle.solution, g, lead: list[list.length - 1], at: 0, last: null, state: 'wait', missed: false };
  }
  async function fetchMore(level) {
    const list = await Lichess.puzzles(level, 15);
    const fresh = list.filter((x) => !me.seen.includes(x.puzzle.id)).sort((a, b) => a.puzzle.rating - b.puzzle.rating);
    stock[level] = (stock[level] || []).concat(fresh.length ? fresh : list);
  }
  async function take(level, pick = (list) => list.shift()) {
    for (let i = 0; i < 3; i++) {
      if (!stock[level] || !stock[level].length) await fetchMore(level);
      const raw = pick(stock[level]);
      if (!raw) break;
      try { const q = build(raw); me.seen = [...me.seen, q.id].slice(-300); return q; } catch { /* unreadable, take another */ }
    }
    throw new Error('Lichess has no puzzle for us right now. Try again.');
  }
  const near = (rating) => (list) => {
    let k = 0;
    list.forEach((x, i) => { if (Math.abs(x.puzzle.rating - rating) < Math.abs(list[k].puzzle.rating - rating)) k = i; });
    return list.splice(k, 1)[0];
  };
  const levelFor = (rating) => LEVELS.reduce((a, b) => (Math.abs(b[1] - rating) < Math.abs(a[1] - rating) ? b : a))[0];

  /* ---------- On the board ---------- */
  function show(extra = {}) {
    const can = p.state === 'play';
    Board.show({ board: p.snap || (p.snap = p.g.board.slice()), last: p.last, turn: p.g.turn, legal: can ? p.g.moves() : [], movable: can ? p.me : null, inCheck: p.g.inCheck(),
      badge: p.badge ? { sq: p.badge.sq, svg: UI.badgeArt(p.badge.label) } : null, tint: p.badge ? UI.tint(p.badge.label) : null, checked: p.hint === undefined ? -1 : p.hint, ...extra });
  }
  function put(u) {
    const m = p.g.find(u);
    p.g.play(m);
    p.snap = null;
    p.last = { from: m.from, to: m.to };
    p.badge = null;
    p.hint = undefined;
    sound.forMove(m, p.g, false);
    return m;
  }
  // Show the position, then the move that sets the puzzle.
  async function present(q, id) {
    p = q;
    p.me = Chess.other(p.g.turn);
    Board.flip(p.me === 'b');
    UI.rows(null, null, null);
    show();
    await wait(450);
    if (id !== run) return;
    put(p.lead);
    p.state = 'play';
    show();
  }
  // Returns 'right', 'wrong' or 'solved' after playing a move.
  async function attempt(m, id) {
    const q = p;
    const want = q.solution[q.at];
    const before = q.last;
    const u = uci(m);
    put(u);
    const mate = !q.g.moves().length && q.g.inCheck();
    q.badge = { sq: m.to, label: u === want || mate ? 'correct' : 'wrong' };
    if (u !== want && !mate) {
      q.state = 'wait';
      show();
      sound('wrong');
      q.undo = () => { q.g.undo(); q.snap = null; q.last = before; q.badge = null; q.state = 'play'; };
      return 'wrong';
    }
    q.at++;
    if (mate || q.at >= q.solution.length) { q.state = 'done'; show(); sound('right'); return 'solved'; }
    q.state = 'wait';
    show();
    await wait(400);
    if (id !== run) return null;
    put(q.solution[q.at++]);
    q.state = 'play';
    show();
    return 'right';
  }
  const stats = (extra) => `<div class="stat-row">${extra.map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>`;
  const sideText = () => `<p class="to-move"><i class="dot ${p.me}"></i><b>${p.me === 'w' ? 'White' : 'Black'} to Move</b></p>`;
  const failed = (el, err, back) => { el.innerHTML = `${Play.head('Puzzles', 'puzzle', back)}<div class="pbody">${UI.empty('puzzle', 'No puzzle', escapeHTML(err.message), '<button class="btn green" data-do="next">Try again</button>')}</div>`; };

  /* ---------- Menu ---------- */
  Nav.add('puzzles', {
    layout: 'board', tab: 'puzzles', title: 'Puzzles',
    enter(el) {
      Play.idle();
      UI.rows(null, null, null);
      const option = (href, ic, title, text, side) => `<a class="option" href="#${href}">${icon3(ic)}<span><b>${title}</b><i>${text}</i></span><strong>${side}</strong></a>`;
      el.innerHTML = `${Play.head('Puzzles', 'puzzle')}<div class="options">${option('puzzles/rated', 'puzzle', 'Solve Puzzles', 'Matched to your level', me.rating)}${option('puzzles/rush', 'bolt', 'Puzzle Rush', 'Solve as many as you can', Math.max(0, ...Object.values(me.rush)) || '')}${option('puzzles/daily', 'calendar', 'Daily Puzzle', 'A new one every day', me.daily[today()] ? icon('check') : '')}</div>
        <div class="pbody">${stats([[me.rating, 'Rating'], [me.best, 'Highest'], [me.solved, 'Solved']])}<p class="fine">Puzzles come from Lichess. Your puzzle rating is kept on this device.</p></div>`;
    },
  });
  const today = () => new Date().toISOString().slice(0, 10);

  /* ---------- One at a time: rated and daily ---------- */
  function solver(daily) {
    let el;
    let change = null;
    function panel() {
      const back = 'puzzles';
      const done = p.state === 'done';
      const wrong = p.badge && p.badge.label === 'wrong';
      const title = daily ? 'Daily Puzzle' : 'Puzzles';
      el.innerHTML = `${Play.head(title, daily ? 'calendar' : 'puzzle', back)}<div class="pbody">${done || wrong ? `<div class="verdict ${done ? 'good' : 'bad'}">${UI.badge(done ? 'correct' : 'wrong')}<b>${done ? (p.missed ? 'Solved, with help' : 'Correct!') : 'Incorrect'}</b></div>` : sideText()}
        ${daily ? '' : stats([[me.rating + (change === null ? '' : ` <span class="${change < 0 ? 'down' : 'up'}">${change < 0 ? '−' : '+'}${Math.abs(change)}</span>`), 'Your rating'], [me.streak, 'Streak']])}
        ${done ? `<p class="soft">Puzzle rating ${p.rating}. ${p.themes.filter((t) => t.length > 4).slice(0, 4).map((t) => t.replace(/([A-Z0-9]+)/g, ' $1').toLowerCase()).join(', ')}</p>` : ''}</div>
        <footer>${done ? `<button class="btn green big" data-do="${daily ? 'menu' : 'next'}">${daily ? 'More puzzles' : 'Next Puzzle'}</button>` : wrong ? '<div class="pair"><button class="btn green" data-do="retry">Retry</button><button class="btn" data-do="solve">Solution</button></div>'
    : `<div class="acts"><button class="act" data-do="hint">${icon('hint')}<span>Hint</span></button><button class="act" data-do="solve">${icon('review')}<span>Solution</span></button></div>`}</footer>`;
    }
    // The first try decides the rating.
    function score(won) {
      if (p.missed || daily) { p.missed = p.missed || !won; return; }
      const expected = 1 / (1 + 10 ** ((p.rating - me.rating) / 400));
      const k = me.tried < 20 ? 48 : 24;
      change = Math.round(k * ((won ? 1 : 0) - expected)) || (won ? 1 : -1);
      me.rating = Math.max(100, me.rating + change);
      me.best = Math.max(me.best, me.rating);
      me.tried++;
      if (won) { me.solved++; me.streak++; } else { me.streak = 0; p.missed = true; }
      keep();
    }
    async function next() {
      const id = ++run;
      change = null;
      el.innerHTML = `${Play.head(daily ? 'Daily Puzzle' : 'Puzzles', 'puzzle', 'puzzles')}<div class="pbody">${UI.spinner('Loading puzzle')}</div>`;
      try {
        const q = daily ? build(await Lichess.dailyPuzzle()) : await take(levelFor(me.rating), near(me.rating));
        if (id !== run) return;
        const shown = present(q, id);
        panel();
        await shown;
      } catch (err) { if (id === run) failed(el, err, 'puzzles'); }
    }
    async function solve() {
      const id = ++run;
      score(false);
      if (p.undo && p.badge && p.badge.label === 'wrong') p.undo();
      p.state = 'wait';
      show();
      while (p.at < p.solution.length) {
        await wait(550);
        if (id !== run) return;
        put(p.solution[p.at++]);
        show();
      }
      p.state = 'done';
      if (daily) { me.daily = { [today()]: true }; keep(); }
      panel();
    }
    return {
      layout: 'board', tab: 'puzzles', title: daily ? 'Daily Puzzle' : 'Puzzles', phone: 'board',
      enter(box) {
        el = box;
        Board.on.move = async (m) => {
          const id = run;
          const r = await attempt(m, id);
          if (id !== run || !r || r === 'right') return;
          score(r === 'solved');
          if (r === 'solved' && daily) { me.daily = { [today()]: true }; me.solved++; keep(); }
          panel();
        };
        el.onclick = (ev) => {
          const b = ev.target.closest('[data-do]');
          if (!b) return;
          const what = b.dataset.do;
          if (what === 'next') next();
          else if (what === 'menu') Nav.go('puzzles');
          else if (what === 'solve') solve();
          else if (what === 'retry') { p.undo(); show(); panel(); }
          else if (what === 'hint' && p.state === 'play') { score(false); p.hint = parse(p.solution[p.at].slice(0, 2)); show(); panel(); }
        };
        next();
      },
      leave() { run++; Board.cancel(); },
    };
  }
  Nav.add('puzzles/rated', solver(false));
  Nav.add('puzzles/daily', solver(true));

  /* ---------- Puzzle Rush ---------- */
  const MODES = [['3', '3 min'], ['5', '5 min'], ['survival', 'Survival']];
  let rush = null; // { mode, score, strikes, marks, ends, timer }
  function rushPanel(el) {
    if (!rush) {
      const mode = store.get('rush') || '3';
      el.innerHTML = `${Play.head('Puzzle Rush', 'bolt', 'puzzles')}<div class="pbody"><p>Puzzles get harder as you go. Three mistakes and it is over.</p>${UI.segmented('rush', MODES, mode)}${stats(MODES.map(([m, t]) => [me.rush[m] || 0, `Best, ${t}`]))}</div><footer><button class="btn green big" data-do="start">Play</button></footer>`;
      return;
    }
    const over = rush.over;
    el.innerHTML = `${Play.head('Puzzle Rush', 'bolt', 'puzzles')}<div class="pbody"><div class="rush ${over ? 'over' : ''}">${over ? `<h3>${rush.score > rush.old ? 'New best!' : 'Rush over'}</h3>` : rush.ends ? `<p class="rush-clock">${icon('clock')}<span id="r-clock"></span></p>` : ''}<b class="rush-score">${rush.score}</b><span class="soft">${over ? `Best: ${Math.max(rush.old, rush.score)}` : p && p.g ? `${p.me === 'b' ? 'Black' : 'White'} to move` : ''}</span></div>
      <div class="marks-row">${rush.marks.map((m) => `<span>${UI.badge(m.ok ? 'correct' : 'wrong')}${m.rating}</span>`).join('')}</div></div>${over ? '<footer><button class="btn green big" data-do="start">Play Again</button><button class="btn wide" data-do="menu">Change mode</button></footer>' : ''}`;
    drawRushClock();
  }
  function drawRushClock() { if (rush && !rush.over && rush.ends && $('r-clock')) $('r-clock').textContent = UI.clockText(rush.ends - Date.now()); }
  function endRush() {
    if (!rush || rush.over) return;
    rush.over = true;
    clearInterval(rush.timer);
    run++;
    if (p) { p.state = 'wait'; Board.cancel(); show(); }
    rush.old = me.rush[rush.mode] || 0;
    me.rush[rush.mode] = Math.max(rush.old, rush.score);
    keep();
    sound('end');
    rushPanel($('panel'));
  }
  async function rushNext() {
    const id = ++run;
    const n = rush.marks.length;
    const level = LEVELS[Math.min(4, Math.floor(n / 9))][0];
    const ahead = LEVELS[Math.min(4, Math.floor((n + 3) / 9))][0];
    const began = Date.now();
    try {
      const q = await take(level);
      if (id !== run) return;
      if (!stock[ahead] || stock[ahead].length < 3) fetchMore(ahead).catch(() => {});
      if (rush.ends && n) rush.ends += Math.max(0, Date.now() - began - 200); // loading is not your fault
      const shown = present(q, id);
      rushPanel($('panel'));
      await shown;
    } catch (err) {
      if (id !== run) return;
      if (n) { toast(err.message); endRush(); } else { rush = null; failed($('panel'), err, 'puzzles'); }
    }
  }
  Nav.add('puzzles/rush', {
    layout: 'board', tab: 'puzzles', title: 'Puzzle Rush', phone: 'board',
    enter(el) {
      rush = null;
      p = null;
      Play.idle();
      UI.rows(null, null, null);
      rushPanel(el);
      el.onchange = (ev) => { if (ev.target.name === 'rush') store.set('rush', ev.target.value); };
      el.onclick = async (ev) => {
        const b = ev.target.closest('[data-do]');
        if (!b) return;
        if (b.dataset.do === 'menu') { Nav.again(); return; }
        const mode = store.get('rush') || '3';
        b.disabled = true;
        const mine = (rush = { mode, score: 0, strikes: 0, marks: [], ends: 0, old: 0 });
        await rushNext();
        if (rush !== mine || !p) return;
        if (mode !== 'survival') {
          rush.ends = Date.now() + Number(mode) * 60000;
          rush.timer = setInterval(() => { drawRushClock(); if (Date.now() >= mine.ends && rush === mine) endRush(); }, 100);
          rushPanel(el);
        }
      };
      Board.on.move = async (m) => {
        const id = run;
        const r = await attempt(m, id);
        if (id !== run || !r || r === 'right' || !rush) return;
        const ok = r === 'solved';
        rush.marks.push({ ok, rating: p.rating });
        if (ok) rush.score++; else rush.strikes++;
        rushPanel(el);
        await wait(ok ? 250 : 700);
        if (id !== run) return;
        if (rush.strikes >= 3) endRush();
        else rushNext();
      };
    },
    leave() { run++; if (rush) clearInterval(rush.timer); rush = null; Board.cancel(); },
  });

  root.Puzzles = { solvedToday: () => !!me.daily[today()], build, today, me: () => me };
})(self);
