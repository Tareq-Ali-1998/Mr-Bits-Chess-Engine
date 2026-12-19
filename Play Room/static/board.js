import { $, pieceIcon, sound } from './ui.js';

const files = 'abcdefgh';
const names = { p:'pawn', r:'rook', n:'knight', b:'bishop', q:'queen', k:'king' };
const values = { p:1, r:5, n:3, b:3, q:9, k:0 };
const board = $('board');
const cells = new Map();
let legal = [], pieces = {}, selected, dragging, flipped, callback, positionKey;
let lastPosition = '', lastMove = '', focusSquare, droppedMove = '', landing;
export const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const themes = {
  Meadow:['#eff0d8','#80a184'], Walnut:['#f0d7b7','#b48361'],
  Fjord:['#e0e8eb','#7798ac'], Iris:['#eae6f5','#9387b2'],
  Sand:['#f4e9ce','#c5a66a'], Graphite:['#d7dcdf','#707d86'],
};
export function setTheme(light, dark) {
  board.style.setProperty('--light', light);
  board.style.setProperty('--dark', dark);
}
export function unpack(fen) {
  const out = {};
  fen.split(' ')[0].split('/').forEach((row, i) => {
    let file = 0;
    for (const c of row) {
      if (Number(c)) file += Number(c);
      else out[files[file++] + (8-i)] = c;
    }
  });
  return out;
}
export function balance(fen) {
  let delta = 0;
  for (const c of Object.values(unpack(fen))) {
    delta += values[c.toLowerCase()] * (c === c.toUpperCase() ? 1 : -1);
  }
  return delta;
}
function buildGrid() {
  board.replaceChildren();
  cells.clear();
  board.setAttribute('aria-label', `Chessboard, ${flipped?'Black':'White'} at the bottom. Use arrow keys to move, Enter or Space to select, Escape to cancel.`);
  for (let index = 0; index < 64; index++) {
    const x = index % 8, y = Math.floor(index/8);
    const file = files[flipped ? 7-x : x], rank = flipped ? y+1 : 8-y;
    const square = file + rank;
    const cell = document.createElement('button');
    cell.className = 'square ' + ((x+y)%2 ? 'dark' : 'light');
    cell.tabIndex = square === focusSquare ? 0 : -1;
    cell.dataset.index = index;
    cell.dataset.square = square;
    if (x === 0) cell.dataset.rank = rank;
    if (y === 7) cell.dataset.file = file;
    // Native button activation includes Enter, Space and assistive technology.
    cell.onclick = event => { if (!event.detail && !dragging && !landing) select(square); };
    cells.set(square, cell);
    board.append(cell);
  }
}
board.addEventListener('focusin', event => {
  const cell = event.target.closest('.square');
  if (!cell) return;
  const previous = cells.get(focusSquare);
  if (previous && previous !== cell) previous.tabIndex = -1;
  focusSquare = cell.dataset.square;
  cell.tabIndex = 0;
});
board.onkeydown = event => {
  const cell = event.target.closest('.square');
  if (!cell || event.altKey || event.metaKey) return;
  if (event.key === 'Escape') {
    if (!selected && !dragging) return;
    event.preventDefault();
    event.stopPropagation();
    cancelDrag();
    return;
  }
  // An index in display order navigates identically when Black is at the bottom.
  const i = Number(cell.dataset.index), left = i - i % 8;
  let next;
  switch (event.key) {
    case 'ArrowLeft': next = Math.max(left, i - 1); break;
    case 'ArrowRight': next = Math.min(left + 7, i + 1); break;
    case 'ArrowUp': next = i < 8 ? i : i - 8; break;
    case 'ArrowDown': next = i >= 56 ? i : i + 8; break;
    case 'Home': next = event.ctrlKey ? 0 : left; break;
    case 'End': next = event.ctrlKey ? 63 : left + 7; break;
    default: return;
  }
  event.preventDefault();
  event.stopPropagation();
  if (!dragging) board.children[next].focus();
};
function markSelection(square) {
  selected = square;
  const origins = new Set(), targets = new Set();
  for (const uci of legal) {
    const origin = uci.slice(0,2);
    origins.add(origin);
    if (origin === square) targets.add(uci.slice(2,4));
  }
  for (const [name, cell] of cells) {
    const target = targets.has(name), movable = origins.has(name);
    cell.classList.toggle('selected', name === square);
    cell.classList.toggle('target', target);
    cell.classList.toggle('movable', movable);
    if (movable) cell.setAttribute('aria-pressed', String(name === square));
    else cell.removeAttribute('aria-pressed');
    const label = cell.dataset.label + (target ? ', legal destination' : '');
    if (cell.getAttribute('aria-label') !== label) cell.setAttribute('aria-label', label);
  }
}
function select(square, drop) {
  if (!legal.length) return;
  const from = selected;
  const options = from ? legal.filter(m=>m.startsWith(from + square)) : [];
  droppedMove = '';
  if (!options.length) {
    markSelection(!drop && square !== from && legal.some(m => m.startsWith(square)) ? square : null);
    return;
  }
  markSelection(null);
  if (drop) {
    droppedMove = from + square;
    // Keep a legal drop in place until the authoritative position arrives.
    // Promotions wait for the choice dialog before replacing the pawn.
    if (options.length === 1) {
      const dest = cells.get(square);
      const captured = dest.querySelector('img');
      drop.piece.hidden = true;
      if (captured) captured.hidden = true;
      drop.ghost.className = '';
      drop.ghost.removeAttribute('style');
      dest.append(drop.ghost);
      landing = { ...drop, captured, timer:setTimeout(clearLanding, 800) };
    }
  }
  callback(options);
}
function clearLanding() {
  if (!landing) return;
  clearTimeout(landing.timer);
  landing.ghost.remove();
  landing.piece.hidden = false;
  if (landing.captured) landing.captured.hidden = false;
  landing = null;
}
function stopDrag() {
  if (!dragging) return;
  dragging.ghost?.remove();
  dragging.piece?.classList.remove('held');
  if (board.hasPointerCapture(dragging.id)) board.releasePointerCapture(dragging.id);
  dragging = null;
}
function cancelDrag() {
  stopDrag();
  markSelection(null);
}
board.onpointerdown = event => {
  if (event.button !== 0 || !event.isPrimary || !legal.length || dragging || landing) return;
  const cell = event.target.closest('.square');
  if (!cell) return;
  event.preventDefault();
  cell.focus({preventScroll:true});
  const square = cell.dataset.square;
  const piece = legal.some(move => move.startsWith(square)) ? cell.querySelector('img') : null;
  dragging = {id:event.pointerId, square, x:event.clientX, y:event.clientY, piece};
  board.setPointerCapture(event.pointerId);
};
board.onpointermove = event => {
  if (!dragging?.piece || dragging.id !== event.pointerId) return;
  const d = dragging;
  if (!d.ghost) {
    if (Math.hypot(event.clientX-d.x, event.clientY-d.y) < 5) return;
    markSelection(d.square);
    d.ghost = d.piece.cloneNode();
    d.ghost.className = 'ghost';
    d.ghost.style.width = (board.clientWidth / 7.6) + 'px';
    d.piece.classList.add('held');
    document.body.append(d.ghost);
  }
  d.ghost.style.left = event.clientX + 'px';
  d.ghost.style.top = event.clientY + 'px';
};
board.onpointerup = event => {
  if (dragging?.id !== event.pointerId) return;
  const square = document.elementFromPoint(event.clientX,event.clientY)?.closest('.square')?.dataset.square;
  const d = dragging;
  stopDrag();
  if (square && (d.ghost || square === d.square)) {
    if (d.ghost) cells.get(square).focus({preventScroll:true});
    select(square, d.ghost ? d : null);
  } else markSelection(null);
};
board.onpointercancel = board.onlostpointercapture = event => {
  if (event.pointerId === dragging?.id) cancelDrag();
};
window.addEventListener('blur', () => { if (dragging) cancelDrag(); });
board.oncontextmenu = event => {event.preventDefault(); cancelDrag();};

