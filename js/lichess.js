// Everything that talks to lichess.org, through its official API:
// https://lichess.org/api. Playing uses the Board API, which is made for
// boards like this one.
//
// Lichess forbids engine help during games, so pages that use the engine ask
// Lichess.busy() first.
(function (root) {
  const HOST = 'https://lichess.org';
  const CLIENT = 'chess-fun';
  const SCOPES = 'board:play follow:read follow:write';
  const home = () => location.origin + location.pathname;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  let token = null;
  try { token = localStorage.getItem('chess.lichess'); } catch { /* stays signed out */ }
  function keepToken(t) {
    token = t;
    try {
      if (t) localStorage.setItem('chess.lichess', t);
      else localStorage.removeItem('chess.lichess');
    } catch { /* signed in until the page closes */ }
  }

  let account = store.get('account'); // shown at once, refreshed when online
  if (!token) account = null;
  const listeners = [];
  const changed = () => listeners.forEach((fn) => fn());
  const ears = [];
  const tell = (kind, detail) => ears.forEach((fn) => fn(kind, detail)); // news worth a notification
  const games = new Map();   // running games by id
  const ended = new Set();   // games we saw finish: Lichess can list them a little longer
  const invites = new Map(); // challenges sent to us
  const sent = new Map();    // daily challenges of ours, waiting for an answer
  let seeking = null;        // { text, stop } while looking for a game
  let expect = null;         // id of a game we are about to join
  let making = 0;            // games being set up against the computer
  let table = null;          // the game on the board

  /* ---------- Requests ---------- */
  // `guest` requests leave the account out, for public data.
  async function ask(path, { method = 'GET', form, signal, guest, accept } = {}) {
    let res;
    const headers = {};
    if (token && !guest) headers.Authorization = 'Bearer ' + token;
    if (accept) headers.Accept = accept;
    try {
      res = await fetch(HOST + path, { method, signal, headers, body: form ? new URLSearchParams(form) : undefined });
    } catch (err) {
      if (err.name === 'AbortError') throw err;
      throw Object.assign(new Error('Could not reach Lichess. Check your connection.'), { offline: true });
    }
    if (res.ok) return res;
    let why = '';
    try {
      const { error } = await res.json();
      why = typeof error === 'string' ? error : '';
    } catch { /* no details */ }
    if (/scope/i.test(why)) throw Object.assign(new Error('Log in again to allow this.'), { scope: true });
    if (res.status === 401 && !guest) {
      forget();
      throw new Error('Lichess signed you out. Log in again to keep playing.');
    }
    if (res.status === 429) throw Object.assign(new Error('Lichess asked us to slow down. Try again in a minute.'), { slow: true });
    if (res.status === 404) throw Object.assign(new Error('Lichess could not find that.'), { missing: true });
    throw new Error(why || 'Lichess did not accept that.');
  }

  // Lichess streams one JSON object per line, with blank lines to stay alive.
  async function read(res, onLine) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let rest = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      const lines = (rest + decoder.decode(value, { stream: true })).split('\n');
      rest = lines.pop();
      for (const l of lines) if (l.trim()) onLine(JSON.parse(l));
    }
    if (rest.trim()) onLine(JSON.parse(rest));
  }

  /* ---------- Logging in: OAuth with PKCE, no password ever seen here ---------- */
  const base64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const random = () => base64(crypto.getRandomValues(new Uint8Array(48)));

  async function login() {
    const verifier = random();
    const state = random();
    sessionStorage.setItem('lichess.login', JSON.stringify({ verifier, state, back: location.hash }));
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    location.href = `${HOST}/oauth?${new URLSearchParams({
      response_type: 'code', client_id: CLIENT, redirect_uri: home(), scope: SCOPES,
      code_challenge_method: 'S256', code_challenge: base64(hash), state,
    })}`;
  }

  // Back from Lichess with a one-time code. Says what happened, or null.
  async function finishLogin() {
    const q = new URLSearchParams(location.search);
    if (!q.has('state') || !(q.has('code') || q.has('error'))) return null;
    let saved = null;
    try {
      saved = JSON.parse(sessionStorage.getItem('lichess.login'));
      sessionStorage.removeItem('lichess.login');
    } catch { /* handled below */ }
    history.replaceState(null, '', home() + (saved?.back || ''));
    if (q.get('error') === 'access_denied') return 'Lichess was not connected.';
    if (!saved || saved.state !== q.get('state') || q.has('error')) return 'That sign-in did not finish. Please try again.';
    try {
      const res = await ask('/api/token', { method: 'POST', guest: true, form: {
        grant_type: 'authorization_code', code: q.get('code'), code_verifier: saved.verifier, redirect_uri: home(), client_id: CLIENT } });
      keepToken((await res.json()).access_token);
      store.set('scopes', SCOPES);
      await refresh();
      return account ? `Welcome, ${account.name}!` : 'You are logged in.';
    } catch (err) {
      return err.message;
    }
  }

  function forget() {
    keepToken(null);
    store.set('account', null);
    store.set('scopes', null);
    account = null;
    games.clear();
    invites.clear();
    sent.clear();
    if (seeking) seeking.stop();
    if (stream) stream.abort();
    changed();
  }
  async function logout() {
    await ask('/api/token', { method: 'DELETE' }).catch(() => {});
    if (token) forget();
  }

  const slim = (u) => ({ id: u.id, name: u.username, title: u.title, perfs: u.perfs || {}, count: u.count, since: u.createdAt, seen: u.seenAt });
  let refreshing = null;
  function refresh() {
    if (!token) return Promise.resolve(null);
    refreshing = refreshing || (async () => {
      account = slim(await (await ask('/api/account')).json());
      store.set('account', account);
      changed();
      return account;
    })().finally(() => { refreshing = null; });
    return refreshing;
  }

  /* ---------- Events: games starting and ending, challenges ---------- */
  // Lichess allows one event stream per login, so with several tabs open only
  // one listens. A tab that is about to play takes the stream over.
  let stream = null;
  let waiting = false;
  let since = 0; // when the stream opened: Lichess first lists what we already have
  async function listen(take = false) {
    if (!token || stream || (waiting && !take)) return;
    if (!navigator.locks) { hold(); return; }
    waiting = !take || waiting;
    try {
      await navigator.locks.request('chess-fun-lichess', take ? { steal: true } : {}, hold);
    } catch { // another tab took over
      if (stream) stream.abort();
    } finally {
      if (!take) waiting = false;
    }
  }
  async function hold() {
    if (stream || !token) return;
    const mine = (stream = new AbortController());
    let pause = 2000;
    while (token && !mine.signal.aborted) {
      try {
        const began = Date.now();
        since = began;
        const res = await ask('/api/stream/event', { signal: mine.signal });
        await read(res, (ev) => { if (!mine.signal.aborted) heard(ev); });
        pause = Date.now() - began > 30000 ? 2000 : Math.min(60000, pause * 2);
      } catch (err) {
        if (mine.signal.aborted) break;
        pause = err.slow ? 61000 : Math.min(60000, pause * 2);
      }
      await wait(pause);
    }
    if (stream === mine) stream = null;
  }

  function heard(ev) {
    if (ev.type === 'gameStart') {
      const g = ev.game;
      const id = g.gameId;
      if (ended.has(id)) return;
      const known = games.has(id);
      games.set(id, g);
      if (expect === id || awaited(g)) {
        const how = expect === id ? 'joined' : seeking.kind === 'challenge' ? 'accepted' : 'found';
        if (seeking) seeking.stop();
        expect = null;
        openGame(id);
        tell('game', { g, how });
      } else if (!known && !(table && table.id === id) && !making && !(seeking && seeking.old && seeking.old.has(id)) && (sent.has(id) || Date.now() - since > 4000)) tell('started', { g });
      sent.delete(id);
    } else if (ev.type === 'gameFinish') {
      const g = ev.game;
      ended.add(g.gameId);
      games.delete(g.gameId);
      if (table && table.id === g.gameId && g.ratingDiff !== undefined) Game.remote(table, { diff: g.ratingDiff, rating: g.rating });
      refresh().catch(() => {});
    } else if (ev.type === 'challenge') {
      const c = ev.challenge;
      const toMe = c.direction ? c.direction === 'in' : account && c.challenger && c.challenger.id !== account.id;
      if (toMe) {
        const again = invites.has(c.id);
        // Lichess says whether a board like ours may play it.
        invites.set(c.id, { ...c, here: ['standard', 'fromPosition'].includes(c.variant.key) && !(ev.compat && ev.compat.board === false) });
        if (!again) tell('challenge', { c: invites.get(c.id) });
      } else if (c.timeControl && c.timeControl.type !== 'clock') sent.set(c.id, c);
    } else if (ev.type === 'challengeCanceled') {
      const c = invites.get(ev.challenge.id);
      invites.delete(ev.challenge.id);
      sent.delete(ev.challenge.id);
      if (c) tell('missed', { c });
    } else if (ev.type === 'challengeDeclined') {
      const c = ev.challenge;
      const mine = sent.has(c.id) || (seeking && seeking.kind === 'challenge');
      invites.delete(c.id);
      sent.delete(c.id);
      if (seeking && seeking.kind === 'challenge') seeking.stop();
      if (mine) tell('declined', { name: c.destUser?.name || 'Your opponent', why: c.declineReason });
    }
    changed();
  }
  // Is this the game we are looking for? Lichess also lists every other game we
  // have running, and those must not jump onto the board.
  function awaited(g) {
    if (!seeking || !seeking.old || seeking.old.has(g.gameId)) return false;
    if (seeking.kind === 'challenge') return seeking.id === g.gameId || (g.opponent?.username || '').toLowerCase() === seeking.name.toLowerCase();
    return !g.source || g.source === 'lobby' || g.source === 'pool';
  }

  /* ---------- Finding a game ---------- */
  // Lichess keeps a seek or challenge open only while the request stays open.
  async function look(info, path, form) {
    if (seeking) return;
    const ctrl = new AbortController();
    const mine = { ...info, since: Date.now(), stop() { if (seeking === mine) seeking = null; ctrl.abort(); changed(); } };
    seeking = mine;
    changed();
    try {
      await ready();
      const old = new Set((await running()).map((g) => g.gameId));
      if (seeking !== mine) return;
      mine.old = old;
      const res = await ask(path, { method: 'POST', form, signal: ctrl.signal });
      let answer = null;
      await read(res, (l) => { if (l.done) answer = l.done; const c = l.challenge || l; if (c.id) mine.id = c.id; });
      // The stream closes when someone joins; the event stream then starts it.
      await wait(4000);
      if (seeking !== mine) return;
      mine.stop();
      if (answer === 'declined') tell('declined', { name: info.name });
      else tell('nobody', { name: info.name });
    } catch (err) {
      if (seeking === mine) mine.stop();
      if (err.name !== 'AbortError') toast(err.message);
    }
  }
  // Open the event stream first, so an instant match is not missed.
  async function ready() {
    if (!account) await refresh();
    if (stream) return;
    listen(true);
    await wait(500);
  }

  // `tc` is { min, inc } or { days }.
  const speed = (tc) => (tc.days ? Infinity : tc.min * 60 + tc.inc * 40);
  const canSeek = (tc) => speed(tc) >= 480;      // Lichess pairs strangers here from rapid up
  const canChallenge = (tc) => speed(tc) >= 180; // and direct games from blitz up
  const clockForm = (tc) => (tc.days ? { days: tc.days } : { 'clock.limit': tc.min * 60, 'clock.increment': tc.inc });

  async function seek(tc, { rated = true, color = 'random' } = {}) {
    const form = { rated };
    if (tc.days) {
      if (color !== 'random') form.color = color;
      await ask('/api/board/seek', { method: 'POST', form: { ...form, days: tc.days } });
      return 'listed';
    }
    return look({ kind: 'seek', tc }, '/api/board/seek', { ...form, time: tc.min, increment: tc.inc, ...(color === 'random' ? {} : { color }) });
  }
  async function challenge(name, tc, { rated = true, color = 'random' } = {}) {
    const path = `/api/challenge/${encodeURIComponent(name)}`;
    if (tc.days) {
      await ask(path, { method: 'POST', form: { ...clockForm(tc), rated, color } });
      return 'sent';
    }
    return look({ kind: 'challenge', name, tc }, path, { ...clockForm(tc), rated, color, keepAliveStream: true });
  }
  async function computer(level, tc, color = 'random') {
    await ready();
    making++;
    try {
      const g = await (await ask('/api/challenge/ai', { method: 'POST', form: { level, ...clockForm(tc), color } })).json();
      openGame(g.id);
    } finally { making--; }
  }
  // A link anyone can open, with or without an account. We take our seat first.
  async function openLink(tc, { color = 'random' } = {}) {
    await ready();
    const c = await (await ask('/api/challenge/open', { method: 'POST', form: { ...clockForm(tc), rated: false, name: 'Chess Fun game' } })).json();
    const data = c.challenge || c;
    expect = data.id;
    await ask(`/api/challenge/${data.id}/accept${color === 'random' ? '' : `?color=${color}`}`, { method: 'POST' });
    return data.url || `${HOST}/${data.id}`;
  }

  /* ---------- Playing ---------- */
  const REASON = {
    mate: 'checkmate', resign: 'resignation', stalemate: 'stalemate', timeout: 'abandonment', outoftime: 'timeout',
    draw: 'agreement or rule', cheat: 'a fair play decision', insufficientMaterialClaim: 'insufficient material',
  };

  async function openGame(id) {
    if (table && table.id === id) { Nav.go('game'); return; }
    if (table) table.ctrl.abort();
    const t = (table = { id, ctrl: new AbortController(), over: false, started: false, tries: 0 });
    try {
      if (!account) await refresh();
    } catch (err) {
      if (table === t) table = null;
      toast(err.message);
      return;
    }
    while (t === table && !t.over) {
      try {
        const res = await ask(`/api/board/game/stream/${id}`, { signal: t.ctrl.signal });
        await read(res, (l) => { if (t === table) follow(t, l); });
      } catch (err) {
        if (err.name === 'AbortError' || t !== table) return;
        if (!t.started) {
          table = null;
          toast(err.message);
          return;
        }
        if (err.slow) await wait(60000);
      }
      if (t !== table || t.over) return;
      if (t.started) Game.remote(t, { failed: true });
      await wait(1000 * Math.min(8, 2 ** t.tries++));
    }
  }

  // Castling can arrive as king-takes-rook; our rules use the king's square.
  const CASTLES = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' };
  function plain(list, fen) {
    const g = new Chess(fen);
    return list.split(' ').filter(Boolean).map((u) => {
      const king = CASTLES[u] && (g.board[Chess.parse(u.slice(0, 2))] || '').toLowerCase() === 'k';
      const uci = king ? CASTLES[u] : u;
      const m = g.find(uci);
      if (m) g.play(m);
      return uci;
    });
  }

  const seat = (p) => ({ id: p.id || null, name: p.aiLevel ? `Stockfish level ${p.aiLevel}` : p.name || 'Anonymous', title: p.title || null, rating: p.rating || null, unsure: !!p.provisional, ai: p.aiLevel || null });
  function follow(t, l) {
    if (l.type === 'gameFull') {
      t.tries = 0;
      if (!['standard', 'fromPosition'].includes(l.variant.key)) {
        remote.leave(t);
        toast('This kind of chess can only be played on Lichess itself.', { label: 'Open', action: () => window.open(`${HOST}/${l.id}`, '_blank', 'noopener') });
        return;
      }
      t.color = account && l.white.id === account.id ? 'w' : 'b';
      t.fen = l.initialFen && l.initialFen !== 'startpos' ? l.initialFen : undefined;
      if (!t.started) {
        t.started = true;
        Game.startRemote(t, { me: t.color, white: seat(l.white), black: seat(l.black), fen: t.fen, moves: plain(l.state.moves, t.fen), rated: l.rated,
          speed: l.speed, tc: l.clock ? { min: l.clock.initial / 60000, inc: l.clock.increment / 1000 } : l.daysPerTurn ? { days: l.daysPerTurn } : null });
      }
      state(t, l.state);
    } else if (l.type === 'gameState') state(t, l);
    else if (l.type === 'chatLine') { if (l.room === 'player') Game.remote(t, { chat: { name: l.username, text: l.text } }); }
    else if (l.type === 'opponentGone') Game.remote(t, { gone: l.gone ? Date.now() + (l.claimWinInSeconds || 0) * 1000 : 0 });
  }

  function state(t, s) {
    const moves = plain(s.moves, t.fen);
    const over = !['created', 'started'].includes(s.status);
    t.over = over;
    if (over) {
      ended.add(t.id);
      games.delete(t.id);
    }
    const whoAsks = (w, b) => (w ? 'w' : b ? 'b' : null);
    const side = (c) => (!c ? null : c === t.color ? 'you' : 'them');
    const turn = (new Chess(t.fen).turn === 'w') === (moves.length % 2 === 0) ? 'w' : 'b';
    Game.remote(t, {
      moves,
      failed: false,
      draw: side(whoAsks(s.wdraw, s.bdraw)),
      takeback: side(whoAsks(s.wtakeback, s.btakeback)),
      firstMove: s.expiration && !over ? Date.now() + s.expiration.millisToMove - s.expiration.idleMillis : 0,
      clock: { w: s.wtime, b: s.btime, running: !over && moves.length > 1 ? turn : null },
      result: !over ? null : ['aborted', 'noStart'].includes(s.status) ? { winner: null, void: true, reason: 'abort' }
        : { winner: s.winner ? s.winner[0] : null, reason: REASON[s.status] || 'Lichess' },
    });
  }

  // What the game page calls on: our moves and buttons.
  const act = (t, path, form) => ask(`/api/board/game/${t.id}/${path}`, { method: 'POST', form });
  const remote = {
    move: (t, uci) => act(t, `move/${uci}`),
    resign: (t, plies) => act(t, plies < 2 ? 'abort' : 'resign'),
    draw: (t, yes) => act(t, `draw/${yes ? 'yes' : 'no'}`),
    claimDraw: (t) => act(t, 'claim-draw'),
    takeback: (t, yes) => act(t, `takeback/${yes ? 'yes' : 'no'}`),
    claimWin: (t) => act(t, 'claim-victory'),
    chat: (t, text) => act(t, 'chat', { room: 'player', text }),
    leave(t) {
      t.ctrl.abort();
      if (table === t) table = null;
    },
  };

  /* ---------- Fair play ---------- */
  // Our running games. If Lichess cannot be asked, go by those we know of.
  async function running() {
    if (!token) return [];
    let list;
    try {
      list = (await (await ask('/api/account/playing?nb=50')).json()).nowPlaying;
    } catch {
      list = [...games.values()];
      if (table && !table.over && !list.some((g) => g.gameId === table.id)) list.push({ gameId: table.id });
    }
    return list.filter((g) => !ended.has(g.gameId));
  }
  // The clock game being played right now, as { id, name }, or null.
  async function busy() {
    const g = (await running()).find((x) => x.speed !== 'correspondence');
    return g ? { id: g.gameId, name: g.opponent?.username || 'your opponent' } : null;
  }

  /* ---------- People and their games ---------- */
  const user = async (name) => slim(await (await ask(`/api/user/${encodeURIComponent(name)}`)).json());

  async function following() {
    const list = [];
    await read(await ask('/api/rel/following', { accept: 'application/x-ndjson' }), (u) => list.push(slim(u)));
    return list;
  }
  const status = async (ids) => (ids.length ? (await ask(`/api/users/status?ids=${ids.slice(0, 100).map(encodeURIComponent).join(',')}`, { guest: true })).json() : []);
  const setFollow = (name, yes) => ask(`/api/rel/${yes ? 'follow' : 'unfollow'}/${encodeURIComponent(name)}`, { method: 'POST' });

  async function gamesOf(name, max = 20) {
    const list = [];
    const res = await ask(`/api/games/user/${encodeURIComponent(name)}?${new URLSearchParams({ max, opening: true, clocks: true, perfType: 'ultraBullet,bullet,blitz,rapid,classical,correspondence' })}`, { accept: 'application/x-ndjson' });
    const who = (p) => ({ id: p.user?.id || null, name: p.user?.name || (p.aiLevel ? `Stockfish level ${p.aiLevel}` : 'Anonymous'), title: p.user?.title || null, rating: p.rating || null, diff: p.ratingDiff, ai: p.aiLevel || null });
    await read(res, (g) => {
      if (g.variant !== 'standard' || !g.moves) return;
      const white = who(g.players.white);
      const black = who(g.players.black);
      const id = name.toLowerCase();
      list.push({ id: 'lichess:' + g.id, at: g.createdAt, white, black, me: white.id === id ? 'w' : black.id === id ? 'b' : null,
        winner: g.winner ? g.winner[0] : null, reason: REASON[g.status] || 'Lichess', san: g.moves.split(' '), speed: g.speed,
        clocks: g.clocks ? g.clocks.map((c) => c / 100) : null, opening: g.opening?.name, url: `${HOST}/${g.id}` });
    });
    return list;
  }

  /* ---------- Puzzles and TV: public, so no account is sent ---------- */
  const puzzles = async (difficulty, nb) => (await (await ask(`/api/puzzle/batch/mix?${new URLSearchParams({ difficulty, nb })}`, { guest: true })).json()).puzzles;
  const dailyPuzzle = async () => (await ask('/api/puzzle/daily', { guest: true })).json();
  const channels = async () => (await ask('/api/tv/channels', { guest: true })).json();
  async function watch(channel, onLine, signal) {
    await read(await ask(channel === 'best' ? '/api/tv/feed' : `/api/tv/${channel}/feed`, { guest: true, signal }), onLine);
  }

  root.Lichess = {
    HOST, login, logout, finishLogin, refresh, listen, seek, challenge, computer, openLink, open: openGame, remote, running, busy,
    user, following, status, follow: setFollow, gamesOf, puzzles, dailyPuzzle, channels, watch, canSeek, canChallenge, speed,
    onChange: (fn) => listeners.push(fn),
    onNews: (fn) => ears.push(fn),
    signedIn: () => !!token,
    can: (scope) => (store.get('scopes') || 'board:play').split(' ').includes(scope),
    account: () => account,
    games: () => [...games.values()].filter((g) => !g.compat || g.compat.board),
    invites: () => [...invites.values()],
    sent: () => [...sent.values()],
    seeking: () => seeking,
    current: () => (table && !table.over ? table.id : null),
    async accept(id) {
      const b = await busy();
      if (b) throw new Error(`Finish your game against ${b.name} first.`);
      await ready();
      expect = id;
      try {
        await ask(`/api/challenge/${id}/accept`, { method: 'POST' });
      } catch (err) {
        expect = null;
        if (err.missing) { invites.delete(id); changed(); throw new Error('That challenge is no longer open.'); }
        throw err;
      }
      invites.delete(id);
      changed();
    },
    async decline(id) {
      invites.delete(id);
      changed();
      await ask(`/api/challenge/${id}/decline`, { method: 'POST' }).catch((err) => { if (!err.missing) throw err; });
    },
    async cancel(id) {
      sent.delete(id);
      changed();
      await ask(`/api/challenge/${id}/cancel`, { method: 'POST' }).catch((err) => { if (!err.missing) throw err; });
    },
  };
})(self);
