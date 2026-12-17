// Jogo da memoria: motor puro, sem DOM, serializavel em JSON.
import { mulberry32 } from '../engine.js';

const SYMBOLS = ['🍎', '🍋', '🍇', '🍉', '🍓', '🍒', '🥝', '🍑', '🍍', '🥥'];

function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function createMemoryGame(pairs = 8, seed = 1) {
  const rand = mulberry32(seed);
  const symbols = SYMBOLS.slice(0, pairs);
  const deck = shuffle([...symbols, ...symbols], rand);
  return {
    cards: deck.map((symbol) => ({ symbol, matched: false })),
    revealed: [],
    locked: false,
    moves: 0,
    matchedPairs: 0,
    totalPairs: pairs,
    finished: false,
    win: null,
  };
}

export function timeUp(state) {
  if (state.finished) return state;
  return { ...state, finished: true, win: false };
}

export function flipCard(state, index) {
  if (state.locked || state.finished) return state;
  const card = state.cards[index];
  if (!card || card.matched || state.revealed.includes(index)) return state;

  if (state.revealed.length === 0) {
    return { ...state, revealed: [index] };
  }

  if (state.revealed.length === 1) {
    const firstIdx = state.revealed[0];
    const first = state.cards[firstIdx];
    const moves = state.moves + 1;
    if (first.symbol === card.symbol) {
      const cards = state.cards.map((c, i) => (i === firstIdx || i === index ? { ...c, matched: true } : c));
      const matchedPairs = state.matchedPairs + 1;
      const finished = matchedPairs === state.totalPairs;
      return {
        ...state, cards, revealed: [], moves, matchedPairs,
        finished, win: finished ? true : state.win,
      };
    }
    return { ...state, revealed: [firstIdx, index], moves, locked: true };
  }

  return state;
}

export function resolveMismatch(state) {
  if (!state.locked) return state;
  return { ...state, revealed: [], locked: false };
}
