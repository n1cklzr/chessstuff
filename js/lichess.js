// Real games on Lichess through its official Board API, which is made for
// boards like this one: https://lichess.org/api#tag/Board
//
// Lichess forbids engine help, so analysis and Stockfish are locked while a
// game is running (see busy()).
(function (root) {
  const HOST = 'https://lichess.org';
  const CLIENT = 'chess-fun';
  const $ = (id) => document.getElementById(id);
  const esc = escapeHTML;
  const home = () => location.origin + location.pathname;

  const saved = (k, v) => {
    try {
      if (v === undefined) return localStorage.getItem('chess.' + k);
      if (v === null) localStorage.removeItem('chess.' + k);
      else localStorage.setItem('chess.' + k, v);
    } catch { /* not saved */ }
    return v;
  };

  let token = saved('lichess');
  let account = null;
  let screen = 'menu';
  let events = null;          // the open event stream
  let seeking = null;         // { stop, text } while looking for a game
  const games = new Map();    // running games by id
  const ended = new Set();    // games we saw finish: Lichess can list them a little longer
  const invites = new Map();  // challenges sent to us
  const TIMES = [[5, 3], [10, 0], [10, 5], [15, 10], [30, 0]];
  let time = 1;

  /* ---------- Requests ---------- */
  async function ask(path, { method = 'GET', form, signal } = {}) {
    let res;
    try {
      res = await fetch(HOST + path, {
        method,
        signal,
        headers: token ? { Authorization: 'Bearer ' + token } : {},
        body: form ? new URLSearchParams(form) : undefined,
      });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      throw Object.assign(new Error('Could not reach Lichess. Check your connection.'), { offline: true });
    }
    if (res.ok) return res;
    if (res.status === 401) {
      forget();
      throw new Error('Lichess signed you out. Connect again to keep playing.');
    }
    if (res.status === 429) throw Object.assign(new Error('Lichess asked us to slow down. Try again in a minute.'), { slow: true });
    let why = '';
    try {
      const { error } = await res.json();
      why = typeof error === 'string' ? error : '';
    } catch { /* no details */ }
    throw new Error(why || 'Lichess did not accept that.');
  }

  // Lichess streams one JSON object per line, with blank lines to stay alive.
  async function read(res, onLine) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return;
      const lines = (rest + decoder.decode(value, { stream: true })).split('\n');
      rest = lines.pop();
      for (const l of lines) if (l.trim()) onLine(JSON.parse(l));
    }
  }

  /* ---------- Connecting: OAuth with PKCE, no password ever seen here ---------- */
  const base64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const random = () => base64(crypto.getRandomValues(new Uint8Array(48)));

  async function connect() {
    const verifier = random();
    const state = random();
    sessionStorage.setItem('lichess.login', JSON.stringify({ verifier, state }));
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    location.href = `${HOST}/oauth?${new URLSearchParams({
      response_type: 'code', client_id: CLIENT, redirect_uri: home(), scope: 'board:play',
      code_challenge_method: 'S256', code_challenge: base64(hash), state,
    })}`;
  }

  // Back from Lichess with a one-time code. Returns true if this was a login.
  async function finishLogin() {
    const q = new URLSearchParams(location.search);
    if (!q.has('state') || !(q.has('code') || q.has('error'))) return false;
    history.replaceState(null, '', home());
    let login = null;
    try {
      login = JSON.parse(sessionStorage.getItem('lichess.login'));
      sessionStorage.removeItem('lichess.login');
    } catch { /* handled below */ }
    Game.go('lichess');
    if (!login || login.state !== q.get('state') || q.has('error')) {
      note(q.get('error') === 'access_denied' ? 'Lichess was not connected.' : 'That sign-in did not finish. Please try again.');
      return true;
    }
    try {
      const res = await ask('/api/token', { method: 'POST', form: {
        grant_type: 'authorization_code', code: q.get('code'), code_verifier: login.verifier, redirect_uri: home(), client_id: CLIENT } });
      token = saved('lichess', (await res.json()).access_token);
      await enter();
    } catch (err) {
      note(err.message);
    }
    return true;
  }

  function forget() {
    token = saved('lichess', null);
    account = null;
    games.clear();
    invites.clear();
    if (seeking) seeking.stop();
    if (events) events.abort();
    events = null;
    draw();
  }

  async function disconnect() {
    await ask('/api/token', { method: 'DELETE' }).catch(() => {});
    if (token) forget();
  }

  /* ---------- Events: games starting and ending, challenges ---------- */
  async function listen() {
    if (events || !token) return;
    const mine = (events = new AbortController());
    let wait = 3000;
    try {
      const res = await ask('/api/stream/event', { signal: mine.signal });
      await read(res, (ev) => { if (mine === events) heard(ev); });
    } catch (err) {
      if (err.slow) wait = 61000;
    }
    if (mine !== events) return;
    events = null;
    if (token && wanted()) setTimeout(listen, wait);
  }
  const wanted = () => screen === 'lichess' || !!seeking || !!table;

  function heard(ev) {
    if (ev.type === 'gameStart') {
      const g = ev.game;
      games.set(g.gameId, g);
      if (seeking || (sent && sent === g.gameId)) {
        if (seeking) seeking.stop(true);
        sent = null;
        openGame(g.gameId);
      }
    } else if (ev.type === 'gameFinish') {
      ended.add(ev.game.gameId);
      games.delete(ev.game.gameId);
    }
    else if (ev.type === 'challenge') {
      const c = ev.challenge;
      const toMe = c.direction ? c.direction === 'in' : account && c.challenger && c.challenger.id !== account.id;
      if (toMe && c.variant.key === 'standard') invites.set(c.id, c);
    } else if (ev.type === 'challengeCanceled') invites.delete(ev.challenge.id);
    else if (ev.type === 'challengeDeclined') {
      invites.delete(ev.challenge.id);
      if (seeking) { seeking.stop(); note('They turned down the challenge.'); }
    }
    draw();
  }

  /* ---------- Finding a game ---------- */
  let sent = null;
  // Lichess keeps a seek or challenge open only while the request stays open.
  async function look(text, path, form) {
    if (seeking) return;
    note('');
    const ctrl = new AbortController();
    let done = false;
    seeking = { text, stop(found) { done = done || found || true; seeking = null; ctrl.abort(); draw(); } };
    const mine = seeking;
    draw();
    try {
      await listen0();
      const res = await ask(path, { method: 'POST', form, signal: ctrl.signal });
      let answer = null;
      await read(res, (l) => { if (l.done) answer = l.done; });
      // The stream closes when someone joins; the event stream then starts it.
      await new Promise((r) => setTimeout(r, 4000));
      if (seeking === mine) {
        mine.stop();
        note(answer === 'declined' ? 'They turned down the challenge.' : 'Nobody joined this time. Try again.');
      }
    } catch (err) {
      if (seeking === mine) mine.stop();
      if (err.name !== 'AbortError') note(err.message);
    }
  }
  // Open the event stream first, so an instant match is not missed.
  async function listen0() {
    listen();
    await new Promise((r) => setTimeout(r, 400));
  }

  const clock = () => TIMES[time];
  const rated = () => $('li-rated').checked;
  function seek() {
    const [m, inc] = clock();
    look(`Looking for a ${m}+${inc} opponent`, '/api/board/seek', { time: m, increment: inc, rated: rated() });
  }
  function challenge(name) {
    const [m, inc] = clock();
    look(`Waiting for ${name} to answer`, `/api/challenge/${encodeURIComponent(name)}`,
      { 'clock.limit': m * 60, 'clock.increment': inc, rated: rated(), keepAliveStream: true });
  }
  async function computer(level) {
    const [m, inc] = clock();
    await listen0();
    const g = await (await ask('/api/challenge/ai', { method: 'POST', form: { level, 'clock.limit': m * 60, 'clock.increment': inc, color: 'random' } })).json();
    openGame(g.id);
  }

  /* ---------- Playing ---------- */
  let table = null; // { id, ctrl, over, pending } for the game on screen

  const REASON = {
    mate: 'checkmate', resign: 'resignation', stalemate: 'stalemate', timeout: 'leaving the game', outoftime: 'running out of time',
    draw: 'agreement or rule', cheat: 'a fair play decision', insufficientMaterialClaim: 'insufficient material',
  };

  async function openGame(id) {
    if (table && table.id === id) return;
    if (table) table.ctrl.abort();
    const t = (table = { id, ctrl: new AbortController(), over: false, started: false, tries: 0 });
    while (t === table && !t.over) {
      try {
        const res = await ask(`/api/board/game/stream/${id}`, { signal: t.ctrl.signal });
        await read(res, (l) => { if (t === table) follow(t, l); });
      } catch (err) {
        if (err.name === 'AbortError' || t !== table) return;
        if (!t.started) {
          table = null;
          note(err.message);
          return;
        }
        if (err.slow) await new Promise((r) => setTimeout(r, 60000));
      }
      if (t !== table || t.over) return;
      Game.remote(t, { failed: true });
      await new Promise((r) => setTimeout(r, 1000 * Math.min(8, 2 ** t.tries++)));
    }
  }

  // Castling can arrive as king-takes-rook; our rules use the king's square.
  const CASTLES = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' };
  function plain(list) {
    const g = new Chess();
    return list.split(' ').filter(Boolean).map((u) => {
      const king = CASTLES[u] && (g.board[Chess.parse(u.slice(0, 2))] || '').toLowerCase() === 'k';
      const uci = king ? CASTLES[u] : u;
      const m = g.find(uci);
      if (m) g.play(m);
      return uci;
    });
  }

  function follow(t, l) {
    if (l.type === 'gameFull') {
      const mine = account && l.white.id === account.id ? 'w' : 'b';
      const them = mine === 'w' ? l.black : l.white;
      t.color = mine;
      t.tries = 0;
      const foe = { id: 'lichess:' + l.id, name: them.aiLevel ? `Computer ${them.aiLevel}` : them.name || 'Anonymous', rating: them.rating || '' };
      if (!t.started) {
        t.started = true;
        Game.startRemote(foe, mine, plain(l.state.moves), t);
      }
      state(t, l.state);
    } else if (l.type === 'gameState') state(t, l);
    else if (l.type === 'opponentGone') {
      t.gone = l.gone ? Date.now() + (l.claimWinInSeconds || 0) * 1000 : 0;
      Game.remote(t, { gone: t.gone });
    }
  }

  function state(t, s) {
    const moves = plain(s.moves);
    const over = !['created', 'started'].includes(s.status);
    const offer = s.wdraw ? 'w' : s.bdraw ? 'b' : null;
    t.over = over;
    if (over) {
      ended.add(t.id);
      games.delete(t.id);
    }
    Game.remote(t, {
      moves,
      failed: false,
      draw: offer ? (offer === t.color ? 'you' : 'them') : null,
      clock: { w: s.wtime, b: s.btime, running: !over && moves.length > 1 ? (moves.length % 2 ? 'b' : 'w') : null },
      result: !over ? null : ['aborted', 'noStart'].includes(s.status) ? { winner: null, void: true, reason: 'an abort' }
        : { winner: s.winner ? s.winner[0] : null, reason: REASON[s.status] || 'Lichess' },
    });
  }

  // What the board calls on: our moves and buttons.
  const act = (t, path) => ask(`/api/board/game/${t.id}/${path}`, { method: 'POST' });
  const remote = {
    move: (t, uci) => act(t, `move/${uci}`),
    resign: (t, plies) => act(t, plies < 2 ? 'abort' : 'resign'),
    draw: (t, claim) => act(t, claim ? 'claim-draw' : 'draw/yes'),
    claimWin: (t) => act(t, 'claim-victory'),
    leave(t) {
      t.ctrl.abort();
      if (table === t) table = null;
    },
  };

  /* ---------- Fair play ---------- */
  // The Lichess game still running, as { id, name }, or null. If Lichess cannot
  // be asked, go by the games we know of.
  async function busy(realTimeOnly) {
    if (!token) return null;
    let list;
    try {
      list = (await (await ask('/api/account/playing?nb=50')).json()).nowPlaying;
    } catch {
      list = [...games.values()];
      if (table && !table.over) list.push({ gameId: table.id });
    }
    const g = list.find((x) => !ended.has(x.gameId) && !(realTimeOnly && x.speed === 'correspondence'));
    return g ? { id: g.gameId, name: g.opponent?.username || 'your opponent' } : null;
  }

  /* ---------- Screen ---------- */
  function note(text) {
    $('li-note').textContent = text || '';
    $('li-note').hidden = !text;
  }

  async function enter() {
    draw();
    if (!token) return;
    listen();
    try {
      account = await (await ask('/api/account')).json();
    } catch (err) {
      note(err.message);
    }
    draw();
  }

  function draw() {
    $('li-out').hidden = !!token;
    $('li-in').hidden = !token || !account;
    const n = invites.size;
    $('li-count').textContent = n;
    $('li-count').hidden = !n;
    if (!token || !account) return;
    const perf = (k) => { const p = account.perfs && account.perfs[k]; return p ? `${p.rating}${p.prov ? '?' : ''}` : 'none'; };
    $('li-me').innerHTML = `<div class="person"><span class="avatar">${portrait({ name: account.username })}</span><span class="who"><strong>${esc(account.username)}</strong>
      <small>Rapid ${perf('rapid')}, blitz ${perf('blitz')}, classical ${perf('classical')}</small></span><span class="do"><button class="btn small" data-li="disconnect">Disconnect</button></span></div>`;
    $('li-form').hidden = !!seeking;
    $('li-seeking').hidden = !seeking;
    if (seeking) $('li-seeking-text').textContent = seeking.text;
    const blitz = time === 0;
    $('li-seek').disabled = blitz;
    $('li-blitz').hidden = !blitz;

    const rows = [];
    const row = (name, detail, buttons) => `<li class="person"><span class="avatar">${portrait({ name })}</span><span class="who"><strong>${esc(name)}</strong><small>${esc(detail)}</small></span><span class="do">${buttons}</span></li>`;
    for (const c of invites.values()) {
      const who = c.challenger ? c.challenger.name : 'Anonymous';
      rows.push(row(who, `${c.challenger?.rating || ''} challenges you, ${c.timeControl.show || 'no clock'}, ${c.rated ? 'rated' : 'casual'}`,
        `<button class="btn small primary" data-li="accept" data-value="${esc(c.id)}">Play</button><button class="btn small" data-li="decline" data-value="${esc(c.id)}">No</button>`));
    }
    for (const g of games.values()) {
      if (g.compat && !g.compat.board) continue;
      rows.push(row(g.opponent?.username || 'Opponent', `game in progress${g.isMyTurn ? ', your move' : ''}`, `<button class="btn small primary" data-li="open" data-value="${esc(g.gameId)}">Resume</button>`));
    }
    $('li-games').innerHTML = rows.join('');
  }

  async function attempt(fn) {
    note('');
    try { await fn(); } catch (err) { if (err.name !== 'AbortError') note(err.message); }
    draw();
  }

  const ACTIONS = {
    connect,
    disconnect,
    seek,
    stop: () => seeking && seeking.stop(),
    computer: () => computer($('li-level').value),
    open: (id) => { openGame(id); },
    accept: async (id) => {
      sent = id;
      await ask(`/api/challenge/${id}/accept`, { method: 'POST' });
      invites.delete(id);
    },
    decline: async (id) => {
      await ask(`/api/challenge/${id}/decline`, { method: 'POST' });
      invites.delete(id);
    },
  };
  $('screen-lichess').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-li]');
    if (b) attempt(() => ACTIONS[b.dataset.li](b.dataset.value));
  });
  $('li-challenge').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = $('li-name').value.trim();
    if (name) attempt(() => { challenge(name); });
  });
  $('li-times').innerHTML = TIMES.map(([m, i], k) => `<label><input type="radio" name="li-time" value="${k}"${k === time ? ' checked' : ''}><span>${m}+${i}</span></label>`).join('');
  document.querySelectorAll('[name=li-time]').forEach((el) => el.addEventListener('change', () => { time = Number(el.value); draw(); }));

  root.Lichess = {
    remote,
    busy,
    open: openGame,
    shown(name) {
      if (name !== screen) note('');
      screen = name;
      if (name === 'lichess') enter();
      else if (name !== 'game' && seeking) seeking.stop();
      if (!wanted() && events) { events.abort(); events = null; }
    },
    start: finishLogin,
  };
})(self);
