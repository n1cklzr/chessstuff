// What a coach can say about each move of a game, as plain facts: where the
// opening is heading, gambit rules, forks, pins, pieces left behind and chances
// that went by. Facts never name the move that was better. No words here; the
// coaches put them into their own.
(function (root) {
  const Chess = root.Chess || require('./chess.js');
  const Review = root.Review || require('./review.js');
  const { colorOf, other, parse, squareName } = Chess;
  const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const DIAGONAL = [-17, -15, 15, 17];
  const STRAIGHT = [-16, -1, 1, 16];
  const RAYS = { b: DIAGONAL, r: STRAIGHT, q: [...DIAGONAL, ...STRAIGHT] };
  const HOPS = { n: [-33, -31, -18, -14, 14, 18, 31, 33], k: [...DIAGONAL, ...STRAIGHT] };
  const HOME = { w: { n: [113, 118], b: [114, 117] }, b: { n: [1, 6], b: [2, 5] } };
  const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder'];

  /* ---------- Openings: what each one is about ---------- */
  const IDEAS = [
    [/^King's Pawn/, 'The king\'s pawn opens lines for the queen and a bishop at once'],
    [/Najdorf/, 'The Najdorf keeps everything flexible and gets ready to expand on the queenside'],
    [/Dragon/, 'The Dragon puts a bishop on the long diagonal, and both sides race to attack'],
    [/^Sicilian/, 'In the Sicilian, Black fights for the centre from the side, so the game gets unbalanced early'],
    [/^French/, 'The French builds a solid pawn chain, at the price of a sleepy light-squared bishop'],
    [/^Caro-Kann/, 'The Caro-Kann supports the centre without locking in the light-squared bishop'],
    [/^Scandinavian/, 'The Scandinavian attacks the e-pawn at once, and the black queen often comes out early'],
    [/^Alekhine/, 'Alekhine\'s Defense tempts the white pawns forward to attack them later'],
    [/^Pirc|^Modern/, 'Black lets White have the centre first and plans to chip away at it'],
    [/^Ruy Lopez/, 'The Ruy Lopez leans on the knight that guards e5, slowly and for a long time'],
    [/Two Knights/, 'The Two Knights hits back at e4 straight away, and f7 becomes the hot spot'],
    [/^Italian/, 'In the Italian, the bishop stares at f7, the softest square near the black king'],
    [/^Scotch/, 'The Scotch blows open the centre early, so quick development decides'],
    [/^Four Knights/, 'The Four Knights is healthy and balanced: everyone gets their horses out'],
    [/^Vienna/, 'The Vienna holds the f-pawn back so it can charge later'],
    [/^Russian/, 'The Petrov answers an attack on a pawn with an attack on a pawn'],
    [/^Philidor/, 'The Philidor is sturdy but a little cramped for Black'],
    [/^Bishop's Opening/, 'The bishop comes out first, already looking at f7'],
    [/^Center Game/, 'The centre opens fast, but the white queen may come out early and get chased'],
    [/^Ponziani/, 'The Ponziani prepares a big pawn centre with the c-pawn'],
    [/^King's Knight/, 'The knight comes out and attacks the e5 pawn, so Black has to respond'],
    [/^Queen's Gambit Accepted/, 'Black took the pawn; White wants the centre and usually wins the pawn back'],
    [/^Semi-Slav|^Slav/, 'The Slav guards d5 with a pawn and keeps the light-squared bishop free'],
    [/^Queen's Gambit Declined|^Tarrasch/, 'Black holds the centre firmly and accepts a slightly tighter game'],
    [/^Queen's Pawn/, 'The queen\'s pawn takes the centre and is guarded by the queen from the start'],
    [/London/, 'The London is a steady setup: bishop out, solid pawns, few surprises'],
    [/^King's Indian Defense/, 'In the King\'s Indian, Black gives up space now to storm the kingside later'],
    [/^Nimzo-Indian/, 'The Nimzo-Indian pins the knight to stop White building a big centre'],
    [/^Queen's Indian/, 'The Queen\'s Indian controls e4 from far away with a bishop'],
    [/^Gr.nfeld/, 'In the Grünfeld, White gets a big centre and Black spends the game shooting at it'],
    [/^Benoni/, 'The Benoni is lopsided: White has the centre, Black gets the queenside'],
    [/^Dutch/, 'The Dutch grabs the e4 square with the f-pawn, bold but airy for the king'],
    [/^Catalan/, 'The Catalan mixes queen\'s pawn play with a bishop on the long diagonal'],
    [/^Indian/, 'Black keeps the pawns back and controls the centre with a knight for now'],
    [/^English/, 'The English fights for d5 from the side, and can turn into almost anything'],
    [/^R.ti|^Zukertort|^King's Indian Attack/, 'White develops first and decides about the centre later'],
    [/^Bird/, 'The Bird goes after e5 with the f-pawn'],
    [/^Nimzo-Larsen/, 'The bishop goes to the long diagonal and watches the centre from there'],
    [/^Polish/, 'The Polish grabs queenside space on move one'],
    [/^Grob/, 'The Grob is cheeky, and it leaves holes around the king'],
    [/Bongcloud/, 'The king goes for a walk on move two. This one is mostly a joke'],
    [/Wayward Queen/, 'The queen comes out at once to threaten a quick mate; calm development beats it'],
  ];

  /* ---------- Gambits: who gives what, and why ---------- */
  // calm: a positional gambit where speed matters less.
  const GAMBITS = [
    { re: /^Queen's Gambit(?!.*Albin)/, name: 'Queen\'s Gambit', by: 'w', calm: true, idea: 'White offers the c-pawn to pull Black\'s d-pawn away from the centre', rule: 'take the centre first, the pawn comes back later' },
    { re: /Albin/, name: 'Albin Countergambit', by: 'b', idea: 'Black gives a pawn to plant another one deep in White\'s half', rule: 'keep that d-pawn alive, it is the whole point' },
    { re: /King's Gambit/, name: 'King\'s Gambit', by: 'w', idea: 'White gives the f-pawn to rip open the f-file and take the centre', rule: 'watch out for the queen check, then attack fast' },
    { re: /Vienna.*Gambit/, name: 'Vienna Gambit', by: 'w', idea: 'White offers the f-pawn with a knight already out to help', rule: 'take the centre and open the f-file' },
    { re: /Evans/, name: 'Evans Gambit', by: 'w', idea: 'White gives the b-pawn to win time and build a big centre', rule: 'use the extra time before Black castles' },
    { re: /Danish|Göring|Scotch Gambit/, name: 'Danish-style gambit', by: 'w', idea: 'White gives a pawn or two so the bishops can rake the board', rule: 'every move should bring a piece or a threat' },
    { re: /Smith-Morra/, name: 'Smith-Morra Gambit', by: 'w', idea: 'White gives a pawn for open c- and d-files and easy development', rule: 'get the rooks onto those files quickly' },
    { re: /Alien/, name: 'Alien Gambit', by: 'w', idea: 'White throws a whole knight at f7 to drag the king into the open', rule: 'keep the king running, because the knight is not coming back' },
    { re: /Blackmar/, name: 'Blackmar-Diemer Gambit', by: 'w', idea: 'White gives the e-pawn for open lines and a direct attack', rule: 'develop with threats and castle quickly' },
    { re: /Staunton Gambit/, name: 'Staunton Gambit', by: 'w', idea: 'White gives the e-pawn to punish the loose f-pawn', rule: 'aim at the weakened king before it hides' },
    { re: /Benko/, name: 'Benko Gambit', by: 'b', calm: true, idea: 'Black gives a queenside pawn for two open files and pressure that lasts all game', rule: 'rooks on the a- and b-files, bishop on the long diagonal, no hurry' },
    { re: /Budapest/, name: 'Budapest Gambit', by: 'b', calm: true, idea: 'Black offers the e-pawn, then hunts it down again with the knights', rule: 'win the pawn back while the pieces come out' },
    { re: /Englund/, name: 'Englund Gambit', by: 'b', idea: 'Black gives the e-pawn on move one and hopes for a trap', rule: 'if the trap fails, get the pieces out fast' },
    { re: /Latvian/, name: 'Latvian Gambit', by: 'b', idea: 'Black copies the King\'s Gambit a move behind, which is wild and risky', rule: 'play for activity, never for safety' },
    { re: /Elephant/, name: 'Elephant Gambit', by: 'b', idea: 'Black hits the centre at once and does not mind losing a pawn', rule: 'use the open centre before White settles' },
    { re: /Stafford/, name: 'Stafford Gambit', by: 'b', idea: 'Black gives a pawn for open lines and a bag of traps near f2', rule: 'keep threatening things, because quiet moves lose' },
    { re: /Halloween/, name: 'Halloween Gambit', by: 'w', idea: 'White gives a knight for a pawn to chase the black horses around', rule: 'push the centre pawns with threats' },
    { re: /Cochrane/, name: 'Cochrane Gambit', by: 'w', idea: 'White gives a knight for two pawns and a wandering king', rule: 'roll the centre pawns before the king is safe' },
    { re: /Marshall Attack/, name: 'Marshall Attack', by: 'b', idea: 'Black gives a centre pawn for a long attack on the king', rule: 'point everything at the kingside' },
    { re: /Fried Liver|Fegatello/, name: 'Fried Liver Attack', by: 'w', idea: 'White gives a knight on f7 to pull the king out', rule: 'pile onto the pinned defender while the king stands there' },
    { re: /From('s)? Gambit/, name: 'From\'s Gambit', by: 'b', idea: 'Black gives the e-pawn to attack the king on its open diagonal', rule: 'threats first, material later' },
    { re: /Sicilian.*Wing Gambit/, name: 'Wing Gambit', by: 'w', idea: 'White gives the b-pawn to pull the c-pawn away from the centre', rule: 'take the centre at once' },
    { re: /Icelandic/, name: 'Icelandic Gambit', by: 'b', idea: 'Black gives a pawn so the pieces fly out', rule: 'develop with threats and do not slow down' },
    { re: /[Gg]ambit/ },
  ];
  // Named by its moves, because the opening file does not know it.
  const EXTRA = [['e2e4,c7c6,d2d4,d7d5,b1c3,d5e4,c3e4,g8f6,e4g5,h7h6,g5f7', 'Caro-Kann Defense: Alien Gambit']];

  // Names that say nothing to a player.
  const PLAIN = /^(King's Pawn Game|Normal|Modern Variations|Old Variation|Main Line|Classical Variation)/;
  const strip = (s) => s.replace(/ (Accepted|Declined|Complex)\b.*/, '');
  const familyOf = (name) => strip(name.split(':')[0]);
  const variationOf = (name) => (name.includes(':') ? name.split(':')[1].split(',')[0].trim() : null);

  /* ---------- Looking at the board ---------- */
  function hits(board, sq) {
    const p = board[sq];
    const t = p.toLowerCase();
    const out = [];
    const see = (s) => { if (!(s & 0x88) && board[s] && colorOf(board[s]) !== colorOf(p)) out.push(s); };
    if (t === 'p') { const f = colorOf(p) === 'w' ? -16 : 16; see(sq + f - 1); see(sq + f + 1); } else if (HOPS[t]) HOPS[t].forEach((d) => see(sq + d));
    else for (const d of RAYS[t]) { let s = sq + d; while (!(s & 0x88) && !board[s]) s += d; see(s); }
    return out;
  }
  // An enemy piece on a line, with a bigger one behind it.
  function pinned(board, sq) {
    const p = board[sq];
    for (const d of RAYS[p.toLowerCase()] || []) {
      let s = sq + d;
      while (!(s & 0x88) && !board[s]) s += d;
      if (s & 0x88 || colorOf(board[s]) === colorOf(p) || /[pk]/i.test(board[s])) continue;
      const front = s;
      s += d;
      while (!(s & 0x88) && !board[s]) s += d;
      if (s & 0x88 || colorOf(board[s]) === colorOf(p)) continue;
      const [a, b] = [board[front].toLowerCase(), board[s].toLowerCase()];
      if (VALUE[b] > VALUE[a] && VALUE[b] > VALUE[p.toLowerCase()]) return { a: NAME[a], b: NAME[b] };
    }
    return null;
  }
  const out = (board, c) => ['n', 'b'].reduce((n, t) => { const mark = c === 'w' ? t.toUpperCase() : t; return n + HOME[c][t].filter((s) => board[s] !== mark).length; }, 0);
  const material = (board, c) => board.reduce((n, p) => n + (p && !/k/i.test(p) ? VALUE[p.toLowerCase()] * (colorOf(p) === c ? 1 : -1) : 0), 0);
  const queens = (board) => board.filter((p) => p === 'Q' || p === 'q').length;

  // The one thing a move does that is most worth mentioning.
  function purpose(g, m, mateIn) {
    const us = g.turn;
    const them = other(us);
    const t = m.piece.toLowerCase();
    const p = NAME[t];
    const taken = m.captured && m.captured.toLowerCase();
    const won = taken ? Review.exchange(g, m.to) / 100 : 0;
    const danger = !g.inCheck() && t !== 'k' && t !== 'p' && g.attacked(m.from, them) && (() => { const h = new Chess(g.fen()); h.turn = them; h.ep = -1; return Review.exchange(h, m.from) >= 200; })();
    const minors = out(g.board, us);
    const last = g.history.length ? g.history[g.history.length - 1].m : null;
    g.make(m);
    try {
      const check = g.inCheck();
      if (check && !g.moves().length) return { k: 'mate', p };
      if (mateIn > 1) return { k: 'mateIn', n: mateIn, p };
      if (m.promo) return { k: 'promo', a: NAME[m.promo] };
      if (m.flag === 'castle') return { k: 'castle', n: out(g.board, us) };
      const risk = Review.exchange(g, m.to);
      const safe = risk === 0;
      if (t !== 'p' && t !== 'k' && risk - (taken ? VALUE[taken] * 100 : 0) >= 200) return { k: 'offer', p };
      const list = hits(g.board, m.to).filter((s) => { const v = VALUE[g.board[s].toLowerCase()]; return v > VALUE[t] || (v >= 3 && !g.attacked(s, them)); })
        .sort((a, b) => VALUE[g.board[b].toLowerCase()] - VALUE[g.board[a].toLowerCase()]).map((s) => NAME[g.board[s].toLowerCase()]);
      if (safe && list.length > 1) return { k: 'fork', p, a: list[0], b: list[1] };
      if (taken && last && last.captured && last.to === m.to) return { k: 'retake', p };
      if (taken && taken !== 'p' && won >= 2) return { k: 'wins', p, a: NAME[taken] };
      const pin = safe && pinned(g.board, m.to);
      if (pin) return { k: 'pin', p, ...pin };
      if (taken && taken !== 'p') return { k: 'trade', p, a: NAME[taken], n: material(g.board, us) };
      if (danger && safe) return { k: 'save', p };
      if (check) return { k: 'check', p };
      if (safe && list.length) return { k: 'hit', p, a: list[0] };
      if (taken) return { k: won >= 1 ? 'pawn' : t === 'p' ? 'swap' : 'grab', p };
      if (HOME[us][t] && HOME[us][t].includes(m.from)) return t === 'b' && [97, 102, 17, 22].includes(m.to) ? { k: 'long' } : { k: 'develop', p, n: minors + 1 };
      if (t === 'p' && [51, 52, 67, 68].includes(m.to)) return { k: 'centre' };
      if (t === 'p') {
        const step = us === 'w' ? -16 : 16;
        let free = true;
        for (let s = m.to + step; !(s & 0x88); s += step) for (const d of [-1, 0, 1]) if (!((s + d) & 0x88) && g.board[s + d] === (us === 'w' ? 'p' : 'P')) free = false;
        const row = us === 'w' ? m.to >> 4 : 7 - (m.to >> 4);
        if (free && row <= 4) return { k: 'passer', n: row };
        return { k: 'push' };
      }
      if (t === 'r') {
        let clear = true;
        for (let s = m.to & 7; s < 128; s += 16) if (/p/i.test(g.board[s] || '')) clear = false;
        if (clear) return { k: 'file' };
      }
      if (t === 'k' && !queens(g.board)) return { k: 'kingUp' };
      const back = us === 'w' ? (m.to >> 4) - (m.from >> 4) : (m.from >> 4) - (m.to >> 4);
      return { k: back > 0 ? 'back' : 'quiet', p };
    } finally { g.unmake(); }
  }

  /* ---------- Rules that were broken ---------- */
  function brokenRule(g, m, ply, gambit) {
    const us = g.turn;
    const t = m.piece.toLowerCase();
    const minors = out(g.board, us);
    const moved = g.history.filter((h, i) => (g.history.length - i) % 2 === 0).map((h) => h.m);
    const again = t !== 'k' && t !== 'p' && !m.captured && moved.some((x) => x.to === m.from) && !g.attacked(m.from, other(us));
    if (gambit && ply - gambit.ply < 22) {
      const giver = gambit.by === us;
      const behind = material(g.board, us);
      if (giver && !gambit.calm) {
        if (/King's/.test(gambit.name) && gambit.taken && openToCheck(g, m)) return { k: 'queenCheck' };
        if (behind < 0 && m.captured && m.captured.toLowerCase() === 'q') return { k: 'gTrade' };
        if (behind < 0 && t === 'q' && m.captured && m.captured.toLowerCase() === 'p') return { k: 'gGrab' };
        if (again && minors < 4) return { k: 'gTwice', p: NAME[t] };
        if (t === 'p' && !m.captured && [0, 1, 6, 7].includes(m.to & 7) && minors < 4) return { k: 'gSlow' };
      }
      if (!giver) {
        if (/Queen's/.test(gambit.name) && us === 'b' && Chess.uci(m) === 'b7b5' && g.board[parse('c4')] === 'p') return { k: 'gHold' };
        if (behind > 0 && m.captured && m.captured.toLowerCase() === 'p' && minors < 3) return { k: 'gGreedy' };
        if (behind > 0 && minors < 3 && (again || (t === 'p' && !m.captured && [0, 7].includes(m.to & 7)))) return { k: 'gSleep' };
      }
    }
    if (ply > 24) return null;
    if (t === 'k' && m.flag !== 'castle' && !m.captured && g.castling.match(us === 'w' ? /[KQ]/ : /[kq]/) && !g.inCheck() && queens(g.board)) return { k: 'rKing' };
    if (t === 'q' && ply <= 12 && minors < 2 && !m.captured) return { k: 'rQueen' };
    if (again && minors < 4) return { k: 'rTwice', p: NAME[t] };
    if (t === 'p' && !m.captured && [0, 7].includes(m.to & 7) && minors < 3) return { k: 'rEdge' };
    return null;
  }
  // After a King's Gambit move: can the black queen still check on h4?
  function openToCheck(g, m) {
    if (g.kings.w !== 116) return false;
    g.make(m);
    const q = g.moves().find((x) => Chess.uci(x) === 'd8h4');
    let bad = false;
    if (q) { g.make(q); bad = g.inCheck('w'); g.unmake(); bad = bad && Review.exchange(new Chess(after(g, q)), q.to) === 0; }
    g.unmake();
    return bad;
  }
  const after = (g, m) => { g.make(m); const f = g.fen(); g.unmake(); return f; };

  const STATES = [[90, 'winning'], [68, 'better'], [36, 'level'], [12, 'worse'], [-1, 'losing']];
  const state = (score, white) => STATES.find(([v]) => Review.chances(white ? score : Review.flip(score)) >= v)[1];

  /* ---------- The whole game ---------- */
  // plies: [{ uci, label, best, why, score, phase, loss }]; only `uci` is needed for
  // moves nobody asks about. `book` is Review.openingBook, or null.
  function game(plies, { fen, book, start } = {}) {
    const g = new Chess(fen);
    const list = plies.map((p) => p.uci);
    let name = null;
    let gambit = null;
    const told = new Set();
    let known = true;
    let ending = false;
    return plies.map((p, i) => {
      const m = g.find(p.uci);
      const ply = i + 1;
      const us = g.turn;
      const it = { ply, white: us === 'w', label: p.label, bad: BAD.includes(p.label) };
      /* the opening */
      if (book && !fen) {
        const line = list.slice(0, ply);
        const b = book(line);
        const extra = EXTRA.find(([x]) => x === line.join());
        const now = extra ? extra[1] : b.name || name;
        const inBook = !!extra || b.depth >= ply;
        if (known && !inBook && name && ply > 2) it.left = name;
        known = known && inBook;
        if (now && now !== name && inBook) {
          const idea = IDEAS.find(([re]) => re.test(now));
          const before = name && IDEAS.find(([re]) => re.test(name));
          if (!name || familyOf(name) !== familyOf(now)) it.opening = { name: familyOf(now), idea: idea && idea[1] };
          else if (variationOf(now) && variationOf(now) !== variationOf(name)) it.opening = { name: variationOf(now), inside: familyOf(now), idea: idea !== before && idea ? idea[1] : null };
          if (it.opening) {
            const o = it.opening;
            o.name = strip(o.name);
            if (told.has('=' + o.name) || PLAIN.test(o.name)) it.opening = null;
            else { told.add('=' + o.name); if (told.has(o.idea)) o.idea = null; told.add(o.idea); }
          }
          name = now;
          if (!gambit) {
            const k = GAMBITS.find((x) => x.re.test(now));
            if (k) { gambit = { name: strip(k.name || (variationOf(now) && /gambit/i.test(variationOf(now)) ? variationOf(now) : familyOf(now))), by: k.by || us, idea: k.idea, rule: k.rule, calm: k.calm, ply }; it.gambit = gambit; told.add('=' + gambit.name); }
          }
        }
        if (inBook && ply < 16) {
          const next = (book.future ? book.future(line, name) : []).filter((n) => !told.has('=' + n));
          if (next.length > 1 && next.filter((n) => !told.has(n)).length > 1) { it.future = next; next.forEach((n) => told.add(n)); }
        }
      }
      if (gambit && !gambit.taken && us !== gambit.by && m.captured && ply - gambit.ply < 4) { gambit.taken = true; it.taken = gambit; }
      /* the move itself */
      it.does = purpose(g, m, p.label === 'best' || p.label === 'great' || p.label === 'brilliant' ? p.why && p.why.mateIn : 0);
      if (p.label) {
        const best = p.best && g.find(p.best[0]);
        if ((it.bad || p.label === 'good') && ply <= 32 && !(gambit && gambit.ply === ply)) it.rule = brokenRule(g, m, ply, gambit);
        if (it.rule && it.rule.k === 'rEdge' && it.does.k === 'hit') it.rule = null;
        if (it.bad && best) it.chance = purpose(g, best, p.why && p.why.mateIn);
        const prior = i ? plies[i - 1].score : start || { cp: 0 };
        if (prior && p.score) { const [a, b] = [state(prior, it.white), state(p.score, it.white)]; it.state = b; if (it.bad && a !== b) it.swing = { a, b }; }
        if (p.why) { if (p.why.allowsMate) it.cost = { k: 'allowsMate', n: p.why.allowsMate }; else if (p.why.loses) it.cost = { k: 'loses', a: NAME[p.why.loses.piece], sq: p.why.loses.sq }; }
      }
      if (gambit && !gambit.calm && us === gambit.by && ply - gambit.ply > 3 && ply - gambit.ply < 20 && !it.bad) {
        const [mine, theirs] = [out(g.board, us), out(g.board, other(us))];
        if (mine - theirs >= 2 && material(g.board, us) < 0) it.lead = { n: mine, m: theirs };
      }
      g.play(m);
      const reply = plies[i + 1] && plies[i + 1].best ? plies[i + 1].best[0] : p.reply;
      const answer = reply && it.bad ? g.find(reply) : null;
      if (answer) {
        it.next = purpose(g, answer, p.why && p.why.allowsMate);
        if (!it.cost && ['fork', 'pin', 'wins'].includes(it.next.k)) it.cost = { ...it.next, k: { fork: 'getsForked', pin: 'getsPinned', wins: 'losesOne' }[it.next.k] };
      }
      it.up = material(g.board, us);
      if (!ending && p.phase === 'endgame') { ending = true; it.ending = i > 0; }
      return it;
    });
  }

  root.Insight = { game, purpose, strip, familyOf, variationOf, squareName };
  if (typeof module !== 'undefined') module.exports = root.Insight;
})(typeof self !== 'undefined' ? self : globalThis);
