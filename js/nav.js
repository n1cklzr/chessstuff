// Pages live in the address after the #, so Back and links work as expected.
// A page has a layout: 'board' (board plus side panel) or 'page' (full width).
(function (root) {
  const pages = {};
  let current = null; // { name, arg, page }
  const watchers = [];

  function parse() {
    const path = decodeURIComponent(location.hash.slice(1)) || 'home';
    if (pages[path]) return { name: path, arg: null };
    const at = path.indexOf('/');
    const name = at < 0 ? path : path.slice(0, at);
    return pages[name] ? { name, arg: at < 0 ? null : path.slice(at + 1) } : { name: 'home', arg: null };
  }

  function show() {
    const { name, arg } = parse();
    if (current && current.name === name && current.arg === arg) return;
    const page = pages[name];
    if (current && current.page.leave) current.page.leave();
    if ($('modal').open) $('modal').close();
    current = { name, arg, page };
    const main = $('main');
    main.dataset.layout = page.layout;
    main.dataset.phone = page.phone || 'panel';
    main.dataset.page = name.split('/')[0];
    document.body.dataset.focus = page.layout === 'board' && page.phone === 'board'; // phones give the board the whole screen
    document.title = page.title ? `${page.title} - Chess Fun` : 'Chess Fun';
    for (const a of document.querySelectorAll('[data-tab]')) {
      if (a.dataset.tab === page.tab || (a.dataset.tab === 'more' && ['analysis', 'watch', 'friends', 'profile', 'more'].includes(page.tab))) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    if (page.layout === 'board') {
      Board.on.move = () => {};
      Board.on.click = null;
      UI.evalbar(null);
    }
    const el = page.layout === 'board' ? $('panel') : $('page');
    el.className = `${page.layout === 'board' ? 'panel' : 'page'} p-${name.replace('/', '-')}`;
    el.onclick = el.onkeydown = el.onsubmit = el.onchange = el.oninput = null;
    el.lastHTML = null;
    el.textContent = '';
    window.scrollTo(0, 0);
    page.enter(el, arg);
    watchers.forEach((fn) => fn());
  }

  root.Nav = {
    add(name, page) { pages[name] = page; },
    // `replace` swaps the current history entry instead of adding one.
    go(path, { replace = false } = {}) {
      const hash = '#' + path.split('/').map(encodeURIComponent).join('/');
      if (location.hash === hash) { show(); return; }
      if (replace) { history.replaceState(null, '', hash); show(); }
      else { location.hash = hash; show(); } // at once, not when the browser gets round to it
    },
    // Draw the current page again from scratch.
    again() { const c = current; current = null; if (c && c.page.leave) c.page.leave(); show(); },
    at: () => current && current.name,
    onShow: (fn) => watchers.push(fn),
    start() { window.addEventListener('hashchange', show); show(); },
  };
})(self);
