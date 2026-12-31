// Runs Stockfish in background workers, loaded the first time they are needed.
(function (root) {
  const MIN = 1320; // the range Stockfish itself supports for limited strength
  const MAX = 3190;

  // One worker, one job at a time.
  class Helper {
    constructor() {
      this.worker = null;
      this.ready = null;
      this.last = Promise.resolve();
    }

    waitFor(test, ms) {
      const { worker } = this;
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

    load() {
      if (!this.ready) {
        this.ready = (async () => {
          this.worker = new Worker('vendor/stockfish/stockfish-19-lite-single.js');
          const ok = this.waitFor((s) => s === 'uciok', 30000);
          this.post('uci');
          await ok;
        })();
        this.ready.catch(() => { this.close(); });
      }
      return this.ready;
    }

    post(text) { this.worker.postMessage(text); }
    stop() { if (this.worker) this.post('stop'); }
    close() {
      if (this.worker) this.worker.terminate();
      this.worker = this.ready = null;
    }

    // A job that fails must not leave a confused worker behind for the next.
    queue(job) {
      const run = async () => {
        await this.load();
        try {
          return await job();
        } catch (err) {
          this.close();
          throw err;
        }
      };
      this.last = this.last.catch(() => {}).then(run);
      return this.last;
    }

    position(moves, fen) {
      this.post(`position ${fen ? `fen ${fen}` : 'startpos'}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
    }

    move(moves, power, time, fen) {
      return this.queue(async () => {
        const limit = power !== 'max';
        this.post('setoption name MultiPV value 1');
        this.post(`setoption name UCI_LimitStrength value ${limit}`);
        if (limit) this.post(`setoption name UCI_Elo value ${Math.max(MIN, Math.min(MAX, Math.round(power)))}`);
        if (moves.length < 2) this.post('ucinewgame');
        this.position(moves, fen);
        const best = this.waitFor((s) => s.startsWith('bestmove'), time + 20000);
        this.post(`go movetime ${time}`);
        return (await best).split(' ')[1];
      });
    }

    // Full strength: the best few lines, scored for the side to move.
    analyse(moves, { depth = 14, time = 350, lines = 2, fen, only, onUpdate, stale = () => false } = {}) {
      return this.queue(async () => {
        if (stale()) return null;
        this.post('setoption name UCI_LimitStrength value false');
        this.post(`setoption name MultiPV value ${lines}`);
        this.position(moves, fen);
        const found = [];
        const read = (ev) => {
          const m = /^info depth (\d+) .*multipv (\d+) score (cp|mate) (-?\d+) (?!lower|upper).*? pv (.+)$/.exec(String(ev.data));
          if (!m) return;
          found[m[2] - 1] = { [m[3]]: Number(m[4]), pv: m[5].trim().split(' '), depth: Number(m[1]) };
          if (onUpdate && !stale() && Number(m[2]) === found.length && m[1] > 7) onUpdate(found.filter(Boolean));
        };
        const { worker } = this;
        worker.addEventListener('message', read);
        try {
          const done = this.waitFor((s) => s.startsWith('bestmove'), time + 20000);
          this.post(`go depth ${depth} movetime ${time}${only ? ` searchmoves ${only.join(' ')}` : ''}`);
          await done;
        } finally {
          worker.removeEventListener('message', read);
        }
        return stale() ? null : found.filter(Boolean);
      });
    }
  }

  const main = new Helper();
  let newest = 0;

  root.Engine = {
    MIN,
    MAX,
    // A bot move. Cuts short whatever the engine was busy with.
    move(moves, power, time = 400, fen) {
      newest++;
      main.stop();
      return main.move(moves, power, time, fen);
    },
    analyse: (moves, options) => main.analyse(moves, options),
    // Watching a position: a newer look replaces an older one.
    look(moves, options) {
      const id = ++newest;
      main.stop();
      return main.analyse(moves, { ...options, stale: () => id !== newest });
    },
    quiet() {
      newest++;
      main.stop();
    },
    // Several workers for going through a whole game. Close it when done.
    team() {
      const size = Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 2) / 2)));
      const helpers = Array.from({ length: size }, () => new Helper());
      return { size, analyse: (moves, options, lane = 0) => helpers[lane].analyse(moves, options), close: () => helpers.forEach((h) => h.close()) };
    },
  };
})(self);
