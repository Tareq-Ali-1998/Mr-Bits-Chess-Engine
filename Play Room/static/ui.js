const paths = {
  play: 'M10 8h4a3 3 0 1 0-4 0ZM10 8c.4 3-.3 6-3 8h10c-2.7-2-3.4-5-3-8M8 9h8M6 16l-1 4h14l-1-4Z',
  history: 'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
  volume: 'M3 9h4l5-4v14l-5-4H3ZM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6m0-6-6 6',
  palette: 'M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 2-2c0-1-1.5-1.9-1.5-3a2 2 0 0 1 2-2h2A3.5 3.5 0 0 0 21 10.5C21 6 17 3 12 3ZM7 11h.5M10 7.5h.5M15 7.5h.5M17.8 10.5h.4M8 15h.4',
  settings: 'm9.5 4 .6-2h3.8l.6 2 2 .9 2-.9 2.6 2.7-1 2 .9 2 2 .6v3.1l-2 .6-.9 1.8 1 1.8-2.7 2.5-2-.9-1.9.7-.6 2h-3.8l-.6-2-2-.8-1.8.9L3 18.4l.9-1.9L3 14.6l-2-.5v-3.2l2-.6.9-2-.9-2 2.6-2.5 1.9 1zM15.5 12.3a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  cpu: 'M6 5h12a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM9 9h6v6H9ZM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  sliders: 'M3 6h10m4 0h4M3 12h3m4 0h11M3 18h9m4 0h5M13 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0ZM6 12a2 2 0 1 1 4 0 2 2 0 1 1-4 0Zm6 6a2 2 0 1 1 4 0 2 2 0 1 1-4 0Z',
  watch: 'M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM10 2h4m-2 4V3m6 5 2-2m-8 8 3-4',
  layers: 'm12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  fish: 'M6 12s4-6 9-6 7 6 7 6-3 6-7 6-9-6-9-6ZM6 12 2 7v10l4-5Zm12-1h.2M15 6q-4 6 0 12',
  activity: 'M2 13h5l3-9 4 16 3-10 2 3h3',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.4',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1m-1 6h1',
  undo: 'M9 5 3 11l6 6m-6-6h11a6 6 0 0 1 6 6v2',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  first: 'M6 5v14M17 6l-6 6 6 6', last: 'M18 5v14M7 6l6 6-6 6',
  left: 'm15 6-6 6 6 6', right:'m9 6 6 6-6 6', down:'m6 9 6 6 6-6',
  plus:'M5 12h14M12 5v14', minus:'M5 12h14', close:'m6 6 12 12M6 18 18 6',
  flip:'M3 10a9 9 0 0 1 15-5l3 3M21 3v5h-5M21 14a9 9 0 0 1-15 5l-3-3M3 21v-5h5',
  pause:'M8 5v14M16 5v14', resume:'M6 4v16l13-8Z',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  check:'M4 12l5 5L20 6', copy:'M9 9h12v12H9zM5 15H3V3h12v2',
};
export const $ = id => document.getElementById(id);
export const icon = name => '<svg aria-hidden="true" class="symbol" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>';
export function icons(root = document) {
  root.querySelectorAll('[data-icon]').forEach(i => i.outerHTML = icon(i.dataset.icon));
}
export function escape(value) {
  const span = document.createElement('span');
  span.textContent = String(value ?? '');
  return span.innerHTML.replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
export const pieceUrl = piece => '/pieces/' + (piece === piece.toUpperCase() ? 'w' : 'b') + piece.toUpperCase() + '.svg';
export const pieceIcon = piece => '<img alt="" draggable="false" src="' + pieceUrl(piece) + '">';
export function avatar(robot) {
  const shape = robot
    ? '<path d="M20 12V7" stroke="#203a34" stroke-width="2.3"/><circle cx="20" cy="6.5" r="2.3" fill="#203a34"/><rect x="5" y="18" width="30" height="9" rx="3" fill="#368b71"/><rect x="8" y="12" width="24" height="19" rx="7" fill="#184a40"/><rect x="11" y="16" width="18" height="10" rx="4.5" fill="#112f2a"/><path d="M16 20v2m8-2v2" stroke="#b2ffdb" stroke-width="2.8" stroke-linecap="round"/>'
    : '<circle cx="20" cy="15" r="7" fill="#505e87"/><path d="M6 36c0-7 6-12 14-12s14 5 14 12v5H6" fill="#505e87"/>';
  return '<svg class="avatar ' + (robot ? 'robot' : 'human') + '" aria-hidden="true" viewBox="0 0 40 40">' + shape + '</svg>';
}
export function formatClock(seconds) {
  if (seconds == null) return '∞';
  const n = Math.max(0, Math.ceil(seconds));
  const pad = v => String(v).padStart(2, '0');
  if (n >= 3600) return Math.floor(n / 3600) + ':' + pad(Math.floor(n / 60) % 60) + ':' + pad(n % 60);
  if (seconds < 10 && seconds > 0) return '0:' + (Math.ceil(seconds * 10) / 10).toFixed(1).padStart(4,'0');
  return pad(Math.floor(n / 60)) + ':' + pad(n % 60);
}
export function scoreText(score) {
  if (!score || score.error) return '—';
  if (score.mate != null) return (score.mate < 0 ? '−' : '+') + 'M' + (score.terminal ? '' : Math.abs(score.mate));
  return (score.cp > 0 ? '+' : '') + (score.cp / 100).toFixed(2);
}
export function stepper(container, id, title, min, max, step, onChange) {
  container.innerHTML = '<button type="button" title="Decrease ' + title + '" aria-label="Decrease ' + title + '">' + icon('minus') +
    '</button><input id="' + id + '" aria-label="' + title + '" type="number" min="' + min + '" max="' + max +
    '" step="' + step + '" required><button type="button" title="Increase ' + title + '" aria-label="Increase ' + title + '">' + icon('plus') + '</button>';
  const input = container.querySelector('input');
  const [minus, plus] = container.querySelectorAll('button');
  function update(value) {
    input.value = value;
    minus.disabled = value <= min;
    plus.disabled = value >= max;
  }
  function apply() {
    if (input.checkValidity()) {
      update(input.valueAsNumber);
      onChange(input.valueAsNumber);
    } else input.reportValidity();
  }
  input.onchange = apply;
  input.onkeydown = event => { if (event.key === 'Enter') input.blur(); };
  minus.onclick = () => {input.stepDown(); apply();};
  plus.onclick = () => {input.stepUp(); apply();};
  return update;
}
let audio;
export function unlockAudio() {
  if (localStorage.getItem('muted') === '1' || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
}
export function sound(capture, check) {
  if (!audio || localStorage.getItem('muted') === '1') return;
  const pulse = (frequency, duration, volume, delay) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + delay;
    osc.frequency.setValueAtTime(frequency, t);
    osc.frequency.exponentialRampToValueAtTime(frequency * .6, t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
  };
  pulse(capture ? 310 : 430, .095, .20, 0);
  pulse(920, .046, .074, .004);
  if (capture) pulse(225, .11, .18, .048);
  if (check) pulse(980, .28, .082, .12);
}
