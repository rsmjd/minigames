// Motor do Sudoku: puro, sem DOM. Geracao por backtracking + remocao de celulas.
import { mulberry32 } from '../engine.js';

export function generateSudoku(seed, holes = 45) {
  const rand = mulberry32(seed);
  const solution = Array.from({ length: 9 }, () => Array(9).fill(0));
  solve(solution, rand);

  const puzzle = solution.map((row) => row.slice());
  let removed = 0;
  let guard = 0;
  while (removed < holes && guard < 2000) {
    guard++;
    const r = Math.floor(rand() * 9), c = Math.floor(rand() * 9);
    if (puzzle[r][c] !== 0) { puzzle[r][c] = 0; removed++; }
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
