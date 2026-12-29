// Original piece set, 100 x 100. Fills come from the two gradients in index.html
// and the line colours from CSS, so pieces can be drawn at any size.
(function (root) {
  const FOOT = 'M20 90c0-5 1.5-8 6-9.500h48c4.5 1.5 6 4.5 6 9.500z';
  const SHAPES = {
    p: '<path d="M50 21a14.5 14.5 0 0 1 9.5 25.500c5 1.2 7.5 3.5 7.5 7h-7.500C60 65 64 74 72 80c4 3 5.5 5.5 5.5 10h-55c0-4.5 1.5-7 5.5-10 8-6 12-15 12.5-26.500H33c0-3.5 2.5-5.8 7.5-7A14.5 14.5 0 0 1 50 21z"/>',
    r: '<path d="M25 18h11v7h8.500v-7h11v7H64v-7h11v17l-7 6.5 2.5 33.5 6 5.500V90h-53v-9.500l6-5.500L32 41.5 25 35z"/><path class="line" d="M32.5 41.500h35M30 74.500h40"/>',
    n: '<path d="M45 12l6 8.500C70 24 80 41 79 90H26c0-16 8-22 17-31-6 2-10 2-14.5 5.5-3.5 3-7 5-11 2.500S14 58 17 53l12.5-20.500C31 26 34 23 39 20.500z"/><circle class="dot" cx="38.5" cy="35.5" r="3.2"/><path class="line" d="M58 31c9 9 12 23 12 43"/>',
    b: '<path d="M50 26c11 8 18.5 17.5 18.5 28 0 6.5-3 12-7.5 16.500l2 7.500H70c4.5 1.5 7 5 7 12H23c0-7 2.5-10.5 7-12h7l2-7.500c-4.5-4.5-7.5-10-7.5-16.5 0-10.5 7.5-20 18.5-28z"/><circle cx="50" cy="19" r="6.5"/><path class="line" d="M38.5 69.500h23M54 37l-7 14"/>',
    q: '<path d="M17 34l14 17 4-29 15 26 15-26 4 29 14-17-9 46.500H26z"/><path d="' + FOOT + '"/><circle cx="16" cy="30" r="5.5"/><circle cx="34" cy="19" r="5.5"/><circle cx="66" cy="19" r="5.5"/><circle cx="84" cy="30" r="5.5"/><path class="line" d="M30 68c13-4 27-4 40 0"/>',
    k: '<path d="M46 8h8v7.500h7.500v8H54V33h-8v-9.500h-7.500v-8H46z"/><path d="M50 40c5-9 13-12 20-11 10 1.5 16 10 14.5 20C83 60 77 69 74 80.500H26C23 69 17 60 15.5 49 14 39 20 30.5 30 29c7-1 15 2 20 11z"/><path d="' + FOOT + '"/><path class="line" d="M50 41v27M30 68.500c13-4 27-4 40 0"/>',
  };
  root.pieceSVG = (p) => {
    const side = p === p.toUpperCase() ? 'white' : 'black';
    return `<svg class="pc ${side}" viewBox="0 0 100 100" aria-hidden="true">${SHAPES[p.toLowerCase()]}</svg>`;
  };
})(self);
