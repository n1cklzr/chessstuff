// Draws bot portraits, 64 x 64, from a short description such as
// 'skin=tan hair=short hc=black top=#c33 beard=full glasses'.
(function (root) {
  const INK = '#2a2622';
  const SKIN = { pale: '#f6d7c3', light: '#eec3a2', tan: '#d9a27a', olive: '#c98f63', brown: '#a56b43', dark: '#74462d' };
  const HAIR = { black: '#26201f', brown: '#5a3825', chestnut: '#7d4a2b', blond: '#dcb35c', red: '#b9502a', gray: '#a5a3a0', white: '#e9e6e1', auburn: '#8a3b25', pink: '#d96a94', blue: '#4b7fb8' };
  const p = (d, f, more = '') => `<path d="${d}" fill="${f}" ${more}/>`;
  const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
  const e = (x, y, rx, ry, f) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"/>`;
  const l = (d, s, w = 1.6) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  function shade(hex, k) {
    const n = parseInt(hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1), 16);
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0');
    return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
  }

  // [behind the head, in front of it]
  const CAP = 'M18.5 31C16.5 17 23 11 32 11s15.5 6 13.5 20c-1-5-2.5-8-4-9.5-6 2-13 2-19 0-1.5 1.5-3 4.5-4 9.500z';
  const STYLES = {
    bald: () => ['', ''],
    buzz: (h) => ['', p('M19 29c-1-11 4.5-16 13-16s14 5 13 16c-1.5-6-5-9-13-9s-11.5 3-13 9z', h)],
    short: (h) => ['', p(CAP, h)],
    side: (h) => ['', p('M18.5 31C16 17 22 10.5 33 10.500c9 0 14.5 6 12.5 20.5-.8-5-2-8-4-10-6 1-13-.5-16.5-4-1 5-4.5 8-6.5 14z', h)],
    quiff: (h) => ['', p('M18.5 30C17 20 20 15 25 12c5-5 17-5 20 2 1.5 4 1.5 10 .5 16-1-5-2.5-8-4.5-9-6 1-12 0-16-2-3 2-5 5-6.5 11z', h)],
    spiky: (h) => ['', p('M18.5 30c-2-7-1-11 0-14l4 2 1-7 5 4 3-7 3.5 6.5 5.5-4 .5 7 4.5-1c1 3 1.5 8-.5 13.5-1-4-2.5-6.5-4.5-8-6 1.5-12 1.5-17 0-2.5 2-4 4.5-5 8z', h)],
    curly: (h) => ['', [[20, 23], [22, 16.5], [28, 12.5], [35, 12], [41, 15.5], [44, 22]].map(([x, y]) => c(x, y, 5.5, h)).join('')],
    afro: (h) => [c(32, 24, 19, h), p('M19.5 28c1-6 5-9 12.5-9s11.5 3 12.5 9c0-10-4-14-12.5-14S19.5 18 19.5 28z', h)],
    long: (h) => [p('M15 52C13 28 15 10 32 10s19 18 17 42c-4 3-9 3-11 1H26c-2 2-7 2-11-1z', h), p('M18.5 32c-1-13 5-18 13.5-18s14.5 5 13.5 18c-2-5-6-7-9-13-4 6-12 7-18 13z', h)],
    straight: (h) => [p('M15.5 55V28c0-12 6-18 16.5-18s16.5 6 16.5 18v27H38V40H26v15z', h), p('M18.5 32V26c0-8 5-13 13.5-13s13.5 5 13.5 13v6c-1.5-5-2.5-8-4-10h-19c-1.5 2-2.5 5-4 10z', h)],
    bob: (h) => [p('M15 42C13 22 18 10 32 10s19 12 17 32c-3 3-7 3-9 0H24c-2 3-6 3-9 0z', h), p('M18.5 30c0-11 5-16 13.5-16s13.5 5 13.5 16c-3-3-5-5-6-8H24c-1 3-2.5 5-5.5 8z', h)],
    bun: (h) => [c(32, 8.5, 6.5, h), p(CAP, h)],
    pony: (h) => [p('M43 14c9 1 12 12 8 27-1 3-5 3-5 0 1-9 0-15-5-19z', h), p(CAP, h)],
    braids: (h) => [p('M18 26c-5 6-5 18-3 28l6-1c-1-9-1-16 1-22zM46 26c5 6 5 18 3 28l-6-1c1-9 1-16-1-22z', h), p('M18.5 31C17 17 23 11.5 32 11.500S47 17 45.5 31c-1.5-6-6-9-13.5-13-7.5 4-12 7-13.5 13z', h)],
    waves: (h) => [p('M14 50c4-4-1-8 1-13s0-9 2-14c2-8 8-13 15-13s13 5 15 13c2 5 0 9 2 14s-3 9 1 13c-4 5-10 4-12 1H26c-2 3-8 4-12-1z', h), p('M18.5 31c0-12 6-17 14-17 9 0 14 6 13 17-3-3-4-6-9-10-2 4-10 8-18 10z', h)],
    pixie: (h) => ['', p('M18 34c-2-15 4-23 14-23 11 0 16 8 14 22-1.5-4-2-7-3.5-9C36 26 28 24 25 19c-1 6-5 9-7 15z', h)],
    balding: (h) => ['', p('M18.5 33c-2-6-1-11 1.5-14 .5 4 .5 9-1.5 14zM45.5 33c2-6 1-11-1.5-14-.5 4-.5 9 1.5 14z', h)],
  };
  const HATS = {
    hijab: (k) => [p('M12 56C10 30 14 9 32 9s22 21 20 47z', k), `<path fill-rule="evenodd" d="M15 40C13 20 19 10 32 10s19 10 17 30c-2 9-8 15-17 15S17 49 15 40zm6-8c0 10 4 15.5 11 15.500S43 42 43 32c0-8-4-12.5-11-12.500S21 24 21 32z" fill="${k}"/>` + l('M20 45c5 7 17 8 25 1', shade(k, 0.8), 1.8)],
    turban: (k) => ['', p('M15 26C13 13 21 6 32 6s19 7 17 20c-5-4-10-6-17-6s-12 2-17 6z', k) + l('M17 20c8-6 18-9 26-10M20 13c8 1 18 4 27 10', shade(k, 0.8), 1.8)],
    cap: (k) => ['', p('M17.5 24C17 14 23 9 32 9s15 5 14.5 15z', k) + p('M17 24c8-3 24-3 37-.5 1 2-1 3.5-4 3-12-1.5-22-1.5-33 0z', shade(k, 0.75))],
    beanie: (k) => ['', p('M17 25C15 12 23 7.5 32 7.500S49 12 47 25z', k) + `<rect x="15.5" y="20.5" width="33" height="6.5" rx="3" fill="${shade(k, 0.8)}"/>` + c(32, 6.5, 3.5, shade(k, 1.25))],
    band: (k) => ['', p('M18 25c5-3.5 23-3.5 28 0v-4.500c-6-3.5-22-3.5-28 0z', k)],
    beret: (k) => ['', p('M14 20c1-9 10-13 21-12 9 1 14 5 13 11-1 4-6 4-16 3s-18 2-18-2z', k) + c(35, 7.5, 1.6, shade(k, 0.75))],
    bow: (k) => ['', p('M41 12l8-4v10zM41 12l-7-4v10z', k) + c(41, 13, 2.4, shade(k, 0.8))],
  };

  function person(spec) {
    const o = {};
    for (const w of spec.split(' ')) { const [k, v = true] = w.split('='); o[k] = v; }
    const skin = SKIN[o.skin] || SKIN.light;
    const hair = HAIR[o.hc] || HAIR.brown;
    const [back, front] = (STYLES[o.hair] || STYLES.short)(hair);
    const hat = o.hat ? HATS[o.hat](o.hatc || '#4b7fb8') : ['', ''];
    const top = o.top || '#5b7fa6';
    const dark = shade(skin, 0.86);
    const brow = o.hc === 'white' || o.hc === 'gray' ? '#8b8783' : shade(hair, 0.8);
    const old = o.old ? l('M24 38.500c-.8.6-1.2 1.5-1.3 2.300M40 38.500c.8.6 1.2 1.5 1.3 2.3', dark, 1.2) : '';
    const wear = {
      collar: p('M24 50l8 8 8-8 4 3-8 11h-8l-8-11z', '#fff') + p('M30.5 58h3l1.5 6h-6z', shade(top, 0.6)),
      hoodie: l('M24 51c1 6 5 8 8 8s7-2 8-8', shade(top, 0.75), 3) + l('M28 59v5M36 59v5', '#fff', 1.4),
      vneck: p('M25 49.500l7 9 7-9z', skin) + l('M24 49.500l8 10 8-10', shade(top, 0.75), 2),
      stripes: l('M9 58c12-4 34-4 46 0M8 63c14-4 34-4 48 0', shade(top, 1.35), 2.2),
      crew: l('M24.5 50.500c3 4 12 4 15 0', shade(top, 0.75), 2.2),
      scarf: p('M20 47c6 5 18 5 24 0l1 6c-7 5-19 5-26 0z', o.scarf || '#c9493f') + p('M37 52l6-1 2 13h-7z', shade(o.scarf || '#c9493f', 0.8)),
    }[o.wear || 'crew'];
    const fuzz = shade(hair, 0.82);
    const beard = {
      full: p('M19.5 32c0 15 5 20 12.5 20s12.5-5 12.5-20c-1.5 5-4 6-7 5.5-3-.8-8-.8-11 0-3 .5-5.5-.5-7-5.500z', fuzz) + p('M27.5 41.500c3 1.8 6 1.8 9 0-1 2.5-8 2.5-9 0z', '#8d3f36'),
      short: p('M20 34c.5 12 5 16 12 16s11.5-4 12-16c-1.5 4-3.5 5-6.5 4.5-3-.5-8-.5-11 0-3 .5-5-.5-6.5-4.500z', fuzz, 'fill-opacity=".55"'),
      goatee: p('M27.5 43h9c0 5-2 7-4.5 7s-4.5-2-4.5-7z', fuzz) + l('M27.5 39.500c2-1.3 7-1.3 9 0', fuzz, 1.8),
      tache: p('M25 40.500c1-3 5-3.5 7-2 2-1.5 6-1 7 2-2 .5-5 .3-7-.8-2 1.1-5 1.3-7 .8z', fuzz),
    }[o.beard] || '';
    const mouth = o.beard === 'full' ? '' : o.mood === 'smirk' ? l('M28.5 43.500c3 .8 5 0 7-1.5', '#8d3f36') : o.mood === 'flat' ? l('M28.5 43h7', '#8d3f36') : o.mood === 'grin' ? p('M26.5 41c3 1 8 1 11 0-.5 4-3 5.5-5.5 5.500s-5-1.5-5.5-5.500z', '#fff') + l('M26.5 41c3 1 8 1 11 0-.5 4-3 5.5-5.5 5.500s-5-1.5-5.5-5.500z', '#8d3f36', 1.2) : l('M27.5 42.500c2.5 2.3 6.5 2.3 9 0', '#8d3f36');
    const eyes = o.eyes === 'closed' ? l('M24 32c1 1.3 3 1.3 4 0M36 32c1 1.3 3 1.3 4 0', INK) : c(26.5, 32.5, 1.9, INK) + c(37.5, 32.5, 1.9, INK) + c(27.2, 31.8, 0.6, '#fff') + c(38.2, 31.8, 0.6, '#fff') + (o.lashes ? l('M23.2 31.500l1.2.5M40.8 31.500l-1.2.5', INK, 1.3) : '');
    const glasses = !o.glasses ? '' : o.glasses === 'dark' ? p('M20.5 29.500h10.500c0 5-2 7-5 7s-5.5-2-5.5-7zM33 29.500h10.500c0 5-2.5 7-5.5 7s-5-2-5-7z', INK) + l('M31 30.500h2', INK, 1.8)
      : `<g fill="#fff" fill-opacity=".18" stroke="${o.glasses === true ? '#3b3430' : o.glasses}" stroke-width="1.6">${o.square ? '<rect x="20.5" y="28.5" width="10" height="8" rx="2"/><rect x="33.5" y="28.5" width="10" height="8" rx="2"/>' : '<circle cx="26" cy="32.5" r="5"/><circle cx="38" cy="32.5" r="5"/>'}</g>` + l('M31 32h2', '#3b3430');
    const ears = c(19.5, 33, 2.8, skin) + c(44.5, 33, 2.8, skin) + (o.rings ? c(19.3, 37, 1.3, '#f0c64a') + c(44.7, 37, 1.3, '#f0c64a') : '');
    const covered = o.hat === 'hijab';
    return [o.bg || '#8fb0a4', (covered ? '' : back) + hat[0] + p('M5 64c1-10 10-14.5 27-14.500S58 54 59 64z', top) + p('M26 42h12v8.500c-3 4-9 4-12 0z', dark) + wear + (covered ? '' : ears)
      + p('M19.5 28c0-10 5-14 12.5-14s12.5 4 12.5 14c0 11-5 19.5-12.5 19.500S19.5 39 19.5 28z', skin)
      + (o.cheeks ? e(24, 38, 2.5, 1.7, '#e98a7a55') + e(40, 38, 2.5, 1.7, '#e98a7a55') : '') + (o.freckles ? [[23, 37], [25.5, 38.5], [38.5, 38.5], [41, 37]].map(([x, y]) => c(x, y, 0.6, dark)).join('') : '')
      + old + beard + mouth + l('M32 34.500c-.8 1.7-1 2.8.6 3', shade(skin, 0.75), 1.4) + eyes + l('M23.5 28c1.5-1.3 4-1.3 5.5-.4M35 27.600c1.5-.9 4-.9 5.5.4', brow, 1.7)
      + (covered ? '' : front) + glasses + hat[1]];
  }
  root.drawPerson = person;
})(self);
