// Starts everything and keeps the frame around the pages up to date.
(function () {
  // Bring saved data from the first version of this game up to date, once.
  if (!store.get('v2')) {
    const ids = Object.fromEntries(ORIGINALS.map((b) => [b.id.slice(2), b.id]));
    const record = {};
    for (const [id, r] of Object.entries(store.get('record') || {})) if (r && typeof r === 'object') record[ids[id] || id] = { crowns: 0, ...r };
    store.set('record', record);
    const list = (store.get('recent') || []).filter((g) => Array.isArray(g.moves) && !g.id).map((g, i) => {
      const bot = g.foe && findBot(ids[g.foe.id] || g.foe.id);
      const foe = g.foe ? { name: g.foe.name, rating: g.foe.rating === 'max' ? null : g.foe.rating, bot: bot ? bot.id : undefined } : { name: 'Black', guest: true };
      const you = g.foe ? { name: 'You', guest: true, you: true } : { name: 'White', guest: true };
      return { id: `old:${g.at}:${i}`, at: g.at, white: g.me === 'b' ? foe : you, black: g.me === 'b' ? you : foe, me: g.me, winner: g.winner, reason: g.reason, moves: g.moves, speed: bot ? 'bot' : 'pass' };
    });
    if (list.length) store.set('recent', list);
    for (const k of ['chosen', 'stockfish', 'token']) store.set(k, null);
    store.set('v2', true);
  }

  function frame() {
    const a = Lichess.account();
    UI.put($('top-who'), Lichess.signedIn() ? `<a class="avatar" href="#profile" aria-label="Your profile">${UI.face(a || { name: '' })}</a>` : '<button class="btn small green" data-login>Log in</button>');
    UI.put($('who'), Lichess.signedIn() ? `<a class="side-link" href="#profile"><span class="avatar">${UI.face(a || { name: '' })}</span><span>${escapeHTML(a ? a.name : 'Profile')}</span></a>`
      : `<a class="side-link" href="#profile">${icon('user')}<span>Profile</span></a><button class="btn green login-btn" data-login>Log in</button>`);
    // One bar for whatever is going on elsewhere: a search, or a game to return to.
    const search = Lichess.seeking();
    const cur = Game.current();
    const foe = cur && Game.live() ? (cur.me === 'w' ? cur.black : cur.white) : null;
    const bar = $('resume');
    bar.href = search ? '#play/online' : '#game';
    if (search) UI.put(bar, `<span class="spin"></span><span>${search.kind === 'challenge' ? `Waiting for ${escapeHTML(search.name)}` : 'Finding an opponent'}</span>`);
    else if (foe) UI.put(bar, `${icon('play')}<span>Return to your game${cur.me ? ` against ${escapeHTML(foe.name)}` : ''}</span>`);
    bar.hidden = search ? Nav.at() === 'play/online' : !foe || Nav.at() === 'game';
  }
  Lichess.onChange(frame);
  Nav.onShow(frame);

  $('open-settings').addEventListener('click', Settings.open);
  document.addEventListener('keydown', (ev) => {
    if (ev.target.matches('input, textarea, select') || document.querySelector('dialog[open]') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const where = Nav.at();
    const page = where === 'game' ? Game : where === 'analysis' ? Analysis : null;
    const key = { ArrowLeft: 'prev', ArrowRight: 'next', ArrowUp: 'first', ArrowDown: 'last', f: 'flip' }[ev.key];
    if (where === 'lesson' && ev.key === 'h') document.querySelector('#panel [data-do=hint]')?.click();
    if (ev.key === 'Escape') { Board.cancel(); Board.clearPremoves(); }
    if (!page || !key || (where === 'analysis' && ['working', 'summary'].includes(Analysis.state().mode))) return;
    ev.preventDefault();
    page.act(key);
  });

  Game.restore();
  (async () => {
    const onGame = location.hash === '#game';
    const said = await Lichess.finishLogin();
    Nav.start();
    frame();
    Notices.draw();
    if (said) toast(said);
    if (Lichess.signedIn()) {
      Lichess.refresh().catch(() => {});
      Lichess.listen();
      // Reloading must not lose a clock game that is still running.
      const b = await Lichess.busy().catch(() => null);
      if (b && !Lichess.current()) {
        if (onGame) Lichess.open(b.id);
        else toast(`Your game against ${b.name} is still running.`, { label: 'Go to game', action: () => Lichess.open(b.id), ms: 15000 });
      }
    }
  })();
})();
