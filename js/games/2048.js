// Motor do 2048: puro, sem DOM.

export function createGame2048(size = 4) {
  let grid = emptyGrid(size);
  grid = addRandomTile(grid);
  grid = addRandomTile(grid);
  return { size, grid, score: 0, won: false, gameOver: false };
}

function emptyGrid(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function addRandomTile(grid) {
  const empties = [];
  grid.forEach((row, r) => row.forEach((v, c) => { if (v === 0) empties.push([r, c]); }));
  if (!empties.length) return grid;
  const [r, c] = empties[Math.floor(Math.random() * empties.length)];
  const next = grid.map((row) => row.slice());
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideAndMergeLine(line) {
  const nums = line.filter((v) => v !== 0);
  let gained = 0;
  const merged = [];
  let i = 0;
  while (i < nums.length) {
    if (i + 1 < nums.length && nums[i] === nums[i + 1]) {
      merged.push(nums[i] * 2);
      gained += nums[i] * 2;
      i += 2;
    } else {
      merged.push(nums[i]);
      i += 1;
    }
  }
  while (merged.length < line.length) merged.push(0);
  return { line: merged, gained };
}

function transpose(grid) { return grid[0].map((_, c) => grid.map((row) => row[c])); }
function reverseRows(grid) { return grid.map((row) => row.slice().reverse()); }
function arraysEqual(a, b) { return a.length === b.length && a.every((v, i) => v === b[i]); }

function applyLeft(grid, trackMoved) {
  const next = [];
  for (const row of grid) {
    const { line, gained } = slideAndMergeLine(row);
    trackMoved.gained += gained;
    if (!arraysEqual(line, row)) trackMoved.moved = true;
    next.push(line);
  }
  return next;
}

function canMove(grid) {
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 0) return true;
      if (c + 1 < grid[r].length && grid[r][c] === grid[r][c + 1]) return true;
      if (r + 1 < grid.length && grid[r][c] === grid[r + 1][c]) return true;
    }
  }
  return false;
}

export function move(state, direction) {
  if (state.gameOver) return state;
  const track = { moved: false, gained: 0 };
  let grid = state.grid.map((r) => r.slice());

  if (direction === 'left') grid = applyLeft(grid, track);
  else if (direction === 'right') grid = reverseRows(applyLeft(reverseRows(grid), track));
  else if (direction === 'up') grid = transpose(applyLeft(transpose(grid), track));
  else if (direction === 'down') grid = transpose(reverseRows(applyLeft(reverseRows(transpose(grid)), track)));
  else return state;

  if (!track.moved) {
    return canMove(grid) ? state : { ...state, gameOver: true };
  }

  grid = addRandomTile(grid);
  const score = state.score + track.gained;
  const won = state.won || grid.some((row) => row.some((v) => v >= 2048));
  return { ...state, grid, score, won, gameOver: !canMove(grid) };
}
