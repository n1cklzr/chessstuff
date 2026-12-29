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

  root.Engine = { move, load, MIN, MAX };
})(self);
