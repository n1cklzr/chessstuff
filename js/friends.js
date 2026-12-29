// The friends screen, challenges and stats.
(function (root) {
  const $ = (id) => document.getElementById(id);
  const esc = escapeHTML;
  let screen = 'menu';
  let data = null;      // last answer from the server
  let drawn = '';       // what is on screen, to skip needless redraws
  let openName = null;  // whose stats are unfolded
  let waiting = null;   // a challenge we sent and expect to start
  let timer = 0;
  let mode = 'signup';

  function note(text) {
    $('friends-note').textContent = text || '';
    $('friends-note').hidden = !text;
  }

  async function attempt(fn) {
    note('');
    try {
      await fn();
    } catch (err) {
      note(err.message);
      if (err.signedOut) signedOut();
    }
  }

  function signedOut() {
    data = null;
    drawn = '';
    waiting = null;
    draw();
  }

  /* ---------- Keeping up to date ---------- */
  async function refresh() {
    clearTimeout(timer);
    if (Net.signedIn() && !Game.inGame() && !document.hidden) {
      try {
        const next = await Net.call('home');
        if (!Net.signedIn()) return;
        data = next;
        if (Game.inGame()) return;
        followChallenge();
        if (!Game.inGame()) draw();
      } catch (err) {
        if (err.signedOut) signedOut();
        else if (!data && screen === 'friends') note(err.message);
      }
    }
    clearTimeout(timer);
    timer = setTimeout(refresh, screen === 'friends' ? 4000 : 10000);
  }

  // Our own challenge either starts, or disappears because it was declined.
  function followChallenge() {
    if (!waiting) return;
    const g = data.games.find((x) => x.id === waiting.id);
    if (g && g.status === 'offered') return;
    const { name } = waiting;
    waiting = null;
    if (g) Game.startOnline(g);
    else note(`${name} turned down the challenge.`);
  }

  /* ---------- Drawing ---------- */
  function stats(p, isMe) {
    const total = p.wins + p.losses + p.draws;
    const beaten = [...CHARACTERS, ...CREATORS, STOCKFISH].filter((b) => Number(p.bots?.[b.id]?.w) > 0);
    const row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<dl class="stats">${row('Rating', p.rating)}${row('Won', p.wins)}${row('Lost', p.losses)}${row('Drawn', p.draws)}
      ${row('Win rate', total ? Math.round((p.wins / total) * 100) + '%' : 'No games yet')}
      ${isMe ? '' : row('You against them', `${p.won} won, ${p.lost} lost, ${p.drawn} drawn`)}
      ${row('Bots beaten', beaten.length || 'None yet')}</dl>
      ${beaten.length ? `<div class="trophies">${beaten.map((b) => `<span class="avatar" title="${b.name}">${portrait(b)}</span>`).join('')}</div>` : ''}`;
  }

  const person = (name, detail, buttons, online) => `<li class="person"><span class="avatar${online ? ' online' : ''}">${portrait({ name })}</span>
    <span class="who"><strong>${esc(name)}</strong><small>${detail}</small></span><span class="do">${buttons}</span></li>`;
  const button = (act, value, text, cls = '') => `<button class="btn small ${cls}" data-act="${act}" data-value="${esc(value)}">${text}</button>`;

  function lastSeen(p) {
    if (p.online) return 'online';
    const min = (Date.now() - new Date(p.seen)) / 60000;
    if (min < 60) return 'seen just now';
    if (min < 1440) return `seen ${Math.floor(min / 60)}h ago`;
    return `seen ${Math.floor(min / 1440)}d ago`;
  }

  function draw() {
    const inbox = data ? data.games.filter((g) => g.status === 'offered' && !g.mine) : [];
    const count = inbox.length + (data ? data.requests.length : 0);
    $('friends-count').textContent = count;
    $('friends-count').hidden = !count;

    // A challenge can arrive on any screen outside a game.
    const top = screen === 'friends' ? null : inbox[0];
    $('invite').hidden = !top;
    if (top) {
      $('invite-text').textContent = `${top.foe.name} challenges you`;
      $('invite-yes').dataset.value = $('invite-no').dataset.value = top.id;
    }

    $('signin').hidden = Net.signedIn();
    $('account').hidden = !Net.signedIn() || !data;
    if (!data) return;

    const { me, friends, requests, sent, games } = data;
    const parts = [];
    const section = (title, items) => { if (items.length) parts.push(`<h3>${title}</h3><ul>${items.join('')}</ul>`); };
    section('Challenges', games.filter((g) => g.status === 'offered').map((g) => (g.mine
      ? person(g.foe.name, 'waiting for an answer', button('decline', g.id, 'Cancel'), g.foe.online)
      : person(g.foe.name, `${g.foe.rating}, wants to play`, button('accept', g.id, 'Play', 'primary') + button('decline', g.id, 'No'), g.foe.online))));
    section('Your games', games.filter((g) => g.status !== 'offered').map((g) => {
      const mine = (g.moves.length % 2 === 0) === (g.you === 'w');
      return person(g.foe.name, g.status === 'claimed' ? 'finished' : mine ? 'your move' : 'their move',
        button('open', g.id, g.status === 'claimed' ? 'See result' : 'Resume', mine ? 'primary' : ''), g.foe.online);
    }));
    section('Friend requests', requests.map((n) => person(n, 'wants to be friends', button('yes', n, 'Accept', 'primary') + button('no', n, 'No'))));
    const order = [...friends].sort((a, b) => b.online - a.online || a.name.localeCompare(b.name));
    section('Friends', order.map((f) => {
      const busy = games.some((g) => g.foe.name === f.name && g.status !== 'claimed');
      const open = openName === f.name;
      return person(f.name, `${f.rating}, ${lastSeen(f)}`, button('stats', f.name, open ? 'Hide' : 'Stats') + (busy ? '' : button('challenge', f.name, 'Challenge', 'primary')), f.online)
        + (open ? `<li class="unfold">${stats(f)}${button('remove', f.name, 'Remove friend', 'resign')}</li>` : '');
    }));
    section('Waiting for them to accept', sent.map((n) => person(n, 'request sent', '')));
    if (!friends.length && !requests.length && !sent.length) parts.push('<p class="empty">No friends here yet. Ask a friend for their name, or give them yours.</p>');

    const html = `<div class="mine">${person(me.name, `${me.rating} rating`, button('stats', '', openName === '' ? 'Hide' : 'My stats') + button('logout', '', 'Sign out'))
      .replace(/^<li/, '<div').replace(/li>$/, 'div>')}${openName === '' ? stats(me, true) : ''}</div>`;
    if (html + parts.join('') === drawn) return;
    drawn = html + parts.join('');
    $('friends-me').innerHTML = html;
    $('friends-list').innerHTML = parts.join('');
  }

  /* ---------- Actions ---------- */
  function challenge(name) {
    return attempt(async () => {
      waiting = { id: await Net.call('challenge', { p_name: name }), name };
      await refresh();
    });
  }

  async function accept(id) {
    await Net.call('challenge_answer', { p_game: id, p_accept: true });
    Game.startOnline(await Net.call('game_get', { p_game: id }));
  }

  const ACTIONS = {
    accept,
    open: async (id) => Game.startOnline(await Net.call('game_get', { p_game: id })),
    decline: async (id) => {
      if (waiting && waiting.id === id) waiting = null;
      await Net.call('challenge_answer', { p_game: id, p_accept: false });
    },
    yes: (name) => Net.call('friend_answer', { p_name: name, p_accept: true }),
    no: (name) => Net.call('friend_answer', { p_name: name, p_accept: false }),
    stats: (name) => { openName = openName === name ? null : name; },
    remove: (name) => { openName = null; return Net.call('friend_remove', { p_name: name }); },
    logout: async () => {
      await Net.call('logout').catch(() => {});
      Net.setToken(null);
      signedOut();
    },
  };
  $('screen-friends').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b) return;
    const { act, value } = b.dataset;
    if (act === 'remove' && b.textContent !== 'Sure?') { b.textContent = 'Sure?'; return; }
    if (act === 'challenge') { b.disabled = true; challenge(value); return; }
    attempt(async () => {
      await ACTIONS[act](value);
      if (Game.inGame()) return;
      draw();
      if (act !== 'stats') await refresh();
    });
  });
  $('invite-yes').addEventListener('click', (ev) => attempt(() => accept(ev.target.dataset.value)));
  $('invite-no').addEventListener('click', (ev) => attempt(async () => { await ACTIONS.decline(ev.target.dataset.value); await refresh(); }));

  $('add-friend').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = $('add-name').value.trim();
    if (!name) return;
    attempt(async () => {
      const answer = await Net.call('friend_add', { p_name: name });
      $('add-name').value = '';
      await refresh();
      note(answer === 'friends' ? `You and ${name} are friends now.` : `Request sent to ${name}.`);
    });
  });

  function drawMode() {
    const up = mode === 'signup';
    $('sign-title').textContent = up ? 'Pick a name to play friends' : 'Welcome back';
    $('sign-go').textContent = up ? 'Create account' : 'Sign in';
    $('sign-swap').textContent = up ? 'I already have an account' : 'I need an account';
    $('sign-hint').hidden = !up;
    $('sign-pass').autocomplete = up ? 'new-password' : 'current-password';
  }
  $('sign-swap').addEventListener('click', () => { mode = mode === 'signup' ? 'login' : 'signup'; note(''); drawMode(); });
  $('signin').addEventListener('submit', (ev) => {
    ev.preventDefault();
    $('sign-go').disabled = true;
    attempt(async () => {
      const r = await Net.call(mode, { p_name: $('sign-name').value.trim(), p_pass: $('sign-pass').value });
      if (r.error) throw new Error(r.error);
      Net.setToken(r.token);
      $('sign-pass').value = '';
      await refresh();
      // Keep the better of what this device and the account remember.
      const both = Game.bots();
      for (const [id, theirs] of Object.entries(data?.me.bots || {})) {
        const mine = (both[id] = both[id] || { w: 0, l: 0, d: 0 });
        for (const k of 'wld') mine[k] = Math.max(mine[k], Number(theirs[k]) || 0);
      }
      Game.keepBots();
      saveBots(both);
    }).finally(() => { $('sign-go').disabled = false; });
  });

  function saveBots(record) {
    if (Net.signedIn()) Net.call('bots_save', { p_bots: record }).catch(() => {});
  }

  root.Friends = {
    challenge,
    saveBots,
    start() { drawMode(); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); },
    shown(name) {
      if (name !== screen) note('');
      screen = name;
      if (name === 'game') { $('invite').hidden = true; clearTimeout(timer); return; }
      draw();
      refresh();
    },
  };
})(self);
