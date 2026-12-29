// The Learn page and the lessons themselves. What is taught lives in
// lessons.js; this file shows it on the board and lets the coach talk.
(function (root) {
  const { uci, parse, colorOf, other } = Chess;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const done = { ...store.get('learn') }; // lesson id -> stars, 1 to 3
  const all = Course.lessons;
  const next = () => all.find((l) => !done[l.id]) || null;
  const pieceIcon = (p) => pieceSVG(p);
  const starRow = (n) => `<span class="stars" aria-label="${n} of 3 stars">${[1, 2, 3].map((i) => icon('review', i <= n ? 'on' : '')).join('')}</span>`;
  const faceOf = (coach) => portrait(Coaches.asBot(coach));

  /* ---------- The list ---------- */
  const open = new Set();
  // The board a lesson starts on, for its picture.
  function firstBoard(l) {
    const s = l.steps[0];
    if (s.fen) return { fen: s.fen };
    if (s.drill) { const [fen, lead] = DRILLS[s.drill][0]; const g = new Chess(fen); g.play(g.find(lead)); return { fen: g.fen(), flip: g.turn === 'b', last: lead }; }
    const g = new Chess();
    for (const u of PGN.fromSAN(s.line.slice(0, 7).map(([san]) => san))) g.play(g.find(u));
    return { fen: g.fen(), flip: s.side === 'b' };
  }
  function card(l) {
    const { fen, flip, last } = firstBoard(l);
    return UI.mini(fen, { flip, last });
  }
  function row(l) {
    const n = done[l.id];
    const art = l.side ? `<i class="dot ${l.side}"></i>` : pieceIcon(l.piece);
    return `<li><a href="#lesson/${l.id}" class="${n ? 'done' : ''}"><span class="lic">${art}</span><span><b>${escapeHTML(l.name)}</b><i>${escapeHTML(l.about)}</i></span>${n ? starRow(n) : icon('next', 'go')}</a></li>`;
  }
  Nav.add('learn', {
    layout: 'page', tab: 'learn', title: 'Learn',
    enter(el) {
      const now = next();
      const count = all.filter((l) => done[l.id]).length;
      if (now) open.add(now.chapter.id);
      const coach = Coaches.current();
      const line = !count ? 'We start with the pieces and end with whole openings. Pick anything, or just follow the order.' : now ? `Next up: ${now.name}. ${now.about}.` : 'You finished every lesson. Go and use it on somebody!';
      el.innerHTML = `<header class="page-head"><h1>${icon3('learn')}Learn</h1><span class="soft">${count} of ${all.length} lessons</span></header>
        <section class="block next-up">${now ? `<a href="#lesson/${now.id}" class="next-board" tabindex="-1" aria-hidden="true">${card(now)}</a>` : ''}<div><div class="say">${Coaches.avatar()}<p class="bubble">${escapeHTML(line)}</p></div>
          <progress max="${all.length}" value="${count}" aria-label="Lessons finished"></progress>${now ? `<a class="btn green big" href="#lesson/${now.id}">${count ? 'Continue' : 'Start learning'}</a>` : `<a class="btn green big" href="#play/coach">Play ${escapeHTML(coach.name)}</a>`}</div></section>
        ${Course.chapters.map((c, i) => { const n = c.lessons.filter((l) => done[l.id]).length; return `<details class="block chapter" data-chapter="${c.id}" ${open.has(c.id) ? 'open' : ''}><summary><span class="num">${n === c.lessons.length ? icon('check') : i + 1}</span><span><b>${c.name}</b><i>${c.about}</i></span><span class="soft">${n}/${c.lessons.length}</span>${icon('down')}</summary><ul class="lessons">${c.lessons.map(row).join('')}</ul></details>`; }).join('')}`;
      for (const d of el.querySelectorAll('details')) d.addEventListener('toggle', () => { if (d.open) open.add(d.dataset.chapter); else open.delete(d.dataset.chapter); });
    },
  });

  /* ---------- One lesson ---------- */
  const ASK = { hangingPiece: 'Something is free. Take it.', fork: 'Find the fork.', pin: 'Use the pin.', skewer: 'Find the skewer.', discoveredAttack: 'Find the discovered attack.', doubleCheck: 'Find the double check.', capturingDefender: 'Remove the defender.', deflection: 'Pull a defender away.', attraction: 'Lure a piece to a worse square.', trappedPiece: 'Trap the piece.', intermezzo: 'Find the in-between move.', sacrifice: 'Give something up. What for?', mateIn1: 'Mate in one.', mateIn2: 'Mate in two.', backRankMate: 'Strike on the last row.', smotheredMate: 'Find the smothered mate.', promotion: 'Get that pawn home.', pawnEndgame: 'Find the winning plan.', defensiveMove: 'Find the move that holds.' };
  let run = 0;
  let x = null; // the lesson on the board

  // A board that may lack a king, as in the first lessons.
  function board(fen) {
    const g = new Chess(fen);
    g.inCheck = function inCheck(c = this.turn) { return this.kings[c] >= 0 && Chess.prototype.inCheck.call(this, c); };
    return g;
  }
  const spread = (l) => l.steps.flatMap((s) => (s.drill ? DRILLS[s.drill].slice(0, s.n).map(([fen, lead, play], i) => ({ kind: 'find', t: i ? ASK[s.drill] : s.t, fen, lead, play, real: true }))
    : s.line ? [{ ...s, kind: 'line' }, { ...s, kind: 'line', memory: true }]
      : [{ ...s, kind: s.stars ? 'stars' : s.take ? 'take' : s.goal ? 'goal' : s.play ? 'find' : s.win ? 'win' : 'text' }]));

  function show() {
    const s = x.step;
    const can = x.state === 'play';
    Board.show({ board: x.g.board.slice(), last: x.last, turn: x.g.turn, legal: can ? x.g.moves() : [], movable: can ? x.me : null, inCheck: x.g.inCheck(),
      stars: s.kind === 'stars' ? x.left : [], arrows: x.arrow ? [{ uci: x.arrow }] : (s.arrows || []).map((a) => ({ uci: a })), checked: x.hint === undefined ? -1 : x.hint,
      badge: x.badge ? { sq: x.last.to, svg: UI.badgeArt(x.badge) } : null, tint: x.badge ? UI.tint(x.badge) : null });
  }
  function say(text, mood = '') { x.said = { text, mood }; panel(); }
  function put(m) {
    x.g.play(m);
    x.last = { from: m.from, to: m.to };
    x.badge = null;
    x.hint = undefined;
    x.arrow = null;
    sound.forMove(m, x.g, false);
  }

  function panel() {
    const s = x.step;
    const over = x.state === 'end';
    const face = `<span class="avatar">${faceOf(x.coach)}</span>`;
    const free = x.l.coach ? face : Coaches.avatar();
    const n = x.steps.length;
    const again = ['stars', 'take', 'win'].includes(s.kind);
    const buttons = over ? endButtons()
      : x.state === 'done' ? `<button class="btn green big" data-do="next">${x.k + 1 < n ? 'Next' : 'Finish'}</button>`
        : `<div class="acts">${again ? `<button class="act" data-do="restart">${icon('undo')}<span>Start over</span></button>` : `<button class="act" data-do="hint" ${x.state === 'play' ? '' : 'disabled'}>${icon('hint')}<span>${x.hint === undefined ? 'Hint' : 'Show me'}</span></button>`}<button class="act" data-do="skip">${icon('next')}<span>Skip</span></button></div>`;
    UI.put(x.el, `${Play.head(escapeHTML(x.l.name), '', 'learn')}<progress class="steps-bar" max="${n}" value="${over ? n : x.k + (x.state === 'done' ? 1 : 0)}" aria-label="Lesson progress"></progress>
      <div class="say lesson-say">${free}<div class="bubble ${x.said.mood}" role="status">${x.said.text}</div></div>${over || s.kind === 'text' ? '' : `<p class="to-move small"><i class="dot ${x.me}"></i>You play ${x.me === 'w' ? 'White' : 'Black'}</p>`}<footer>${buttons}</footer>`);
    if (x.state === 'done' || over) x.el.querySelector('footer .big').focus({ preventScroll: true });
  }
  function endButtons() {
    const after = all[all.indexOf(x.l) + 1];
    const last = x.steps[x.steps.length - 1];
    return `${after ? `<button class="btn green big" data-do="after">Next: ${escapeHTML(after.name)}</button>` : '<button class="btn green big" data-do="menu">All lessons</button>'}<div class="pair">${last.kind === 'line' ? '<button class="btn" data-do="spar">Play on from here</button>' : '<button class="btn" data-do="replay">Do it again</button>'}${after ? '<button class="btn" data-do="menu">All lessons</button>' : ''}</div>`;
  }

  // Set up step number k.
  async function begin(k) {
    const id = ++run;
    x.k = k;
    const s = (x.step = x.steps[k]);
    x.g = board(s.fen);
    Object.assign(x, { last: null, badge: null, hint: undefined, arrow: null, at: 0, slipped: false, left: s.stars ? s.stars.split(' ').map(parse) : null });
    x.me = s.kind === 'line' ? s.side : s.lead ? other(x.g.turn) : x.g.turn;
    Board.flip(s.kind !== 'text' && x.me === 'b');
    UI.rows(null, null, null);
    x.moves = s.play ? s.play.split(' ') : s.kind === 'line' ? PGN.fromSAN(s.line.map(([san]) => san)) : [];
    x.state = 'wait';
    window.scrollTo(0, 0);
    if (s.kind === 'text') x.state = 'done';
    if (s.kind === 'line') say(s.memory ? 'Now the same line without help. You know this.' : `Let's learn the ${escapeHTML(x.l.name)}. I'll show each move and tell you why. Play along.`);
    else say(escapeHTML(s.t));
    show();
    if (s.kind === 'text') return;
    if (s.lead) {
      await wait(600);
      if (id !== run) return;
      put(x.g.find(s.lead));
    }
    if (s.kind === 'line') { await wait(s.memory ? 900 : 1500); if (id === run) line(id); return; }
    x.state = 'play';
    show();
    panel();
  }

  // An opening line: the other side answers by itself, you play your moves.
  async function line(id) {
    const s = x.step;
    if (x.g.turn !== x.me && x.moves[x.at]) {
      if (x.at) await wait(s.memory ? 350 : 500);
      if (id !== run) return;
      put(x.g.find(x.moves[x.at++]));
      show();
    }
    if (!x.moves[x.at]) { finishStep(s.memory ? '' : 'That\'s the whole line. Now let\'s see if it stuck.'); return; }
    const [san, why] = s.line[x.at];
    const number = `${x.g.full}${x.me === 'w' ? '.' : '...'} ${UI.moveText(san, x.me === 'w')}`;
    if (!s.memory) x.arrow = x.moves[x.at].slice(0, 4);
    x.state = 'play';
    show();
    if (s.memory) { const before = s.line[x.at - 1]; say(x.at ? `${x.at > 1 && s.line[x.at - 2] ? `<b class="yes">${Coaches.teach(x.coach, 'yes')}</b> ` : ''}They play ${UI.moveText(before[0], x.me === 'b')}. Your answer?` : 'Your first move?'); } else say(`<b>${number}</b> ${escapeHTML(why)}`);
  }

  function finishStep(more = '') {
    x.state = 'done';
    x.arrow = null;
    sound('right');
    say(`<b class="yes">${escapeHTML(Coaches.teach(x.coach, 'yes'))}</b> ${escapeHTML(more || x.step.done || '')}`, 'good');
    show();
  }
  // Not the move: say so, then put the piece back.
  async function slip(m, id, why = '', soft = false) {
    if (!soft && !x.slipped) { x.slipped = true; x.slips++; }
    const { arrow } = x;
    const before = x.last;
    x.state = 'wait';
    put(m);
    if (!soft) { x.badge = 'wrong'; sound('wrong'); }
    show();
    say(soft ? escapeHTML(why) : `<b class="no">${escapeHTML(Coaches.teach(x.coach, 'nope'))}</b> ${escapeHTML(why)}`, soft ? '' : 'bad');
    await wait(soft ? 1100 : 900);
    if (id !== run) return;
    x.g.undo();
    Object.assign(x, { last: before, badge: null, arrow, state: 'play' });
    show();
    panel();
  }

  async function played(m) {
    if (x.state !== 'play') return;
    const id = run;
    const s = x.step;
    const u = uci(m);
    if (s.kind === 'stars' || s.take) {
      // Only you move here, so the turn comes straight back.
      put(m);
      x.g.turn = x.me;
      x.g.ep = -1;
      const hit = s.take ? !!m.captured : x.left.includes(m.to);
      if (!s.take) x.left = x.left.filter((sq) => sq !== m.to);
      const more = s.take ? x.g.board.some((p) => p && colorOf(p) !== x.me) : x.left.length;
      if (hit && more) sound('right');
      if (!more) finishStep(); else show();
      return;
    }
    if (s.kind === 'win') {
      put(m);
      const r = x.g.result();
      if (r && r.reason === 'checkmate') { finishStep('Checkmate!'); return; }
      if (!r) {
        x.state = 'wait';
        show();
        await wait(450);
        if (id !== run) return;
        put(runaway(x.g));
      }
      const end = r || x.g.result();
      if (end) { x.slips++; x.state = 'wait'; show(); sound('wrong'); say(`<b class="no">${escapeHTML(Coaches.teach(x.coach, 'nope'))}</b> That's a draw by ${escapeHTML(end.reason)}. Start over and try again.`, 'bad'); return; }
      x.state = 'play';
      show();
      return;
    }
    if (s.kind === 'goal') {
      x.g.make(m);
      const check = x.g.inCheck();
      const stuck = !x.g.moves().length;
      x.g.unmake();
      const good = s.goal === 'castle' ? m.flag === 'castle' : s.goal === 'escape' ? true : s.goal === 'mate' ? check && stuck : check;
      if (!good) { slip(m, id, stuck ? 'That\'s stalemate, only a draw.' : s.goal === 'mate' && check ? 'It\'s check, but the king gets away.' : ''); return; }
      put(m);
      finishStep();
      return;
    }
    const want = x.moves[x.at];
    const mate = s.real && (() => { x.g.make(m); const r = x.g.inCheck() && !x.g.moves().length; x.g.unmake(); return r; })();
    const alt = !x.at && (s.or || []).includes(u);
    if (u !== want && !mate && !alt) {
      const near = !x.at && (s.near || []).includes(u);
      slip(m, id, near ? s.nearly : s.kind === 'line' && !s.memory ? 'Follow the arrow.' : '', near);
      return;
    }
    put(m);
    x.at++;
    if (s.kind === 'line') { x.state = 'wait'; show(); line(id); return; }
    if (mate || alt || !x.moves[x.at]) { x.badge = 'correct'; finishStep(); return; }
    x.state = 'wait';
    show();
    await wait(500);
    if (id !== run) return;
    put(x.g.find(x.moves[x.at++]));
    x.state = 'play';
    show();
    say(`<b class="yes">${escapeHTML(Coaches.teach(x.coach, 'yes'))}</b> Now finish it.`);
  }

  // A lone king that runs for the middle and takes what it can.
  function runaway(g) {
    const score = (m) => {
      const r = m.to >> 4;
      const f = m.to & 7;
      return (m.captured ? 100 : 0) - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5)) * 3 - Math.abs(r - 3.5) - Math.abs(f - 3.5) + Math.random();
    };
    return g.moves().map((m) => [score(m), m]).sort((a, b) => b[0] - a[0])[0][1];
  }

  // First the piece, then the whole move.
  function hint() {
    const s = x.step;
    if (x.state !== 'play') return;
    if (!x.slipped) { x.slipped = true; x.slips++; }
    let u = x.moves[x.at];
    if (!u && s.kind === 'goal') {
      u = x.g.moves().filter((m) => { if (s.goal === 'castle') return m.flag === 'castle'; if (s.goal === 'escape') return true; x.g.make(m); const ok = x.g.inCheck() && (s.goal !== 'mate' || !x.g.moves().length); x.g.unmake(); return ok; }).map(uci)[0];
    }
    if (!u) return;
    if (x.hint === undefined) x.hint = parse(u.slice(0, 2)); else x.arrow = u.slice(0, 4);
    show();
    panel();
  }

  function finish() {
    run++;
    const stars = x.slips === 0 ? 3 : x.slips <= Math.max(1, x.steps.length / 3) ? 2 : 1;
    done[x.l.id] = Math.max(done[x.l.id] || 0, stars);
    store.set('learn', done);
    x.state = 'end';
    sound('promote');
    say(`${starRow(stars)}<b>${escapeHTML(x.l.name)}: done!</b> ${escapeHTML(Coaches.teach(x.coach, 'pass'))}`, 'good');
  }

  Nav.add('lesson', {
    layout: 'board', tab: 'learn', title: 'Lesson', phone: 'board',
    enter(el, arg) {
      const l = Course.byId(arg);
      if (!l) { Nav.go('learn', { replace: true }); return; }
      x = { l, el, steps: spread(l), slips: 0, coach: l.coach ? Coaches.byId(l.coach) : Coaches.current(), said: { text: '', mood: '' } };
      // Opening theory counts as outside help during a rated game.
      if (l.chapter.id === 'openings') Game.free().then((ok) => { if (!ok && Nav.at() === 'lesson') Nav.go('learn'); });
      Board.on.move = played;
      el.onclick = (ev) => {
        const b = ev.target.closest('[data-do]');
        if (!b) return;
        const what = b.dataset.do;
        if (what === 'next' || what === 'skip') {
          if (what === 'skip' && !x.slipped) x.slips++;
          if (x.k + 1 < x.steps.length) begin(x.k + 1); else finish();
        } else if (what === 'restart') begin(x.k);
        else if (what === 'hint') hint();
        else if (what === 'replay') { x.slips = 0; begin(0); } else if (what === 'menu') Nav.go('learn');
        else if (what === 'after') Nav.go(`lesson/${all[all.indexOf(x.l) + 1].id}`);
        else if (what === 'spar') Game.startBot({ bot: 'coach:' + x.coach.id, color: x.me === 'w' ? 'white' : 'black', help: Play.ALL_HELP, crowns: 0, fen: x.g.fen() });
      };
      begin(0);
    },
    leave() { run++; Board.cancel(); },
  });
  Coaches.onChange(() => {
    if (Nav.at() === 'learn') Nav.again();
    else if (Nav.at() === 'lesson' && !x.l.coach) { x.coach = Coaches.current(); x.el.lastHTML = null; panel(); }
  });

  root.Learn = { next, card, count: () => [all.filter((l) => done[l.id]).length, all.length], state: () => x };
})(self);
