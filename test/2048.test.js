import assert from 'node:assert';
import { move } from '../js/games/2048.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

function stateWithGrid(grid, score = 0) {
  return { size: grid.length, grid, score, won: false, gameOver: false };
}

test('mover para esquerda funde pares', () => {
  const state = stateWithGrid([
    [2, 2, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  const next = move(state, 'left');
  assert.strictEqual(next.grid[0][0], 4);
  assert.strictEqual(next.score, 4);
});

test('mover para direita funde e alinha a direita', () => {
  const state = stateWithGrid([
    [0, 0, 4, 4],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  const next = move(state, 'right');
  assert.strictEqual(next.grid[0][3], 8);
});

test('mover para cima funde na coluna', () => {
  const state = stateWithGrid([
    [2, 0, 0, 0],
    [2, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]);
  const next = move(state, 'up');
  assert.strictEqual(next.grid[0][0], 4);
});

test('movimento sem efeito nao altera o estado', () => {
  const grid = [
    [2, 4, 8, 16],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  const state = stateWithGrid(grid);
  const next = move(state, 'left');
  assert.strictEqual(next, state);
});

test('tabuleiro cheio sem jogadas possiveis termina o jogo', () => {
  const grid = [
    [2, 4, 2, 4],
    [4, 2, 4, 2],
    [2, 4, 2, 4],
    [4, 2, 4, 2],
  ];
  const state = stateWithGrid(grid);
  const next = move(state, 'left');
  assert.strictEqual(next.gameOver, true);
});

console.log(`${passed} testes passaram`);
