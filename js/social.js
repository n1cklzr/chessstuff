// Home, friends and profiles.
(function (root) {
  const at = (name) => Nav.at() === name;
  const SPEEDS = [['bullet', 'Bullet', 'bullet'], ['blitz', 'Blitz', 'bolt'], ['rapid', 'Rapid', 'clock'], ['classical', 'Classical', 'sun'], ['correspondence', 'Daily', 'calendar'], ['puzzle', 'Puzzles', 'puzzle']];

  /* ---------- Home ---------- */
  Nav.add('home', {
    layout: 'page', title: '',
    enter(el) {
      const you = UI.me();
      const list = UI.recent().slice(0, 8);
      const bot = findBot((store.get('play') || {}).bot) || findBot('martin');
      const last = list[0];
      const tile = (href, art, title, text) => `<a class="tile" href="#${href}">${art}<span><b>${title}</b><i>${text}</i></span></a>`;
      el.innerHTML = `<header class="hello"><span class="avatar">${UI.face(you)}</span><h1>${you.guest ? 'Play chess' : escapeHTML(you.name)}</h1>${you.guest ? '<button class="btn" data-login>Log in with Lichess</button>' : ''}<button class="icon phone-only" data-settings aria-label="Settings">${icon('settings')}</button></header>
        <div class="home-grid"><div class="tiles">${tile('play/online', icon3('bolt'), 'Play Online', 'Real people on Lichess')}${tile('play/bots', `<span class="avatar">${portrait(bot)}</span>`, 'Play Bots', `${BOT_GROUPS.reduce((n, g) => n + g.bots.length, 0)} opponents`)}${tile('play/coach', icon3('coach'), 'Play Coach', 'Tips on every move')}${tile('play/friend', icon3('handshake'), 'Play a Friend', 'By name or by link')}</div>
        <a class="card" href="#puzzles/daily" id="h-daily"><h2>${icon3('puzzle')}Daily Puzzle</h2>${UI.mini()}</a>
        <a class="card" href="#review" id="h-review"><h2>${icon3('review')}${last ? 'Review Last Game' : 'Game Review'}</h2>${UI.mini(last ? UI.finalFEN(last.moves, last.fen) : undefined, { flip: last && last.me === 'b' })}</a></div>
        <section class="block"><h2 class="line">Completed Games${list.length ? '<a class="see-all" href="#review">See all</a>' : ''}</h2>${list.length ? `<div id="h-games">${UI.gameRows(list)}</div>` : UI.empty('board', 'No games yet', 'Your finished games show up here, ready to review.', '<a class="btn green" href="#play/bots">Play a bot</a>')}</section>
        <footer class="fine">Chess Fun is a fan project. It is not affiliated with Chess.com or Lichess. Online play, puzzles and TV by <a href="https://lichess.org" target="_blank" rel="noopener">lichess.org</a>. <button class="link" data-about>Credits</button></footer>`;
      if (list.length) UI.bindRows($('h-games'), list);
      if (last) $('h-review').onclick = (ev) => { ev.preventDefault(); Analysis.open(last, { review: true }); };
      el.onclick = (ev) => { if (ev.target.closest('[data-about]')) credits(); if (ev.target.closest('[data-settings]')) Settings.open(); };
      const cached = store.get('daily');
      const showDaily = (d) => { if (at('home') && $('h-daily')) $('h-daily').querySelector('.mini').outerHTML = UI.mini(d.fen, { flip: d.black, last: d.last }); };
      if (cached && cached.day === Puzzles.today()) showDaily(cached);
      else Lichess.dailyPuzzle().then((raw) => {
        const q = Puzzles.build(raw);
        q.g.play(q.g.find(q.lead));
        const d = { day: Puzzles.today(), fen: q.g.fen(), black: q.g.turn === 'b', last: q.lead };
        store.set('daily', d);
        showDaily(d);
      }).catch(() => {});
    },
  });
  function credits() {
    UI.modal(`<h2>Credits</h2><p>Chess Fun is a fan project. It is not affiliated with Chess.com or Lichess. Bot names and ratings follow chess.com's bots. Portraits, pieces and sounds are our own.</p>
      <ul><li><a href="https://stockfishchess.org" target="_blank" rel="noopener">Stockfish</a> chess engine (<a href="vendor/stockfish/Copying.txt" target="_blank">GPL 3</a>)</li><li><a href="https://pictogrammers.com/library/mdi/" target="_blank" rel="noopener">Material Design Icons</a> (<a href="vendor/icons/LICENSE" target="_blank">Apache 2.0</a>)</li><li>Montserrat font (<a href="vendor/fonts/LICENSE" target="_blank">OFL</a>)</li><li>country-flag-icons (<a href="vendor/flags/LICENSE" target="_blank">MIT</a>)</li><li>Puzzles, TV, opening names and online play from <a href="https://lichess.org" target="_blank" rel="noopener">Lichess</a></li></ul>`);
  }

  /* ---------- Friends ---------- */
  let friends = null;
  const again = '<button class="btn green" data-login>Log in again</button>';
  function friendRow(f) {
    const best = ['blitz', 'rapid', 'bullet'].map((s) => f.perfs[s]).find((x) => x && x.games);
    const state = f.playing ? 'Playing now' : f.online ? 'Online' : f.seen ? `Seen ${ago(f.seen)}` : 'Offline';
    return `<li><a href="#profile/${encodeURIComponent(f.name)}"><span class="avatar ${f.online ? 'online' : ''}">${UI.face({ name: f.name })}</span><span><span>${UI.nameOf(f)}${best ? ` <span class="rating">(${best.rating})</span>` : ''}</span><i>${state}</i></span></a><button class="btn small green" data-challenge="${escapeHTML(f.name)}">Challenge</button></li>`;
  }
  function drawFriends() {
    const box = $('f-list');
    if (!box) return;
    box.innerHTML = !friends ? UI.spinner('Loading friends') : friends.length ? `<ul class="people">${[...friends].sort((a, b) => !!b.online - !!a.online || (b.seen || 0) - (a.seen || 0)).map(friendRow).join('')}</ul>` : UI.empty('friends', 'No friends yet', 'Search for a Lichess player above and add them.');
  }
  async function loadFriends() {
    const on = async () => {
      const list = await Lichess.status(friends.map((f) => f.id));
      for (const s of list) { const f = friends.find((x) => x.id === s.id); if (f) { f.online = !!s.online; f.playing = !!s.playing; } }
      drawFriends();
    };
    try {
      friends = await Lichess.following();
      drawFriends();
      await on();
    } catch (err) {
      if ($('f-list')) $('f-list').innerHTML = UI.empty('friends', 'Could not load friends', escapeHTML(err.message), err.scope ? again : '');
    }
  }
  const challenge = (name) => { store.set('challenge', name); Nav.go('play/friend'); };
  Nav.add('friends', {
    layout: 'page', tab: 'friends', title: 'Friends',
    enter(el) {
      const ready = Lichess.signedIn();
      el.innerHTML = `<h1>${icon3('friends')}Friends</h1>${!ready ? `<section class="block">${Play.loginBox('Your friends are the players you follow on Lichess. Log in to see who is online and challenge them.')}</section>` : `
        <section class="block"><form class="line" id="f-find"><label class="search">${icon('search')}<input name="who" placeholder="Find a Lichess player" aria-label="Find a Lichess player" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="30"></label><button class="btn green">Search</button></form>
        <button class="btn wide" data-link>${icon('link')}Invite with a link</button></section><section class="block"><h2>My friends</h2><div id="f-list"></div></section>`}`;
      if (!ready) return;
      if (Lichess.can('follow:read')) { drawFriends(); loadFriends(); } else $('f-list').innerHTML = UI.empty('friends', 'One more permission', 'Log in again so this page can show the players you follow.', again);
      el.onsubmit = (ev) => { ev.preventDefault(); const who = ev.target.elements.who.value.trim(); if (who) Nav.go(`profile/${who}`); };
      el.onclick = (ev) => {
        const b = ev.target.closest('[data-challenge]');
        if (b) challenge(b.dataset.challenge);
        else if (ev.target.closest('[data-link]')) Nav.go('play/friend');
      };
    },
  });

  /* ---------- Profiles ---------- */
  // chess.com's public archive: the newest month, one request at a time.
  async function chessComGames(name) {
    const get = async (url) => { const r = await fetch(url); if (r.status === 404) throw new Error('Chess.com has no player with that name.'); if (!r.ok) throw new Error('Chess.com did not answer. Try again later.'); return r.json(); };
    const { archives } = await get(`https://api.chess.com/pub/player/${encodeURIComponent(name.toLowerCase())}/games/archives`);
    const out = [];
    for (const url of archives.slice(-3).reverse()) {
      if (!url.startsWith('https://api.chess.com/')) break;
      for (const g of (await get(url)).games.reverse()) {
        if (g.rules !== 'chess' || !g.pgn || out.length >= 60) continue;
        try {
          const p = PGN.read(g.pgn);
          const who = (x) => ({ name: x.username, rating: x.rating });
          out.push({ id: 'chesscom:' + (g.uuid || g.url), at: g.end_time * 1000, white: who(g.white), black: who(g.black), me: g.white.username.toLowerCase() === name.toLowerCase() ? 'w' : 'b', winner: p.winner, moves: p.moves, fen: p.fen, clocks: p.clocks, speed: { daily: 'correspondence' }[g.time_class] || g.time_class, url: g.url });
        } catch { /* skip a game we cannot read */ }
      }
      if (out.length >= 30) break;
    }
    return out;
  }
  async function loadGames(box, job) {
    box.innerHTML = UI.spinner('Loading games');
    try {
      const list = await job();
      if (!box.isConnected) return;
      box.innerHTML = list.length ? UI.gameRows(list) : '<p class="soft">No games to show.</p>';
      UI.bindRows(box, list);
    } catch (err) { box.innerHTML = `<p class="soft">${escapeHTML(err instanceof TypeError ? 'Could not connect. Check your connection.' : err.message)}</p>`; }
  }
  function localStats() {
    const rec = Object.values(store.get('record') || {});
    const sum = (k) => rec.reduce((n, r) => n + (r[k] || 0), 0);
    const p = Puzzles.me();
    return `<div class="stat-row">${[[sum('w'), 'Bot wins'], [sum('l'), 'Losses'], [sum('d'), 'Draws'], [sum('crowns'), 'Crowns'], [p.rating, 'Puzzle rating'], [Math.max(0, ...Object.values(p.rush)), 'Best rush']].map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join('')}</div>`;
  }
  root.Social = { chessComGames };
  Nav.add('profile', {
    layout: 'page', title: 'Profile',
    async enter(el, arg) {
      const mine = Lichess.account();
      const own = !arg || (mine && arg.toLowerCase() === mine.id);
      const name = arg || (mine && mine.name);
      const com = store.get('chesscom') || '';
      el.innerHTML = `<div id="p-top">${name ? UI.spinner('Loading profile') : `<section class="block">${Play.loginBox('Log in to see your Lichess ratings and games.')}</section>`}</div>
        ${own ? `<section class="block"><h2>On this device</h2>${localStats()}</section>` : ''}
        ${name ? '<section class="block"><h2>Lichess games</h2><div id="p-games"></div></section>' : ''}
        ${own ? `<section class="block"><h2>Chess.com games</h2><form class="line" id="p-com"><label class="search">${icon('search')}<input name="com" value="${escapeHTML(com)}" placeholder="Chess.com username" aria-label="Chess.com username" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="40"></label><button class="btn green">Load</button></form><div id="p-com-games"><p class="soft">Load your recent chess.com games to review them here. Games there cannot be played from this site.</p></div></section>
        <section class="block"><h2>Games played here</h2><div id="p-local"></div></section>` : ''}`;
      if (own) {
        const list = UI.recent();
        $('p-local').innerHTML = list.length ? UI.gameRows(list) : '<p class="soft">No games yet.</p>';
        UI.bindRows($('p-local'), list);
      }
      el.onsubmit = (ev) => {
        ev.preventDefault();
        const who = ev.target.elements.com.value.trim();
        if (!who) return;
        store.set('chesscom', who);
        loadGames($('p-com-games'), () => chessComGames(who));
      };
      if (!name) return;
      loadGames($('p-games'), () => Lichess.gamesOf(name));
      try {
        const u = own && mine ? (await Lichess.refresh().catch(() => mine)) || mine : await Lichess.user(name);
        if (!$('p-top')) return;
        const c = u.count || {};
        $('p-top').innerHTML = `<header class="hello"><span class="avatar big">${UI.face({ name: u.name })}</span><div><h1>${UI.nameOf(u)}</h1><p class="soft">${u.since ? `Joined ${new Date(u.since).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}` : 'Lichess player'}${u.seen && !own ? `, seen ${ago(u.seen)}` : ''}${c.all ? `. ${c.all} games: ${c.win} won, ${c.loss} lost, ${c.draw} drawn` : ''}</p></div>
          <div class="hello-btns">${own ? '<button class="btn" data-logout>Log out</button>' : `<button class="btn green" data-challenge>Challenge</button><button class="btn" data-follow>Add friend</button>`}<a class="btn" href="${Lichess.HOST}/@/${encodeURIComponent(u.name)}" target="_blank" rel="noopener">On Lichess</a></div></header>
          <div class="ratings">${SPEEDS.filter(([k]) => u.perfs[k] && u.perfs[k].games).map(([k, t, ic]) => `<div>${icon(ic, 'c-' + ic)}<span>${t}</span><b>${u.perfs[k].rating}${u.perfs[k].prov ? '?' : ''}</b><i>${u.perfs[k].games} played</i></div>`).join('')}</div>`;
        const known = friends && friends.some((f) => f.id === u.id);
        const btn = el.querySelector('[data-follow]');
        if (known && btn) { btn.textContent = 'Remove friend'; btn.dataset.follow = 'on'; }
        el.onclick = async (ev) => {
          if (ev.target.closest('[data-logout]')) { await Lichess.logout(); Nav.again(); }
          else if (ev.target.closest('[data-challenge]')) challenge(u.name);
          else if (ev.target.closest('[data-follow]')) {
            const b = ev.target.closest('[data-follow]');
            if (!Lichess.signedIn() || !Lichess.can('follow:write')) { toast('Log in with Lichess to add friends.', { label: 'Log in', action: () => Lichess.login() }); return; }
            const add = b.dataset.follow !== 'on';
            b.disabled = true;
            try { await Lichess.follow(u.name, add); friends = null; b.dataset.follow = add ? 'on' : ''; b.textContent = add ? 'Remove friend' : 'Add friend'; } catch (err) { toast(err.message, err.scope ? { label: 'Log in', action: () => Lichess.login() } : {}); }
            b.disabled = false;
          }
        };
      } catch (err) { if ($('p-top')) $('p-top').innerHTML = `<section class="block">${UI.empty('user', 'Player not found', escapeHTML(err.message))}</section>`; }
    },
  });
})(self);
