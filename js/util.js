// Small shared helpers: storage, escaping, icons, messages and dialogs.
(function (root) {
  const $ = (id) => document.getElementById(id);
  const escape = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

  // Storage can be blocked (private mode, embeds), so never let it break play.
  const store = {
    get(key) { try { return JSON.parse(localStorage.getItem('chess.' + key)); } catch { return null; } },
    set(key, v) {
      try {
        if (v === null || v === undefined) localStorage.removeItem('chess.' + key);
        else localStorage.setItem('chess.' + key, JSON.stringify(v));
      } catch { /* not saved */ }
    },
  };

  const icon = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${ICON_PATHS[name]}"/></svg>`;

  // Coloured icons with some depth: a dark edge below and a lighter top half.
  const TONES = {
    play: ['#b2dd74', '#81b64c', '#456b2c'], learn: ['#a9c8f5', '#6c9fe6', '#33598f'], bell: ['#ffe27a', '#f7c631', '#a87c0c'], settings: ['#dedcd9', '#a9a6a2', '#605d59'], user: ['#dedcd9', '#a9a6a2', '#605d59'], puzzle: ['#ff9d5c', '#f0793a', '#a3431a'], review: ['#8fe0cf', '#26c2a3', '#13705d'], analysis: ['#a9d4f5', '#5ea9dd', '#2b6591'], watch: ['#a9d4f5', '#5ea9dd', '#2b6591'],
    friends: ['#ffc777', '#f4a23c', '#a1621a'], bot: ['#b9d6f2', '#7fa9d6', '#456c96'], bolt: ['#ffe27a', '#f7c631', '#a87c0f'], coach: ['#b2dd74', '#81b64c', '#456b2c'], handshake: ['#ffc777', '#f4a23c', '#a1621a'], board: ['#e2bd92', '#c79a6b', '#7b5632'],
    clock: ['#b2dd74', '#81b64c', '#456b2c'], calendar: ['#ff9b8c', '#ea6353', '#9a3024'], trophy: ['#ffe27a', '#f7c631', '#a87c0f'], bullet: ['#ffd27a', '#e0a12b', '#8a5d10'], sun: ['#ffd27a', '#f4a23c', '#a1621a'], crown: ['#ffe27a', '#f7c631', '#a87c0f'], home: ['#d9d5cf', '#a9a49e', '#6b6762'],
  };
  const icon3 = (name) => { const [top, main, low] = TONES[name]; const d = ICON_PATHS[name]; return `<svg class="ic i3" viewBox="0 0 24 25.5" aria-hidden="true"><path fill="${low}" transform="translate(0 1.5)" d="${d}"/><path fill="${main}" d="${d}"/><svg width="24" height="11.5" viewBox="0 0 24 11.5"><path fill="${top}" d="${d}"/></svg></svg>`; };

  // A short message at the top. `action` adds a button.
  let toastTimer = 0;
  function toast(text, { label, action, ms = 5000 } = {}) {
    const box = $('toast');
    box.innerHTML = `<span>${escape(text)}</span>${label ? `<button class="btn small green">${escape(label)}</button>` : ''}<button class="icon" aria-label="Close">${icon('close')}</button>`;
    if (label) box.children[1].addEventListener('click', () => { box.hidden = true; action(); });
    box.lastChild.addEventListener('click', () => { box.hidden = true; });
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { box.hidden = true; }, ms);
  }

  // Dialogs close with the x, Escape or a click outside.
  document.addEventListener('click', (ev) => {
    if (ev.target.matches('dialog') || ev.target.closest('[data-close]')) ev.target.closest('dialog').close();
  });

  const flag = (code) => (/^[A-Z]{2}(-[A-Z]{3})?$/.test(code || '') ? `<img class="flag" src="vendor/flags/${code}.svg" alt="" width="18" height="12" loading="lazy">` : '');
  const ago = (ms) => {
    const min = (Date.now() - ms) / 60000;
    if (min < 2) return 'just now';
    if (min < 60) return `${Math.floor(min)} min ago`;
    if (min < 1440) return `${Math.floor(min / 60)} hr ago`;
    if (min < 43200) return `${Math.floor(min / 1440)} days ago`;
    return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  };

  Object.assign(root, { $, escapeHTML: escape, store, icon, icon3, toast, flag, ago });
  document.querySelectorAll('[data-icon3]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon3(el.dataset.icon3)));
  document.querySelectorAll('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
})(self);
