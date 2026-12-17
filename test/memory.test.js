import assert from 'node:assert';
import { createMemoryGame, flipCard, resolveMismatch, timeUp } from '../js/games/memory.js';

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok -', name); }

test('geracao por semente e deterministica', () => {
  const a = createMemoryGame(8, 42);
  const b = createMemoryGame(8, 42);
  assert.deepStrictEqual(a.cards, b.cards);
});

test('semente diferente gera ordem diferente', () => {
  const a = createMemoryGame(8, 1);
  const b = createMemoryGame(8, 2);
  assert.notDeepStrictEqual(a.cards, b.cards);
});

test('virar duas cartas iguais marca como casadas e soma par', () => {
  let state = createMemoryGame(8, 1);
  const symbol = state.cards[0].symbol;
  const pairIdx = state.cards.findIndex((c, i) => i !== 0 && c.symbol === symbol);
  state = flipCard(state, 0);
  state = flipCard(state, pairIdx);
  assert.strictEqual(state.cards[0].matched, true);
  assert.strictEqual(state.cards[pairIdx].matched, true);
  assert.strictEqual(state.matchedPairs, 1);
  assert.strictEqual(state.moves, 1);
  assert.strictEqual(state.locked, false);
});

test('virar duas cartas diferentes trava o estado ate resolver', () => {
  let state = createMemoryGame(8, 1);
  const symbol = state.cards[0].symbol;
  const diffIdx = state.cards.findIndex((c) => c.symbol !== symbol);
  state = flipCard(state, 0);
  state = flipCard(state, diffIdx);
  assert.strictEqual(state.locked, true);
  const blocked = flipCard(state, 2);
  assert.strictEqual(blocked, state);
  const resolved = resolveMismatch(state);
  assert.strictEqual(resolved.locked, false);
  assert.deepStrictEqual(resolved.revealed, []);
});

test('casar todos os pares termina o jogo', () => {
  let state = createMemoryGame(2, 1);
  while (!state.finished) {
    const open = state.cards.map((c, i) => (c.matched ? -1 : i)).filter((i) => i >= 0);
    state = flipCard(state, open[0]);
    const symbol = state.cards[open[0]].symbol;
    const pair = open.find((i) => i !== open[0] && state.cards[i].symbol === symbol);
    const other = pair !== undefined ? pair : open.find((i) => i !== open[0]);
    state = flipCard(state, other);
    if (state.locked) state = resolveMismatch(state);
  }
  assert.strictEqual(state.finished, true);
  assert.strictEqual(state.matchedPairs, 2);
});

test('tempo esgotado termina o jogo como derrota', () => {
  let state = createMemoryGame(8, 1);
  state = timeUp(state);
  assert.strictEqual(state.finished, true);
  assert.strictEqual(state.win, false);
});

console.log(`${passed} testes passaram`);
