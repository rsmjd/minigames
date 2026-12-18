// Motor do Sudoku: puro, sem DOM. Geracao por backtracking + remocao de celulas.
import { mulberry32 } from '../engine.js';

export function generateSudoku(seed, holes = 45) {
  const rand = mulberry32(seed);
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  solve(solution, rand);

  // remove casas em ordem aleatoria, mas so se o puzzle continuar com UMA solucao
  // (senao uma solucao valida do jogador poderia ser marcada como errada).
  const puzzle = solution.map((row) => row.slice());
  const order = shuffle(Array.from({ length: 81 }, (_, i) => i), rand);
  let removed = 0;
  for (const i of order) {
    if (removed >= holes) break;
    const r = Math.floor(i / 9), c = i % 9;
    const keep = puzzle[r][c];
    puzzle[r][c] = 0;
    if (countSolutions(puzzle, 2) === 1) removed++;
    else puzzle[r][c] = keep;
  }
  return { puzzle, solution, given: puzzle.map((row) => row.map((v) => v !== 0)) };
}

function solve(board, rand) {
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      if (board[r][c] === 0) {
        for (const n of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rand)) {
          if (isValid(board, r, c, n)) {
            board[r][c] = n;
            if (solve(board, rand)) return true;
            board[r][c] = 0;
          }
        }
        return false;
      }
    }
  }
  return true;
}

// conta solucoes (ate `limit`) escolhendo sempre a casa com menos candidatos
export function countSolutions(grid, limit = 2) {
  const b = grid.map((row) => row.slice());
  let count = 0;
  function candidates(r, c) {
    const out = [];
    for (let n = 1; n <= 9; n++) if (isValid(b, r, c, n)) out.push(n);
    return out;
  }
  function go() {
    let best = null, bestCands = null;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (b[r][c] !== 0) continue;
        const cands = candidates(r, c);
        if (cands.length === 0) return;
        if (!bestCands || cands.length < bestCands.length) { best = [r, c]; bestCands = cands; }
      }
    }
    if (!best) { count++; return; }
    for (const n of bestCands) {
      b[best[0]][best[1]] = n;
      go();
      b[best[0]][best[1]] = 0;
      if (count >= limit) return;
    }
  }
  go();
  return count;
}

function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isValid(board, r, c, n) {
  for (let i = 0; i < 9; i++) {
    if (board[r][i] === n) return false;
    if (board[i][c] === n) return false;
  }
  const br = Math.floor(r / 3) * 3, bc = Math.floor(c / 3) * 3;
  for (let i = br; i < br + 3; i++) for (let j = bc; j < bc + 3; j++) if (board[i][j] === n) return false;
  return true;
}

export function setCell(state, r, c, value) {
  if (state.given[r][c]) return state;
  const puzzle = state.puzzle.map((row) => row.slice());
  puzzle[r][c] = value;
  return { ...state, puzzle };
}

export function isSolved(state) {
  for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (state.puzzle[r][c] !== state.solution[r][c]) return false;
  return true;
}

export function isCellCorrect(state, r, c) {
  if (state.puzzle[r][c] === 0) return true;
  return state.puzzle[r][c] === state.solution[r][c];
}
