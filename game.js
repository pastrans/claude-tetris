'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const LINE_SCORES = [0, 100, 300, 500, 800];

const POWER_UP_EVERY = 10; // líneas eliminadas entre power-ups

// apply() modifica board; lockPiece() elimina después las líneas que se completen
const POWER_UPS = {
  gravity: { color: '#ff4081', icon: '▼', apply: applyGravity },
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const pauseMenu = document.getElementById('pause-menu');
const pauseMain = document.getElementById('pause-main');
const pauseControls = document.getElementById('pause-controls');
const resumeBtn = document.getElementById('resume-btn');
const pauseRestartBtn = document.getElementById('pause-restart-btn');
const showControlsBtn = document.getElementById('show-controls-btn');
const backBtn = document.getElementById('back-btn');
const startLevelSelect = document.getElementById('start-level');
const themeBtn = document.getElementById('theme-btn');
const playBtn = document.getElementById('play-btn');
const skinPicker = document.getElementById('skin-picker');

let gridColor = '#22222e';
let skin = SKINS[DEFAULT_SKIN];

function updateGridColor() {
  gridColor = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
}

function setTheme(name) {
  document.documentElement.dataset.theme = name;
  themeBtn.textContent = name === 'dark' ? 'Tema claro' : 'Tema oscuro';
  updateGridColor();
  try { localStorage.setItem('theme', name); } catch (e) {}
}

function loadTheme() {
  let saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  setTheme(saved === 'light' ? 'light' : 'dark');
}

function setSkin(name) {
  if (!Object.keys(SKINS).includes(name)) name = DEFAULT_SKIN;
  skin = SKINS[name];
  document.documentElement.dataset.skin = name;
  themeBtn.disabled = Boolean(skin.forcesDark);
  for (const btn of skinPicker.children) btn.setAttribute('aria-pressed', btn.dataset.name === name);
  updateGridColor();
  try { localStorage.setItem('skin', name); } catch (e) {}
  // al cargar aún no hay tablero, y puede haberlo sin pieza actual ni siguiente
  if (board && (current || gameOver)) draw();
  if (next) drawNext();
}

function loadSkin() {
  let saved = null;
  try { saved = localStorage.getItem('skin'); } catch (e) {}
  setSkin(saved);
}

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId, pendingPowerUps, baseLevel;
let combo, maxCombo; // fijados consecutivos que eliminan líneas

let startLevel = 1; // preferencia para la próxima partida: init() no la reinicia

// teclas pulsadas con la partida activa: la repetición de cualquier otra
// (p. ej. pulsada durante la pausa y aún mantenida) se ignora
const pressedKeys = new Set();

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0, power: null };
}

function nextPiece() {
  const piece = randomPiece();
  if (pendingPowerUps > 0) {
    pendingPowerUps--;
    const keys = Object.keys(POWER_UPS);
    piece.power = keys[Math.floor(Math.random() * keys.length)];
  }
  return piece;
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      return;
    }
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

// un power-up puede completar más de 4 líneas: se puntúan en grupos de 4
function linePoints(n) {
  return Math.floor(n / 4) * LINE_SCORES[4] + LINE_SCORES[n % 4];
}

function dropIntervalFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    pendingPowerUps += Math.floor((lines + cleared) / POWER_UP_EVERY) - Math.floor(lines / POWER_UP_EVERY);
    lines += cleared;
    score += linePoints(cleared) * level;
    level = baseLevel + Math.floor(lines / 10);
    dropInterval = dropIntervalFor(level);
    updateHUD();
  }
}

function applyGravity() {
  for (let c = 0; c < COLS; c++) {
    let target = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const cell = board[r][c];
      if (!cell) continue;
      board[r][c] = 0;
      board[target--][c] = cell;
    }
  }
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const linesBefore = lines;
  merge();
  clearLines();
  if (current.power) {
    POWER_UPS[current.power].apply();
    clearLines();
  }
  // antes de spawn(), que puede terminar la partida
  combo = lines > linesBefore ? combo + 1 : 0;
  maxCombo = Math.max(maxCombo, combo);
  spawn();
}

