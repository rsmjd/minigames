import assert from 'node:assert';
import { generateSudoku, setCell, isSolved, isCellCorrect, countSolutions } from '../js/games/sudoku.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

function isValidCompleteBoard(board) {
  const group = (cells) => new Set(cells).size === 9 && cells.every((v) => v >= 1 && v <= 9);
  for (let i = 0; i < 9; i++) {
    if (!group(board[i])) return false;
    if (!group(board.map((row) => row[i]))) return false;
  }
  for (let br = 0; br < 9; br += 3) {
    for (let bc = 0; bc < 9; bc += 3) {
      const box = [];
      for (let r = br; r < br + 3; r++) for (let c = bc; c < bc + 3; c++) box.push(board[r][c]);
      if (!group(box)) return false;
    }
  }
  return true;
}

test('geracao por semente e deterministica', () => {
  const a = generateSudoku(7);
  const b = generateSudoku(7);
  assert.deepStrictEqual(a.puzzle, b.puzzle);
  assert.deepStrictEqual(a.solution, b.solution);
});

test('solucao gerada e um sudoku valido completo', () => {
  const { solution } = generateSudoku(1);
  assert.strictEqual(isValidCompleteBoard(solution), true);
});

test('celulas dadas nao podem ser editadas', () => {
  const state = generateSudoku(2);
  let r, c;
  outer: for (r = 0; r < 9; r++) for (c = 0; c < 9; c++) if (state.given[r][c]) break outer;
  const next = setCell(state, r, c, 9);
  assert.strictEqual(next.puzzle[r][c], state.puzzle[r][c]);
});

test('preencher com a solucao marca como resolvido', () => {
  const state = generateSudoku(3);
  const solved = { ...state, puzzle: state.solution.map((row) => row.slice()) };
  assert.strictEqual(isSolved(solved), true);
});

test('isCellCorrect detecta valor errado', () => {
  let state = generateSudoku(4);
  let r, c;
  outer: for (r = 0; r < 9; r++) for (c = 0; c < 9; c++) if (!state.given[r][c]) break outer;
  const wrong = state.solution[r][c] === 9 ? 1 : state.solution[r][c] + 1;
  state = setCell(state, r, c, wrong);
  assert.strictEqual(isCellCorrect(state, r, c), false);
});

console.log(`${passed} testes passaram`);

test('puzzles gerados tem solucao unica em todas as dificuldades', () => {
  for (const holes of [36, 46, 56]) {
    for (let seed = 1; seed <= 5; seed++) {
      const g = generateSudoku(seed * 101, holes);
      assert.equal(countSolutions(g.puzzle, 2), 1);
    }
  }
});
