// The Review page: every finished game in one list, from this device, Lichess
// and chess.com, ready to open.
(function (root) {
  const pref = { from: 'all', result: 'all', ...store.get('history') };
  const far = { lichess: null, chesscom: null }; // loaded games by source
  const note = { lichess: '', chesscom: '' };
  let search = '';
  let shown = 20;
  const here = () => Nav.at() === 'review';
  const sourceOf = (g) => (g.id.startsWith('lichess:') ? 'lichess' : g.id.startsWith('chesscom:') ? 'chesscom' : 'device');

  function all() {
    const seen = new Set();
    return [...UI.recent(), ...(far.lichess || []), ...(far.chesscom || [])]
      .filter((g) => !seen.has(g.id) && seen.add(g.id)).sort((a, b) => b.at - a.at);
  }
  const resultOf = (g) => (!g.me || g.winner === undefined ? 'none' : g.winner === null ? 'drawn' : g.winner === g.me ? 'won' : 'lost');
  function filtered() {
    const q = search.toLowerCase();
    return all().filter((g) => (pref.from === 'all' || sourceOf(g) === pref.from) && (pref.result === 'all' || resultOf(g) === pref.result)
      && (!q || g.white.name.toLowerCase().includes(q) || g.black.name.toLowerCase().includes(q)));
  }

  async function load(source, again) {
    const name = source === 'lichess' ? Lichess.account()?.name : store.get('chesscom');
    if (!name || (far[source] && !again)) return;
    note[source] = 'Loading';
    draw();
    try {
      far[source] = source === 'lichess' ? await Lichess.gamesOf(name, 50) : await Social.chessComGames(name);
      note[source] = '';
    } catch (err) {
      note[source] = err instanceof TypeError ? 'Could not connect. Check your connection.' : err.message;
    }
    draw();
  }

  function draw() {
    if (!here() || !$('h-list')) return;
    const list = filtered();
    const everything = all();
    const accuracy = store.get('accuracy') || {};
    const mine = everything.filter((g) => g.me && accuracy[g.id]).map((g) => Number(accuracy[g.id][g.me])).filter((n) => n > 0);
    const played = everything.filter((g) => resultOf(g) !== 'none');
    const won = played.filter((g) => resultOf(g) === 'won').length;
    $('h-stats').hidden = !everything.length;
    UI.put($('h-stats'), [[everything.length, 'Games'], [played.length ? Math.round((won / played.length) * 100) + '%' : '-', 'Win rate'], [mine.length ? (mine.reduce((a, b) => a + b, 0) / mine.length).toFixed(1) : '-', 'Average accuracy'], [everything.filter((g) => accuracy[g.id]).length, 'Reviewed']]
      .map(([v, t]) => `<div><b>${v}</b><span>${t}</span></div>`).join(''));
    const waiting = Object.values(note).includes('Loading');
    const troubles = Object.entries(note).filter(([, t]) => t && t !== 'Loading');
    const some = list.slice(0, shown);
    $('h-list').innerHTML = `${waiting ? UI.spinner('Loading your games') : ''}${troubles.map(([k, t]) => `<p class="soft">${k === 'lichess' ? 'Lichess' : 'Chess.com'}: ${escapeHTML(t)} <button class="link" data-again="${k}">Try again</button></p>`).join('')}${some.length ? `<div id="h-rows">${UI.gameRows(some)}</div>` : waiting ? '' : UI.empty('board', everything.length ? 'Nothing matches' : 'No games yet', everything.length ? 'Try another filter.' : 'Finish a game, or connect an account below, and your games show up here.', everything.length ? '' : '<a class="btn green" href="#play/bots">Play a bot</a>')}
      ${list.length > shown ? `<button class="btn wide" data-more>Show more (${list.length - shown})</button>` : ''}`;
    if (some.length) UI.bindRows($('h-rows'), some);
  }

  Nav.add('review', {
    layout: 'page', tab: 'analysis', title: 'Game Review',
    enter(el) {
      shown = 20;
      search = '';
      const signed = Lichess.signedIn();
      const option = (v, t, now) => `<option value="${v}" ${v === now ? 'selected' : ''}>${t}</option>`;
      el.innerHTML = `<header class="page-head"><h1>${icon3('review')}Game Review</h1><div><button class="btn" data-load>${icon('plus')}Load PGN</button><button class="btn" data-blank>${icon('analysis')}Analysis Board</button></div></header>
        <div class="stat-row" id="h-stats"></div>
        <section class="block"><div class="filters"><label class="search">${icon('search')}<input name="find" placeholder="Search players" aria-label="Search players" autocomplete="off" spellcheck="false"></label>
          <select name="from" aria-label="Source">${[['all', 'All games'], ['device', 'Played here'], ['lichess', 'Lichess'], ['chesscom', 'Chess.com']].map(([v, t]) => option(v, t, pref.from)).join('')}</select>
          <select name="result" aria-label="Result">${[['all', 'Any result'], ['won', 'Won'], ['lost', 'Lost'], ['drawn', 'Drawn']].map(([v, t]) => option(v, t, pref.result)).join('')}</select></div><div id="h-list"></div></section>
        <section class="block"><h2>Add your games</h2>${signed ? '' : '<div class="line"><span>Your Lichess games appear here once you log in.</span><button class="btn green" data-login>Log in</button></div>'}
          <form class="line" id="h-com"><label class="search">${icon('user')}<input name="com" value="${escapeHTML(store.get('chesscom') || '')}" placeholder="Chess.com username" aria-label="Chess.com username" autocapitalize="off" autocomplete="off" spellcheck="false" maxlength="40"></label><button class="btn green">Load games</button></form></section>`;
      const change = (ev) => {
        const { name, value } = ev.target;
        if (name === 'find') search = value.trim();
        else if (name === 'from' || name === 'result') { pref[name] = value; store.set('history', pref); } else return;
        shown = 20;
        draw();
      };
      el.oninput = change;
      el.onsubmit = (ev) => {
        ev.preventDefault();
        const who = ev.target.elements.com.value.trim();
        far.chesscom = null;
        store.set('chesscom', who || null);
        if (who) load('chesscom', true); else draw();
      };
      el.onclick = (ev) => {
        const again = ev.target.closest('[data-again]');
        if (again) load(again.dataset.again, true);
        else if (ev.target.closest('[data-more]')) { shown += 20; draw(); }
        else if (ev.target.closest('[data-blank]')) Analysis.blank();
        else if (ev.target.closest('[data-load]')) { Analysis.blank(); Analysis.act('load'); }
      };
      draw();
      load('lichess', true);
      load('chesscom');
    },
  });
  // The account can arrive after the page, or go away.
  let who = null;
  Lichess.onChange(() => {
    const now = Lichess.account()?.id || null;
    if (now === who) return;
    who = now;
    far.lichess = null;
    note.lichess = '';
    if (here()) load('lichess', true);
  });
})(self);
