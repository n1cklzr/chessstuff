// Original flat piece set. Each drawing takes its fill and line colours from CSS.
(function (root) {
  const BASE = '<path d="M12.5 31.5c-1.6 1.6-2.2 4-2.2 7h24.4c0-3-.6-5.4-2.2-7z"/>';
  const SHAPES = {
    p: '<path d="M22.5 9a5.4 5.4 0 0 1 3.5 9.5c2.3.9 3.4 2.4 3.4 4h-3.1c.4 4.8 2.2 8 6.2 11 1.5 1 2 2.5 2 5h-24c0-2.5.5-4 2-5 4-3 5.8-6.2 6.2-11h-3.1c0-1.6 1.1-3.1 3.4-4A5.4 5.4 0 0 1 22.5 9z"/>',
    r: '<path d="M11 8.5h5V12h4V8.5h5V12h4V8.5h5v7.5l-3.5 3v11.5l3 3H36v5H9v-5h2.5l3-3V19L11 16z"/><path class="line" d="M14.5 19h16M14.5 30.5h16"/>',
    n: '<path d="M20.5 6.5l3 4C32 12.5 36 21 35.5 38.5h-22c0-6.5 3.5-9.5 7.5-13.5-2.5 1-4.5 1-6.5 2.5-1.5 1.5-3 2.5-5 1.5S7 26 8 24l6-9.5c.5-2.5 2-3.5 4-4.5z"/><circle class="dot" cx="17.8" cy="16.3" r="1.5"/><path class="line" d="M27 15.5c3.5 4 4.8 10 4.8 18.5"/>',
    b: '<path d="M22.5 10.5c5 3.3 8 7.5 8 12 0 3-1.3 5.3-3.3 7.3l1 3.7c4.3 0 6.3 2 6.3 5h-24c0-3 2-5 6.3-5l1-3.7c-2-2-3.3-4.3-3.3-7.3 0-4.5 3-8.7 8-12z"/><circle cx="22.5" cy="8.3" r="2.6"/><path class="line" d="M17.8 29.8h9.4M22.5 16v8M18.5 20h8"/>',
    q: '<path d="M9 14.5l6 8.5 1.5-12 6 11 6-11L30 23l6-8.5-3.5 17h-20z"/>' + BASE +
      '<circle cx="8.7" cy="13" r="2.3"/><circle cx="16.5" cy="9" r="2.3"/><circle cx="28.5" cy="9" r="2.3"/><circle cx="36.3" cy="13" r="2.3"/>',
    k: '<path class="cross" d="M22.5 5v10M18.8 8.5h7.4"/><path d="M22.5 17c2-3.7 5.3-4.9 8.3-4.4 4.2.7 6.7 4.2 6.2 8.4-.5 4-2.7 7-4.5 10.5h-20C10.7 28 8.5 25 8 21c-.5-4.2 2-7.7 6.2-8.4 3-.5 6.3.7 8.3 4.4z"/>' + BASE +
      '<path class="line" d="M22.5 17v14.5"/>',
  };

  root.pieceSVG = (p) => {
    const side = p === p.toUpperCase() ? 'white' : 'black';
    return `<svg class="pc ${side}" viewBox="0 0 45 45" aria-hidden="true">${SHAPES[p.toLowerCase()]}</svg>`;
  };
})(self);
