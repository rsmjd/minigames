// Motor do Jogo da Velha: puro, sem DOM. IA via minimax (9 celulas, custo trivial).

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export function createGame() {
  return { board: Array(9).fill(null), turn: 'X', winner: null, draw: false };
}

export function checkWinner(board) {
  for (const [a, b, c] of LINES) {
    if (board[a] && board[a] === board[b] && board[b] === board[c]) return board[a];
  }
  return null;
}

export function play(state, idx) {
  if (state.winner || state.draw || state.board[idx]) return state;
  const board = state.board.slice();
  board[idx] = state.turn;
  const winner = checkWinner(board);
  const draw = !winner && board.every((v) => v);
  return { board, turn: state.turn === 'X' ? 'O' : 'X', winner, draw };
}

// chance de a IA jogar uma celula aleatoria em vez da jogada otima do minimax.
const RANDOM_CHANCE = { facil: 1, medio: 0.5, dificil: 0 };

export function aiMove(state, aiSymbol = 'O', difficulty = 'dificil', rand = Math.random) {
  if (state.winner || state.draw || state.turn !== aiSymbol) return state;
  const huSymbol = aiSymbol === 'O' ? 'X' : 'O';
  const chance = RANDOM_CHANCE[difficulty] ?? 0;
  if (chance > 0 && rand() < chance) {
    const avail = state.board.reduce((acc, v, i) => { if (!v) acc.push(i); return acc; }, []);
    return play(state, avail[Math.floor(rand() * avail.length)]);
  }
  const best = minimax(state.board, aiSymbol, huSymbol, true);
  return play(state, best.idx);
}

function minimax(board, aiSymbol, huSymbol, isAiTurn) {
  const winner = checkWinner(board);
  if (winner === aiSymbol) return { score: 1 };
  if (winner === huSymbol) return { score: -1 };
  if (board.every((v) => v)) return { score: 0 };

  const avail = board.reduce((acc, v, i) => { if (!v) acc.push(i); return acc; }, []);
  const moves = avail.map((idx) => {
    const next = board.slice();
    next[idx] = isAiTurn ? aiSymbol : huSymbol;
    return { idx, score: minimax(next, aiSymbol, huSymbol, !isAiTurn).score };
  });
  return isAiTurn
    ? moves.reduce((best, m) => (m.score > best.score ? m : best))
    : moves.reduce((best, m) => (m.score < best.score ? m : best));
}
