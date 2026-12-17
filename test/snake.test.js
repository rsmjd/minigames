import assert from 'node:assert';
import { createSnakeGame, setDirection, step } from '../js/games/snake.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

test('bater na parede termina o jogo', () => {
  let state = createSnakeGame(5, 5);
  state = { ...state, snake: [{ x: 4, y: 2 }], dir: { x: 1, y: 0 }, food: { x: 0, y: 0 } };
  state = step(state);
  assert.strictEqual(state.gameOver, true);
});

test('bater no proprio corpo termina o jogo', () => {
  let state = createSnakeGame(5, 5);
  state = {
    ...state,
    snake: [{ x: 2, y: 2 }, { x: 2, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }],
    dir: { x: -1, y: 0 },
    food: { x: 0, y: 0 },
  };
  state = step(state);
  assert.strictEqual(state.gameOver, true);
});

test('comer a comida aumenta tamanho e pontuacao', () => {
  let state = createSnakeGame(5, 5);
  state = { ...state, snake: [{ x: 2, y: 2 }], dir: { x: 1, y: 0 }, food: { x: 3, y: 2 }, score: 0 };
  state = step(state);
  assert.strictEqual(state.score, 1);
  assert.strictEqual(state.snake.length, 2);
  assert.strictEqual(state.gameOver, false);
});

test('mover sem comer mantem o tamanho', () => {
  let state = createSnakeGame(5, 5);
  state = { ...state, snake: [{ x: 2, y: 2 }, { x: 1, y: 2 }], dir: { x: 1, y: 0 }, food: { x: 4, y: 4 } };
  state = step(state);
  assert.strictEqual(state.snake.length, 2);
});

test('nao pode inverter direcao diretamente', () => {
  let state = createSnakeGame(5, 5);
  state = { ...state, snake: [{ x: 2, y: 2 }, { x: 1, y: 2 }], dir: { x: 1, y: 0 } };
  const next = setDirection(state, { x: -1, y: 0 });
  assert.deepStrictEqual(next.dir, { x: 1, y: 0 });
});

console.log(`${passed} testes passaram`);
