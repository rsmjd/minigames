import test from 'node:test';
import assert from 'node:assert/strict';

// localStorage minimo para rodar no Node
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => { mem.set(k, String(v)); },
  removeItem: (k) => { mem.delete(k); },
};
const { loadGameScore, saveGameScore } = await import('../js/storage.js');

test('loadGameScore nao deixa alterar o padrao compartilhado', () => {
  const DEFAULTS = { facil: 0, medio: 0, dificil: 0 };
  const a = loadGameScore('jogoA', DEFAULTS);
  a.facil = 3;
  saveGameScore('jogoA', a);
  const b = loadGameScore('jogoB', DEFAULTS); // nunca salvo: deve vir zerado
  assert.equal(b.facil, 0);
  assert.equal(DEFAULTS.facil, 0);
});