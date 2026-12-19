import { $, escape, icon, scoreText } from './ui.js';

const engineName = value => ({stockfish:'Stockfish',mixed:'Mixed',original:'Original'})[value] || value;
function timeControl(settings) {
  const minutes = t => t ? Number((t / 60).toFixed(2)) : '∞';
  const h = minutes(settings.human_time), e = minutes(settings.engine_time);
  if (h === e && !settings.engine_time) return 'Unlimited';
  return h === e ? `${h}+${settings.increment}` : `${h} / ${e} min + ${settings.increment}s`;
}

export function gameChart(game, cursor, seek) {
  const plot = $('chart');
  plot.hidden = Boolean(game.settings.hide_evals && game.result === '*');
  if (plot.hidden) {
    plot.replaceChildren();
    return;
  }
  const all = [game, ...game.moves];
  const last = Math.max(1, game.moves.length);
  const x = i => 2 + i / last * 316;
  const y = score => 42 - 38 * Math.tanh(score.mate ? Math.sign(score.mate)*5 : score.cp/450);
  function series(key, color) {
    const points = [];
    const path = [];
    let connected = false;
    all.forEach((row, i) => {
      const score = row.evaluations?.[key];
      if (!score || score.error) {
        connected = false;
        return;
      }
      path.push((connected?'L':'M') + x(i) + ',' + y(score));
      connected = true;
      points.push([x(i),y(score)]);
    });
    return `<path d="${path.join(' ')}" fill="none" stroke="${color}" stroke-width="1.8" />
      ${points.map(([px,py])=>`<circle cx="${px}" cy="${py}" r="1.8" fill="${color}" />`).join('')}`;
  }
  plot.innerHTML = `<svg viewBox="0 0 320 84" preserveAspectRatio="none" aria-label="White evaluation by move">
    <path d="M0 42H320" stroke="#58636b" stroke-dasharray="3 3"/>
    ${series('kernel','#8fe1b0')}${series('stockfish','#92aff9')}
    <path d="M${x(cursor)} 0v84" stroke="#eeeeee" stroke-width="1.3"/>
    <path id="hoverLine" stroke="#99a4ae" stroke-dasharray="3 3" stroke-width="1"/></svg>
    <div id="hoverScore" hidden></div>`;
  const at = event => {
    const rect = plot.firstElementChild.getBoundingClientRect();
    const ratio = ((event.clientX-rect.left)/rect.width*320-2)/316;
    return Math.round(Math.max(0,Math.min(1,ratio))*game.moves.length);
  };
  plot.onclick = event => seek(at(event));
  plot.onpointermove = event => {
    const ply = at(event);
    const {san,evaluations} = all[ply];
    const tip = $('hoverScore');
    const label = ply ? Math.ceil(ply/2)+(ply%2?'. ':'… ')+san : 'Start';
    $('hoverLine').setAttribute('d',`M${x(ply)} 0v84`);
    tip.innerHTML = `<b>${escape(label)}</b><span>Bits ${scoreText(evaluations?.kernel)}</span><span>SF ${scoreText(evaluations?.stockfish)}</span>`;
    tip.hidden = false;
    tip.style.left = ply > game.moves.length / 2 ? '5px' : 'auto';
    tip.style.right = ply > game.moves.length / 2 ? 'auto' : '5px';
  };
  plot.onpointerleave = () => {
    if ($('hoverScore')) $('hoverScore').hidden = true;
    $('hoverLine')?.removeAttribute('d');
  };
}
export function historyPanel(openGame, fail) {
  let offset = 0, group = 'games', sequence = 0, delay;
  const list = $('results');
  function gameRow(g) {
    const engineWhite = g.settings.human_color === 'black';
    const won = g.result === (engineWhite?'1-0':'0-1');
    const status = g.result==='*'?'In progress':g.result==='1/2-1/2'?'Draw':won?'Engine win':'Human win';
    const tags = [g.continued && 'Continued after timeout', g.branch && 'Branch · ply '+g.branch.ply, g.takebacks && g.takebacks+(g.takebacks===1?' takeback':' takebacks'),
                  g.changed_search && 'Adjusted'].filter(Boolean).join(' · ');
    const moves = Math.ceil(g.plies/2);
    return `<button class="result-row" data-id="${g.id}">
      <span class="date" title="${escape(g.name)}">${escape(g.name.slice(0,19))}${tags?`<small>${escape(tags)}</small>`:''}</span>
      <span class="name">${escape(g.settings.human_name)}<small title="Human / engine minutes and increment">${timeControl(g.settings)}</small></span>
      <span>${engineWhite?'Black':'White'}</span><span>${escape(engineName(g.kernel))}</span>
      <span class="count">${moves}<span>${moves===1?' move':' moves'}</span></span>
      <span class="result-tag ${status.startsWith('Engine')?'win':status.startsWith('Human')?'loss':''}">${status}</span>
      ${icon('right')}</button>`;
  }
  function summaryRow(row) {
    const name = escape(row.player ?? engineName(row.kernel));
    const bar = row.completed ? `<span class="wdl" aria-hidden="true"><i style="flex:${row.wins}"></i><i style="flex:${row.draws}"></i><i style="flex:${row.losses}"></i></span>` : '';
    return `<div class="result-row"><strong class="name" title="${name}">${name}</strong><span>${row.games}</span>
      <span>${row.wins}</span><span>${row.draws}</span><span>${row.losses}</span>
      <span class="win-rate">${row.completed ? Math.round(row.wins/row.completed*100)+'%' : '—'}${bar}</span></div>`;
  }
  async function refresh() {
    const seq = ++sequence;
    try {
      const scope = $('scope').value;
      const url = new URLSearchParams({offset,q:$('query').value,scope});
      const response = await fetch('/api/history?' + url);
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      if (seq !== sequence) return;
      const s = data.stats;
      const stats = [['Games',s.games],['Engine wins',s.wins],['Human wins',s.losses],['Draws',s.draws],
        ['Engine win rate',s.completed ? Math.round(100*s.wins/s.completed)+'%':'—']];
      $('totals').innerHTML = stats.map(([k,v]) => `<div><span>${k}</span><strong>${v}</strong></div>`).join('');
      const games = group === 'games';
      const columns = games ? ['Started','Player','Side','Engine','Moves','Result'] :
        [group==='players'?'Player':'Kernel','Games','Engine wins','Draws','Human wins','Engine win rate'];
      const grouped = group==='players' ? s.by_player : s.by_kernel;
      const filtered = scope!=='all' || $('query').value.trim();
      $('scopeDetail').hidden = scope !== 'clean';
      $('scopeDetail').textContent = 'Original games with a kernel reply. Excludes Stockfish moves, takebacks, search changes, fixed-depth replies and one-move time overrides.';
      list.classList.toggle('by-kernel',!games);
      list.innerHTML = data.total ? `<div class="scroll-table"><div class="result-row table-heading">${columns.map(c=>'<span>'+c+'</span>').join('')}</div>
        ${games?data.games.map(gameRow).join(''):grouped.map(summaryRow).join('')}</div>` :
        `<div class="no-games">${icon('history')}<strong>${filtered?'No matching games':'No games yet'}</strong>
          <span>${filtered?'Try another filter or clear the search.':'Your first move starts a saved game.'}</span></div>`;
      list.querySelectorAll('[data-id]').forEach(button => button.onclick = () => openGame(Number(button.dataset.id)));
      $('resultCount').textContent = games && data.total ? `${offset+1}–${offset+data.games.length} of ${data.total} · Newest first` :
        'Results are from the engine’s perspective. Win rates use completed games.';
      $('prevPage').hidden = $('nextPage').hidden = !games || data.total <= 30;
      $('prevPage').disabled = !offset;
      $('nextPage').disabled = offset + 30 >= data.total;
    } catch (error) { fail(error); }
  }
  $('prevPage').onclick = () => { offset = Math.max(0,offset-30); refresh(); };
  $('scope').onchange = () => {offset=0; refresh();};
  $('nextPage').onclick = () => { offset += 30; refresh(); };
  $('query').oninput = () => {
    offset = 0;
    clearTimeout(delay);
    delay = setTimeout(refresh,150);
  };
  for (const tab of $('grouping').children) tab.onclick = () => {
    group = tab.value;
    offset = 0;
    for (const item of $('grouping').children) item.setAttribute('aria-pressed', item === tab);
    refresh();
  };
  return () => { offset = 0; refresh(); };
}
