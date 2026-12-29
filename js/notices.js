// Everything that wants your attention, in one place: the bell with its panel,
// and a card at the top when somebody challenges you.
(function (root) {
  let log = store.get('notices') || []; // { id, at, icon, title, text, go, link, seen }
  let card = null;                      // the challenge shown on screen
  let cardTimer = 0;
  const box = $('inbox');
  const keep = () => store.set('notices', log);

  /* ---------- Words ---------- */
  const SPEED = { ultraBullet: 'Bullet', bullet: 'Bullet', blitz: 'Blitz', rapid: 'Rapid', classical: 'Classical', correspondence: 'Daily' };
  function terms(c) {
    const t = c.timeControl || {};
    const time = t.show ? t.show.replace('+', ' | ') : t.daysPerTurn ? `${t.daysPerTurn} day${t.daysPerTurn > 1 ? 's' : ''} a move` : 'No clock';
    const side = c.color === 'white' ? 'you play Black' : c.color === 'black' ? 'you play White' : 'random colours';
    return [SPEED[c.speed], time, c.rated ? 'rated' : 'casual', side].filter(Boolean).join(', ');
  }
  const person = (c) => c.challenger || { name: 'Someone' };

  /* ---------- Adding one ---------- */
  function add(n, { pop = true } = {}) {
    log = [{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), at: Date.now(), ...n, seen: box.open }, ...log].slice(0, 30);
    keep();
    draw();
    if (pop && !box.open) toast(n.title, n.go || n.link ? { label: n.label || 'Open', action: () => visit(log[0]) } : {});
  }
  function visit(n) {
    if (!n) return;
    if (box.open) box.close();
    if (n.link) window.open(n.link, '_blank', 'noopener');
    else if (n.game) Lichess.open(n.game);
    else if (n.go) Nav.go(n.go);
  }

  Lichess.onNews((kind, d) => {
    const foe = d.g && (d.g.opponent?.username || 'your opponent');
    if (kind === 'challenge') { ring(d.c); return; }
    if (kind === 'game') {
      const how = { accepted: `${foe} accepted.`, found: `Opponent found: ${foe}.`, joined: `Game on against ${foe}.` }[d.how];
      toast(`${how} You play ${d.g.color === 'black' ? 'Black' : 'White'}.`, { ms: 3500 });
      return;
    }
    if (kind === 'started') {
      const here = !d.g.compat || d.g.compat.board !== false;
      add({ icon: 'bolt', title: `Your game against ${foe} has started.`, text: here ? 'Open it to play.' : 'This one can only be played on Lichess.', ...(here ? { game: d.g.gameId, go: 'game' } : { link: `${Lichess.HOST}/${d.g.gameId}` }) });
    } else if (kind === 'declined') add({ icon: 'close', title: `${d.name} declined your challenge.`, text: d.why || '', go: 'play/friend', label: 'New challenge' });
    else if (kind === 'nobody') add({ icon: 'clock', title: d.name ? `${d.name} didn't answer your challenge.` : 'No opponent found this time.', text: '', go: d.name ? 'play/friend' : 'play/online', label: 'Try again' });
    else if (kind === 'missed') add({ icon: 'clock', title: `You missed a challenge from ${person(d.c).name}.`, text: terms(d.c), go: `profile/${person(d.c).name}`, label: 'Profile' }, { pop: false });
  });

  /* ---------- The card for a new challenge ---------- */
  const playing = () => { const g = Game.current(); return Nav.at() === 'game' && g && g.kind === 'lichess' && !g.over; };
  function ring(c) {
    draw();
    if (!settings.alerts || box.open || playing()) return; // the bell still counts it
    card = c;
    sound('note');
    drawCard();
    clearTimeout(cardTimer);
    cardTimer = setTimeout(hide, 15000);
  }
  function hide() { card = null; drawCard(); }
  const answer = (c) => `<div class="pair">${c.here ? `<button class="btn" data-no="${escapeHTML(c.id)}">Decline</button><button class="btn green" data-yes="${escapeHTML(c.id)}">Accept</button>`
    : `<button class="btn" data-no="${escapeHTML(c.id)}">Decline</button><a class="btn green" href="${Lichess.HOST}/${encodeURIComponent(c.id)}" target="_blank" rel="noopener">Play on Lichess</a>`}</div>`;
  const from = (c) => { const p = person(c); return `<span class="avatar">${UI.face({ name: p.name })}</span><span class="n-text"><b>${escapeHTML(p.name)}${p.rating ? ` <span class="rating">(${p.rating})</span>` : ''}</b><i>${escapeHTML(terms(c))}</i></span>`; };
  function drawCard() {
    const el = $('challenge');
    const waiting = Lichess.invites();
    if (card && !waiting.some((c) => c.id === card.id)) card = null;
    el.hidden = !card;
    if (!card) { el.lastHTML = null; return; }
    UI.put(el, `<header><span>New challenge</span>${waiting.length > 1 ? `<button class="link" data-all>${waiting.length - 1} more</button>` : ''}<button class="icon" data-hide aria-label="Hide">${icon('close')}</button></header><div class="n-row">${from(card)}</div>${answer(card)}`);
  }

  /* ---------- The panel ---------- */
  const myTurn = () => Lichess.games().filter((g) => g.isMyTurn && g.gameId !== Lichess.current());
  function draw() {
    const invites = Lichess.invites();
    const turns = myTurn();
    const fresh = log.filter((x) => !x.seen);
    const n = invites.length + turns.filter((g) => !fresh.some((x) => x.game === g.gameId)).length + fresh.length; // nothing counts twice
    for (const el of document.querySelectorAll('.bell-count')) { el.hidden = !n; el.textContent = n > 9 ? '9+' : n; }
    drawCard();
    if (!box.open) return;
    const sent = Lichess.sent();
    const part = (title, html) => (html ? `<h3>${title}</h3><ul class="notes">${html}</ul>` : '');
    UI.put(box, `<header><h2>Notifications</h2>${log.length ? '<button class="link" data-clear>Clear</button>' : ''}<button class="icon" data-close aria-label="Close">${icon('close')}</button></header><div class="n-body">
      ${part('Challenges', invites.map((c) => `<li class="n-ask"><div class="n-row">${from(c)}</div>${answer(c)}</li>`).join(''))}
      ${part('Your move', turns.map((g) => `<li><button class="n-row" data-game="${escapeHTML(g.gameId)}"><span class="avatar">${UI.face({ name: g.opponent?.username || '?' })}</span><span class="n-text"><b>${escapeHTML(g.opponent?.username || 'Opponent')}</b><i>It's your turn</i></span>${icon('next')}</button></li>`).join(''))}
      ${part('Waiting for an answer', sent.map((c) => `<li><div class="n-row"><span class="avatar">${UI.face({ name: c.destUser?.name || '?' })}</span><span class="n-text"><b>${escapeHTML(c.destUser?.name || 'Anyone')}</b><i>${escapeHTML(terms({ ...c, color: '' }).replace(', random colours', ''))}</i></span><button class="btn small" data-cancel="${escapeHTML(c.id)}">Cancel</button></div></li>`).join(''))}
      ${part(invites.length || turns.length || sent.length ? 'Earlier' : '', log.map((x) => `<li><button class="n-row" data-log="${x.id}" ${x.go || x.link ? '' : 'disabled'}><span class="n-ic">${icon(x.icon)}</span><span class="n-text"><b>${escapeHTML(x.title)}</b><i>${x.text ? escapeHTML(x.text) + ' · ' : ''}${ago(x.at)}</i></span></button></li>`).join(''))}
      ${n || log.length || sent.length ? '' : UI.empty('bell', 'All quiet', Lichess.signedIn() ? 'Challenges and news about your games show up here.' : 'Log in with Lichess to get challenges from other players.', Lichess.signedIn() ? '<a class="btn green" href="#play/friend" data-close>Challenge a friend</a>' : '<button class="btn green" data-login>Log in</button>')}</div>`);
  }
  function show() {
    hide();
    $('toast').hidden = true;
    box.lastHTML = null;
    if (!box.open) box.showModal();
    draw();
    log.forEach((x) => { x.seen = true; });
    keep();
  }
  box.addEventListener('close', draw);

  async function pick(ev) {
    const b = ev.target.closest('[data-yes],[data-no],[data-cancel],[data-game],[data-log],[data-clear],[data-hide],[data-all]');
    if (!b) return;
    const d = b.dataset;
    if ('hide' in d) hide();
    else if ('all' in d) show();
    else if ('clear' in d) { log = []; keep(); draw(); } else if (d.log) visit(log.find((x) => x.id === d.log));
    else if (d.game) { box.close(); Lichess.open(d.game); } else {
      b.disabled = true;
      try {
        if (d.yes) { await Lichess.accept(d.yes); if (box.open) box.close(); } else if (d.no) await Lichess.decline(d.no);
        else await Lichess.cancel(d.cancel);
      } catch (err) { if (box.open) box.close(); toast(err.message); }
      b.disabled = false;
    }
  }
  box.addEventListener('click', pick);
  $('challenge').addEventListener('click', pick);
  document.addEventListener('click', (ev) => { if (ev.target.closest('[data-bell]')) show(); });
  Lichess.onChange(draw);
  Nav.onShow(() => { if (playing()) hide(); draw(); });

  root.Notices = { add, show, draw, log: () => log };
})(self);
