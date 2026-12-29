// Pieces of interface that several pages share.
(function (root) {
  const { squareName, parse } = Chess;

  /* ---------- Move badges ---------- */
  const glyph = (t, size = 13) => `<text x="12" y="12.6" fill="#fff" font-size="${size}" font-weight="900" font-family="Montserrat, system-ui, sans-serif" text-anchor="middle" dominant-baseline="central">${t}</text>`;
  const shape = (name, k = 0.62) => `<path fill="#fff" transform="translate(${12 - 12 * k} ${12 - 12 * k}) scale(${k})" d="${ICON_PATHS[name]}"/>`;
  const BADGES = {
    brilliant: ['#26c2a3', glyph('!!')], great: ['#749bbf', glyph('!')], best: ['#81b64c', shape('review', 0.72)],
    excellent: ['#81b64c', shape('thumb')],
    good: ['#95b776', shape('check')], book: ['#d5a47d', shape('book')],
    tricky: ['#b48adf', glyph('!?', 12)], forced: ['#96af8b', shape('arrow')], inaccuracy: ['#f7c631', glyph('?!', 12)],
    mistake: ['#ffa459', glyph('?')], miss: ['#ff7769', shape('close')], blunder: ['#fa412d', glyph('??', 12)],
    correct: ['#81b64c', shape('check')], wrong: ['#fa412d', shape('close')],
  };
  const NAMES = Object.fromEntries(Review.LABELS);
  const PHRASE = { brilliant: 'is brilliant', great: 'is a great move', best: 'is best', excellent: 'is excellent', good: 'is good', book: 'is a book move', tricky: 'is a tricky move',
    forced: 'is forced', inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', miss: 'is a miss', blunder: 'is a blunder' };
  const badgeArt = (label) => `<circle cx="12" cy="12" r="11.5" fill="${BADGES[label][0]}"/>${BADGES[label][1]}`;
  const badge = (label, cls = '') => `<svg class="badge ${cls}" viewBox="0 0 24 24" aria-hidden="true">${badgeArt(label)}</svg>`;
  const tint = (label) => BADGES[label][0];

  /* ---------- Moves and scores as text ---------- */
  // Piece letters become small pieces, unless the player prefers letters.
  function moveText(san, white) {
    const p = /^[KQRBN]/.test(san) ? san[0] : null;
    if (!p || settings.notation === 'text') return escapeHTML(san);
    return `<i class="fig">${pieceSVG(white ? p : p.toLowerCase())}</i>${escapeHTML(san.slice(1))}`;
  }
  // Always from White's side.
  function scoreText(s) {
    if (!s) return '';
    if (s.mate !== undefined) return s.mate === 0 ? '#' : (s.mate < 0 ? '-' : '') + 'M' + Math.abs(s.mate);
    const v = s.cp / 100;
    return (v > 0 ? '+' : v < 0 ? '-' : '') + Math.abs(v).toFixed(Math.abs(v) >= 10 ? 1 : 2);
  }
  const scoreChip = (s) => (s ? `<span class="chip ${(s.mate !== undefined ? s.mate < 0 : s.cp < 0) ? 'dark' : ''}">${scoreText(s)}</span>` : '');

  // Rows of a move list. Items: { id, san, white, no, label, after } where
  // `after` is extra HTML (side lines) that breaks the table.
  function moveRows(items, active) {
    let out = '';
    let open = false;
    const cell = (m) => `<button class="mv${m.id === active ? ' on' : ''}${m.label ? ' l-' + m.label : ''}" data-ply="${m.id}" ${m.id === active ? 'aria-current="true"' : ''} aria-label="${escapeHTML(m.san)}">${m.label && !['book', 'forced', 'good', 'excellent', 'best'].includes(m.label) ? badge(m.label) : ''}<span>${moveText(m.san, m.white)}</span></button>`;
    for (const m of items) {
      if (m.white) { out += `<div class="mrow"><span class="no">${m.no}.</span>${cell(m)}`; open = true; }
      else {
        if (!open) out += `<div class="mrow"><span class="no">${m.no}.</span><span class="mv skip">…</span>`;
        out += cell(m) + '</div>';
        open = false;
      }
      if (m.after) {
        if (open) { out += '<span class="mv skip">…</span></div>'; open = false; }
        out += m.after;
      }
    }
    return out + (open ? '</div>' : '');
  }

  // Bring the current move into view without moving the page itself.
  function follow(box) {
    const on = box.querySelector('.on');
    if (!on) { box.scrollTop = 0; box.scrollLeft = 0; return; }
    const a = box.getBoundingClientRect();
    const b = on.getBoundingClientRect();
    if (b.top < a.top + 8 || b.bottom > a.bottom - 8) box.scrollTop += b.top - a.top - a.height / 2;
    if (b.left < a.left + 8 || b.right > a.right - 8) box.scrollLeft += b.left - a.left - a.width / 2;
  }

  /* ---------- People ---------- */
  const TINTS = ['#b4583c', '#4c6a80', '#6b4c9a', '#2f7f95', '#3f7d4e', '#8a6a2b', '#5a62b0', '#a33b32', '#23746b'];
  const colorFor = (name) => TINTS[[...name].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  function face(who) {
    const bot = who.bot && findBot(who.bot);
    if (bot) return portrait(bot);
    if (who.ai) return portrait(STOCKFISH);
    if (!who.name || who.guest) return `<svg viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" fill="#8b8987"/><circle cx="32" cy="25" r="11" fill="#e4e2df"/><path d="M11 64c0-15 9-23 21-23s21 8 21 23z" fill="#e4e2df"/></svg>`;
    return monogram(who.name[0].toUpperCase(), colorFor(who.name));
  }
  const nameOf = (who) => `${who.title ? `<span class="title">${escapeHTML(who.title)}</span> ` : ''}<b>${escapeHTML(who.name)}</b>`;
  const ratingOf = (who) => (who.rating ? ` <span class="rating">(${who.rating}${who.unsure ? '?' : ''})</span>` : '');

  // You, as shown next to the board.
  function me(speed) {
    const a = Lichess.account();
    return a ? { id: a.id, name: a.name, title: a.title, rating: speed && a.perfs[speed] ? a.perfs[speed].rating : null, you: true } : { name: 'You', guest: true, you: true };
  }

  const FULL = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const WORTH = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  // What `color` has captured, worked out from the position, and any lead.
  function captured(board, color) {
    const count = {};
    let lead = 0;
    for (const p of board) {
      if (!p) continue;
      count[p] = (count[p] || 0) + 1;
      const v = WORTH[p.toLowerCase()] || 0;
      lead += Chess.colorOf(p) === color ? v : -v;
    }
    const theirs = (t) => (color === 'w' ? t : t.toUpperCase());
    let out = '';
    for (const t of 'pnbrq') {
      const gone = Math.max(0, FULL[t] - (count[theirs(t)] || 0));
      if (gone) out += `<span class="caps">${`<i>${pieceSVG(theirs(t))}</i>`.repeat(gone)}</span>`;
    }
    return out + (lead > 0 ? `<span class="lead">+${lead}</span>` : '');
  }

  function put(el, html) {
    if (el.lastHTML === html) return false;
    el.lastHTML = html;
    el.innerHTML = html;
    return true;
  }

  // The rows above and below the board.
  function rows(white, black, board, { clocks = false } = {}) {
    const top = Board.flipped() ? 'w' : 'b';
    for (const [id, side] of [['row-top', top], ['row-bottom', Chess.other(top)]]) {
      const who = side === 'w' ? white : black;
      const el = $(id);
      el.dataset.side = side;
      put(el, who ? `<span class="avatar">${face(who)}</span><div class="who-text"><p class="name">${nameOf(who)}${ratingOf(who)} ${flag(who.cc)}</p><p class="taken">${board ? captured(board, side) : ''}</p></div>${clocks ? `<div class="clock ${side}" role="timer">${icon('clock')}<span></span></div>` : ''}` : '');
    }
  }
  function clockText(ms) {
    if (ms >= 86400000) { const d = ms / 86400000; return `${Math.floor(d)} day${d >= 2 ? 's' : ''}`; }
    const t = Math.max(0, ms) / 1000;
    if (t < 20) return `0:${t < 10 ? '0' : ''}${(Math.floor(t * 10) / 10).toFixed(1)}`;
    const s = Math.floor(t);
    const two = (n) => String(n).padStart(2, '0');
    return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`;
  }
  function clocks(times, running) {
    for (const el of document.querySelectorAll('.clock')) {
      const side = el.classList.contains('w') ? 'w' : 'b';
      const text = clockText(times[side]);
      if (el.lastChild.textContent !== text) el.lastChild.textContent = text;
      el.classList.toggle('on', running === side);
      el.classList.toggle('low', times[side] < 20000);
    }
  }

  /* ---------- Evaluation bar ---------- */
  function evalbar(score) {
    const bar = $('evalbar');
    bar.hidden = score === null;
    document.body.classList.toggle('with-eval', score !== null);
    if (score === null) return;
    const s = score || { cp: 0 };
    const white = s.mate !== undefined ? (s.mate > 0 || s.won === 'w' ? 100 : 0) : Math.max(4, Math.min(96, Review.chances(s)));
    const flipped = Board.flipped();
    bar.classList.toggle('flipped', flipped);
    bar.style.setProperty('--white', white + '%');
    const ahead = white >= 50;
    bar.classList.toggle('ahead', ahead);
    bar.lastElementChild.textContent = s.mate === 0 ? (s.won === 'w' ? '1-0' : '0-1') : scoreText(s).replace(/^[+-]/, '').replace(/(\.\d)\d$/, '$1');
    bar.setAttribute('aria-label', `Evaluation ${scoreText(s)}`);
  }

  /* ---------- Small boards ---------- */
  function mini(fen, { flip = false, last = '' } = {}) {
    const g = new Chess(fen);
    let out = '';
    const lit = last ? [parse(last.slice(0, 2)), parse(last.slice(2, 4))] : [];
    for (let i = 0; i < 64; i++) {
      const k = flip ? 63 - i : i;
      const sq = (k >> 3) * 16 + (k & 7);
      out += `<div class="${((i >> 3) + i) % 2 ? 'd' : ''}${lit.includes(sq) ? ' last' : ''}">${g.board[sq] ? pieceSVG(g.board[sq]) : ''}</div>`;
    }
    return `<div class="mini" aria-hidden="true">${out}</div>`;
  }
  // The final position of a list of moves.
  function finalFEN(moves, fen) {
    const g = new Chess(fen);
    for (const u of moves) { const m = g.find(u); if (!m) break; g.play(m); }
    return g.fen();
  }

  /* ---------- Finished games ---------- */
  const SPEED_ICON = { ultraBullet: 'bullet', bullet: 'bullet', blitz: 'bolt', rapid: 'clock', classical: 'clock', correspondence: 'sun', bot: 'bot', pass: 'handshake' };
  const recent = () => store.get('recent') || [];
  function keepGame(g) {
    store.set('recent', [g, ...recent().filter((o) => o.id !== g.id)].slice(0, 200));
  }
  const result = (g) => (g.winner === 'w' ? ['1', '0'] : g.winner === 'b' ? ['0', '1'] : g.winner === null ? ['½', '½'] : ['', '']);
  function gameRows(list) {
    return `<table class="games"><thead><tr><th></th><th>Players</th><th>Result</th><th class="wide">Accuracy</th><th class="wide">Moves</th><th class="wide">Date</th></tr></thead><tbody>${list.map((g, i) => {
      const [w, b] = result(g);
      const how = g.me && g.winner !== undefined ? (g.winner === null ? 'drew' : g.winner === g.me ? 'won' : 'lost') : '';
      const acc = g.acc || (store.get('accuracy') || {})[g.id];
      const n = (g.moves || g.san).length;
      return `<tr data-game="${i}" tabindex="0" role="link" aria-label="Review ${escapeHTML(g.white.name)} against ${escapeHTML(g.black.name)}"><td>${icon(SPEED_ICON[g.speed] || 'board')}</td>
        <td><span class="gp"><i class="dot w"></i>${nameOf(g.white)}${ratingOf(g.white)}</span><span class="gp"><i class="dot b"></i>${nameOf(g.black)}${ratingOf(g.black)}</span></td>
        <td><span class="res"><span>${w}<br>${b}</span>${how ? `<i class="how ${how}" title="${how}">${how === 'won' ? '+' : how === 'lost' ? '−' : '='}</i>` : ''}</span></td>
        <td class="wide">${acc ? `${acc.w}<br>${acc.b}` : '<span class="btn small">Review</span>'}</td><td class="wide">${Math.ceil(n / 2)}</td><td class="wide soft">${new Date(g.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</td></tr>`;
    }).join('')}</tbody></table>`;
  }
  // Lets a click or Enter on a row open that game.
  function bindRows(box, list) {
    const open = (ev) => {
      const row = ev.target.closest('[data-game]');
      if (!row || (ev.type === 'keydown' && ev.key !== 'Enter')) return;
      Analysis.open(list[row.dataset.game], { review: true });
    };
    box.onclick = open;
    box.onkeydown = open;
  }

  /* ---------- Dialogs ---------- */
  const box = $('modal');
  function modal(html, cls = '') {
    box.className = cls;
    box.innerHTML = `<button class="icon x" data-close aria-label="Close">${icon('close')}</button>${html}`;
    if (!box.open) box.showModal();
    return box;
  }
  function confirm(text, yes, { danger = false, no = 'Cancel' } = {}) {
    return new Promise((resolve) => {
      modal(`<h2>${escapeHTML(text)}</h2><div class="pair"><button class="btn" data-close>${escapeHTML(no)}</button><button class="btn ${danger ? 'red' : 'green'}" data-yes>${escapeHTML(yes)}</button></div>`, 'small');
      let said = false;
      box.querySelector('[data-yes]').onclick = () => { said = true; box.close(); };
      box.addEventListener('close', () => resolve(said), { once: true });
    });
  }

  /* ---------- Openings ---------- */
  let book = null;
  let loading = null;
  const loadBook = () => (loading = loading || fetch('vendor/openings.txt').then((r) => { if (!r.ok) throw new Error(); return r.text(); })
    .then((t) => (book = Review.openingBook(t))).catch(() => { loading = null; return null; }));
  const openingName = (moves) => (book && moves.length ? book(moves).name : null);

  const segmented = (name, options, value) => `<div class="segmented">${options.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(v) === String(value) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>`;
  const spinner = (text) => `<p class="loading" role="status"><span class="spin"></span>${escapeHTML(text)}</p>`;
  const empty = (name, title, text, more = '') => `<div class="empty">${icon(name)}<h3>${title}</h3><p>${text}</p>${more}</div>`;

  root.UI = { badge, badgeArt, tint, NAMES, PHRASE, moveText, scoreText, scoreChip, moveRows, follow, face, nameOf, ratingOf, me, captured, put, rows, clocks, clockText, evalbar, mini, finalFEN,
    recent, keepGame, gameRows, bindRows, modal, confirm, loadBook, openingName, segmented, spinner, empty, squareName };
})(self);
