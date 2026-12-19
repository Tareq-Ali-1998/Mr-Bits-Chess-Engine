import { $, icons, icon, avatar, formatClock, pieceIcon, escape, scoreText, stepper, unlockAudio } from './ui.js';
import { start, balance, drawBoard } from './board.js';
import { configure, appearance, applyAppearance, promotion, openDialog } from './forms.js';
import { historyPanel, gameChart } from './history.js';

const session = document.querySelector('meta[name=session]').content;
let state, archive, cursor = null, flip = false, pending = false, sampleTime;
let connectionLost = false, toastTimer, retry = 0, displayedError = '', valueMode, updateCores, updateLimit;
let previewTimer, previewSerial = 0;
let queuedSettings;
const game = () => archive || state.game;
const line = g => g.continuation || g;
const playing = g => line(g).result === '*';
const timedOut = g => g.reason?.startsWith('Time expired');
const canContinue = g => timedOut(g) && !g.continuation;
const timeVerdict = g => g.result==='1/2-1/2'?'Draw on time':(g.result==='1-0'?'White':'Black')+' won on time';
const hiddenScores = g => g.settings.hide_evals && g.result === '*';
const reviewing = () => Boolean(archive) || cursor != null;
const opposite = side => side === 'white' ? 'black' : 'white';
const robotTurn = () => state.turn !== state.game.settings.human_color;
const currentPly = () => cursor ?? game().moves.length;
const at = n => game().moves[n-1] || game();
const stockfishTurn = g => g.settings.stockfish || Math.floor(g.moves.length / 2) < g.settings.opening;
function engineAt(g, ply, historical) {
  const last = g.moves[ply - 1]?.source === 'human' ? g.moves[ply - 2] : g.moves[ply - 1];
  const source = historical && last;
  const sf = source ? last.source === 'stockfish' : stockfishTurn(g);
  return {name:sf?'Stockfish':'Mr. Bits', label:sf?'UCI':source?last.kernel:g.settings.kernel};
}

