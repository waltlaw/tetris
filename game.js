// ── Tetris Game Logic ──────────────────────────────────

const COLS = 10, ROWS = 20;
const COLORS = ['#0f0','#0ff','#f0f','#ff0','#f00','#00f','#f80'];

const PIECES = {
  I: [[[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
      [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]]],
  O: [[[1,1],[1,1]]],
  T: [[[0,1,0],[1,1,1]],
      [[1,0],[1,1],[1,0]],
      [[1,1,1],[0,1,0]],
      [[0,1],[1,1],[0,1]]],
  S: [[[0,1,1],[1,1,0]],
      [[1,0],[1,1],[0,1]]],
  Z: [[[1,1,0],[0,1,1]],
      [[0,1],[1,1],[1,0]]],
  J: [[[1,0,0],[1,1,1]],
      [[1,1],[1,0],[1,0]],
      [[1,1,1],[0,0,1]],
      [[0,1],[0,1],[1,1]]],
  L: [[[0,0,1],[1,1,1]],
      [[1,0],[1,0],[1,1]],
      [[1,1,1],[1,0,0]],
      [[1,1],[0,1],[0,1]]]
};

const NAMES = Object.keys(PIECES);

let board, current, next, score, level, lines, gameOver, paused, dropInterval, lastDrop, animId, cellPx = 32;

function createBoard() { return Array.from({length: ROWS}, () => Array(COLS).fill(0)); }

function randPiece() {
  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const rots = PIECES[name];
  return { name, rot: 0, shape: rots[0], rots, row: 0,
    col: Math.floor((COLS - rots[0][0].length) / 2),
    color: COLORS[NAMES.indexOf(name)] };
}

function collides(shape, row, col) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = row + r, bc = col + c;
      if (bc < 0 || bc >= COLS || br >= ROWS) return true;
      if (br < 0) continue;
      if (board[br][bc]) return true;
    }
  }
  return false;
}

function lockPiece() {
  const { shape, row, col, color } = current;
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const br = row + r, bc = col + c;
      if (br < 0) { gameOver = true; return; }
      board[br][bc] = color;
    }
  }
  clearLines(); spawnPiece();
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(cell => cell)) {
      board.splice(r, 1); board.unshift(Array(COLS).fill(0)); cleared++; r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += [0, 100, 300, 500, 800][cleared] * level;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(50, 800 - (level - 1) * 70);
    updateStats();
  }
}

function spawnPiece() {
  current = next; next = randPiece();
  if (collides(current.shape, current.row, current.col)) gameOver = true;
  renderNext();
}

function rotate() {
  if (paused || gameOver) return;
  const newRot = (current.rot + 1) % current.rots.length;
  const newShape = current.rots[newRot];
  const kicks = [[0,0],[-1,0],[1,0],[0,-1],[-2,0],[2,0],[0,-2]];
  for (const [dc, dr] of kicks) {
    if (!collides(newShape, current.row + dr, current.col + dc)) {
      current.shape = newShape; current.rot = newRot;
      current.row += dr; current.col += dc;
      return;
    }
  }
}

function move(dc) {
  if (paused || gameOver) return;
  if (!collides(current.shape, current.row, current.col + dc)) current.col += dc;
}

function dropOne() {
  if (paused || gameOver) return;
  if (!collides(current.shape, current.row + 1, current.col)) { current.row++; return true; }
  lockPiece(); return false;
}

function hardDrop() {
  if (paused || gameOver) return;
  let rows = 0;
  while (!collides(current.shape, current.row + 1, current.col)) { current.row++; rows++; }
  score += rows * 2; lockPiece();
}

function getGhostRow() {
  let gr = current.row;
  while (!collides(current.shape, gr + 1, current.col)) gr++;
  return gr;
}
// ── Rendering ──────────────────────────────

const boardEl = document.getElementById('board');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const linesEl = document.getElementById('lines');
const nextEl = document.getElementById('next-piece');
const gameOverEl = document.getElementById('game-over');
const finalScoreEl = document.getElementById('final-score');

function sizeBoard() {
  const vh = window.innerHeight, vw = window.innerWidth;
  const isMobile = vw <= 500;
  const sidebarSpace = isMobile ? 90 : 150;
  const padding = isMobile ? 16 : 32;
  const availH = isMobile ? vh - sidebarSpace - padding : vh - padding;
  const availW = isMobile ? vw - padding : vw - sidebarSpace - padding;
  const cellFromH = Math.floor((availH - (ROWS + 1)) / ROWS);
  const cellFromW = Math.floor((availW - (COLS + 1)) / COLS);
  const cs = Math.max(14, Math.min(cellFromH, cellFromW));
  const boardW = cs * COLS + (COLS + 1) + 4;
  const boardH = cs * ROWS + (ROWS + 1) + 4;
  boardEl.style.width = boardW + 'px';
  boardEl.style.height = boardH + 'px';
  boardEl.style.gridTemplateColumns = `repeat(${COLS}, ${cs}px)`;
  boardEl.style.gridTemplateRows = `repeat(${ROWS}, ${cs}px)`;
  const nc = Math.max(12, Math.floor(cs * 0.75));
  nextEl.style.gridTemplateColumns = `repeat(4, ${nc}px)`;
  nextEl.style.gridTemplateRows = `repeat(4, ${nc}px)`;
  return cs;
}

