// Chess rules: move generation, make/undo, SAN, FEN and game-over detection.
// Squares use 0x88 indexing: rank * 16 + file, where rank 0 is the 8th rank.
(function (root) {
  const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const DIRS = {
    n: [-33, -31, -18, -14, 14, 18, 31, 33],
    b: [-17, -15, 15, 17],
    r: [-16, -1, 1, 16],
    q: [-17, -16, -15, -1, 1, 15, 16, 17],
    k: [-17, -16, -15, -1, 1, 15, 16, 17],
  };
  const SLIDES = { b: true, r: true, q: true };
  // Moving from or to one of these squares removes the matching castling right.
  const CASTLE_SQUARES = { 0: 'q', 4: 'kq', 7: 'k', 112: 'Q', 116: 'KQ', 119: 'K' };

  const colorOf = (p) => (p === p.toUpperCase() ? 'w' : 'b');
  const other = (c) => (c === 'w' ? 'b' : 'w');
  const name = (sq) => 'abcdefgh'[sq & 7] + (8 - (sq >> 4));
  const parse = (s) => (8 - Number(s[1])) * 16 + 'abcdefgh'.indexOf(s[0]);

  class Chess {
    constructor(fen = START) {
      this.load(fen);
    }

    load(fen) {
      const [rows, turn, castling, ep, half, full] = fen.split(' ');
      this.board = new Array(128).fill(null);
      rows.split('/').forEach((row, r) => {
        let f = 0;
        for (const ch of row) {
          if (ch >= '1' && ch <= '8') f += Number(ch);
          else this.board[r * 16 + f++] = ch;
        }
      });
      this.turn = turn;
      this.castling = castling === '-' ? '' : castling;
      this.ep = ep === '-' ? -1 : parse(ep);
      this.half = Number(half);
      this.full = Number(full);
      this.kings = { w: this.board.indexOf('K'), b: this.board.indexOf('k') };
      this.history = [];
      this.keys = [this.key()];
    }

    placement() {
      const rows = [];
      for (let r = 0; r < 8; r++) {
        let row = '';
        let gap = 0;
        for (let f = 0; f < 8; f++) {
          const p = this.board[r * 16 + f];
          if (!p) { gap++; continue; }
          if (gap) row += gap;
          gap = 0;
          row += p;
        }
        rows.push(row + (gap || ''));
      }
      return rows.join('/');
    }

    fen() {
      const ep = this.ep < 0 ? '-' : name(this.ep);
      return `${this.placement()} ${this.turn} ${this.castling || '-'} ${ep} ${this.half} ${this.full}`;
    }

    // Identity for repetition: en passant only counts if a pawn could use it.
    key() {
      let ep = '-';
      if (this.ep >= 0) {
        const back = this.turn === 'w' ? 16 : -16;
        const pawn = this.turn === 'w' ? 'P' : 'p';
        for (const d of [back - 1, back + 1]) {
          const sq = this.ep + d;
          if (!(sq & 0x88) && this.board[sq] === pawn) ep = name(this.ep);
        }
      }
      return `${this.placement()} ${this.turn} ${this.castling} ${ep}`;
    }

    attacked(sq, by) {
      const b = this.board;
      const as = (t) => (by === 'w' ? t.toUpperCase() : t);
      const back = by === 'w' ? 16 : -16;
      for (const d of [back - 1, back + 1]) {
        if (!((sq + d) & 0x88) && b[sq + d] === as('p')) return true;
      }
      for (const t of ['n', 'k']) {
        for (const d of DIRS[t]) {
          if (!((sq + d) & 0x88) && b[sq + d] === as(t)) return true;
        }
      }
      for (const t of ['b', 'r']) {
        for (const d of DIRS[t]) {
          let s = sq + d;
          while (!(s & 0x88) && !b[s]) s += d;
          if (!(s & 0x88) && (b[s] === as(t) || b[s] === as('q'))) return true;
        }
      }
      return false;
    }

    inCheck(color = this.turn) {
      return this.attacked(this.kings[color], other(color));
    }

    pseudo() {
      const b = this.board;
      const us = this.turn;
      const them = other(us);
      const out = [];
      const add = (from, to, extra) =>
        out.push({ from, to, piece: b[from], captured: b[to], promo: null, flag: null, ...extra });

      for (let from = 0; from < 120; from++) {
        if (from & 0x88) continue;
        const p = b[from];
        if (!p || colorOf(p) !== us) continue;
        const t = p.toLowerCase();

        if (t === 'p') {
          const fwd = us === 'w' ? -16 : 16;
          const startRank = us === 'w' ? 6 : 1;
          const lastRank = us === 'w' ? 0 : 7;
          const push = (to, extra) => {
            if (to >> 4 === lastRank) for (const promo of 'qrbn') add(from, to, { promo });
            else add(from, to, extra);
          };
          if (!b[from + fwd]) {
            push(from + fwd);
            if (from >> 4 === startRank && !b[from + 2 * fwd]) add(from, from + 2 * fwd, { flag: 'double' });
          }
          for (const d of [fwd - 1, fwd + 1]) {
            const to = from + d;
            if (to & 0x88) continue;
            if (b[to] && colorOf(b[to]) === them) push(to);
            else if (to === this.ep) add(from, to, { flag: 'ep', captured: b[to - fwd] });
          }
          continue;
        }

        for (const d of DIRS[t]) {
          let to = from + d;
          while (!(to & 0x88)) {
            if (!b[to]) add(from, to);
            else {
              if (colorOf(b[to]) === them) add(from, to);
              break;
            }
            if (!SLIDES[t]) break;
            to += d;
          }
        }

        if (t === 'k') {
          const [k, q] = us === 'w' ? ['K', 'Q'] : ['k', 'q'];
          const safe = (sq) => !this.attacked(sq, them);
          if (this.castling.includes(k) && !b[from + 1] && !b[from + 2] &&
              safe(from) && safe(from + 1) && safe(from + 2)) {
            add(from, from + 2, { flag: 'castle' });
          }
          if (this.castling.includes(q) && !b[from - 1] && !b[from - 2] && !b[from - 3] &&
              safe(from) && safe(from - 1) && safe(from - 2)) {
            add(from, from - 2, { flag: 'castle' });
          }
        }
      }
      return out;
    }

    moves() {
      const us = this.turn;
      return this.pseudo().filter((m) => {
        this.make(m);
        const ok = !this.inCheck(us);
        this.unmake();
        return ok;
      });
    }

    // Low-level make/unmake, used by search. play()/undo() also track repetition.
    make(m) {
      const b = this.board;
      const us = this.turn;
      this.history.push({ m, castling: this.castling, ep: this.ep, half: this.half });
      b[m.from] = null;
      b[m.to] = m.promo ? (us === 'w' ? m.promo.toUpperCase() : m.promo) : m.piece;
      if (m.flag === 'ep') b[m.to + (us === 'w' ? 16 : -16)] = null;
      if (m.flag === 'castle') {
        const [rf, rt] = m.to > m.from ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
        b[rt] = b[rf];
        b[rf] = null;
      }
      const t = m.piece.toLowerCase();
      if (t === 'k') this.kings[us] = m.to;
      if (this.castling) {
        for (const r of (CASTLE_SQUARES[m.from] || '') + (CASTLE_SQUARES[m.to] || '')) {
          this.castling = this.castling.replace(r, '');
        }
      }
      this.ep = m.flag === 'double' ? (m.from + m.to) / 2 : -1;
      this.half = t === 'p' || m.captured ? 0 : this.half + 1;
      if (us === 'b') this.full++;
      this.turn = other(us);
    }

    unmake() {
      const { m, castling, ep, half } = this.history.pop();
      const b = this.board;
      this.turn = other(this.turn);
      const us = this.turn;
      b[m.from] = m.piece;
      b[m.to] = m.captured;
      if (m.flag === 'ep') {
        b[m.to] = null;
        b[m.to + (us === 'w' ? 16 : -16)] = m.captured;
      }
      if (m.flag === 'castle') {
        const [rf, rt] = m.to > m.from ? [m.to + 1, m.to - 1] : [m.to - 2, m.to + 1];
        b[rf] = b[rt];
        b[rt] = null;
      }
      if (m.piece.toLowerCase() === 'k') this.kings[us] = m.from;
      this.castling = castling;
      this.ep = ep;
      this.half = half;
      if (us === 'b') this.full--;
      return m;
    }

    play(m) {
      this.make(m);
      this.keys.push(this.key());
    }

    undo() {
      if (!this.history.length) return null;
      this.keys.pop();
      return this.unmake();
    }

    // Find a legal move from "e2e4" / "e7e8q" notation.
    find(uci) {
      return this.moves().find((m) => Chess.uci(m) === uci) || null;
    }

    san(m) {
      const t = m.piece.toLowerCase();
      let s;
      if (m.flag === 'castle') s = m.to > m.from ? 'O-O' : 'O-O-O';
      else if (t === 'p') {
        s = (m.captured ? name(m.from)[0] + 'x' : '') + name(m.to);
        if (m.promo) s += '=' + m.promo.toUpperCase();
      } else {
        const rivals = this.moves().filter((o) => o.piece === m.piece && o.to === m.to && o.from !== m.from);
        let from = '';
        if (rivals.length) {
          const sq = name(m.from);
          if (!rivals.some((o) => (o.from & 7) === (m.from & 7))) from = sq[0];
          else if (!rivals.some((o) => o.from >> 4 === m.from >> 4)) from = sq[1];
          else from = sq;
        }
        s = t.toUpperCase() + from + (m.captured ? 'x' : '') + name(m.to);
      }
      this.make(m);
      if (this.inCheck()) s += this.moves().length ? '+' : '#';
      this.unmake();
      return s;
    }

    insufficient() {
      const minors = [];
      for (let sq = 0; sq < 120; sq++) {
        if (sq & 0x88) continue;
        const p = this.board[sq];
        if (!p || p === 'K' || p === 'k') continue;
        const t = p.toLowerCase();
        if (t !== 'b' && t !== 'n') return false;
        minors.push({ t, shade: ((sq >> 4) + (sq & 7)) & 1 });
      }
      if (minors.length < 2) return true;
      return minors.every((m) => m.t === 'b' && m.shade === minors[0].shade);
    }

    // null while the game is on, otherwise { winner: 'w' | 'b' | null, reason }.
    result() {
      if (!this.moves().length) {
        return this.inCheck()
          ? { winner: other(this.turn), reason: 'checkmate' }
          : { winner: null, reason: 'stalemate' };
      }
      if (this.insufficient()) return { winner: null, reason: 'insufficient material' };
      const now = this.keys[this.keys.length - 1];
      if (this.keys.filter((k) => k === now).length >= 3) return { winner: null, reason: 'repetition' };
      if (this.half >= 100) return { winner: null, reason: 'the 50-move rule' };
      return null;
    }
  }

  Chess.uci = (m) => name(m.from) + name(m.to) + (m.promo || '');
  Chess.squareName = name;
  Chess.parse = parse;
  Chess.colorOf = colorOf;
  Chess.other = other;

  root.Chess = Chess;
  if (typeof module !== 'undefined') module.exports = Chess;
})(typeof self !== 'undefined' ? self : globalThis);
