// Everything that chases brilliant moves: the bot that would rather be
// brilliant than win, the hint that hunts for one, and the bot that hands them
// out. A move is brilliant when the game review would say so.
// The engine is passed in, so this can be tested without a browser.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const Review = root.Review || require('./review.js');
  const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  // Winning chances it happily throws away for a sacrifice, and what must be
  // left afterwards. Passing up a mate in one is allowed to cost more.
  const RISK = 25;
  const FLOOR = 42;
  const MATE_FLOOR = 55; // still ahead, so never a dead draw

  const material = (g, side) => g.board.reduce((n, p) => n + (p ? WORTH[p.toLowerCase()] * (Chess.colorOf(p) === side ? 1 : -1) : 0), 0);

  // Moves that leave a piece hanging on purpose.
  function offers(g) {
    return g.moves().filter((m) => {
      if (m.promo) return false;
      g.make(m);
      const over = !g.moves().length;
      g.unmake();
      return !over && Review.sacrifice(g, m);
    });
  }

  // How much is really gone a few moves later, if the engine's line is played.
  function given(g, pv) {
    const h = new Chess(g.fen());
    const side = h.turn;
    const start = material(h, side);
    let low = 0;
    for (const u of pv.slice(0, 4)) {
      const m = h.find(u);
      if (!m) break;
      h.play(m);
      low = Math.min(low, material(h, side) - start);
    }
    return -low;
  }

  // Does this line have a sacrifice waiting on the next turn?
  function leadsToOne(g, pv) {
    if (pv.length < 3) return false;
    const h = new Chess(g.fen());
    for (const u of pv.slice(0, 2)) {
      const m = h.find(u);
      if (!m) return false;
      h.play(m);
    }
    const m = h.find(pv[2]);
    return !!m && !m.promo && Review.sacrifice(h, m);
  }

  // `ask(options)` returns engine lines for the current position, best first;
  // `quiet()` returns an ordinary move for when there is nothing to give away.
  // Resolves to { uci, kind }: brilliant, gamble or plain; `skipped` is the
  // mate in one that was left on the table.
  async function choose(g, ask, quiet, hurry = 1) {
    const lines = await ask({ depth: 14, time: Math.max(50, 350 * hurry), lines: 4 });
    if (!lines || !lines.length) return null;
    const best = lines[0];
    const top = Review.chances(best);
    const mate = best.mate === 1;
    const list = offers(g);
    if (list.length) {
      const looks = await ask({ depth: 14, time: Math.max(60, 500 * hurry), lines: Math.min(8, list.length), only: list.map(Chess.uci) });
      if (!looks) return null;
      const picks = looks.map((l) => {
        const m = g.find(l.pv[0]);
        const now = Review.chances(l);
        const label = Review.classify(g, m, { before: lines, after: [{ ...Review.flip(l), pv: l.pv.slice(1) }], previous: null }).label;
        return { uci: l.pv[0], now, kind: label === 'brilliant' ? 'brilliant' : 'gamble', given: given(g, l.pv) };
      }).filter((x) => x.kind === 'brilliant' || (mate ? x.now >= MATE_FLOOR : x.given >= 2 && x.now >= FLOOR && top - x.now <= RISK))
        .sort((a, b) => (b.kind === 'brilliant') - (a.kind === 'brilliant') || (b.now + b.given * 3) - (a.now + a.given * 3));
      if (picks.length) return { uci: picks[0].uci, kind: picks[0].kind, skipped: mate ? best.pv[0] : null };
    }
    // Finish the game, or head for the next chance to give something away.
    if (best.mate > 0 && best.mate <= 3) return { uci: best.pv[0], kind: 'plain', skipped: null };
    const sharp = lines.find((l) => top - Review.chances(l) <= 5 && leadsToOne(g, l.pv));
    const u = sharp ? sharp.pv[0] : await quiet();
    return u && { uci: u, kind: 'plain', skipped: null };
  }

  /* ---------- Finding and arranging brilliant moves ---------- */
  // In everything below, `ask(options, extra, lane)` looks at the position after
  // the extra moves (or at `options.fen`) with engine number `lane`, and answers
  // null once nobody is waiting for the result.
  const after = (g, ...ucis) => {
    const h = new Chess(g.fen());
    for (const u of ucis) h.play(h.find(u));
    return h;
  };
  // Those of the engine's lines that the review would call brilliant.
  const shining = (g, lines) => lines.filter((l) => {
    const m = g.find(l.pv[0]);
    return m && !m.promo && Review.sacrifice(g, m)
      && Review.classify(g, m, { before: lines, after: [{ ...Review.flip(l), pv: l.pv.slice(1) }], previous: null }).label === 'brilliant';
  });

  // The brilliant move in this position, if there is one: a wide look first,
  // then the finalists side by side in a deeper one.
  async function find(g, ask, extra = []) {
    const lines = await ask({ depth: 16, time: 400, lines: 4 }, extra);
    if (!lines) return null;
    const list = lines.length && lines[0].mate !== 1 ? offers(g) : [];
    if (!list.length) return { uci: null, lines };
    const looks = await ask({ depth: 14, time: 450, lines: Math.min(8, list.length), only: list.map(Chess.uci) }, extra);
    if (!looks) return null;
    const top = Review.chances(lines[0]);
    const close = looks.filter((l) => top - Review.chances(l) <= 6 && Review.chances(l) >= 48).map((l) => l.pv[0]).slice(0, 3);
    if (!close.length) return { uci: null, lines };
    const rivals = [...new Set([...lines.slice(0, 2).map((l) => l.pv[0]), ...close])];
    const deep = await ask({ depth: 18, time: 800, lines: rivals.length, only: rivals }, extra);
    if (!deep) return null;
    const hit = shining(g, deep).find((l) => close.includes(l.pv[0]));
    return { uci: hit ? hit.pv[0] : null, lines: deep };
  }

  // A quick look for one. Most positions have nothing to offer, so they cost
  // no engine time at all. Resolves to a move, null, or undefined if given up.
  async function glimpse(g, ask, extra, lane, fen) {
    if (g.moves().length < 2) return null;
    const list = offers(g);
    if (!list.length) return null;
    const lines = await ask({ depth: 8, time: 40, lines: 3, fen }, extra, lane);
    if (!lines) return undefined;
    const top = lines.length ? Review.chances(lines[0]) : 0;
    if (top < 47 || (lines[1] && Review.chances(lines[1]) > 95)) return null;
    const mine = new Set(list.map(Chess.uci));
    const hit = lines.find((l) => mine.has(l.pv[0]) && top - Review.chances(l) <= 4);
    return hit ? hit.pv[0] : null;
  }

  // A second opinion on a brilliant move that a quick look came across.
  async function confirm(g, ask, extra, uci, lane) {
    const lines = await ask({ depth: 16, time: 220, lines: 3 }, extra, lane);
    if (!lines) return null;
    if (!lines.some((l) => l.pv[0] === uci)) return false;
    return shining(g, lines).some((l) => l.pv[0] === uci);
  }

  // What the other side will probably play: [uci, probability], likeliest first.
  // `guess(g)` plays like the opponent would, for those we can imitate.
  async function replies(g, ask, extra, guess, lane) {
    const odds = new Map();
    const add = (u, p) => odds.set(u, (odds.get(u) || 0) + p);
    if (guess) {
      const N = 16;
      for (let i = 0; i < N; i++) add(Chess.uci(guess(g)), 1 / N);
    } else {
      const lines = await ask({ depth: 9, time: 40, lines: 2 }, extra, lane);
      if (!lines) return null;
      lines.forEach((l, i) => add(l.pv[0], i ? 0.2 : 0.5));
      const bait = g.moves().filter((m) => m.captured).map((m) => [Review.exchange(g, m.to), m]).sort((x, y) => y[0] - x[0])[0];
      if (bait && bait[0] > 0) add(Chess.uci(bait[1]), 0.3);
    }
    return [...odds].sort((x, y) => y[1] - x[1]).slice(0, 7);
  }

  // The hint: a brilliant move, or whatever makes one likely on the next turn,
  // even a blunder. Resolves to { uci, kind }: brilliant, setup or plain.
  // A setup also says how `likely` it is to work and what it `costs`.
  async function advise(g, ask, { guess = null, budget = 5000, lanes = 1 } = {}) {
    const now = await find(g, ask);
    if (!now) return null;
    if (now.uci) return { uci: now.uci, kind: 'brilliant' };
    const mate = now.lines[0].mate === 1;
    const end = Date.now() + budget;
    const all = await ask({ depth: 10, time: 300, lines: g.moves().length });
    if (!all || !all.length) return null;
    const top = Review.chances(all[0]);
    let plan = null;
    let gone = false;

    // How likely a brilliant move is after `uci`, or undefined if given up.
    async function chance(uci, lane, second) {
      const h = after(g, uci);
      if (!h.moves().length) return 0;
      const list = await replies(h, ask, [uci], guess, lane);
      if (!list) return undefined;
      // If the other side did nothing at all, would there be one? When not, only
      // the likeliest answers are worth a look: they may walk into something.
      let threat = second;
      if (!second && !h.inCheck()) {
        const pass = new Chess(h.fen());
        pass.turn = Chess.other(pass.turn);
        pass.ep = -1;
        const seen = await glimpse(pass, ask, [], lane, pass.fen());
        if (seen === undefined) return undefined;
        threat = !!seen;
      }
      let likely = 0;
      let sure = false;
      for (const [i, [r, p]] of list.entries()) {
        if (second && i < 2) continue; // seen the first time round
        if (!threat && !likely && i > 1) break;
        const k = after(h, r);
        const hit = await glimpse(k, ask, [uci, r], lane);
        if (hit === undefined) return undefined;
        if (!hit) continue;
        if (!sure) {
          const ok = await confirm(k, ask, [uci, r], hit, lane);
          if (ok === null) return undefined;
          if (!ok) continue;
          sure = true;
        }
        likely += p;
      }
      return likely;
    }
    // Every move once; if that finds nothing, again with the rarer answers.
    const left = [...all.map((l) => [l, false]), ...all.map((l) => [l, true])];
    async function work(lane) {
      while (left.length && !gone && Date.now() < end) {
        const [l, second] = left.shift();
        if (second && plan) return;
        const costs = top - Review.chances(l);
        if (plan && 100 - costs / 2 <= plan.worth) continue; // costs too much to beat it
        const likely = await chance(l.pv[0], lane, second);
        if (likely === undefined) { gone = true; return; }
        const worth = likely * 100 - costs / 2;
        // Bait is fine, a gift for nothing is not: bigger blunders need better odds.
        if (likely >= 0.06 && likely * 150 + 5 >= costs && (!plan || worth > plan.worth)) plan = { uci: l.pv[0], worth, likely, costs };
      }
    }
    await Promise.all(Array.from({ length: lanes }, (_, lane) => work(lane)));
    if (gone) return null;
    if (plan) return { uci: plan.uci, kind: 'setup', likely: plan.likely, costs: plan.costs, mate };
    const sharp = now.lines.find((l) => Review.chances(now.lines[0]) - Review.chances(l) <= 3 && leadsToOne(g, l.pv));
    return { uci: (!mate && sharp ? sharp : now.lines[0]).pv[0], kind: 'plain', mate };
  }

  // The generous bot: plays the least silly move that hands the other side a
  // brilliant one, and otherwise keeps the game close. Resolves to
  // { uci, kind, gift }, where `gift` is the brilliant move it is hoping for.
  async function grant(g, ask, { hurry = 1, rng = Math.random } = {}) {
    const all = await ask({ depth: 11, time: Math.max(60, 300 * hurry), lines: g.moves().length });
    if (!all || !all.length) return null;
    const end = Date.now() + 2600 * hurry;
    for (const l of all) {
      if (Date.now() > end) break;
      const uci = l.pv[0];
      const h = after(g, uci);
      if (h.moves().length < 2 || h.result()) continue;
      const hit = await glimpse(h, ask, [uci]);
      if (hit === undefined) return null;
      if (!hit) continue;
      const sure = await confirm(h, ask, [uci], hit);
      if (sure === null) return null;
      if (sure) return { uci, kind: 'gift', gift: hit };
    }
    // Brilliant moves need a close game, so stay near even. With few pieces
    // left there is nothing to give away any more: let the other side win.
    const few = g.board.filter((p) => p && !/[pk]/i.test(p)).length <= 5;
    const aim = few ? 25 : 46;
    const near = (l) => Math.abs(Review.chances(l) - aim);
    const good = all.slice(0, 4).filter((l) => near(l) <= 14);
    const from = good.length ? good : [...all].sort((x, y) => near(x) - near(y)).slice(0, 2);
    return { uci: from[Math.floor(rng() * from.length)].pv[0], kind: 'plain', gift: null };
  }

  root.Brilliant = { choose, find, advise, grant, offers };
  if (typeof module !== 'undefined') module.exports = root.Brilliant;
})(typeof self !== 'undefined' ? self : globalThis);
