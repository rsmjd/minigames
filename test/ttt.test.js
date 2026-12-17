import assert from 'node:assert';
import { createGame, play, aiMove, checkWinner } from '../js/games/ttt.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

test('detecta vitoria em linha', () => {
  const board = ['X', 'X', 'X', null, null, null, null, null, null];
  assert.strictEqual(checkWinner(board), 'X');
});

test('jogar em celula ocupada nao faz nada', () => {
  let state = createGame();
  state = play(state, 0);
  const next = play(state, 0);
  assert.strictEqual(next, state);
});

test('IA bloqueia vitoria iminente do humano', () => {
  let state = createGame();
  state = { board: ['X', 'X', null, null, null, null, null, null, null], turn: 'O', winner: null, draw: false };
  const next = aiMove(state, 'O');
  assert.strictEqual(next.board[2], 'O');
});

test('IA vence quando possivel', () => {
  const state = { board: ['O', 'O', null, 'X', 'X', null, null, null, null], turn: 'O', winner: null, draw: false };
  const next = aiMove(state, 'O');
  assert.strictEqual(next.winner, 'O');
});

test('IA joga perfeita nunca perde contra ela mesma', () => {
  let state = createGame();
  while (!state.winner && !state.draw) {
    state = aiMove(state, state.turn);
  }
  assert.strictEqual(state.winner, null);
  assert.strictEqual(state.draw, true);
});

test('dificuldade facil pode jogar aleatorio em vez do otimo', () => {
  const state = { board: ['X', 'X', null, null, null, null, null, null, null], turn: 'O', winner: null, draw: false };
  let call = 0;
  const rand = () => (call++ === 0 ? 0 : 0.99);
  const next = aiMove(state, 'O', 'facil', rand);
  assert.notStrictEqual(next.board[2], 'O');
});

test('dificuldade dificil ignora aleatoriedade e sempre bloqueia', () => {
  const state = { board: ['X', 'X', null, null, null, null, null, null, null], turn: 'O', winner: null, draw: false };
  const next = aiMove(state, 'O', 'dificil', () => 0);
  assert.strictEqual(next.board[2], 'O');
});

console.log(`${passed} testes passaram`);
