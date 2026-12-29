// Everything on the way to a game: the play menu, online time controls, the
// bot picker, the coach, friends and two players on one device.
(function (root) {
  const pref = { tc: '10', rated: true, color: 'random', bot: 'martin', mode: 'challenge', timer: '0', power: 1500, think: 400, passTimer: '0', ai: 3, friendTc: '10', friendRated: false, custom: { takebacks: true, hints: true, eval: false, feedback: false }, ...store.get('play') };
  const keep = (k, v) => { pref[k] = v; store.set('play', pref); };

  /* ---------- Time controls ---------- */
  const TIMES = [
    ['Bullet', 'bullet', [['1', '1 min'], ['1|1', '1 | 1'], ['2|1', '2 | 1']]],
    ['Blitz', 'bolt', [['3', '3 min'], ['3|2', '3 | 2'], ['5', '5 min']]],
    ['Rapid', 'clock', [['10', '10 min'], ['15|10', '15 | 10'], ['30', '30 min']]],
    ['Daily', 'sun', [['1d', '1 day'], ['3d', '3 days'], ['7d', '7 days']]],
  ];
  const parseTc = (s) => (s.endsWith('d') ? { days: parseInt(s, 10) } : { min: Number(s.split('|')[0]), inc: Number(s.split('|')[1] || 0) });
  const groupOf = (s) => TIMES.find((g) => g[2].some(([v]) => v === s)) || TIMES[2];
  const nameOf = (s) => `${groupOf(s)[2].find(([v]) => v === s)?.[1] || s} (${groupOf(s)[0]})`;
  const timePicker = (name, value, ok = () => true) => TIMES.map(([title, ic, list]) => {
    const some = list.filter(([v]) => ok(parseTc(v)));
    return some.length ? `<h3 class="tc-title t-${ic}">${icon(ic)}${title}</h3><div class="tcs">${some.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${v === value ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>` : '';
  }).join('');
  const TIMERS = [['0', 'No timer'], ['1', '1 min'], ['3|2', '3 | 2'], ['5', '5 min'], ['10', '10 min'], ['15|10', '15 | 10'], ['30', '30 min']];
  const timerSelect = (name, value) => `<label class="line">Time<select name="${name}">${TIMERS.map(([v, t]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
  const localTc = (v) => (v === '0' ? null : parseTc(v));
  const colorPicker = (value) => `<fieldset class="colors"><legend>I play as</legend>${[['white', 'White'], ['random', 'Random'], ['black', 'Black']].map(([v, t]) => `<label title="${t}"><input type="radio" name="color" value="${v}" ${v === value ? 'checked' : ''}><span class="c-${v}">${pieceSVG(v === 'black' ? 'k' : 'K')}${v === 'random' ? '<b>?</b>' : ''}</span><i>${t}</i></label>`).join('')}</fieldset>`;

  /* ---------- Shared ---------- */
  const head = (title, ic, back) => `<header class="phead">${back ? `<a class="icon" href="#${back}" aria-label="Back">${icon('back')}</a>` : ''}${ic ? icon(ic) : ''}<h2>${title}</h2></header>`;
  const START = { board: new Chess().board };
  function idle(foe = { name: 'Opponent', guest: true }, black = false) {
    Board.flip(black);
    Board.show({ board: START.board });
    UI.rows(black ? foe : UI.me(), black ? UI.me() : foe, null);
  }
  const loginBox = (text) => `<div class="login"><p>${text}</p><button class="btn green big" data-login>Log in with Lichess</button><p class="fine">You sign in on lichess.org, so this site never sees your password. An account is free.</p></div>`;
  document.addEventListener('click', (ev) => { if (ev.target.closest('[data-login]')) Lichess.login().catch((err) => toast(err.message)); });
  const report = (p) => Promise.resolve(p).catch((err) => toast(err.message));

  /* ---------- Menu ---------- */
  Nav.add('play', {
    layout: 'board', tab: 'play', title: 'Play',
    enter(el) {
      idle();
      const item = (href, ic, title, text, cls = '') => `<a class="option ${cls}" href="#${href}">${icon3(ic)}<span><b>${title}</b><i>${text}</i></span></a>`;
      el.innerHTML = `${head('Play Chess', 'play')}<div class="options">
        ${item('play/online', 'bolt', 'Play Online', 'Play a person of similar skill on Lichess', 'o-bolt')}
        ${item('play/bots', 'bot', 'Play Bots', 'Challenge a bot from Beginner to Master', 'o-bot')}
        ${item('play/coach', 'coach', 'Play Coach', 'Learn as you play, move by move', 'o-coach')}
        ${item('play/friend', 'handshake', 'Play a Friend', 'Invite a friend to a game of chess', 'o-friend')}
        ${item('play/pass', 'board', 'Pass & Play', 'Two players, one device', 'o-pass')}</div>`;
    },
  });

  /* ---------- Online ---------- */
  let ticker = 0;
  function drawOnline(el) {
    const a = Lichess.signedIn();
    const seeking = Lichess.seeking();
    const invites = Lichess.invites();
    const games = Lichess.games();
    const tc = parseTc(pref.tc);
    const direct = Lichess.canSeek(tc);
    const opened = el.querySelector('details')?.open;
    let main;
    if (!a) main = loginBox('Log in to play real people, with ratings and clocks.');
    else if (seeking) {
      main = `<div class="seeking" role="status"><span class="spin big"></span><h3>${seeking.kind === 'challenge' ? `Waiting for ${escapeHTML(seeking.name)}` : 'Finding an opponent'}</h3><p><span id="seek-time">0:00</span></p><button class="btn" data-do="stop">Cancel</button></div>`;
    } else {
      main = `<details class="tc-box" ${opened ? 'open' : ''}><summary>${icon(groupOf(pref.tc)[1], 'c-' + groupOf(pref.tc)[1])}<b>${nameOf(pref.tc)}</b>${icon('down')}</summary>${timePicker('tc', pref.tc)}</details>
        <button class="btn green big" data-do="${direct ? 'seek' : 'outside'}">${direct ? 'Start Game' : 'Play on lichess.org'}</button>
        ${direct ? '' : '<p class="fine">Lichess only pairs strangers in games this fast on its own site. Here you can play 10 minutes and up, or blitz against a friend.</p>'}
        <label class="toggle">Rated<input type="checkbox" name="rated" ${pref.rated ? 'checked' : ''}></label>${pref.rated ? '' : colorPicker(pref.color)}
        <a class="btn wide" href="#play/friend">${icon('handshake')}Play a Friend</a>`;
    }
    const cards = invites.map((c) => `<li><span class="avatar">${UI.face({ name: c.challenger.name })}</span><span><b>${escapeHTML(c.challenger.name)}</b> (${c.challenger.rating || '?'})<br><i>${escapeHTML(c.timeControl.show || (c.timeControl.daysPerTurn ? c.timeControl.daysPerTurn + ' days a move' : 'No clock'))}, ${c.rated ? 'rated' : 'casual'}</i></span><button class="btn small green" data-accept="${escapeHTML(c.id)}">Accept</button><button class="btn small" data-decline="${escapeHTML(c.id)}">Decline</button></li>`).join('');
    const running = games.map((g) => `<li><a href="#" data-open="${escapeHTML(g.gameId)}">${UI.mini(g.fen && g.fen.split(' ').length > 1 ? g.fen : g.fen ? g.fen + ' w - - 0 1' : undefined, { flip: g.color === 'black', last: g.lastMove })}<span><b>${escapeHTML(g.opponent?.username || 'Opponent')}</b> ${g.opponent?.rating ? `(${g.opponent.rating})` : ''}<br><i>${g.isMyTurn ? 'Your move' : 'Their move'}</i></span></a></li>`).join('');
    UI.put(el, `${head('Play Online', 'bolt', 'play')}<div class="pbody">${cards ? `<h3>Challenges</h3><ul class="cards">${cards}</ul>` : ''}${main}${running ? `<h3>Your games</h3><ul class="cards">${running}</ul>` : ''}
      <p class="fine">Fair play: bots with help, analysis and reviews are locked while a clock game is running. Lichess bans accounts for engine use.</p></div>`);
    drawSeekTime();
  }
  function drawSeekTime() {
    const s = Lichess.seeking();
    if (!s || !$('seek-time')) return;
    const sec = Math.floor((Date.now() - s.since) / 1000);
    $('seek-time').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }
  Nav.add('play/online', {
    layout: 'board', tab: 'play', title: 'Play Online',
    enter(el) {
      idle();
      drawOnline(el);
      ticker = setInterval(drawSeekTime, 500);
      el.onchange = (ev) => {
        const { name, value, checked, type } = ev.target;
        keep(name, type === 'checkbox' ? checked : value);
        if (name === 'tc') el.querySelector('details').open = false;
        if (name === 'tc' || name === 'rated') drawOnline(el);
      };
      el.onclick = (ev) => {
        const b = ev.target.closest('[data-do],[data-accept],[data-decline],[data-open]');
        if (!b) return;
        const d = b.dataset;
        const tc = parseTc(pref.tc);
        if (d.accept) report(Lichess.accept(d.accept));
        else if (d.decline) report(Lichess.decline(d.decline));
        else if (d.open) { ev.preventDefault(); Lichess.open(d.open); }
        else if (d.do === 'stop') Lichess.seeking()?.stop();
        else if (d.do === 'outside') window.open(`${Lichess.HOST}/#pool/${tc.min}+${tc.inc}`, '_blank', 'noopener');
        else if (d.do === 'seek') report(Lichess.seek(tc, { rated: pref.rated, color: pref.rated ? 'random' : pref.color }).then((r) => { if (r === 'listed') toast('Your game is listed. It appears here when someone joins.'); }));
      };
    },
    leave() { clearInterval(ticker); },
  });
  Lichess.onChange(() => { if (Nav.at() === 'play/online') drawOnline($('panel')); });

  /* ---------- A friend ---------- */
  Nav.add('play/friend', {
    layout: 'board', tab: 'play', title: 'Play a Friend',
    enter(el, arg) {
      idle();
      const online = Lichess.signedIn();
      const seeking = Lichess.seeking();
      const ok = Lichess.canChallenge;
      if (!ok(parseTc(pref.friendTc))) keep('friendTc', '10');
      el.innerHTML = `${head('Play a Friend', 'handshake', 'play')}<div class="pbody">${!online ? loginBox('Log in to challenge friends by name or with a link.') : `
        <form id="f-form"><label class="search">${icon('search')}<input name="who" placeholder="Lichess username" aria-label="Lichess username" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="30" value="${escapeHTML(store.get('challenge') || '')}"></label>
        ${timePicker('friendTc', pref.friendTc, ok)}<label class="toggle">Rated<input type="checkbox" name="friendRated" ${pref.friendRated ? 'checked' : ''}></label>${colorPicker(pref.color)}
        <button class="btn green big">Send Challenge</button></form>
        <p class="or">or</p><button class="btn wide" data-do="link">${icon('link')}Create challenge link</button><div id="f-link"></div>
        <h3>Lichess computer</h3><div class="line"><label>Level <select name="ai">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<option ${n === Number(pref.ai) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><button class="btn" data-do="ai">Play</button></div>`}</div>`;
      store.set('challenge', null);
      if (seeking) Nav.go('play/online', { replace: true });
      const color = () => pref.color;
      el.onchange = (ev) => { const { name, value, checked, type } = ev.target; if (name !== 'who') keep(name, type === 'checkbox' ? checked : value); };
      el.onsubmit = (ev) => {
        ev.preventDefault();
        const who = ev.target.elements.who.value.trim();
        if (!who) { ev.target.elements.who.focus(); return; }
        const tc = parseTc(pref.friendTc);
        const sent = Lichess.challenge(who, tc, { rated: pref.friendRated, color: color() });
        if (!tc.days) Nav.go('play/online');
        report(sent.then((r) => { if (r === 'sent') toast(`Challenge sent to ${who}.`); }));
      };
      el.onclick = async (ev) => {
        const b = ev.target.closest('[data-do]');
        if (!b) return;
        if (b.dataset.do === 'copy') {
          const input = $('f-link').querySelector('input');
          try { await navigator.clipboard.writeText(input.value); toast('Link copied.'); } catch { input.select(); }
          return;
        }
        b.disabled = true;
        try {
          if (b.dataset.do === 'ai') await Lichess.computer(Number(pref.ai), parseTc(pref.friendTc), color());
          else {
            const url = await Lichess.openLink(parseTc(pref.friendTc), { color: color() });
            if ($('f-link')) $('f-link').innerHTML = `<p>Send this link. The game starts here as soon as they open it.</p><div class="line"><input readonly value="${escapeHTML(url)}" aria-label="Challenge link"><button class="btn green" data-do="copy">Copy</button></div>`;
          }
        } catch (err) { toast(err.message); }
        b.disabled = false;
      };
    },
  });

  /* ---------- Two players, one device ---------- */
  Nav.add('play/pass', {
    layout: 'board', tab: 'play', title: 'Pass & Play',
    enter(el) {
      Board.flip(false);
      Board.show({ board: START.board });
      UI.rows({ name: 'White', guest: true }, { name: 'Black', guest: true }, null);
      el.innerHTML = `${head('Pass & Play', 'board', 'play')}<div class="pbody"><p>Take turns on this device.</p>${timerSelect('passTimer', pref.passTimer)}</div><footer><button class="btn green big">Play</button></footer>`;
      el.onchange = (ev) => keep('passTimer', ev.target.value);
      el.onclick = (ev) => { if (ev.target.closest('.btn')) Game.startPass({ tc: localTc(pref.passTimer) }); };
    },
  });

  /* ---------- Coach ---------- */
  const ALL_HELP = { takebacks: true, hints: true, eval: true, feedback: true };
  Nav.add('play/coach', {
    layout: 'board', tab: 'play', title: 'Play Coach',
    enter(el) {
      const who = Coaches.asBot(Coaches.current());
      const wait = () => idle({ bot: who.id, name: who.name }, pref.color === 'black');
      wait();
      el.innerHTML = `${head('Play Coach', 'coach', 'play')}<div class="say">${Coaches.avatar()}<p class="bubble">${escapeHTML(who.hi)}</p></div><div class="pbody"><button class="btn wide" data-coach>${icon('coach')}Change coach</button><p>${escapeHTML(who.name)} adjusts to your level and comments on every move. Hints and takebacks are on.</p>${colorPicker(pref.color)}</div><footer><button class="btn green big">Play</button></footer>`;
      el.onchange = (ev) => { keep('color', ev.target.value); wait(); };
      el.onclick = (ev) => { if (ev.target.closest('.btn.green')) Game.startBot({ bot: who.id, color: pref.color, help: ALL_HELP, crowns: 0 }); };
    },
  });

  Coaches.onChange(() => { if (Nav.at() === 'play/coach') Nav.again(); });

  /* ---------- Bots ---------- */
  const MODES = {
    challenge: ['Challenge', 'No help of any kind', 3, { takebacks: false, hints: false, eval: false, feedback: false }],
    friendly: ['Friendly', 'Takebacks and hints allowed', 2, { takebacks: true, hints: true, eval: false, feedback: false }],
    assisted: ['Assisted', 'All tools available', 1, ALL_HELP],
    custom: ['Custom', 'Choose your own settings', 1, null],
  };
  const TOOLS = [['takebacks', 'Takebacks'], ['hints', 'Hints'], ['eval', 'Evaluation bar'], ['feedback', 'Move feedback']];
  const chosen = () => findBot(pref.bot) || findBot('martin');
  const powerName = () => (pref.power > Engine.MAX ? 'Full strength' : pref.power);
  const shownRating = (b) => (b.custom ? powerName() : b.group === 'adaptive' ? (store.get('adapt') || {})[b.id] || b.rating : b.rating);
  const beaten = (b) => (store.get('record') || {})[b.id];
  const boxOpen = new Set(['beginner']);

  function groupsHTML() {
    const now = chosen();
    return BOT_GROUPS.map((g) => {
      const won = g.bots.filter((b) => beaten(b)?.w).length;
      const ratings = g.bots.map((b) => b.rating);
      const range = g.id === 'engine' ? '' : Math.min(...ratings) === Math.max(...ratings) ? ratings[0] : `${Math.min(...ratings)}-${Math.max(...ratings)}`;
      return `<details class="group" data-group="${g.id}" ${boxOpen.has(g.id) || g.bots.includes(now) ? 'open' : ''}><summary><span class="avatar">${portrait(g.bots[0])}</span><span><b>${escapeHTML(g.name)}</b><i>${g.bots.length} bot${g.bots.length > 1 ? 's' : ''}${range ? ` · ${range}` : ''}</i></span>${won ? `<span class="won">${icon('crown')}${won}/${g.bots.length}</span>` : ''}${icon('down')}</summary>
        <div class="faces">${g.bots.map((b) => `<button data-bot="${b.id}" aria-pressed="${b === now}" aria-label="${escapeHTML(b.name)}, ${b.rating}" title="${escapeHTML(b.name)} (${b.rating})">${portrait(b)}${beaten(b)?.w ? `<span class="mark">${icon('crown')}</span>` : ''}</button>`).join('')}</div>${g.note ? `<p class="fine">${escapeHTML(g.note)}</p>` : ''}</details>`;
    }).join('');
  }
  function drawBot() {
    const b = chosen();
    const r = beaten(b);
    UI.put($('b-top'), `<span class="avatar big">${portrait(b)}</span><div><p class="bubble">${escapeHTML(b.hi || b.about)}</p><p><b>${escapeHTML(b.name)}</b> <span class="rating">${shownRating(b)}</span> ${flag(b.cc)}</p><p class="soft">${escapeHTML(b.about)}</p>${r ? `<p class="soft">You: ${r.w} won, ${r.l} lost, ${r.d} drawn ${r.crowns ? `<span class="crowns small">${icon('crown').repeat(r.crowns)}</span>` : ''}</p>` : ''}</div>`);
    $('b-power').hidden = !b.custom;
    idle({ bot: b.id, name: b.name, rating: shownRating(b), cc: b.cc }, pref.color === 'black');
  }
  Nav.add('play/bots', {
    layout: 'board', tab: 'play', title: 'Play Bots',
    enter(el) {
      refreshCreators();
      let step = 'pick';
      const draw = () => {
        const b = chosen();
        el.innerHTML = step === 'pick'
          ? `${head('Play Bots', 'bot', 'play')}<div class="bot-top" id="b-top"></div><div id="b-power" class="custom" hidden><label>Strength <output>${powerName()}</output><input type="range" name="power" min="${Engine.MIN}" max="${Engine.MAX + 10}" step="10" value="${pref.power}"></label><div class="field"><span>Thinking time</span>${UI.segmented('think', [[400, 'Quick'], [1500, 'Normal'], [5000, 'Long']], pref.think)}</div></div><div class="groups">${groupsHTML()}</div><footer><button class="btn green big" data-do="choose">Choose</button></footer>`
          : `<header class="phead"><button class="icon" data-do="back" aria-label="Back">${icon('back')}</button><h2>Play ${escapeHTML(b.name)}</h2></header><div class="bot-top" id="b-top"></div><div id="b-power" hidden></div><div class="pbody"><fieldset class="modes"><legend>Mode</legend>${Object.entries(MODES).map(([id, [t, text, crowns]]) => `<label><input type="radio" name="mode" value="${id}" ${id === pref.mode ? 'checked' : ''}><span><b>${t}</b><i>${text}</i></span><span class="crowns small">${icon('crown').repeat(crowns)}</span></label>`).join('')}</fieldset>
            <div class="toggles" id="b-tools" ${pref.mode === 'custom' ? '' : 'hidden'}>${TOOLS.map(([id, t]) => `<label class="toggle">${t}<input type="checkbox" name="tool-${id}" ${pref.custom[id] ? 'checked' : ''}></label>`).join('')}</div>${colorPicker(pref.color)}${timerSelect('timer', pref.timer)}</div><footer><button class="btn green big" data-do="start">Play</button></footer>`;
        $('b-top').lastHTML = '';
        drawBot();
        if (step !== 'pick') $('b-power').hidden = true;
      };
      draw();
      el.addEventListener('toggle', onToggle, true);
      el.oninput = (ev) => { if (ev.target.name === 'power') { keep('power', Number(ev.target.value)); el.querySelector('output').textContent = powerName(); drawBot(); } };
      el.onchange = (ev) => {
        const { name, value, checked } = ev.target;
        if (name.startsWith('tool-')) keep('custom', { ...pref.custom, [name.slice(5)]: checked });
        else if (name === 'think') keep('think', Number(value));
        else if (name !== 'power') keep(name, value);
        if (name === 'mode') $('b-tools').hidden = value !== 'custom';
        if (name === 'color') drawBot();
      };
      el.onclick = (ev) => {
        const face = ev.target.closest('[data-bot]');
        const b = ev.target.closest('[data-do]');
        if (face) {
          keep('bot', face.dataset.bot);
          for (const f of el.querySelectorAll('[data-bot]')) f.setAttribute('aria-pressed', f === face);
          drawBot();
        } else if (b && b.dataset.do === 'start') {
          const bot = chosen();
          const [, , crowns, help] = MODES[pref.mode];
          Game.startBot({ bot: bot.id, color: pref.color, help: help || pref.custom, crowns, tc: localTc(pref.timer), ...(bot.custom ? { power: pref.power > Engine.MAX ? 'max' : pref.power, think: pref.think } : {}) });
        } else if (b) { step = b.dataset.do === 'choose' ? 'mode' : 'pick'; draw(); }
      };
    },
    leave() { $('panel').removeEventListener('toggle', onToggle, true); },
  });
  function onToggle(ev) {
    const id = ev.target.dataset && ev.target.dataset.group;
    if (id) { if (ev.target.open) boxOpen.add(id); else boxOpen.delete(id); }
  }

  // Today's blitz ratings from chess.com, one request at a time. If it says
  // no, we keep what we have and leave it alone for an hour.
  let asking = false;
  async function refreshCreators() {
    const cache = store.get('ratings') || { at: 0, list: {} };
    const use = () => { for (const c of CREATORS) if (cache.list[c.id]) c.rating = cache.list[c.id]; };
    use();
    if (asking || Date.now() - cache.at < 3600000) return;
    asking = true;
    cache.at = Date.now();
    store.set('ratings', cache);
    try {
      for (const c of CREATORS) {
        const res = await fetch(`https://api.chess.com/pub/player/${c.id}/stats`);
        if (!res.ok) break;
        const r = (await res.json()).chess_blitz?.last?.rating;
        if (r) cache.list[c.id] = r;
      }
      store.set('ratings', cache);
      use();
      if (Nav.at() === 'play/bots' && $('b-top')) drawBot();
    } catch { /* offline or refused */ } finally { asking = false; }
  }

  root.Play = { head, idle, loginBox, report, START };
})(self);
