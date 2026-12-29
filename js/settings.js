// Preferences and sound.
(function (root) {
  const BOARDS = { green: 'Green', brown: 'Brown', blue: 'Blue', gray: 'Gray', purple: 'Purple', sand: 'Sand' };
  const old = { wood: 'brown' };
  const settings = {
    board: 'green', theme: 'dark', notation: 'figurine', sound: true, hints: true, coords: true, animate: true,
    highlight: true, autoQueen: false, premoves: true, confirmResign: true, chat: true, alerts: true, ...store.get('settings'),
  };
  settings.board = old[settings.board] || (BOARDS[settings.board] ? settings.board : 'green');
  if (settings.theme === 'system' && !store.get('v2')) settings.theme = 'dark';

  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  function apply() {
    const dark = settings.theme === 'dark' || (settings.theme === 'system' && darkQuery.matches);
    const doc = document.documentElement.dataset;
    doc.theme = dark ? 'dark' : 'light';
    doc.board = settings.board;
    doc.coords = settings.coords;
    doc.animate = settings.animate;
    doc.highlight = settings.highlight;
    document.querySelector('meta[name=theme-color]').content = dark ? '#262522' : '#ffffff';
  }
  darkQuery.addEventListener('change', apply);

  /* ---------- The dialog ---------- */
  const toggle = (name, label) => `<label class="toggle">${label}<input type="checkbox" name="${name}"></label>`;
  const segment = (name, legend, options) => `<fieldset class="field"><legend>${legend}</legend><div class="segmented">${options.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const box = $('settings');
  box.querySelector('.body').innerHTML = `
    <fieldset class="field"><legend>Board</legend><div class="swatches">${Object.entries(BOARDS).map(([v, t]) => `<label><input type="radio" name="board" value="${v}"><span class="swatch" data-board="${v}"></span>${t}</label>`).join('')}</div></fieldset>
    ${segment('theme', 'Appearance', [['dark', 'Dark'], ['light', 'Light'], ['system', 'Match device']])}
    ${segment('notation', 'Move list', [['figurine', 'Pieces'], ['text', 'Letters']])}
    <div class="toggles">
      ${toggle('sound', 'Sounds')}${toggle('coords', 'Coordinates')}${toggle('hints', 'Show legal moves')}${toggle('highlight', 'Highlight last move')}
      ${toggle('animate', 'Animate pieces')}${toggle('premoves', 'Premoves')}${toggle('autoQueen', 'Always promote to queen')}${toggle('confirmResign', 'Confirm resignation and draw offers')}${toggle('chat', 'Chat in online games')}${toggle('alerts', 'Show challenges as they arrive')}
    </div>
    <button class="btn" type="button" data-coach>Choose your coach</button>
    <p class="fine">Chess Fun is a fan project. It is not affiliated with Chess.com or Lichess.</p>`;
  const listeners = [];
  box.querySelectorAll('input').forEach((el) => {
    if (el.type === 'checkbox') el.checked = settings[el.name];
    else el.checked = settings[el.name] === el.value;
    el.addEventListener('change', () => {
      settings[el.name] = el.type === 'checkbox' ? el.checked : el.value;
      store.set('settings', settings);
      apply();
      if (el.name === 'sound' && el.checked) sound('move');
      listeners.forEach((fn) => fn());
    });
  });

  /* ---------- Sound: short synthesized wood taps ---------- */
  let audio;
  let noise;
  function knock(at, { pitch = 150, bright = 1450, volume = 0.55, length = 0.07 }) {
    const click = audio.createBufferSource();
    const band = audio.createBiquadFilter();
    const loud = audio.createGain();
    click.buffer = noise;
    band.type = 'bandpass';
    band.frequency.value = bright;
    band.Q.value = 0.9;
    loud.gain.setValueAtTime(volume, at);
    loud.gain.exponentialRampToValueAtTime(0.001, at + length * 0.6);
    click.connect(band).connect(loud).connect(audio.destination);
    click.start(at, 0, length);
    tone(at, pitch, volume * 0.8, length * 1.6, 0.6);
  }
  function tone(at, freq, volume, length, slide = 1, type = 'sine') {
    const osc = audio.createOscillator();
    const loud = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * slide, at + length);
    loud.gain.setValueAtTime(volume, at);
    loud.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(loud).connect(audio.destination);
    osc.start(at);
    osc.stop(at + length + 0.02);
  }
  const SOUNDS = {
    move: (t) => knock(t, {}),
    capture: (t) => { knock(t, { pitch: 210, bright: 2900, volume: 0.65, length: 0.05 }); knock(t + 0.035, { pitch: 115, bright: 1100, volume: 0.65 }); },
    castle: (t) => { knock(t, {}); knock(t + 0.11, { pitch: 170 }); },
    check: (t) => { knock(t, { bright: 2300 }); tone(t + 0.03, 780, 0.16, 0.16); },
    promote: (t) => { knock(t, {}); tone(t + 0.04, 520, 0.16, 0.1); tone(t + 0.12, 780, 0.16, 0.16); },
    premove: (t) => knock(t, { bright: 1200, volume: 0.25, length: 0.04 }),
    illegal: (t) => { tone(t, 190, 0.22, 0.09, 0.8, 'triangle'); tone(t + 0.1, 170, 0.22, 0.12, 0.8, 'triangle'); },
    start: (t) => { tone(t, 440, 0.16, 0.14); tone(t + 0.12, 660, 0.16, 0.22); },
    end: (t) => { tone(t, 523, 0.18, 0.2); tone(t + 0.14, 392, 0.18, 0.24); tone(t + 0.3, 330, 0.2, 0.4); },
    low: (t) => { for (const d of [0, 0.12, 0.24]) tone(t + d, 900, 0.16, 0.07); },
    right: (t) => { tone(t, 660, 0.16, 0.12); tone(t + 0.09, 990, 0.16, 0.22); },
    note: (t) => { tone(t, 587, 0.14, 0.16); tone(t + 0.13, 880, 0.14, 0.3); },
    wrong: (t) => { tone(t, 220, 0.2, 0.18, 0.7, 'triangle'); },
  };
  function sound(kind) {
    if (!settings.sound || !SOUNDS[kind]) return;
    try {
      if (!audio) {
        audio = new AudioContext();
        noise = audio.createBuffer(1, audio.sampleRate / 5, audio.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (audio.state === 'suspended') audio.resume();
      SOUNDS[kind](audio.currentTime + 0.01);
    } catch { /* no audio available */ }
  }
  // The right sound for a move that has just been played on `g`.
  sound.forMove = (m, g, over) => sound(over ? 'end' : g.inCheck() ? 'check' : m.promo ? 'promote' : m.captured ? 'capture' : m.flag === 'castle' ? 'castle' : 'move');

  root.settings = settings;
  root.sound = sound;
  root.Settings = { open: () => box.showModal(), onChange: (fn) => listeners.push(fn) };
  apply();
})(self);
