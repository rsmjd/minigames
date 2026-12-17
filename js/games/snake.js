// Motor da Cobrinha: puro, sem DOM.

export function createSnakeGame(width = 16, height = 16) {
  const startX = Math.floor(width / 2), startY = Math.floor(height / 2);
  const state = {
    width, height,
    snake: [{ x: startX, y: startY }],
    dir: { x: 1, y: 0 },
    food: null,
    score: 0,
    gameOver: false,
  };
  state.food = spawnFood(state);
  return state;
}

function spawnFood(state) {
  let pos;
  do {
    pos = { x: Math.floor(Math.random() * state.width), y: Math.floor(Math.random() * state.height) };
  } while (state.snake.some((s) => s.x === pos.x && s.y === pos.y));
  return pos;
}

export function setDirection(state, dir) {
  if (state.snake.length > 1 && dir.x === -state.dir.x && dir.y === -state.dir.y) return state;
  return { ...state, dir };
}

export function step(state) {
  if (state.gameOver) return state;
  const head = state.snake[0];
  const newHead = { x: head.x + state.dir.x, y: head.y + state.dir.y };

  if (newHead.x < 0 || newHead.x >= state.width || newHead.y < 0 || newHead.y >= state.height) {
    return { ...state, gameOver: true };
  }
  if (state.snake.some((s) => s.x === newHead.x && s.y === newHead.y)) {
    return { ...state, gameOver: true };
  }

  const ateFood = newHead.x === state.food.x && newHead.y === state.food.y;
  const newSnake = [newHead, ...state.snake];
  if (!ateFood) newSnake.pop();

  const next = { ...state, snake: newSnake, score: state.score + (ateFood ? 1 : 0) };
  if (ateFood) next.food = spawnFood(next);
  return next;
}
