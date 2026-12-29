// Lichess TV: the best games being played right now.
(function (root) {
  const CHANNELS = [['best', 'Top Rated', 'crown'], ['bullet', 'Bullet', 'bullet'], ['blitz', 'Blitz', 'bolt'], ['rapid', 'Rapid', 'clock'], ['classical', 'Classical', 'sun'], ['bot', 'Bots', 'bot'], ['computer', 'Computer', 'board']];
  let ctrl = null;
  let game = null;
  let timer = 0;

  function draw() {
    if (!game) return;
    Board.show({ board: game.board, last: game.last, turn: game.turn });
    UI.rows(game.white, game.black, game.board, { clocks: true });
    tick();
  }
  function tick() {
    if (!game) return;
    const gone = Date.now() - game.at;
    const t = (c) => Math.max(0, game[c] - (game.turn === c ? gone : 0));
    UI.clocks({ w: t('w'), b: t('b') }, game.turn);
  }
  function take(l) {
    const d = l.d;
    if (l.t === 'featured') {
      const who = (c) => { const x = d.players.find((y) => y.color === c) || {}; return { name: x.user?.name || (x.ai ? `Stockfish level ${x.ai}` : 'Anonymous'), title: x.user?.title, rating: x.rating, ai: x.ai }; };
      const secs = (c) => (d.players.find((y) => y.color === c)?.seconds || 0) * 1000;
      game = { id: d.id, white: who('white'), black: who('black'), w: secs('white'), b: secs('black') };
      Board.flip(d.orientation === 'black');
      const a = $('w-open');
      if (a) { a.hidden = false; a.href = `${Lichess.HOST}/${encodeURIComponent(d.id)}`; }
    } else if (l.t !== 'fen' || !game) return;
    const [rows, turn = 'w'] = d.fen.split(' ');
    const last = d.lm && /^[a-h][1-8][a-h][1-8]/.test(d.lm) ? { from: Chess.parse(d.lm.slice(0, 2)), to: Chess.parse(d.lm.slice(2, 4)) } : null;
    const board = new Chess(`${rows} ${turn} - - 0 1`).board;
    if (l.t === 'fen') { if (d.wc !== undefined) { game.w = d.wc * 1000; game.b = d.bc * 1000; } sound(last && game.board && game.board[last.to] ? 'capture' : 'move'); }
    Object.assign(game, { board, turn, last, at: Date.now() });
    draw();
  }
  async function tune(channel) {
    if (ctrl) ctrl.abort();
    const mine = (ctrl = new AbortController());
    game = null;
    let pause = 1500;
    while (!mine.signal.aborted) {
      try {
        await Lichess.watch(channel, (l) => { if (!mine.signal.aborted) { take(l); pause = 1500; if ($('w-note')) $('w-note').textContent = ''; } }, mine.signal);
      } catch (err) {
        if (mine.signal.aborted) return;
        if ($('w-note')) $('w-note').textContent = `${err.message} Trying again.`;
        if (err.slow) pause = 60000;
      }
      await new Promise((r) => setTimeout(r, pause));
      pause = Math.min(60000, pause * 2);
    }
  }
  Nav.add('watch', {
    layout: 'board', tab: 'watch', title: 'Watch', phone: 'board',
    enter(el, arg) {
      const now = CHANNELS.some(([id]) => id === arg) ? arg : 'best';
      Play.idle();
      UI.rows(null, null, null);
      el.innerHTML = `${Play.head('Watch', 'watch', 'more')}<div class="channels">${CHANNELS.map(([id, t, ic]) => `<a href="#watch/${id}" ${id === now ? 'aria-current="true"' : ''} data-channel="${id}">${icon(ic)}<span><b>${t}</b><i></i></span></a>`).join('')}</div><div class="pbody"><p class="soft" id="w-note" role="status">Finding the game</p></div>
        <footer><a class="btn wide" id="w-open" target="_blank" rel="noopener" hidden>${icon('link')}Open on Lichess</a></footer>`;
      tune(now);
      timer = setInterval(tick, 100);
      Lichess.channels().then((list) => {
        for (const a of el.querySelectorAll('[data-channel]')) {
          const c = list[a.dataset.channel];
          if (c && c.user) a.querySelector('i').textContent = `${c.user.title ? c.user.title + ' ' : ''}${c.user.name} (${c.rating})`;
        }
      }).catch(() => {});
    },
    leave() { clearInterval(timer); if (ctrl) ctrl.abort(); game = null; },
  });
})(self);
