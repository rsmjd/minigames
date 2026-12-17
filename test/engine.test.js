// Testes do motor (spec secao 16, criterio de aceite). Rodar: node test/engine.test.js
import assert from 'node:assert';
import { generateBoard, createGame, applyAction, pickSeed } from '../js/engine.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`ok - ${name}`);
}

test('geracao por semente e deterministica', () => {
  const a = generateBoard({ width: 9, height: 9, mines: 10, seed: 42, firstX: 4, firstY: 4 });
  const b = generateBoard({ width: 9, height: 9, mines: 10, seed: 42, firstX: 4, firstY: 4 });
  assert.deepStrictEqual(a, b);
});

test('semente diferente gera tabuleiro diferente', () => {
  const a = generateBoard({ width: 9, height: 9, mines: 10, seed: 1, firstX: 0, firstY: 0 });
  const b = generateBoard({ width: 9, height: 9, mines: 10, seed: 2, firstX: 0, firstY: 0 });
  assert.notDeepStrictEqual(a, b);
});

test('primeiro clique nunca e mina (nem vizinhas)', () => {
  for (let seed = 0; seed < 50; seed++) {
    const cells = generateBoard({ width: 9, height: 9, mines: 10, seed, firstX: 4, firstY: 4 });
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = (4 + dx) + (4 + dy) * 9;
        assert.strictEqual(cells[i].mine, false);
      }
    }
  }
});

test('casa vazia abre em cascata', () => {
  let game = createGame({ difficulty: 'facil', width: 3, height: 3, mines: 0, seed: 7 });
  game = applyAction(game, { type: 'abrir', x: 1, y: 1, t: 0 });
  assert.ok(game.cells.every((c) => c.open));
});

test('abrir todas as casas sem mina vence', () => {
  let game = createGame({ difficulty: 'facil', width: 3, height: 3, mines: 0, seed: 7 });
  game = applyAction(game, { type: 'abrir', x: 1, y: 1, t: 0 });
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.win, true);
});

test('abrir mina perde e revela todas as minas', () => {
  // tabuleiro facil padrao: mina nunca entra em cascata (so abre por clique explicito).
  const width = 9, height = 9, mines = 10, seed = 3, firstX = 4, firstY = 4;
  const precomputed = generateBoard({ width, height, mines, seed, firstX, firstY });
  const mineIndex = precomputed.findIndex((c) => c.mine);
  const mx = mineIndex % width, my = Math.floor(mineIndex / width);

  let game = createGame({ difficulty: 'facil', width, height, mines, seed });
  game = applyAction(game, { type: 'abrir', x: firstX, y: firstY, t: 0 });
  assert.strictEqual(game.finished, false);
  game = applyAction(game, { type: 'abrir', x: mx, y: my, t: 1 });
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.win, false);
  assert.ok(game.cells.every((c) => !c.mine || c.open));
});

test('bandeira nao abre casa e dica so apos primeiro clique', () => {
  let game = createGame({ difficulty: 'facil', width: 3, height: 3, mines: 0, seed: 7 });
  game = applyAction(game, { type: 'dica', x: 0, y: 0, t: 0 });
  assert.strictEqual(game.started, false); // dica ignorada antes do primeiro clique
  game = applyAction(game, { type: 'abrir', x: 1, y: 1, t: 0 });
  game = applyAction(game, { type: 'bandeira', x: 0, y: 0, t: 1 });
  // celula (0,0) ja foi aberta pela cascata (mines=0), entao bandeira nao deve marca-la
  assert.strictEqual(game.cells[0].flagged, false);
});

test('dica que abre a ultima casa segura vence', () => {
  let game = createGame({ difficulty: 'facil', width: 9, height: 9, mines: 10, seed: 3 });
  game = applyAction(game, { type: 'abrir', x: 4, y: 4, t: 0 });
  const last = game.cells.findIndex((c) => !c.mine && !c.open);
  assert.ok(last >= 0);
  // abre todas as casas seguras menos uma, para a dica so ter essa opcao.
  game = { ...game, cells: game.cells.map((c, i) => (!c.mine && i !== last ? { ...c, open: true } : c)) };
  game = applyAction(game, { type: 'dica', t: 5 });
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.win, true);
  assert.strictEqual(game.endTime, 5);
});

test('tempo esgotado termina o jogo como derrota e revela minas', () => {
  const width = 9, height = 9, mines = 10, seed = 3, firstX = 4, firstY = 4;
  let game = createGame({ difficulty: 'facil', width, height, mines, seed });
  game = applyAction(game, { type: 'abrir', x: firstX, y: firstY, t: 0 });
  assert.strictEqual(game.finished, false);
  game = applyAction(game, { type: 'tempo_esgotado', t: 999 });
  assert.strictEqual(game.finished, true);
  assert.strictEqual(game.win, false);
  assert.ok(game.cells.every((c) => !c.mine || c.open));
});

test('tempo esgotado antes do primeiro clique nao faz nada', () => {
  let game = createGame({ difficulty: 'facil', width: 3, height: 3, mines: 0, seed: 7 });
  const next = applyAction(game, { type: 'tempo_esgotado', t: 0 });
  assert.strictEqual(next.started, false);
  assert.strictEqual(next.finished, false);
});

test('pickSeed nunca repete semente usada', () => {
  const used = [1, 2, 3];
  for (let i = 0; i < 100; i++) {
    const seed = pickSeed(used);
    assert.ok(!used.includes(seed));
  }
});

console.log(`\n${passed} testes passaram`);
