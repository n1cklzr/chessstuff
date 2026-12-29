// Phones and tablets: upright only, and no zooming on a double tap.
(function () {
  const touch = matchMedia('(hover: none) and (pointer: coarse)');
  // The screen's own direction, because an open keyboard can make an upright
  // window wider than it is tall. Older iPhones only have window.orientation.
  const sideways = () => (screen.orientation ? screen.orientation.type.startsWith('landscape') : Math.abs(window.orientation || 0) === 90);
  const turn = () => document.documentElement.classList.toggle('sideways', touch.matches && sideways());
  screen.orientation?.addEventListener?.('change', turn);
  for (const name of ['orientationchange', 'resize', 'pageshow']) addEventListener(name, turn);
  touch.addEventListener?.('change', turn);
  turn();

  // Safari does not always follow touch-action, so the second of two quick taps
  // is handled here: it still clicks, but the browser never sees a double tap.
  let start = null;
  let last = 0;
  document.addEventListener('touchstart', (ev) => {
    const t = ev.touches[0];
    start = ev.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: ev.timeStamp } : null;
  }, { passive: true });
  document.addEventListener('touchend', (ev) => {
    const t = ev.changedTouches[0];
    const tap = start && ev.timeStamp - start.at < 400 && Math.hypot(t.clientX - start.x, t.clientY - start.y) < 12;
    const quick = tap && ev.timeStamp - last < 400;
    last = tap ? ev.timeStamp : 0;
    if (!quick || !ev.cancelable || ev.defaultPrevented || ev.target.closest('input, select, textarea')) return;
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, detail: 1, clientX: t.clientX, clientY: t.clientY }));
  }, { passive: false });
  document.addEventListener('dblclick', (ev) => { if (!ev.target.closest('input, textarea')) ev.preventDefault(); });
})();
