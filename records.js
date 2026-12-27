'use strict';

// Records locales: datos en localStorage y su interfaz (inicio y game over).
// Se carga antes que game.js, que usa showGameOverRecords(), closeRecords() y renderStartRecords().

const RECORDS_KEY = 'tetris-records';
const MAX_RECORDS = 5;
const MAX_NAME = 12;
const DEFAULT_NAME = 'Anónimo';

const startScreen = document.getElementById('start-screen');
const startRecords = document.getElementById('start-records');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const gameOverPanel = document.getElementById('game-over-panel');
const gameOverRecords = document.getElementById('game-over-records');
const recordForm = document.getElementById('record-form');
const recordNotice = document.getElementById('record-notice');
const recordName = document.getElementById('record-name');

let memoryRecords = null; // copia de respaldo si localStorage no admite escritura
let pendingRecord = null; // partida que entra en el top y aún no se ha guardado
let freshKey = false;     // ya se pulsó una tecla nueva en el campo de nombre

// ---- Datos ----
function toCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0;
}

function cleanName(value) {
  const name = typeof value === 'string' ? value.trim().slice(0, MAX_NAME).trim() : '';
  return name || DEFAULT_NAME;
}

function normalizeRecords(data) {
  const source = data && typeof data === 'object' ? data : {};
  const top = (Array.isArray(source.top) ? source.top : [])
    .filter(entry => entry && toCount(entry.score) > 0)
    .map(entry => ({
      name: cleanName(entry.name),
      score: entry.score,
      lines: toCount(entry.lines),
      level: toCount(entry.level) || 1,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
  return { top, bestCombo: toCount(source.bestCombo), maxLines: toCount(source.maxLines) };
}

function loadRecords() {
  if (memoryRecords) return memoryRecords;
  let data = null;
  try { data = JSON.parse(localStorage.getItem(RECORDS_KEY)); } catch (e) {}
  return normalizeRecords(data);
}

function saveRecords(records) {
  try {
    localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
    memoryRecords = null;
  } catch (e) {
    memoryRecords = records;
  }
}

// inserta la partida en orden y devuelve su posición, o -1 si no entra;
// en caso de empate queda por delante la más antigua
function insertRecord(records, entry) {
  if (!(entry.score > 0)) return -1;
  let index = records.top.findIndex(other => other.score < entry.score);
  if (index === -1) index = records.top.length;
  if (index >= MAX_RECORDS) return -1;
  records.top.splice(index, 0, entry);
  records.top.length = Math.min(records.top.length, MAX_RECORDS);
  return index;
}

// ---- Tabla ----
function addCells(row, tag, values) {
  for (const value of values) {
    const cell = document.createElement(tag);
    cell.textContent = value; // nunca innerHTML: el nombre lo escribe el jugador
    row.appendChild(cell);
  }
}

function renderRecords(container, records, highlight = -1) {
  const marks = document.createElement('p');
  marks.className = 'records-marks';
  marks.textContent = `Mejor combo: ${records.bestCombo} · Líneas máximas: ${records.maxLines}`;

  if (!records.top.length) {
    const empty = document.createElement('p');
    empty.className = 'records-empty';
    empty.textContent = 'Aún no hay records';
    container.replaceChildren(empty, marks);
    return;
  }

  const table = document.createElement('table');
  table.className = 'records-table';
  addCells(table.createTHead().insertRow(), 'th', ['#', 'Nombre', 'Puntos', 'Líneas', 'Nivel']);
  const body = table.createTBody();
  records.top.forEach((entry, i) => {
    const row = body.insertRow();
    row.classList.toggle('current', i === highlight);
    addCells(row, 'td', [i + 1, entry.name, entry.score.toLocaleString(), entry.lines, entry.level]);
  });
  container.replaceChildren(table, marks);
}

// ---- Pantalla de inicio ----
function renderStartRecords() {
  const records = loadRecords();
  renderRecords(startRecords, records);
  resetRecordsBtn.disabled = !records.top.length && !records.bestCombo && !records.maxLines;
  cancelReset();
}

function cancelReset() {
  delete resetRecordsBtn.dataset.confirm;
  resetRecordsBtn.textContent = 'Borrar records';
}

resetRecordsBtn.addEventListener('click', e => {
  if (e.detail > 1) return; // un doble clic no cuenta como confirmación
  if (!resetRecordsBtn.dataset.confirm) {
    resetRecordsBtn.dataset.confirm = 'true';
    resetRecordsBtn.textContent = '¿Seguro?';
    return;
  }
  saveRecords(normalizeRecords(null));
  renderStartRecords();
});

resetRecordsBtn.addEventListener('keydown', e => {
  if (e.repeat) e.preventDefault(); // mantener Enter tampoco confirma
});

resetRecordsBtn.addEventListener('blur', cancelReset);

document.addEventListener('pointerdown', e => {
  if (e.target !== resetRecordsBtn) cancelReset();
});

document.addEventListener('keydown', e => {
  if (e.target !== resetRecordsBtn || !['Enter', 'NumpadEnter', 'Space'].includes(e.code)) cancelReset();
});

// ---- Game over ----
function showGameOverRecords(result) {
  const records = loadRecords();
  if (result.combo > records.bestCombo || result.lines > records.maxLines) {
    records.bestCombo = Math.max(records.bestCombo, result.combo);
    records.maxLines = Math.max(records.maxLines, result.lines);
    saveRecords(records);
  }

  const entry = { score: result.score, lines: result.lines, level: result.level };
  const qualifies = insertRecord(normalizeRecords(records), entry) !== -1;
  pendingRecord = qualifies ? entry : null;
  recordName.value = '';
  freshKey = false;
  recordNotice.textContent = qualifies ? `¡Entras en el top ${MAX_RECORDS}!` : '';
  recordForm.hidden = !qualifies;
  gameOverPanel.hidden = false;
  if (qualifies) {
    renderPendingRecord();
    recordName.focus();
  } else {
    renderRecords(gameOverRecords, records);
  }
}

// muestra la partida en su puesto antes de guardarla
function renderPendingRecord() {
  const records = normalizeRecords(loadRecords()); // copia: no toca los datos guardados
  const index = insertRecord(records, { ...pendingRecord, name: cleanName(recordName.value) });
  renderRecords(gameOverRecords, records, index);
}

function savePendingRecord() {
  if (!pendingRecord) return;
  const entry = { ...pendingRecord, name: cleanName(recordName.value) };
  pendingRecord = null; // antes de escribir: nunca se guarda dos veces
  const records = loadRecords();
  const index = insertRecord(records, entry);
  saveRecords(records);
  recordForm.hidden = true;
  recordNotice.textContent = index === -1 ? '' : 'Puntuación guardada';
  renderRecords(gameOverRecords, records, index);
}

// al empezar una partida: guarda lo pendiente y oculta la interfaz de records
function closeRecords() {
  savePendingRecord();
  startScreen.classList.add('hidden');
  gameOverPanel.hidden = true;
  document.activeElement?.blur(); // que las teclas del juego no pulsen un botón oculto
}

recordForm.addEventListener('submit', e => {
  e.preventDefault();
  savePendingRecord();
});

recordName.addEventListener('input', () => {
  if (pendingRecord) renderPendingRecord();
});

recordName.addEventListener('keydown', e => {
  e.stopPropagation(); // escribir el nombre no debe llegar a los controles del juego
  // ignora la repetición de la tecla que ya estaba pulsada al perder
  if (e.repeat && (!freshKey || e.key === 'Enter')) e.preventDefault();
  else freshKey = true;
});

// cerrar o recargar en el game over tampoco pierde la puntuación
window.addEventListener('pagehide', savePendingRecord);