function notice(msg) {
  clearTimeout(toastTimer);
  $('notice').textContent = msg.message || msg;
  $('notice').hidden = false;
  toastTimer = setTimeout(()=> $('notice').hidden = true,5500);
}
async function fetchJSON(url, options) {
  const response = await fetch(url,options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Request failed.');
  return data;
}
function accept(next) {
  if (!next || (state && next.revision <= state.revision)) return;
  const old = state;
  sampleTime = performance.now();
  state = next;
  const newBoard = !old || old.game.id !== state.game.id;
  if (old && (newBoard || old.game.moves.length !== state.game.moves.length)) {
    // Refresh a focused field to reflect the game's current search limit.
    if (document.activeElement === $('limitValue')) $('limitValue').value = state.game.override?.seconds ?? state.game.override?.depth ?? state.game.settings.seconds;
  }
  if (newBoard) {
    flip = state.game.settings.human_color === 'black';
    archive = null;
    cursor = null;
  }
  if (old && old.token !== next.token && $('modal').open && $('content').querySelector('.promotion')) $('modal').close();
  if (!old) init();
  if (state.error && state.error !== displayedError) notice(state.error);
  displayedError = state.error;
  const forward = !newBoard && !reviewing() && old.game.moves.length + 1 === next.game.moves.length;
  paint(forward);
}
// Blurring a typed limit and pressing Play move can happen in a single click.
// Wait for the saved setting, but never carry that click into another position.
function send(action, fields={}) {
  const previous = queuedSettings;
  const before = state.game;
  async function commit() {
    if (previous) {
      await previous;
      if (before.id !== state.game.id || before.moves.length !== state.game.moves.length ||
          line(before).result !== line(state.game).result) throw new Error('The position changed. Please try again.');
    }
    if (['move','resume'].includes(action)) {
      const invalid = $('controls').querySelector('input[type=number]:invalid');
      if (invalid) {
        invalid.reportValidity();
        throw new Error('Check the move limit and worker count.');
      }
    }
    return submit(action, fields);
  }
  const request = commit();
  if (action === 'settings') {
    queuedSettings = request;
    const release = () => { if (queuedSettings === request) queuedSettings = null; };
    request.then(release,release);
  }
  return request;
}
async function submit(action, fields) {
  if (pending) throw new Error('Finishing the previous action. Try again.');
  pending = true;
  try {
    const next = await fetchJSON('/api/action',{
      method:'POST',headers:{'Content-Type':'application/json','X-Play-Room':session},
      body:JSON.stringify({action,token:state.token,...fields}),
    });
    if (['new','load','fork','undo','continue_untimed'].includes(action)) {
      archive = null;
      cursor = null;
      showTable();
    }
    accept(next);
    if (['new','load','fork','undo','continue_untimed'].includes(action)) paint();
  } finally {
    pending = false;
  }
}
function act(action, fields) {
  return send(action,fields).catch(error => {notice(error); paint();});
}
async function poll() {
  while (true) {
    try {
      const data = await fetchJSON('/api/state?after='+(state?.revision ?? -1));
      if (connectionLost) {
        // A fresh server has a fresh session key.
        location.reload();
        return;
      }
      accept(data);
      retry = 0;
    } catch (error) {
      console.error(error);
      connectionLost = true;
      $('connection').classList.add('offline');
      $('connection').lastChild.textContent = 'Offline';
      notice('Connection lost. Open Launch Play Room.bat to reconnect.');
      await new Promise(resolve=>setTimeout(resolve,Math.min(5000,1000*++retry)));
    }
  }
}

function renderPlayers(g, ply, fen) {
  const live = !reviewing();
  const over = !playing(g) && ply === g.moves.length;
  const active = fen.split(' ')[1] === 'w' ? 'white' : 'black';
  const delta = balance(fen);
  for (const side of ['white','black']) {
    const robot = side !== g.settings.human_color;
    const row = $((side === 'white') === flip ? 'topPlayer' : 'bottomPlayer');
    const material = side === 'white' ? delta : -delta;
    const captures = g.moves.slice(0,ply).filter(m=>m.color===side && m.captured).map(m=>m.captured)
      .sort((a,b)=>'pnbrq'.indexOf(a.toLowerCase())-'pnbrq'.indexOf(b.toLowerCase()));
    const mine = active === side;
    const player = engineAt(g,ply,!live || over);
    const name = robot ? player.name : g.settings.human_name;
    let badge = robot ? `<span class="chip">${escape(player.label)}</span>` : '';
    const winningSide = line(g).result === '1-0'?'white':'black';
    if (over) {
      if (line(g).result === '1/2-1/2') badge += '<span class="turn">Draw</span>';
      else if (winningSide === side) badge += '<span class="turn">'+(g.continuation?'Won in practice':'Winner')+'</span>';
    } else if (mine) {
      let message = live ? robot?'Thinking':'Your turn' : 'To move';
      if (live && g.paused) message = 'Paused';
      if (live && !g.paused && /[+]$/.test(at(ply).san || '')) message += ' · Check';
      badge += `<span class="turn ${state.thinking&&live?'busy':''}"><span class="led"></span>${message}</span>`;
    }
    const tray = captures.length || material > 0 ? `<div class="tray">${captures.map(pieceIcon).join('')}${material>0?'<b>+'+material+'</b>':''}</div>` : '';
    row.innerHTML = `${avatar(robot)}<div class="player-body"><div class="player-title">
      <strong title="${escape(name)}">${escape(name)}</strong>${badge}</div>${tray}</div>
      <div data-clock="${side}" class="clock ${mine&&!over&&live&&!g.paused?'active':''}">${icon('clock')}<span></span></div>`;
  }
  tick();
}
function tick() {
  if (!state || !$('history').hidden) return;
  const atEnd = currentPly() === game().moves.length;
  const atFlag = game().continuation?.ply === currentPly();
  const values = !reviewing() ? state.clocks : atFlag ? game().continuation.official.clocks :
    atEnd ? game().clocks : currentPly() ? at(currentPly()).clocks : null;
  const elapsed = (performance.now()-sampleTime)/1000;
  for (const el of document.querySelectorAll('[data-clock]')) {
    const side = el.dataset.clock;
    const cfg = game().settings;
    let seconds = values ? values[side] : cfg[side===cfg.human_color?'human_time':'engine_time'] || null;
    if (!reviewing() && side === state.running && seconds !== null) seconds = Math.max(0,seconds-elapsed);
    const reading = formatClock(seconds);
    if (el.lastChild.textContent !== reading) el.lastChild.textContent = reading;
    el.classList.toggle('low', seconds !== null && seconds < 15);
  }
}
function positionEvaluations(ply) {
  const blind = Boolean(hiddenScores(game()));
  $('scores').hidden = $('evalInfo').hidden = blind;
  $('blind').hidden = !blind;
  if (blind) {
    $('scores').replaceChildren();
    return;
  }
  const scores = at(ply).evaluations || {};
  $('scores').innerHTML = ['kernel','stockfish'].map(key=>{
    const score = scores[key];
    const isBot = key==='kernel';
    const title = isBot?'Mr. Bits':'Stockfish';
    let text = scoreText(score);
    if (!score && !reviewing() && playing(game())) text = '…';
    const cp = score?.mate ? 1000*Math.sign(score.mate) : score?.cp || 0;
    const percent = (50 + 49 * Math.tanh(cp/500)).toFixed(2);
    const hint = score?.error || (score?.depth ? `${title} · depth ${score.depth} · ${score.ms} ms · White perspective` :
      score?.terminal?'Final position':reviewing()?'No saved preview for this ply':'Evaluating position');
    return `<div class="eval-row ${isBot?'bits':'fish'}" title="${escape(hint)}">
      <div class="eval-label"><span class="tiny-dot"></span>${title}</div>
      <div class="meter"><div style="width:${percent}%"></div></div>
      <b>${text}</b></div>`;
  }).join('');
}
function fillPreview(g, ply) {
  const serial = ++previewSerial;
  clearTimeout(previewTimer);
  const scores = at(ply).evaluations || {};
  if (!reviewing() || hiddenScores(g) || (scores.kernel && scores.stockfish)) return;
  previewTimer = setTimeout(async () => {
    try {
      const missing = await fetchJSON('/api/preview', {
        method:'POST', headers:{'Content-Type':'application/json','X-Play-Room':session},
        body:JSON.stringify({id:g.id, ply, token:state.token}),
      });
      if (serial !== previewSerial || !reviewing() || game() !== g) return;
      at(ply).evaluations = {...scores, ...missing};
      positionEvaluations(ply);
      gameChart(g,ply,seek);
    } catch (error) {
      if (serial === previewSerial) notice(error);
    }
  },220);
}
function paintLimits() {
  const cfg = state.game.settings;
  $('kernel').value = cfg.kernel;
  if (document.activeElement !== $('coreValue')) updateCores(cfg.workers);
  $('takeover').checked = cfg.stockfish;
  const budget = state.game.override;
  const mode = budget?.depth ? 'depth' : 'seconds';
  const isTime = mode === 'seconds';
  if (valueMode !== mode) {
    valueMode = mode;
    $('limitScope').textContent = isTime?'Next engine move':'Every engine move';
    $('budgetLabel').textContent = isTime?'Seconds':'Ply depth';
    updateLimit = stepper($('limit'),'limitValue',isTime?'seconds':'depth',isTime?1:2,isTime?3600:30,isTime?1:2,
      value => act('settings',{override:{[mode]:value}}));
    for (const tab of $('mode').children) tab.setAttribute('aria-pressed',tab.value===mode);
  }
  if (document.activeElement !== $('limitValue')) updateLimit(budget?.[mode] ?? cfg.seconds);
  $('resetLimit').hidden = !budget?.seconds;
  const over = !playing(state.game);
  for (const field of $('controls').querySelectorAll('button,input,select')) {
    if (!field.closest('.stepper') || field.tagName === 'INPUT') field.disabled = over;
  }
  $('controls').classList.toggle('inactive',over);
  $('settings').disabled = over;
}
function renderMoves(g,ply) {
  const list = $('moveList');
  const previousTop = list.scrollTop;
  const scroll = list.dataset.key !== g.id+'-'+ply;
  list.dataset.key = g.id+'-'+ply;
  let html = '';
  const entry = (m,n) => {
    if (!m) return '<span></span>';
    const tooltip = m.source === 'human' ? g.settings.human_name :
      `${m.source==='kernel'?m.kernel:'Stockfish'} · depth ${m.depth} · ${m.ms} ms · ${Number(m.nodes).toLocaleString()} nodes` +
      (hiddenScores(g)?'':` · ${scoreText(m)}`);
    return `<button class="move ${ply === n?'current':''}" data-ply="${n}" title="${escape(tooltip)}">${escape(m.san)}</button>`;
  };
  for (let i=0; i<g.moves.length; i+=2) {
    html += `<div class="move-row"><span>${1+i/2}.</span>${entry(g.moves[i],i+1)}${entry(g.moves[i+1],i+2)}</div>`;
  }
  list.innerHTML = html || '<div class="empty-moves">Your moves will appear here</div>';
  if (scroll) {
    const current = list.querySelector('.current');
    if (current) list.scrollTop = current.offsetTop - list.clientHeight/2 + 15;
    else list.scrollTop = 0;
  } else list.scrollTop = previousTop;
  const locked = timedOut(g) && (!g.continuation || ply <= g.continuation.ply);
  $('undo').disabled = !g.moves.length || reviewing() || locked;
  $('first').disabled = $('previous').disabled = !ply;
  $('last').disabled = $('next').disabled = ply >= g.moves.length;
  $('pgn').href = '/api/pgn?id='+g.id;
}
function renderStatus(g) {
  if (reviewing() || !g.paused || !playing(g)) $('gameStatus')?.remove();
  $('outcome').hidden = true;
  $('continueUntimed').hidden = !canContinue(g);
  $('untimedNote').hidden = !g.continuation;
  if (g.continuation) $('untimedNote').textContent = timeVerdict(g) + ' · Untimed practice';
  if (reviewing()) return;
  if (!playing(g)) {
    const won = g.result === (g.settings.human_color==='white'?'1-0':'0-1');
    const engine = engineAt(g,g.moves.length,true).name;
    const label = g.result === '1/2-1/2'?'Draw':won?g.settings.human_name+' won':engine+' won';
    $('controls').hidden = true;
    $('outcome').hidden = false;
    $('outcomeTitle').textContent = g.continuation ? timeVerdict(g) : label;
    $('outcomeDetail').textContent = g.continuation ?
      'Practice · ' + line(g).reason + ' · ' + line(g).result : g.reason + ' · ' + g.result;
  } else if (g.paused) {
    if ($('gameStatus')?.dataset.turn === state.turn) {
      $('gameStatus').title = state.error || '';
      return;
    }
    $('gameStatus')?.remove();
    const bar = document.createElement('div');
    bar.dataset.turn = state.turn;
    bar.id = 'gameStatus';
    bar.innerHTML = `<button>${robotTurn()?'Play move':'Resume'}${icon('resume')}</button>`;
    bar.querySelector('button').onclick = () => act('resume');
    if (state.error) bar.title = state.error;
    $('moreSettings').before(bar);
  }
}
function paint(animate=false) {
  const g = game(), ply = currentPly(), past = reviewing();
  const fen = at(ply).fen || start;
  $('controls').hidden = past;
  $('review').hidden = !past;
  const over = !playing(state.game);
  const canMove = !past && !over && !g.paused && !robotTurn();
  drawBoard({fen, moves:g.moves.slice(0,ply), flip, options:canMove?state.legal:[],
    key:past?'review-'+g.id+'-'+ply:state.token, animate, onMove:choices=>{
      if (pending && !queuedSettings) return;
      if (choices.length > 1) promotion(choices,state.turn,uci => send('move',{uci}));
      else act('move',{uci:choices[0]});
    }});
  renderPlayers(g,ply,fen);
  renderStatus(g);
  renderMoves(g,ply);
  positionEvaluations(ply);
  fillPreview(g,ply);
  paintLimits();
  if (past) {
    const move = at(ply);
    const detail = !ply ? 'Starting position' : move.source==='human'?escape(g.settings.human_name)+' · '+escape(move.san):
      `${move.source==='stockfish'?'Stockfish':escape(move.kernel)} · d${move.depth} · ${move.ms} ms` +
      (hiddenScores(g)?'':` · ${scoreText(move)}`) + (move.budget?.emergency?' · Low clock':'');
    const metrics = ply && move.source !== 'human' ?
      `<span>${Number(move.nodes).toLocaleString()} nodes · ${move.workers} ${move.source==='stockfish'?'threads':'workers'}${move.answered && move.answered < move.workers?' · '+move.answered+' answered':''}</span>` : '';
    const result = g.result !== '*' ? ` · ${escape(g.result)} · ${escape(g.reason)}` : '';
    const branch = g.branch ? `<span class="branch-note">Branch at ply ${g.branch.ply} · ${escape(g.branch.name.slice(0,19))}</span>` : '';
    $('reviewInfo').innerHTML = `<strong>${escape(g.name.slice(0,19))}${result}</strong>${branch}<span>${detail}</span>${metrics}`;
    $('continueGame').hidden = !playing(g) && !canContinue(g);
    $('continueGame').textContent = canContinue(g)?'Continue playing':archive?'Resume game':'Return to game';
    $('fork').disabled = ply === g.moves.length && !playing(g) && /mate|repetition|material|move rule/i.test(line(g).reason);
    gameChart(g,ply,seek);
  }
  $('resign').disabled = over || past;
  $('pause').disabled = over || past;
  $('pause').innerHTML = icon(state.game.paused?'resume':'pause');
  $('pause').title = state.game.paused?'Resume game':'Pause game';
  $('pause').setAttribute('aria-label',$('pause').title);
  $('settings').disabled = past || over;
}

async function pauseForReview() {
  if (!state.game.paused && playing(state.game) && (state.game.moves.length || state.thinking)) await send('pause');
}
async function seek(ply) {
  if (pending) return;
  try {
    if (!reviewing()) await pauseForReview();
    cursor = Math.max(0,Math.min(ply,game().moves.length));
    paint();
  } catch(error) {notice(error);}
}
function showTable() {
  $('history').hidden = true;
  $('room').hidden = false;
  $('historyTab').removeAttribute('aria-current');
  $('playTab').setAttribute('aria-current','page');
}
function exitReview() {
  if (archive) flip = state.game.settings.human_color === 'black';
  archive = null;
  cursor = null;
  showTable();
  paint();
}
async function openSaved(id) {
  try {
    const row = await fetchJSON('/api/game?id='+id);
    archive = row;
    cursor = row.moves.length;
    flip = row.settings.human_color==='black';
    showTable();
    paint();
  } catch(error) {notice(error);}
}
function init() {
  icons();
  applyAppearance();
  updateCores = stepper($('cores'),'coreValue','cores',1,state.max_workers,1,workers=>act('settings',{settings:{workers}}));
  $('kernel').replaceChildren(...state.versions.map(version=>new Option(version,version)));
  $('kernel').onchange = event => act('settings',{settings:{kernel:event.target.value}});
  $('takeover').onchange = event => act('settings',{settings:{stockfish:event.target.checked}});
  for (const tab of $('mode').children) tab.onclick = () => {
    if (valueMode !== tab.value) act('settings',{override:tab.value==='depth'?{depth:4}:null});
  };
  $('resetLimit').onclick = () => act('settings',{override:null});
  $('palette').onclick = appearance;
  $('settings').onclick = $('moreSettings').onclick = () => configure(state,false,send);
  $('newGame').onclick = $('historyNew').onclick = () => configure(state,true,send);
  $('undo').onclick = () => act('undo');
  $('pause').onclick = () => act(state.game.paused?'resume':'pause');
  $('flip').onclick = () => {flip = !flip; paint();};
  $('resign').onclick = () => state.game.continuation ?
    openDialog('End practice?', '<p>The saved result on time stays the same.</p><button class="primary full">Resign practice game</button>',()=>send('resign')) :
    openDialog('Resign this game?', '<p>The engine will win by resignation. You can still review the game in History.</p><button class="primary full">Resign game</button>',()=>send('resign'));
  $('continueUntimed').onclick = () => act('continue_untimed', {id:game().id});
  $('first').onclick = () => seek(0);
  $('reviewGame').onclick = () => seek(game().moves.length);
  $('rematch').onclick = () => {
    const cfg = state.game.settings;
    act('new', {settings:{...cfg,human_color:opposite(cfg.human_color)}});
  };
  $('previous').onclick = () => seek(currentPly()-1);
  $('next').onclick = () => seek(currentPly()+1);
  $('last').onclick = () => seek(game().moves.length);
  $('moveList').onclick = event => {
    const ply = event.target.closest('[data-ply]')?.dataset.ply;
    if (ply) seek(Number(ply));
  };
  $('exitReview').onclick = $('playTab').onclick = exitReview;
  $('continueGame').onclick = async () => {
    if (canContinue(game())) return act('continue_untimed',{id:game().id});
    if (archive) await act('load',{id:archive.id});
    else exitReview();
    if (!archive && state.game.paused) await act('resume');
  };
  $('fork').onclick = () => act('fork',{id:game().id,ply:currentPly()});
  const refresh = historyPanel(openSaved,notice);
  $('historyTab').onclick = async () => {
    try {
      await pauseForReview();
      $('history').hidden = false;
      $('room').hidden = true;
      $('historyTab').setAttribute('aria-current','page');
      $('playTab').removeAttribute('aria-current');
      refresh();
    } catch (error) {notice(error);}
  };
  function volume() {
    const muted = localStorage.getItem('muted')==='1';
    $('volume').innerHTML = icon(muted?'mute':'volume');
    $('volume').title = muted?'Enable sounds':'Mute sounds';
    $('volume').setAttribute('aria-label',$('volume').title);
  }
  volume();
  $('volume').onclick = () => {
    localStorage.setItem('muted',localStorage.getItem('muted')==='1'?'0':'1');
    volume();
    unlockAudio();
  };
  $('evalInfo').onclick = () => {
    const scores = at(currentPly()).evaluations || {};
    const rows = ['kernel','stockfish'].map(key=>{
      const score = scores[key];
      const name = key==='stockfish'?'Stockfish':'Mr. Bits '+escape(score?.kernel || game().settings.kernel);
      const suggestion = score?.move && !playing(game()) ? ` · ${escape(score.move)}` : '';
      const detail = score?.error ? escape(score.error) : score?.depth ?
        `${scoreText(score)} · depth ${score.depth} · ${score.ms} ms${suggestion}` :
        score?.terminal?'Final position':'Preview unavailable for this position.';
      return `<p><b>${name}</b><br>${detail}</p>`;
    }).join('');
    openDialog('Position evaluation',`<p>Both scores show White’s advantage in pawns. A negative score favors Black. M indicates forced mate.</p>
      ${rows}<p>The selected kernel previews two plies. Stockfish gets 150 ms. The playing search uses your move budget separately. Click a move to inspect the score used to play it.</p>
      <button class="primary full">Got it</button>`);
  };
  document.addEventListener('pointerdown',unlockAudio);
  document.addEventListener('keydown',event=>{
    if ($('modal').open || !$('history').hidden || ['INPUT','SELECT','TEXTAREA'].includes(event.target.tagName)) return;
    if (event.ctrlKey && event.key.toLowerCase()==='z') {
      event.preventDefault();
      $('undo').click();
    } else if (!event.ctrlKey && !event.altKey) {
      const target = {f:'flip',ArrowLeft:'previous',ArrowRight:'next',Home:'first',End:'last',Escape:'exitReview'}[event.key];
      if (target) {event.preventDefault(); $(target).click();}
    }
  });
  setInterval(tick,100);
  window.addEventListener('pagehide', () => {
    if (state.running && !state.game.paused) fetch('/api/action',{method:'POST',keepalive:true,
      headers:{'Content-Type':'application/json','X-Play-Room':session},
      body:JSON.stringify({action:'pause',token:state.token})}).catch(()=>{});
  });
}
poll();
