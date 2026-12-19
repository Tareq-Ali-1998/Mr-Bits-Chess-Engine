import { $, escape, icons, pieceIcon } from './ui.js';
import { setTheme, themes } from './board.js';

const modal = $('modal');
const form = $('form');
$('closeModal').onclick = () => modal.close();
modal.addEventListener('click', event => {
  if (event.target === modal && !form.contains(document.elementFromPoint(event.clientX, event.clientY))) modal.close();
});
export function openDialog(title, content, accept) {
  $('modalTitle').textContent = title;
  $('content').innerHTML = content;
  $('formError').textContent = '';
  icons(modal);
  form.onsubmit = async event => {
    event.preventDefault();
    const submit = event.submitter;
    if (submit) submit.disabled = true;
    try {
      await accept?.(new FormData(form), submit?.value);
      modal.close();
    } catch (error) {
      $('formError').textContent = error.message;
    } finally {
      if (submit) submit.disabled = false;
    }
  };
  modal.showModal();
}
export function promotion(moves, color, send) {
  openDialog('Promote your pawn', '<div class="promotion">' + moves.map(uci => {
    const piece = color === 'white' ? uci[4].toUpperCase() : uci[4];
    const name = {q:'Queen',n:'Knight',b:'Bishop',r:'Rook'}[uci[4]];
    return `<button class="secondary" value="${uci}">${pieceIcon(piece)}${name}</button>`;
  }).join('') + '</div>', (_, uci) => send(uci));
}
export function configure(state, fresh, send) {
  const cfg = state.game.settings;
  const options = state.versions.map(v=>`<option ${cfg.kernel===v?'selected':''}>${v}</option>`).join('');
  const side = (value, label) => `<label><input type="radio" name="human_color" value="${value}" ${value===cfg.human_color?'checked':''}>
    <span>${value==='random'?'<i class="random-side"></i>':pieceIcon(value==='white'?'K':'k')}${label}</span></label>`;
  const numeric = (label, field, min, max, value=cfg[field], step=1) =>
    `<label>${label}<input type="number" name="${field}" required min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
  const clocks = fresh ? `<fieldset><legend>Play as</legend>
      <div class="sides">${side('white','White')}${side('random','Random')}${side('black','Black')}</div></fieldset>
    <fieldset><legend>Game clocks</legend>
      <div class="clock-presets">${[3,5,10,15,30,0].map(t=>`<button type="button" data-time="${t}">${t?t+' min':'Unlimited'}</button>`).join('')}</div>
      <div class="triple">
        ${numeric('Your minutes','human_time',0,1440,cfg.human_time/60,.1)}
        ${numeric('Engine minutes','engine_time',0,1440,cfg.engine_time/60,.1)}
        ${numeric('Increment (s)','increment',0,600)}
      </div><p class="hint">Zero minutes gives that side unlimited time.</p>
    </fieldset>` : '';
  openDialog(fresh?'New game':'Game settings', `
    <label>Player name<input name="human_name" type="text" value="${escape(cfg.human_name)}" maxlength="48" placeholder="You"></label>
    ${clocks}
    <div class="pair">
      <label>Kernel<select name="kernel">${options}</select></label>
      ${numeric('CPU cores','workers',1,state.max_workers)}
      ${numeric('Seconds per move','seconds',1,3600)}
      ${numeric('Stockfish opening moves','opening',0,200)}
    </div>
    <p class="hint">Stockfish plays the first N engine turns, then hands off to the kernel. Set 0 for a pure kernel game.</p>
    <label class="switch-line">Wait before each engine reply<input type="checkbox" role="switch" name="manual" ${cfg.manual?'checked':''}></label>
    <label class="switch-line">Stockfish takeover<input type="checkbox" role="switch" name="stockfish" ${cfg.stockfish?'checked':''}></label>
    <label class="switch-line">Hide evaluations until the game ends<input type="checkbox" role="switch" name="hide_evals" ${cfg.hide_evals?'checked':''}></label>
    <button class="primary full">${fresh?'Start game':'Save settings'}</button>
    `, async data => {
      const settings = Object.fromEntries(data);
      for (const key of ['workers','seconds','opening','increment']) {
        if (key in settings) settings[key] = Number(settings[key]);
      }
      for (const key of ['manual','stockfish','hide_evals']) settings[key] = data.has(key);
      if (fresh) {
        if (settings.human_color === 'random') settings.human_color = Math.random()<.5?'white':'black';
        for (const key of ['human_time','engine_time']) settings[key] = Math.round(Number(settings[key])*60);
      }
      await send(fresh?'new':'settings', {settings});
    });
  form.querySelectorAll('[data-time]').forEach(button => {
    button.onclick = () => {
      form.elements.human_time.value = button.dataset.time;
      form.elements.engine_time.value = button.dataset.time;
    };
  });
}
export function applyAppearance() {
  const colors = JSON.parse(localStorage.getItem('boardColors') || 'null') || themes.Meadow;
  setTheme(...colors);
  $('board').classList.toggle('no-coordinates', localStorage.getItem('coordinates') === '0');
  $('board').classList.toggle('no-hints', localStorage.getItem('hints') === '0');
  $('board').classList.toggle('no-last', localStorage.getItem('last') === '0');
  return colors;
}
export function appearance() {
  const initial = applyAppearance();
  const flags = {coordinates:'Board coordinates', hints:'Legal move markers', last:'Last move highlight'};
  const tiles = Object.entries(themes).map(([name,[a,b]]) =>
    `<button type="button" data-theme="${name}"><span class="swatch" style="--a:${a};--b:${b}"></span>${name}</button>`).join('');
  openDialog('Board theme', `<div class="themes">${tiles}</div>
    <div class="pair custom-colors">
      <label>Light squares<input type="color" id="lightColor" value="${initial[0]}"></label>
      <label>Dark squares<input type="color" id="darkColor" value="${initial[1]}"></label>
    </div>
    ${Object.entries(flags).map(([key,name])=>`<label class="switch-line">${name}<input type="checkbox" role="switch" name="${key}" ${localStorage.getItem(key)==='0'?'':'checked'}></label>`).join('')}
    <button class="primary full">Done</button>`);
  const show = colors => {
    $('lightColor').value = colors[0];
    $('darkColor').value = colors[1];
    for (const tile of form.querySelectorAll('[data-theme]')) {
      tile.setAttribute('aria-pressed', themes[tile.dataset.theme].join() === colors.join());
    }
    setTheme(...colors);
    localStorage.setItem('boardColors', JSON.stringify(colors));
  };
  for (const tile of form.querySelectorAll('[data-theme]')) tile.onclick = () => show(themes[tile.dataset.theme]);
  for (const key of ['lightColor','darkColor']) $(key).oninput = () => show([$('lightColor').value,$('darkColor').value]);
  for (const key of Object.keys(flags)) form.elements[key].onchange = event => {
    localStorage.setItem(key, event.target.checked?'1':'0');
    applyAppearance();
  };
  show(initial);
}