export function drawBoard({fen, moves, options, flip, key, onMove, animate}) {
  const stillPlayable = lastPosition === fen && legal.length && options.length;
  legal = options;
  callback = onMove;
  const last = moves.at(-1);
  const changed = lastPosition !== fen || (key !== positionKey && !stillPlayable) || flipped !== flip;
  positionKey = key;
  if (!changed) {
    markSelection(legal.length ? selected : null);
    return;
  }
  const restoreFocus = board.contains(document.activeElement);
  stopDrag();
  clearLanding();
  const slide = animate && lastPosition && flipped === flip && last && lastMove !== last.uci;
  flipped = flip;
  if (cells.size === 0 || board.dataset.flip !== String(flip)) {
    if (!restoreFocus) focusSquare = flip ? 'e7' : 'e2';
    board.dataset.flip = String(flip);
    buildGrid();
  }
  pieces = unpack(fen);
  const inCheck = /[+#]$/.test(last?.san || '');
  const checkedKing = fen.split(' ')[1] === 'w' ? 'K' : 'k';
  for (const [square, cell] of cells) {
    const piece = pieces[square];
    const label = piece ? (piece === piece.toUpperCase() ? 'White ' : 'Black ') + names[piece.toLowerCase()] : 'empty';
    cell.dataset.label = square + ', ' + label + (inCheck && piece === checkedKing ? ', in check' : '');
    cell.classList.toggle('last', !!last && [last.uci.slice(0,2),last.uci.slice(2,4)].includes(square));
    cell.classList.toggle('check', inCheck && piece === checkedKing);
    if (cell.dataset.piece !== (piece || '')) {
      cell.dataset.piece = piece || '';
      cell.innerHTML = piece ? pieceIcon(piece) : '';
    }
  }
  markSelection(stillPlayable ? selected : null);
  if (restoreFocus && !board.contains(document.activeElement)) cells.get(focusSquare).focus({preventScroll:true});
  if (slide) {
    const slidePiece = (from, to) => {
      const img = cells.get(to)?.querySelector('img');
      if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const src = cells.get(from).getBoundingClientRect(), dest = cells.get(to).getBoundingClientRect();
      img.animate([{transform:`translate(${src.x-dest.x}px,${src.y-dest.y}px)`,zIndex:5},{transform:'translate(0,0)',zIndex:5}],
                  {duration:185,easing:'cubic-bezier(.2,.7,.28,1)'});
    };
    if (droppedMove !== last.uci.slice(0,4)) slidePiece(last.uci.slice(0,2),last.uci.slice(2,4));
    if (last.san.startsWith('O-O')) {
      const long = last.san.startsWith('O-O-O'), rank = last.uci[1];
      slidePiece((long?'a':'h')+rank,(long?'d':'f')+rank);
    }
    sound(last.captured, inCheck);
  }
  droppedMove = '';
  lastPosition = fen;
  lastMove = last?.uci || '';
}