function spawn() {
  current = next;
  next = nextPiece();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha, power) {
  if (!colorIndex) return;
  const color = power ? POWER_UPS[power].color : skin.colors[colorIndex];
  context.globalAlpha = alpha ?? 1;
  skin.drawBlock(context, x * size, y * size, size, color);
  if (power) {
    context.fillStyle = '#ffffff';
    context.font = `${size / 2}px sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(POWER_UPS[power].icon, (x + 0.5) * size, (y + 0.5) * size);
  }
  context.globalAlpha = 1;
}

function drawPiece(context, piece, ox, oy, size, alpha) {
  const { shape, power } = piece;
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(context, ox + c, oy + r, shape[r][c], size, alpha, power);
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  if (gameOver) return; // la ficha actual no cupo: no dibujarla

  // ghost
  drawPiece(ctx, current, current.x, ghostY(), BLOCK, skin.ghostAlpha ?? 0.2);

  // current piece
  drawPiece(ctx, current, current.x, current.y, BLOCK);
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  drawPiece(nextCtx, next, offX, offY, NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  draw();
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
  showGameOverRecords({ score, lines, level, combo: maxCombo });
}

function showPauseView(view) {
  pauseMain.classList.toggle('hidden', view !== pauseMain);
  pauseControls.classList.toggle('hidden', view !== pauseControls);
}

function hidePauseMenu() {
  if (pauseMenu.contains(document.activeElement)) document.activeElement.blur();
  pauseMenu.classList.add('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  pressedKeys.clear();
  if (!paused) {
    hidePauseMenu();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showPauseView(pauseMain);
    pauseMenu.classList.remove('hidden');
    resumeBtn.focus();
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
    } else {
      lockPiece();
      if (gameOver) return; // no programar otro frame
    }
  }
  draw();
  animId = requestAnimationFrame(loop);
}

// sin partida: gameOver = true bloquea el teclado y la pausa hasta init()
function showStartScreen() {
  board = createBoard();
  gameOver = true;
  draw();
  renderStartRecords();
  startScreen.classList.remove('hidden');
  playBtn.focus();
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  baseLevel = startLevel;
  level = baseLevel;
  paused = false;
  gameOver = false;
  dropInterval = dropIntervalFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  pendingPowerUps = 0;
  combo = 0;
  maxCombo = 0;
  closeRecords();
  pressedKeys.clear();
  next = nextPiece();
  spawn();
  updateHUD();
  overlay.classList.add('hidden');
  hidePauseMenu();
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (e.repeat) return;
    // Escape puede venir de cerrar la lista del selector: no reanudar por sorpresa
    if (e.code === 'Escape' && e.target === startLevelSelect) resumeBtn.focus();
    else togglePause();
    return;
  }
  if (paused) {
    // mantener Enter o Espacio no debe activar los botones del menú en cadena
    if (e.repeat && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space')) e.preventDefault();
    return;
  }
  if (gameOver) return;
  if (!e.repeat) {
    pressedKeys.add(e.code);
  } else if (!pressedKeys.has(e.code)) {
    e.preventDefault();
    return;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) current.x--;
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) current.x++;
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);
playBtn.addEventListener('click', init);

resumeBtn.addEventListener('click', togglePause);
pauseRestartBtn.addEventListener('click', init);
showControlsBtn.addEventListener('click', () => {
  showPauseView(pauseControls);
  backBtn.focus();
});
backBtn.addEventListener('click', () => {
  showPauseView(pauseMain);
  showControlsBtn.focus();
});
startLevelSelect.addEventListener('change', () => {
  startLevel = Number(startLevelSelect.value);
});

themeBtn.addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light');
  themeBtn.blur(); // evita que Space reactive el botón
  if (paused || gameOver) draw();
});

for (const [name, { label }] of Object.entries(SKINS)) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.dataset.name = name;
  btn.addEventListener('click', () => {
    setSkin(name);
    btn.blur(); // evita que Space reactive el botón
  });
  skinPicker.append(btn);
}

loadSkin();
loadTheme();

showStartScreen();
