// Motor do jogo: puro, sem DOM, serializável em JSON (spec secao 14).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function neighborsOf(x, y, width, height) {
  const out = [];
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < width && ny < height) out.push([nx, ny]);
    }
  }
  return out;
}

// semente + posicao do primeiro clique -> tabuleiro deterministico (spec secao 7).
export function generateBoard({ width, height, mines, seed, firstX, firstY }) {
  const combinedSeed =
    (seed ^ Math.imul(firstX + 1, 73856093) ^ Math.imul(firstY + 1, 19349663)) >>> 0;
  const rng = mulberry32(combinedSeed);
  const total = width * height;
  const cells = Array.from({ length: total }, () => ({
    mine: false,
    adjacent: 0,
    open: false,
    flagged: false,
  }));

  const forbidden = new Set([firstX + firstY * width]);
  for (const [nx, ny] of neighborsOf(firstX, firstY, width, height)) forbidden.add(nx + ny * width);

  let placed = 0;
  while (placed < mines && placed < total - forbidden.size) {
    const i = Math.floor(rng() * total);
    if (forbidden.has(i) || cells[i].mine) continue;
    cells[i].mine = true;
    placed++;
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = x + y * width;
      if (cells[i].mine) continue;
      let count = 0;
      for (const [nx, ny] of neighborsOf(x, y, width, height)) if (cells[nx + ny * width].mine) count++;
      cells[i].adjacent = count;
    }
  }
  return cells;
}

export function pickSeed(usedSeeds) {
  let seed;
  do {
    seed = Math.floor(Math.random() * 2 ** 31);
  } while (usedSeeds.includes(seed));
  return seed;
}

export function createGame({ difficulty, width, height, mines, seed }) {
  return {
    difficulty, width, height, mines, seed,
    started: false, finished: false, win: null,
    cells: null, hintUsed: false,
    startTime: null, endTime: null,
  };
}

function idx(s, x, y) { return x + y * s.width; }

function openCell(s, x, y) {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return;
  const i = idx(s, x, y);
  const cell = s.cells[i];
  if (cell.open || cell.flagged) return;
  s.cells[i] = { ...cell, open: true };
  if (s.cells[i].mine) { s.loseCell = i; return; }
  if (s.cells[i].adjacent === 0) {
    for (const [nx, ny] of neighborsOf(x, y, s.width, s.height)) openCell(s, nx, ny);
  }
}

function toggleFlag(s, x, y) {
  const i = idx(s, x, y);
  const cell = s.cells[i];
  if (cell.open) return;
  s.cells[i] = { ...cell, flagged: !cell.flagged };
}

// ponytail: dica pega uma casa segura ao acaso (Math.random) - nao entra no replay
// deterministico por semente, so afeta a propria partida em andamento.
function revealHint(s) {
  const candidates = [];
  for (let i = 0; i < s.cells.length; i++) {
    const c = s.cells[i];
    if (!c.mine && !c.open) candidates.push(i);
  }
  if (!candidates.length) return;
  const pick = candidates[Math.floor(Math.random() * candidates.length)];
  s.cells[pick] = { ...s.cells[pick], open: true, hinted: true };
}

function checkEnd(s, t) {
  if (s.loseCell != null) {
    s.finished = true; s.win = false; s.endTime = t ?? Date.now();
    s.cells = s.cells.map((c) => (c.mine ? { ...c, open: true } : c));
    return;
  }
  let allOpen = true;
  for (const c of s.cells) { if (!c.mine && !c.open) { allOpen = false; break; } }
  if (allOpen) { s.finished = true; s.win = true; s.endTime = t ?? Date.now(); }
}

// jogadas como acoes (spec secao 14): { tipo: 'abrir'|'bandeira'|'dica', x, y, t }
export function applyAction(state, action) {
  if (state.finished) return state;
  const s = { ...state, loseCell: state.loseCell ?? null };

  if (action.type === 'abrir') {
    if (!s.started) {
      s.cells = generateBoard({ width: s.width, height: s.height, mines: s.mines, seed: s.seed, firstX: action.x, firstY: action.y });
      s.started = true;
      s.startTime = action.t ?? Date.now();
    } else {
      s.cells = s.cells.slice();
    }
    openCell(s, action.x, action.y);
    checkEnd(s, action.t);
  } else if (action.type === 'bandeira') {
    if (!s.started) return s;
    s.cells = s.cells.slice();
    toggleFlag(s, action.x, action.y);
  } else if (action.type === 'dica') {
    if (!s.started || s.hintUsed || s.finished) return s;
    s.cells = s.cells.slice();
    s.hintUsed = true;
    revealHint(s);
    checkEnd(s, action.t);
  } else if (action.type === 'tempo_esgotado') {
    if (!s.started) return s;
    s.cells = s.cells.map((c) => (c.mine ? { ...c, open: true } : c));
    s.finished = true; s.win = false; s.endTime = action.t ?? Date.now();
  }
  return s;
}

export function minesRemaining(state) {
  if (!state.cells) return state.mines;
  const flags = state.cells.filter((c) => c.flagged).length;
  return state.mines - flags;
}
