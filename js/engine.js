// Talks to Stockfish in a background worker, loaded the first time it is needed.
(function (root) {
  const MIN = 1320; // the range Stockfish itself supports for limited strength
  const MAX = 3190;
  let worker = null;
  let ready = null;
  let last = Promise.resolve();

  function waitFor(test, ms) {
    return new Promise((resolve, reject) => {
      const done = (fn, v) => {
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        fn(v);
      };
      const onMessage = (ev) => { if (test(String(ev.data))) done(resolve, String(ev.data)); };
      const onError = () => done(reject, new Error('engine failed'));
      const timer = setTimeout(() => done(reject, new Error('engine timed out')), ms);
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
    });
  }

  function load() {
    if (!ready) {
      ready = (async () => {
        worker = new Worker('vendor/stockfish/stockfish-19-lite-single.js');
        const ok = waitFor((s) => s === 'uciok', 30000);
        worker.postMessage('uci');
        await ok;
      })();
      ready.catch(() => { ready = null; });
    }
    return ready;
  }

  async function search(moves, power, time) {
    await load();
    const limit = power !== 'max';
    worker.postMessage('setoption name MultiPV value 1');
    worker.postMessage(`setoption name UCI_LimitStrength value ${limit}`);
    if (limit) worker.postMessage(`setoption name UCI_Elo value ${Math.max(MIN, Math.min(MAX, Math.round(power)))}`);
    if (moves.length < 2) worker.postMessage('ucinewgame');
    worker.postMessage(`position startpos${moves.length ? ' moves ' + moves.join(' ') : ''}`);
    const best = waitFor((s) => s.startsWith('bestmove'), time + 20000);
    worker.postMessage(`go movetime ${time}`);
    return (await best).split(' ')[1];
  }

  // One search at a time; a new request cuts the running one short.
  function move(moves, power, time = 400) {
    if (worker) worker.postMessage('stop');
    last = last.catch(() => {}).then(() => search(moves, power, time));
    return last;
  }

  // Full-strength look at a position: the best few lines, scored for the side
  // to move. A `live` look is dropped as soon as a newer one is asked for.
  let newest = 0;
  function analyse(moves, { depth = 14, time = 350, lines = 2, live = false, onUpdate } = {}) {
    const id = live ? ++newest : 0;
    const stale = () => live && id !== newest;
    if (live && worker) worker.postMessage('stop');
    const job = async () => {
      if (stale()) return null;
      await load();
      if (stale()) return null;
      worker.postMessage('setoption name UCI_LimitStrength value false');
      worker.postMessage(`setoption name MultiPV value ${lines}`);
      worker.postMessage(`position startpos${moves.length ? ' moves ' + moves.join(' ') : ''}`);
      const found = [];
      const read = (ev) => {
        const s = String(ev.data);
        const m = /^info depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*? pv (.+)$/.exec(s);
        if (!m) return;
        found[m[2] - 1] = { [m[3]]: Number(m[4]), pv: m[5].trim().split(' '), depth: Number(m[1]) };
        if (onUpdate && !stale() && Number(m[2]) === found.length && m[1] > 7) onUpdate([...found]);
      };
      worker.addEventListener('message', read);
      try {
        const done = waitFor((s) => s.startsWith('bestmove'), time + 20000);
        worker.postMessage(`go depth ${depth} movetime ${time}`);
        await done;
      } finally {
        worker.removeEventListener('message', read);
      }
      return stale() ? null : found;
    };
    last = last.catch(() => {}).then(job);
    return last;
  }
  function quiet() {
    newest++;
    if (worker) worker.postMessage('stop');
  }

  root.Engine = { move, analyse, quiet, load, MIN, MAX };
})(self);