function buildBoardDOM() {
  boardEl.innerHTML = '';
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell'; cell.dataset.row = r; cell.dataset.col = c;
      boardEl.appendChild(cell);
    }
}

function buildNextDOM() {
  nextEl.innerHTML = '';
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const cell = document.createElement('div');
      cell.className = 'cell'; cell.dataset.nr = r; cell.dataset.nc = c;
      nextEl.appendChild(cell);
    }
}

function render() {
  const cells = boardEl.children;
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const cell = cells[r * COLS + c];
      if (board[r][c]) { cell.style.background = board[r][c]; cell.classList.add('filled'); }
      else { cell.style.background = '#111'; cell.classList.remove('filled', 'ghost'); }
    }
  if (!gameOver && !paused) {
    const gRow = getGhostRow();
    const { shape, col, color } = current;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const br = gRow + r, bc = col + c;
        if (br < 0 || br >= ROWS || bc < 0 || bc >= COLS) continue;
        const cell = cells[br * COLS + bc];
        if (!board[br][bc]) { cell.style.background = color; cell.classList.add('ghost'); }
      }
  }
  if (!gameOver && !paused) {
    const { shape, row, col, color } = current;
    for (let r = 0; r < shape.length; r++)
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const br = row + r, bc = col + c;
        if (br < 0 || br >= ROWS || bc < 0 || bc >= COLS) continue;
        cells[br * COLS + bc].style.background = color;
        cells[br * COLS + bc].classList.add('filled');
      }
  }
  if (gameOver) { gameOverEl.style.display = 'block'; finalScoreEl.textContent = score; }
}

function renderNext() {
  const cells = nextEl.children;
  for (const cell of cells) { cell.style.background = '#111'; cell.classList.remove('filled'); }
  const { shape, color } = next;
  const offR = Math.floor((4 - shape.length) / 2), offC = Math.floor((4 - shape[0].length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const idx = (offR + r) * 4 + (offC + c);
      if (idx >= 0 && idx < cells.length) { cells[idx].style.background = color; cells[idx].classList.add('filled'); }
    }
}

function updateStats() { scoreEl.textContent = score; levelEl.textContent = level; linesEl.textContent = lines; }

// ── Game loop ──────────────────────────────

function gameLoop(timestamp) {
  if (!lastDrop) lastDrop = timestamp;
  if (!paused && !gameOver && timestamp - lastDrop >= dropInterval) { dropOne(); lastDrop = timestamp; }
  render();
  if (gameOver) { gameOverEl.style.display = 'block'; finalScoreEl.textContent = score; }
  animId = requestAnimationFrame(gameLoop);
}

// ── Init & restart ─────────────────────────

function init() {
  board = createBoard(); next = randPiece();
  score = 0; level = 1; lines = 0; gameOver = false; paused = false;
  dropInterval = 800; lastDrop = null;
  gameOverEl.style.display = 'none';
  cellPx = sizeBoard();
  spawnPiece(); updateStats();
  if (animId) cancelAnimationFrame(animId);
  lastDrop = performance.now();
  animId = requestAnimationFrame(gameLoop);
}

function restart() { init(); }
function togglePause() { if (!gameOver) paused = !paused; }

// ── Keyboard Controls ──────────────────────

document.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft')  { e.preventDefault(); move(-1); }
  if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
  if (e.key === 'ArrowDown')  { e.preventDefault(); dropOne(); }
  if (e.key === 'ArrowUp')    { e.preventDefault(); rotate(); }
  if (e.key === ' ')          { e.preventDefault(); hardDrop(); }
  if (e.key === 'p' || e.key === 'P') { e.preventDefault(); togglePause(); }
  if (e.key === 'r' || e.key === 'R') { e.preventDefault(); restart(); }
});

// ── Touch Controls ─────────────────────────

let tSX = 0, tSY = 0, tST = 0, tMoved = false;

boardEl.addEventListener('touchstart', e => {
  if (paused || gameOver) return;
  e.preventDefault();
  tSX = e.touches[0].clientX; tSY = e.touches[0].clientY;
  tST = Date.now(); tMoved = false;
}, { passive: false });

boardEl.addEventListener('touchmove', e => {
  if (paused || gameOver) return;
  e.preventDefault();
  const dx = e.touches[0].clientX - tSX;
  const dy = e.touches[0].clientY - tSY;
  const th = cellPx * 0.6;
  if (Math.abs(dx) > th) { move(dx > 0 ? 1 : -1); tSX = e.touches[0].clientX; tMoved = true; }
  if (dy > th * 2) { hardDrop(); tSY = e.touches[0].clientY; tMoved = true; }
}, { passive: false });

boardEl.addEventListener('touchend', e => {
  if (paused || gameOver) return;
  e.preventDefault();
  const dx = Math.abs((e.changedTouches[0]?.clientX || tSX) - tSX);
  const dy = Math.abs((e.changedTouches[0]?.clientY || tSY) - tSY);
  if (!tMoved && Date.now() - tST < 300 && dx < 15 && dy < 15) rotate();
});

// ── Resize handler ─────────────────────────

let rt;
window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { cellPx = sizeBoard(); render(); }, 200); });

// ── Start ─────────────────────────────────

buildBoardDOM(); buildNextDOM(); init();
