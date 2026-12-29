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

  Object.assign(root, { $, escapeHTML: escape, store, icon, toast, flag, ago });
  document.querySelectorAll('[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
})(self);
