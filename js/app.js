import { createGame, applyAction, pickSeed, minesRemaining } from './engine.js?v=3';
import {
  loadPrefs, savePrefs, loadSession, saveSession, clearSession, loadScore, saveScore,
  loadIdentity, saveIdentity, loadGameScore, saveGameScore,
} from './storage.js?v=4';
import { setLang, t } from './i18n.js?v=2';
import * as sfx from './sounds.js?v=6';
import { createSnakeGame, setDirection as setSnakeDirection, step as stepSnake } from './games/snake.js';
import { generateSudoku, setCell as setSudokuCell, isSolved as isSudokuSolved, isCellCorrect as isSudokuCellCorrect } from './games/sudoku.js?v=2';
import { createGame2048, move as moveGame2048 } from './games/2048.js';
import { createGame as createGameTtt, play as playTtt, aiMove as aiMoveTtt } from './games/ttt.js?v=2';
import { createMemoryGame, flipCard, resolveMismatch, timeUp as memoryTimeUp } from './games/memory.js';

const DIFFICULTIES = {
  facil: { width: 9, height: 9, mines: 10 },
  medio: { width: 16, height: 16, mines: 40 },
  dificil: { width: 30, height: 16, mines: 99 },
};
const ORDER = ['facil', 'medio', 'dificil'];
const LABEL_KEY = { facil: 'difficultyEasy', medio: 'difficultyMedium', dificil: 'difficultyHard' };
const SNAKE_SIZE = 14;
const TIME_LIMITS = { facil: 60, medio: 180, dificil: 300 };
const MEMORY_PAIRS = { facil: 6, medio: 8, dificil: 10 };
const MEMORY_TIME_LIMITS = { facil: 60, medio: 90, dificil: 120 };
const SNAKE_SPEEDS = { facil: 220, medio: 160, dificil: 100 };
const SUDOKU_TIME_LIMITS = { facil: 600, medio: 900, dificil: 1200 };
let sudokuMode = 'livre';
let sudokuLost = false;
const SUDOKU_HOLES = { facil: 36, medio: 46, dificil: 56 };
const T2048_SIZES = { facil: 5, medio: 4, dificil: 3 };

const prefs = loadPrefs();
let selectedMode = 'livre';
let snakeDifficulty = 'medio';
let sudokuDifficulty = 'medio';
let t2048Difficulty = 'medio';
let tttDifficulty = 'medio';
let memoryMode = 'livre';
let memoryDifficulty = 'facil';
let selectedDifficulty = 'facil';
let currentDifficulty = null;
let session = null; // { difficulty, usedSeeds, matchIndex, currentGame, results }
let cellEls = [];
let timerInterval = null;

let snakeGame = null;
let snakeCells = [];
let snakeTimer = null;
let snakeStartTime = null;
let sudokuTimer = null;
let sudokuStartTime = null;
let game2048 = null;
let sudokuState = null;
let sudokuSelected = null;
let tttState = null;
let memoryState = null;
let memoryTimer = null;
let memoryStartTime = null;

const $ = (sel) => document.querySelector(sel);
const screens = {};

function showScreen(id) {
  for (const el of Object.values(screens)) if (el.classList) el.classList.remove('active');
  screens[id].classList.add('active');
  if (id === 'hub') renderHubBests();
}

// re-renderiza os textos dinamicos (pontos, tempo, melhor marca) da tela ativa apos troca de idioma.
function refreshActiveScreen() {
  if (screens.hub.classList.contains('active')) renderHubBests();
  else if (screens.game.classList.contains('active')) { updateHud(); updateTimerDisplay(); }
  else if (screens.snake.classList.contains('active')) updateSnakeGrid();
  else if (screens['2048'].classList.contains('active')) render2048();
  else if (screens.sudoku.classList.contains('active')) { renderSudoku(); updateSudokuTime(); }
  else if (screens.ttt.classList.contains('active')) renderTtt();
  else if (screens.memory.classList.contains('active') && memoryState) renderMemory();
  else if (screens.scoreboard.classList.contains('active')) renderScoreboard();
}

const MODES = ['livre', 'contra_tempo'];
const MODE_LABEL_KEY = { livre: 'modeFree', contra_tempo: 'modeTimed' };
const MODE_ICON = { livre: '🔓', contra_tempo: '⏱️' };
const DIFF_SCORE_DEFAULTS = { facil: 0, medio: 0, dificil: 0 };
const TTT_SCORE_DEFAULTS = {
  facil: { wins: 0, losses: 0, draws: 0 },
  medio: { wins: 0, losses: 0, draws: 0 },
  dificil: { wins: 0, losses: 0, draws: 0 },
};

function renderHubBests() {
  const totalWins = ORDER.reduce((sum, diff) => sum + MODES.reduce((s, m) => s + loadScore(diff, m).wins, 0), 0);
  $('#best-campo-minado').textContent = totalWins > 0 ? `${t('wins')}: ${totalWins}` : '';
  const snakeScore = loadGameScore('snake', DIFF_SCORE_DEFAULTS);
  $('#best-snake').textContent = fmtBest(Math.max(snakeScore.facil, snakeScore.medio, snakeScore.dificil));
  const t2048Score = loadGameScore('2048', DIFF_SCORE_DEFAULTS);
  $('#best-2048').textContent = fmtBest(Math.max(t2048Score.facil, t2048Score.medio, t2048Score.dificil));
  const sudokuSolved = ['sudoku', 'sudoku_contra_tempo'].reduce((sum, key) => {
    const s = loadGameScore(key, DIFF_SCORE_DEFAULTS);
    return sum + s.facil + s.medio + s.dificil;
  }, 0);
  $('#best-sudoku').textContent = sudokuSolved > 0 ? `${t('solvedCount')}: ${sudokuSolved}` : '';
  const tttScore = loadGameScore('ttt', TTT_SCORE_DEFAULTS);
  const tttWins = ORDER.reduce((sum, diff) => sum + tttScore[diff].wins, 0);
  $('#best-ttt').textContent = tttWins > 0 ? `${t('wins')}: ${tttWins}` : '';
  const memoryValues = MODES.flatMap((m) => {
    const s = loadGameScore(`memory_${m}`, { facil: null, medio: null, dificil: null });
    return [s.facil, s.medio, s.dificil];
  }).filter((v) => v != null);
  const memoryBest = memoryValues.sort((a, b) => a - b)[0];
  $('#best-memory').textContent = memoryBest != null ? `${t('moves')}: ${memoryBest}` : '';
}
function fmtBest(best) { return best > 0 ? `${t('best')}: ${best}` : ''; }

function applyTexts() {
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.title = t('hubTitle');
}

// ----- sessao -----
function newGameForSession(sess) {
  const cfg = DIFFICULTIES[sess.difficulty];
  const seed = pickSeed(sess.usedSeeds);
  sess.usedSeeds.push(seed);
  sess.currentGame = createGame({ difficulty: sess.difficulty, width: cfg.width, height: cfg.height, mines: cfg.mines, seed });
}

function restartCurrentMatch() {
  const cfg = DIFFICULTIES[session.difficulty];
  const seed = session.currentGame.seed;
  session.currentGame = createGame({ difficulty: session.difficulty, width: cfg.width, height: cfg.height, mines: cfg.mines, seed });
}

// recomeca a jornada de 5 partidas do zero (usado ao reiniciar e ao perder)
function restartJourney() {
  const mode = session && session.mode ? session.mode : selectedMode;
  selectedMode = mode;
  hideResultOverlay();
  stopTimer();
  setFlagMode(false);
  clearSession(currentDifficulty);
  startSession(currentDifficulty);
}

// ===== efeito ao escolher "Contra o Tempo": relogio maluco em contagem regressiva =====
let timerFxBusy = false;
function playTimerFx(limitOverride) {
  if (timerFxBusy) return;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const limit = limitOverride || TIME_LIMITS[selectedDifficulty] || TIME_LIMITS.facil;
  sfx.vibrate([40, 40, 40, 40, 120]);
  if (reduced) { sfx.playTimerStart(); return; }
  timerFxBusy = true;
  const fx = document.createElement('div');
  fx.className = 'timer-fx';
  fx.setAttribute('aria-hidden', 'true');
  fx.innerHTML = '<div class="timer-fx-glow"></div><div class="timer-fx-box"><div class="timer-fx-clock">⏱️</div><div class="timer-fx-digits"></div><div class="timer-fx-label"></div></div>';
  fx.querySelector('.timer-fx-label').textContent = t('timerFx');
  document.body.appendChild(fx);
  const digits = fx.querySelector('.timer-fx-digits');
  const clock = fx.querySelector('.timer-fx-clock');
  const SPIN = 1100, TOTAL = 1900;
  const start = performance.now();
  let lastTick = 0, tickGap = 130;
  function frame(now) {
    const e = now - start;
    if (e < SPIN) {
      const p = e / SPIN;                       // 0..1
      const v = Math.round(limit * (1 - p * p)); // cai acelerando
      digits.textContent = fmtClock(v);
      // o relogio incha e murcha cada vez mais rapido
      const s = 1 + 0.22 * Math.sin(e / (140 - 90 * p));
      clock.style.transform = `scale(${s}) rotate(${Math.sin(e / 60) * 8 * p}deg)`;
      if (now - lastTick > tickGap) { sfx.playTick(900 + 700 * p); lastTick = now; tickGap = 130 - 85 * p; }
      requestAnimationFrame(frame);
    } else if (e < TOTAL) {
      if (!fx.classList.contains('done')) {
        fx.classList.add('done');
        digits.textContent = fmtClock(limit);   // volta ao tempo valendo
        clock.style.transform = 'scale(1.25)';
        sfx.playTimerStart();
      }
      requestAnimationFrame(frame);
    } else {
      fx.remove();
      timerFxBusy = false;
    }
  }
  requestAnimationFrame(frame);
}
// reflete modo/dificuldade atuais nos seletores da tela inicial do Campo Minado
function markStartScreen() {
  document.querySelectorAll('#mode-select .mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === selectedMode));
  $('#mode-select').dataset.mode = selectedMode;
  document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b.dataset.diff === selectedDifficulty));
}
function startSession(difficulty) {
  currentDifficulty = difficulty;
  let sess = loadSession(difficulty);
  if (sess && sess.mode && sess.mode !== selectedMode) sess = null; // jornada e por modo
  if (!sess || sess.matchIndex >= 5) sess = { difficulty, usedSeeds: [], matchIndex: 0, currentGame: null, results: [] };
  if (!sess.currentGame) newGameForSession(sess);
  session = sess;
  session.mode = selectedMode;
  session.timeLimit = TIME_LIMITS[difficulty];
  prefs.lastDifficulty = difficulty;
  savePrefs(prefs);
  persistSession();
  renderGameScreen();
  showScreen('game');
}

// retoma a partida em andamento ao fechar/reabrir a pagina (spec secao 6 e 16).
function tryResumeSession() {
  const diff = prefs.lastDifficulty;
  if (!diff) return false;
  const sess = loadSession(diff);
  if (!sess || !sess.currentGame || sess.matchIndex >= 5) return false;
  currentDifficulty = diff;
  session = sess;
  session.mode = session.mode || 'livre';
  session.timeLimit = session.timeLimit || TIME_LIMITS[diff];
  selectedDifficulty = diff;
  selectedMode = session.mode;
  markStartScreen();
  renderGameScreen();
  showScreen('game');
  if (sess.currentGame.finished) showResultOverlay(sess.currentGame);
  return true;
}

function showResultOverlay(game) {
  const timeSeconds = Math.round((game.endTime - game.startTime) / 1000);
  $('#result-title').textContent = game.win ? '🎉 ' + t('win') : t('lose');
  $('#game-result-overlay').classList.toggle('win', !!game.win);
  $('#result-time').textContent = `${t('time')}: ${fmtClock(timeSeconds)}`;
  $('#btn-result-next').textContent = session.matchIndex >= 5 ? t('sessionDone') : t('nextMatch');
  // ao perder, nao ha "proxima partida": a jornada de 5 recomeca do zero
  $('#btn-result-next').hidden = !game.win;
  $('#btn-result-restart').hidden = game.win;
  $('#btn-result-restart').textContent = t('restartJourney');
  $('#btn-result-restart').classList.toggle('primary', !game.win);
  $('#result-note').textContent = game.win ? '' : t('journeyLost');
  $('#game-result-overlay').classList.add('show');
  if (game.win && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) launchConfetti();
  flashResult($('#grid-wrap'), game.win);
}
function hideResultOverlay() {
  $('#game-result-overlay').classList.remove('show', 'win');
  const c = $('#confetti'); if (c) c.remove();
}

// chuva de confete ao vencer uma partida
function launchConfetti() {
  const old = $('#confetti'); if (old) old.remove();
  const box = document.createElement('div');
  box.id = 'confetti'; box.className = 'confetti'; box.setAttribute('aria-hidden', 'true');
  const colors = ['#00e5ff', '#ff2bd6', '#ffd34d', '#39ff8f', '#8a7bff', '#ff7b54'];
  for (let i = 0; i < 70; i++) {
    const p = document.createElement('i');
    p.style.setProperty('--x', (Math.random() * 100) + 'vw');
    p.style.setProperty('--dx', ((Math.random() - 0.5) * 160) + 'px');
    p.style.setProperty('--d', (2.2 + Math.random() * 2) + 's');
    p.style.setProperty('--delay', (Math.random() * 0.8) + 's');
    p.style.setProperty('--c', colors[i % colors.length]);
    p.style.setProperty('--r', Math.floor(Math.random() * 360) + 'deg');
    if (i % 3 === 0) p.className = 'round';
    box.appendChild(p);
  }
  $('#game-result-overlay').appendChild(box);
  setTimeout(() => { if (box.parentNode) box.remove(); }, 5200);
}

function flashResult(el, won) {
  const cls = won ? 'flash-win' : 'flash-lose';
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 1000);
}

function persistSession() { saveSession(currentDifficulty, session); }

// ----- grid DOM -----
function buildGrid() {
  const grid = screens.gridEl;
  grid.innerHTML = '';
  grid.style.setProperty('--cols', session.currentGame.width);
  cellEls = [];
  const total = session.currentGame.width * session.currentGame.height;
  for (let i = 0; i < total; i++) {
    const el = document.createElement('div');
    el.className = 'cell closed';
    el.dataset.x = i % session.currentGame.width;
    el.dataset.y = Math.floor(i / session.currentGame.width);
    grid.appendChild(el);
    cellEls.push(el);
  }
}

function updateGrid() {
  const game = session.currentGame;
  if (!game.cells) return;
  for (let i = 0; i < game.cells.length; i++) {
    const c = game.cells[i];
    const el = cellEls[i];
    let cls = 'cell' + (c.open ? ' open' : ' closed');
    if (c.flagged) cls += ' flagged';
    if (c.open && c.mine) cls += ' mine';
    if (c.hinted) cls += ' hinted';
    el.className = cls;
    if (c.open && c.mine) el.textContent = '💣';
    else if (c.open && c.adjacent > 0) { el.textContent = String(c.adjacent); el.dataset.n = c.adjacent; }
    else if (!c.open && c.flagged) el.textContent = '🚩';
    else el.textContent = '';
  }
}

function renderGameScreen() {
  hideResultOverlay();
  buildGrid();
  setFlagMode(false);
  sizeGrid();
  requestAnimationFrame(sizeGrid); // a tela pode ainda nao estar visivel (largura 0)
  updateGrid();
  updateHud();
  startTimer();
  if (!tutorialSeen('campoMinado')) showTutorial('campoMinado');
}

// ----- tutorial animado (toque / segurar / arrastar) -----
// cada showTutorial() gera um token novo; um loop so continua rodando
// enquanto seu token for o atual, mesmo que a troca de jogo aconteca no meio de um await.
let tutorialToken = 0;
let currentTutorialGame = null;
function waitTutorial(ms, myToken) {
  return new Promise((resolve) => setTimeout(() => resolve(myToken === tutorialToken), ms));
}
function tutorialSeen(game) { return !!(prefs.tutorialSeen && prefs.tutorialSeen[game]); }
function setTutorialDemo(html) { const d = $('#tutorial-demo'); d.style.height = ''; d.innerHTML = html; }

const DEMO_GRID = `
  <div class="tutorial-grid">
    <div class="tutorial-cell" data-i="0"></div>
    <div class="tutorial-cell" data-i="1"></div>
    <div class="tutorial-cell" data-i="2"></div>
    <div class="tutorial-cell" data-i="3"></div>
  </div>
  <div id="tutorial-finger" class="tutorial-finger">👆</div>
`;
const GRID_POS = [[30, 30], [98, 30], [30, 98], [98, 98]];

// Campo Minado: mostra o seletor Abrir / Bandeira e como usar cada modo
const MINE_DEMO = `
  <div class="tut-mode">
    <span id="tm-open" class="tm on">⛏️ ${'${OPEN}'}</span>
    <span id="tm-flag" class="tm">🚩 ${'${FLAG}'}</span>
  </div>
  <div class="tutorial-grid tut-offset">
    <div class="tutorial-cell" data-i="0"></div>
    <div class="tutorial-cell" data-i="1"></div>
    <div class="tutorial-cell" data-i="2"></div>
    <div class="tutorial-cell" data-i="3"></div>
  </div>
  <div id="tutorial-finger" class="tutorial-finger">👆</div>
`;
async function runCampoMinadoTutorial(myToken) {
  setTutorialDemo(MINE_DEMO.replace('${OPEN}', t('openMode')).replace('${FLAG}', t('flagMode')));
  $('#tutorial-demo').style.height = '190px';
  const cells = document.querySelectorAll('#tutorial-demo .tutorial-cell');
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  const tmOpen = $('#tm-open'), tmFlag = $('#tm-flag');
  const OFF = 52; // o tabuleiro de exemplo fica abaixo do seletor
  const at = (x, y, extra = '') => { finger.style.transform = `translate(${x}px, ${y}px) ${extra}`; };
  const cellPos = (i) => [GRID_POS[i][0], GRID_POS[i][1] + OFF];
  const press = async (x, y) => {
    at(x, y, 'scale(0.8)');
    return waitTutorial(200, myToken);
  };
  while (myToken === tutorialToken) {
    cells.forEach((c) => c.classList.remove('open', 'flagged'));
    tmOpen.classList.add('on'); tmFlag.classList.remove('on');

    // 1) modo Abrir: tocar numa casa abre
    caption.textContent = t('tutorialOpen');
    at(...cellPos(0));
    if (!(await waitTutorial(900, myToken))) break;
    if (!(await press(...cellPos(0)))) break;
    cells[0].classList.add('open');
    at(...cellPos(0));
    if (!(await waitTutorial(1000, myToken))) break;

    // 2) trocar para Bandeira
    caption.textContent = t('tutorialFlagSwitch');
    at(96, 4);
    if (!(await waitTutorial(900, myToken))) break;
    if (!(await press(96, 4))) break;
    tmOpen.classList.remove('on'); tmFlag.classList.add('on');
    at(96, 4);
    if (!(await waitTutorial(800, myToken))) break;

    // 3) tocar numa casa poe a bandeira
    caption.textContent = t('tutorialFlagTap');
    at(...cellPos(3));
    if (!(await waitTutorial(900, myToken))) break;
    if (!(await press(...cellPos(3)))) break;
    cells[3].classList.add('flagged');
    at(...cellPos(3));
    if (!(await waitTutorial(1600, myToken))) break;
  }
}
async function runTttTutorial(myToken) {
  setTutorialDemo(DEMO_GRID);
  const cells = document.querySelectorAll('#tutorial-demo .tutorial-cell');
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  const pos = GRID_POS;
  while (myToken === tutorialToken) {
    cells.forEach((c) => { c.textContent = ''; });
    caption.textContent = t('tutorialTapPlay');
    finger.style.transform = `translate(${pos[1][0]}px, ${pos[1][1]}px)`;
    if (!(await waitTutorial(700, myToken))) break;
    finger.style.transform = `translate(${pos[1][0]}px, ${pos[1][1]}px) scale(0.8)`;
    if (!(await waitTutorial(200, myToken))) break;
    cells[1].textContent = '❌';
    finger.style.transform = `translate(${pos[1][0]}px, ${pos[1][1]}px)`;
    if (!(await waitTutorial(1400, myToken))) break;
  }
}

async function runMemoryTutorial(myToken) {
  setTutorialDemo(DEMO_GRID);
  const cells = document.querySelectorAll('#tutorial-demo .tutorial-cell');
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  const pos = GRID_POS;
  while (myToken === tutorialToken) {
    cells.forEach((c) => { c.textContent = ''; c.classList.remove('matched'); });
    caption.textContent = t('tutorialTapCard');
    finger.style.transform = `translate(${pos[0][0]}px, ${pos[0][1]}px)`;
    if (!(await waitTutorial(600, myToken))) break;
    finger.style.transform = `translate(${pos[0][0]}px, ${pos[0][1]}px) scale(0.8)`;
    if (!(await waitTutorial(200, myToken))) break;
    cells[0].textContent = '🍎';
    finger.style.transform = `translate(${pos[0][0]}px, ${pos[0][1]}px)`;
    if (!(await waitTutorial(600, myToken))) break;

    caption.textContent = t('tutorialTapMatch');
    finger.style.transform = `translate(${pos[3][0]}px, ${pos[3][1]}px)`;
    if (!(await waitTutorial(600, myToken))) break;
    finger.style.transform = `translate(${pos[3][0]}px, ${pos[3][1]}px) scale(0.8)`;
    if (!(await waitTutorial(200, myToken))) break;
    cells[3].textContent = '🍎';
    cells[0].classList.add('matched'); cells[3].classList.add('matched');
    finger.style.transform = `translate(${pos[3][0]}px, ${pos[3][1]}px)`;
    if (!(await waitTutorial(1200, myToken))) break;
  }
}

async function run2048Tutorial(myToken) {
  setTutorialDemo(DEMO_GRID);
  const cells = document.querySelectorAll('#tutorial-demo .tutorial-cell');
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  const pos = GRID_POS;
  while (myToken === tutorialToken) {
    cells.forEach((c) => { c.textContent = ''; });
    cells[0].textContent = '2';
    cells[1].textContent = '2';
    caption.textContent = t('tutorialSwipe');
    finger.style.transform = `translate(${pos[1][0]}px, ${pos[1][1]}px)`;
    if (!(await waitTutorial(700, myToken))) break;
    finger.style.transform = `translate(${pos[0][0]}px, ${pos[0][1]}px)`;
    if (!(await waitTutorial(500, myToken))) break;
    cells[1].textContent = '';
    cells[0].textContent = '4';
    if (!(await waitTutorial(1400, myToken))) break;
  }
}

const DEMO_SUDOKU = `
  <div class="tutorial-sudoku-demo">
    <div class="tutorial-cell" id="tutorial-sudoku-cell"></div>
    <div class="tutorial-numpad-mini">
      <div class="tutorial-num-btn" data-i="0">5</div>
      <div class="tutorial-num-btn" data-i="1">7</div>
    </div>
  </div>
  <div id="tutorial-finger" class="tutorial-finger">👆</div>
`;
async function runSudokuTutorial(myToken) {
  setTutorialDemo(DEMO_SUDOKU);
  const cell = $('#tutorial-sudoku-cell');
  const numBtns = document.querySelectorAll('#tutorial-demo .tutorial-num-btn');
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  while (myToken === tutorialToken) {
    cell.textContent = '';
    numBtns.forEach((b) => b.classList.remove('active'));
    caption.textContent = t('tutorialTapCell');
    finger.style.transform = 'translate(68px, 42px)';
    if (!(await waitTutorial(600, myToken))) break;
    finger.style.transform = 'translate(68px, 42px) scale(0.8)';
    if (!(await waitTutorial(200, myToken))) break;
    finger.style.transform = 'translate(68px, 42px)';
    if (!(await waitTutorial(500, myToken))) break;

    caption.textContent = t('tutorialTapNumber');
    finger.style.transform = 'translate(44px, 104px)';
    if (!(await waitTutorial(600, myToken))) break;
    finger.style.transform = 'translate(44px, 104px) scale(0.8)';
    if (!(await waitTutorial(200, myToken))) break;
    numBtns[0].classList.add('active');
    cell.textContent = '5';
    finger.style.transform = 'translate(44px, 104px)';
    if (!(await waitTutorial(1200, myToken))) break;
  }
}

const DEMO_DPAD = `
  <div class="tutorial-dpad-mini">
    <div class="tutorial-dpad-btn" data-dir="up">▲</div>
    <div class="tutorial-dpad-mini-row">
      <div class="tutorial-dpad-btn" data-dir="left">◀</div>
      <div class="tutorial-dpad-btn" data-dir="right">▶</div>
    </div>
    <div class="tutorial-dpad-btn" data-dir="down">▼</div>
  </div>
  <div id="tutorial-finger" class="tutorial-finger">👆</div>
`;
async function runSnakeTutorial(myToken) {
  setTutorialDemo(DEMO_DPAD);
  const finger = $('#tutorial-finger');
  const caption = $('#tutorial-caption');
  const btn = (dir) => document.querySelector(`#tutorial-demo .tutorial-dpad-btn[data-dir="${dir}"]`);
  const steps = [
    { dir: 'right', pos: [91, 68] },
    { dir: 'down', pos: [68, 115] },
    { dir: 'left', pos: [45, 68] },
    { dir: 'up', pos: [68, 21] },
  ];
  caption.textContent = t('tutorialArrows');
  while (myToken === tutorialToken) {
    for (const step of steps) {
      if (myToken !== tutorialToken) return;
      document.querySelectorAll('#tutorial-demo .tutorial-dpad-btn').forEach((b) => b.classList.remove('active'));
      finger.style.transform = `translate(${step.pos[0]}px, ${step.pos[1]}px)`;
      if (!(await waitTutorial(500, myToken))) return;
      finger.style.transform = `translate(${step.pos[0]}px, ${step.pos[1]}px) scale(0.8)`;
      btn(step.dir).classList.add('active');
      if (!(await waitTutorial(300, myToken))) return;
      finger.style.transform = `translate(${step.pos[0]}px, ${step.pos[1]}px)`;
      if (!(await waitTutorial(300, myToken))) return;
    }
  }
}

const TUTORIAL_RUNNERS = {
  campoMinado: runCampoMinadoTutorial,
  snake: runSnakeTutorial,
  sudoku: runSudokuTutorial,
  t2048: run2048Tutorial,
  ttt: runTttTutorial,
  memory: runMemoryTutorial,
};
function showTutorial(game) {
  tutorialToken += 1;
  currentTutorialGame = game;
  $('#tutorial-overlay').classList.add('show');
  (TUTORIAL_RUNNERS[game] || runCampoMinadoTutorial)(tutorialToken);
}
function hideTutorial() {
  tutorialToken += 1;
  $('#tutorial-overlay').classList.remove('show');
  if (!prefs.tutorialSeen) prefs.tutorialSeen = {};
  if (currentTutorialGame) prefs.tutorialSeen[currentTutorialGame] = true;
  savePrefs(prefs);
}

function updateHud() {
  const game = session.currentGame;
  $('#match-indicator').textContent = t('matchOf', { current: session.matchIndex + 1, total: 5 });
  $('#mines-left').textContent = String(minesRemaining(game));
  const dots = $('#match-dots');
  if (dots.children.length !== 5) { dots.innerHTML = ''; for (let i = 0; i < 5; i++) dots.appendChild(document.createElement('i')); }
  [...dots.children].forEach((d, i) => d.classList.toggle('on', i <= session.matchIndex));
  $('#btn-hint').disabled = !game.started || game.hintUsed || game.finished;
}

function startTimer() {
  stopTimer();
  timerInterval = setInterval(updateTimerDisplay, 250);
  updateTimerDisplay();
}
function stopTimer() { if (timerInterval) clearInterval(timerInterval); timerInterval = null; }
function fmtClock(sec) { return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; }
function updateTimerDisplay() {
  const game = session.currentGame;
  let seconds = 0;
  if (game.startTime) seconds = Math.floor(((game.endTime ?? Date.now()) - game.startTime) / 1000);
  if (session.mode === 'contra_tempo') {
    const remaining = Math.max(0, session.timeLimit - seconds);
    $('#timer').textContent = fmtClock(remaining);
    if (remaining <= 0 && !game.finished) doAction({ type: 'tempo_esgotado', t: Date.now() });
  } else {
    $('#timer').textContent = fmtClock(seconds);
  }
  if (game.finished) stopTimer();
}

// ----- acoes do jogador -----
function doAction(action) {
  const before = session.currentGame;
  session.currentGame = applyAction(before, action);
  const game = session.currentGame;

  if (action.type === 'abrir') {
    const cell = game.cells[action.x + action.y * game.width];
    // ao abrir uma mina o som/vibracao de derrota toca uma vez so, em onMatchFinished
    if (cell.mine) { /* derrota */ }
    else if (cell.adjacent === 0) sfx.playOpenEmpty();
    else sfx.playOpen();
  } else if (action.type === 'bandeira') {
    sfx.playFlag(); sfx.vibrate(30);
  } else if (action.type === 'dica') {
    sfx.playHint();
  }

  updateGrid();
  updateHud();
  persistSession();

  if (game.finished && !before.finished) onMatchFinished(game);
}

function onMatchFinished(game) {
  stopTimer();
  const timeSeconds = Math.round((game.endTime - game.startTime) / 1000);
  session.results.push({ win: game.win, time: timeSeconds });
  session.matchIndex += 1;
  persistSession();

  const score = loadScore(currentDifficulty, session.mode);
  if (game.win) {
    score.wins += 1;
    score.streak += 1;
    if (score.streak > score.bestStreak) score.bestStreak = score.streak;
    if (score.bestTime == null || timeSeconds < score.bestTime) score.bestTime = timeSeconds;
    sfx.playWin(); sfx.vibrate([100, 50, 100, 50, 100]);
  } else {
    score.streak = 0;
    sfx.playLose(); sfx.vibrate([300]);
  }
  saveScore(currentDifficulty, session.mode, score);

  showResultOverlay(game);
}

function advanceMatch() {
  if (session.matchIndex >= 5) {
    renderSessionEnd();
    showScreen('sessionend');
    return;
  }
  newGameForSession(session);
  persistSession();
  renderGameScreen();
  showScreen('game');
}

function renderSessionEnd() {
  const wins = session.results.filter((r) => r.win);
  const best = wins.length ? Math.min(...wins.map((r) => r.time)) : null;
  $('#session-best-time').textContent = best == null ? t('noTimeYet') : fmtClock(best);
}

// ----- entrada no grid (mouse + toque, spec secao 5 e 8) -----
function setupGridInput(grid) {
  grid.addEventListener('click', (e) => {
    const cell = e.target.closest('.cell');
    if (!cell) return;
    if (flagMode) flagCellEl(cell);
    else openCellEl(cell);
  });
  // botao direito do mouse; no celular o "segurar" dispara este evento tambem,
  // entao ele so serve para o mouse (a bandeira no toque e o botao 🚩).
  grid.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (e.pointerType === 'touch' || e.sourceCapabilities?.firesTouchEvents) return;
    const cell = e.target.closest('.cell');
    if (cell) flagCellEl(cell);
  });
}

// Modo bandeira: com ele ligado, tocar numa casa poe/tira a bandeira em vez de abrir.
let flagMode = false;
function setFlagMode(on) {
  flagMode = on;
  const btn = $('#btn-flag');
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  const open = $('#btn-open');
  open.classList.toggle('on', !on);
  open.setAttribute('aria-pressed', on ? 'false' : 'true');
  $('#grid-wrap').classList.toggle('flag-mode', on);
}

// Casas grandes o bastante para o dedo: no facil cabem na largura da tela,
// nos outros o tabuleiro rola e as casas ficam com pelo menos 40px.
function sizeGrid() {
  const grid = screens.gridEl;
  const cols = session && session.currentGame && session.currentGame.width;
  if (!grid || !cols) return;
  const wrapW = $('#grid-wrap').clientWidth;
  const fit = wrapW ? Math.floor((wrapW - 14 - 2 * (cols - 1)) / cols) : 40;
  const auto = cols <= 9 ? Math.min(56, Math.max(30, fit)) : Math.min(48, Math.max(40, fit));
  grid.style.setProperty('--cell', auto + 'px');
}

function openCellEl(el) {
  const game = session.currentGame;
  if (game.finished) return;
  const x = Number(el.dataset.x), y = Number(el.dataset.y);
  if (game.cells && game.cells[x + y * game.width].flagged) return;
  doAction({ type: 'abrir', x, y, t: Date.now() });
}
function flagCellEl(el) {
  const game = session.currentGame;
  if (game.finished || !game.started) return;
  const x = Number(el.dataset.x), y = Number(el.dataset.y);
  doAction({ type: 'bandeira', x, y, t: Date.now() });
}

// ----- cobrinha -----
function buildSnakeGrid() {
  const grid = $('#snake-grid');
  grid.innerHTML = '';
  grid.style.setProperty('--cols', SNAKE_SIZE);
  snakeCells = [];
  for (let i = 0; i < SNAKE_SIZE * SNAKE_SIZE; i++) {
    const el = document.createElement('div');
    el.className = 'cell open';
    grid.appendChild(el);
    snakeCells.push(el);
  }
}
function updateSnakeGrid() {
  snakeCells.forEach((el) => { el.className = 'cell open'; });
  const foodIdx = snakeGame.food.x + snakeGame.food.y * SNAKE_SIZE;
  snakeCells[foodIdx].className = 'cell open food';
  snakeGame.snake.forEach((s, i) => {
    const idx = s.x + s.y * SNAKE_SIZE;
    snakeCells[idx].className = 'cell open ' + (i === 0 ? 'snake-head' : 'snake-body');
  });
  $('#snake-score').textContent = `${snakeGame.score}`;
  $('#snake-best').textContent = `${Math.max(loadGameScore('snake', DIFF_SCORE_DEFAULTS)[snakeDifficulty], snakeGame.score)}`;
  const seconds = snakeStartTime ? Math.floor((Date.now() - snakeStartTime) / 1000) : 0;
  $('#snake-time').textContent = fmtClock(seconds);
  updateSnakeLock();
}
// partida em andamento (ja se moveu e nao perdeu): trava dificuldade e reiniciar
function snakeInProgress() { return !!snakeStartTime && !snakeGame.gameOver; }
function updateSnakeLock() {
  const lock = snakeInProgress();
  $('#btn-snake-restart').disabled = lock;
}
// grava o recorde (tambem ao sair no meio da partida, para o Placar bater com o jogo)
function saveSnakeRecord() {
  if (!snakeGame) return;
  const score = loadGameScore('snake', DIFF_SCORE_DEFAULTS);
  if (snakeGame.score > score[snakeDifficulty]) { score[snakeDifficulty] = snakeGame.score; saveGameScore('snake', score); }
}
function stopSnakeTimer() { if (snakeTimer) clearInterval(snakeTimer); snakeTimer = null; }
function startSnake() {
  snakeGame = createSnakeGame(SNAKE_SIZE, SNAKE_SIZE);
  snakeGame.dir = { x: 0, y: 0 };
  snakeStartTime = null;
  buildSnakeGrid();
  updateSnakeGrid();
  stopSnakeTimer();
  if (!tutorialSeen('snake')) showTutorial('snake');
}
function snakeTick() {
  const scoreBefore = snakeGame.score;
  snakeGame = stepSnake(snakeGame);
  if (snakeGame.score > scoreBefore && !snakeGame.gameOver) { sfx.playEat(); sfx.vibrate(20); }
  updateSnakeGrid();
  if (snakeGame.gameOver) {
    stopSnakeTimer();
    sfx.playLose(); sfx.vibrate([200, 80, 200]);
    flashResult($('#snake-grid').closest('.grid-wrap'), false);
    saveSnakeRecord();
    updateSnakeGrid();
  }
}
function setSnakeDir(dir) {
  snakeGame = setSnakeDirection(snakeGame, dir);
  if (!snakeStartTime) snakeStartTime = Date.now();
  if (!snakeTimer && !snakeGame.gameOver) snakeTimer = setInterval(snakeTick, SNAKE_SPEEDS[snakeDifficulty]);
  updateSnakeLock();
}

// ----- tela de introducao (dificuldade/modo) dos demais jogos, no mesmo modelo do Campo Minado -----
const INTRO_GAMES = {
  snake: { icon: '🐍', key: 'gameSnake', screen: 'snake', start: () => startSnake(), getDiff: () => snakeDifficulty, setDiff: (v) => { snakeDifficulty = v; } },
  sudoku: { icon: '🔢', key: 'gameSudoku', screen: 'sudoku', start: () => startSudoku(), getDiff: () => sudokuDifficulty, setDiff: (v) => { sudokuDifficulty = v; }, modes: true, getMode: () => sudokuMode, setMode: (v) => { sudokuMode = v; }, limits: SUDOKU_TIME_LIMITS },
  '2048': { icon: '🎮', key: 'game2048', screen: '2048', start: () => start2048(), getDiff: () => t2048Difficulty, setDiff: (v) => { t2048Difficulty = v; } },
  ttt: { icon: '❌', key: 'gameTtt', screen: 'ttt', start: () => startTtt(), getDiff: () => tttDifficulty, setDiff: (v) => { tttDifficulty = v; } },
  memory: { icon: '🍎', key: 'gameMemory', screen: 'memory', start: () => startMemory(), getDiff: () => memoryDifficulty, setDiff: (v) => { memoryDifficulty = v; }, modes: true, getMode: () => memoryMode, setMode: (v) => { memoryMode = v; }, limits: MEMORY_TIME_LIMITS },
};
let introGame = null, introDiff = 'medio', introMode = 'livre';
function markIntro() {
  document.querySelectorAll('#intro-diff .mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.diff === introDiff));
  document.querySelectorAll('#intro-mode .mode-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === introMode));
  $('#intro-mode').dataset.mode = introMode;
}
function openIntro(game) {
  const cfg = INTRO_GAMES[game];
  introGame = game;
  introDiff = cfg.getDiff();
  introMode = cfg.getMode ? cfg.getMode() : 'livre';
  $('#intro-icon').textContent = cfg.icon;
  const title = $('#intro-title');
  title.dataset.i18n = cfg.key;
  title.textContent = t(cfg.key);
  $('#intro-mode').hidden = !cfg.modes;
  markIntro();
  showScreen('intro');
}

// trava seletores de dificuldade/modo e o botao de reiniciar enquanto a partida esta em andamento
function setGameLock(lock, restartSel, ...selectSels) {
  $(restartSel).disabled = lock;
  selectSels.forEach((s) => {
    $(s).classList.toggle('locked', lock);
    document.querySelectorAll(s + ' .mode-btn').forEach((b) => { b.disabled = lock; });
  });
}

// ----- 2048 -----
let started2048 = false;
function render2048() {
  const grid = $('#t2048-grid');
  grid.innerHTML = '';
  grid.style.setProperty('--n', game2048.size); // largura das casas calculada no CSS (--tile)
  game2048.grid.forEach((row) => row.forEach((v) => {
    const el = document.createElement('div');
    el.className = 't2048-cell';
    if (v) { el.dataset.v = v; el.textContent = v; }
    grid.appendChild(el);
  }));
  $('#t2048-score').textContent = `${game2048.score}`;
  const best = Math.max(loadGameScore('2048', DIFF_SCORE_DEFAULTS)[t2048Difficulty], game2048.score);
  $('#t2048-best').textContent = `${best}`;
  setGameLock(started2048 && !game2048.gameOver, '#btn-2048-restart');
}
function start2048() {
  game2048 = createGame2048(T2048_SIZES[t2048Difficulty]);
  started2048 = false;
  won2048Announced = false;
  render2048();
  if (!tutorialSeen('t2048')) showTutorial('t2048');
}
function save2048Record() {
  const score = loadGameScore('2048', DIFF_SCORE_DEFAULTS);
  if (game2048.score > score[t2048Difficulty]) { score[t2048Difficulty] = game2048.score; saveGameScore('2048', score); }
}
let won2048Announced = false;
function move2048(dir) {
  if (game2048.gameOver) return;
  const gridBefore = JSON.stringify(game2048.grid);
  game2048 = moveGame2048(game2048, dir);
  if (JSON.stringify(game2048.grid) !== gridBefore) started2048 = true;
  render2048();
  if (game2048.gameOver) {
    sfx.playLose();
    flashResult($('#t2048-grid'), false);
    save2048Record();
  } else if (game2048.won && !won2048Announced) {
    won2048Announced = true;
    sfx.playWin();
    flashResult($('#t2048-grid'), true);
  }
}

// ----- sudoku -----
function buildSudokuGrid() {
  const grid = $('#sudoku-grid');
  grid.innerHTML = '';
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const el = document.createElement('div');
      el.className = 'sudoku-cell';
      if ((c + 1) % 3 === 0 && c !== 8) el.classList.add('block-r');
      if ((r + 1) % 3 === 0 && r !== 8) el.classList.add('block-b');
      el.addEventListener('click', () => selectSudokuCell(r, c));
      grid.appendChild(el);
    }
  }
}
function renderSudoku() {
  const cells = $('#sudoku-grid').children;
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    const el = cells[i];
    const val = sudokuState.puzzle[r][c];
    el.textContent = val || '';
    el.classList.toggle('given', sudokuState.given[r][c]);
    el.classList.toggle('wrong', val !== 0 && !sudokuState.given[r][c] && !isSudokuCellCorrect(sudokuState, r, c));
    el.classList.toggle('selected', !!sudokuSelected && sudokuSelected.r === r && sudokuSelected.c === c);
  }
  const solved = isSudokuSolved(sudokuState);
  $('#sudoku-status').textContent = solved ? t('solved') : (sudokuLost ? t('timeUp') : '');
  const touched = sudokuState.puzzle.some((row, r) => row.some((v, c) => v !== 0 && !sudokuState.given[r][c]));
  setGameLock(touched && !solved && !sudokuLost, '#btn-sudoku-new');
}
function selectSudokuCell(r, c) {
  if (sudokuState.given[r][c]) return;
  sudokuSelected = { r, c };
  renderSudoku();
}
function stopSudokuTimer() { if (sudokuTimer) clearInterval(sudokuTimer); sudokuTimer = null; }
function updateSudokuTime() {
  const seconds = sudokuStartTime ? Math.floor((Date.now() - sudokuStartTime) / 1000) : 0;
  if (sudokuMode === 'contra_tempo') {
    const remaining = Math.max(0, SUDOKU_TIME_LIMITS[sudokuDifficulty] - seconds);
    $('#sudoku-time').textContent = fmtClock(remaining);
    if (remaining <= 0 && !sudokuLost && !isSudokuSolved(sudokuState)) {
      sudokuLost = true;
      stopSudokuTimer();
      sfx.playLose(); sfx.vibrate([200, 80, 200]);
      flashResult($('#sudoku-grid'), false);
      renderSudoku();
    }
  } else {
    $('#sudoku-time').textContent = fmtClock(seconds);
  }
}
function startSudoku() {
  sudokuState = generateSudoku(Math.floor(Math.random() * 1e9), SUDOKU_HOLES[sudokuDifficulty]);
  sudokuSelected = null;
  sudokuLost = false;
  renderSudoku();
  sudokuStartTime = Date.now();
  stopSudokuTimer();
  sudokuTimer = setInterval(updateSudokuTime, 500);
  updateSudokuTime();
  if (!tutorialSeen('sudoku')) showTutorial('sudoku');
}
function setSudokuNumber(n) {
  if (!sudokuSelected || sudokuLost || isSudokuSolved(sudokuState)) return;
  sudokuState = setSudokuCell(sudokuState, sudokuSelected.r, sudokuSelected.c, n);
  renderSudoku();
  if (isSudokuSolved(sudokuState)) {
    stopSudokuTimer();
    sfx.playWin(); sfx.vibrate([100, 50, 100, 50, 100]);
    flashResult($('#sudoku-grid'), true);
    const skey = sudokuMode === 'contra_tempo' ? 'sudoku_contra_tempo' : 'sudoku';
    const score = loadGameScore(skey, DIFF_SCORE_DEFAULTS);
    score[sudokuDifficulty] += 1;
    saveGameScore(skey, score);
  }
}

// ----- jogo da velha -----
function buildTttGrid() {
  const grid = $('#ttt-grid');
  grid.innerHTML = '';
  for (let i = 0; i < 9; i++) {
    const el = document.createElement('div');
    el.className = 'ttt-cell';
    el.addEventListener('click', () => tttClick(i));
    grid.appendChild(el);
  }
}
function renderTtt() {
  const cells = $('#ttt-grid').children;
  tttState.board.forEach((v, i) => {
    cells[i].textContent = v || '';
    if (v) cells[i].dataset.v = v; else delete cells[i].dataset.v;
  });
  let status = '';
  if (tttState.winner) status = tttState.winner === 'X' ? t('youWin') : t('youLose');
  else if (tttState.draw) status = t('draw');
  $('#ttt-status').textContent = status;
  const s = loadGameScore('ttt', TTT_SCORE_DEFAULTS)[tttDifficulty];
  $('#ttt-wins').textContent = s.wins;
  $('#ttt-losses').textContent = s.losses;
  $('#ttt-draws').textContent = s.draws;
  setGameLock(tttState.board.some(Boolean) && !tttState.winner && !tttState.draw, '#btn-ttt-restart');
}
function startTtt() {
  tttState = createGameTtt();
  renderTtt();
  if (!tutorialSeen('ttt')) showTutorial('ttt');
}
function finishTttIfOver() {
  if (!tttState.winner && !tttState.draw) return;
  const score = loadGameScore('ttt', TTT_SCORE_DEFAULTS);
  const s = score[tttDifficulty];
  if (tttState.winner === 'X') { s.wins += 1; sfx.playWin(); flashResult($('#ttt-grid'), true); }
  else if (tttState.winner === 'O') { s.losses += 1; sfx.playLose(); flashResult($('#ttt-grid'), false); }
  else { s.draws += 1; }
  saveGameScore('ttt', score);
  renderTtt(); // atualiza Vitorias/Derrotas/Empates do painel com o resultado recem gravado
}
function tttClick(i) {
  if (tttState.winner || tttState.draw || tttState.turn !== 'X') return;
  tttState = playTtt(tttState, i);
  renderTtt();
  if (!tttState.winner && !tttState.draw) {
    setTimeout(() => {
      tttState = aiMoveTtt(tttState, 'O', tttDifficulty);
      renderTtt();
      finishTttIfOver();
    }, 200);
  } else {
    finishTttIfOver();
  }
}

// ----- jogo da memoria -----
function buildMemoryGrid() {
  const grid = $('#memory-grid');
  grid.innerHTML = '';
  memoryState.cards.forEach((_, i) => {
    const el = document.createElement('div');
    el.className = 'memory-card';
    el.addEventListener('click', () => clickMemoryCard(i));
    grid.appendChild(el);
  });
}
function renderMemory() {
  const cells = $('#memory-grid').children;
  memoryState.cards.forEach((card, i) => {
    const el = cells[i];
    const faceUp = card.matched || memoryState.revealed.includes(i);
    el.textContent = faceUp ? card.symbol : '';
    el.classList.toggle('matched', card.matched);
    el.classList.toggle('revealed', faceUp && !card.matched);
  });
  $('#memory-moves').textContent = String(memoryState.moves);
  if (memoryState.finished && memoryState.win) {
    stopMemoryTimer();
    const score = loadGameScore(`memory_${memoryMode}`, { facil: null, medio: null, dificil: null });
    if (score[memoryDifficulty] == null || memoryState.moves < score[memoryDifficulty]) score[memoryDifficulty] = memoryState.moves;
    saveGameScore(`memory_${memoryMode}`, score);
    sfx.playWin();
    flashResult($('#memory-grid'), true);
  } else if (memoryState.finished) {
    stopMemoryTimer();
    sfx.playLose();
    flashResult($('#memory-grid'), false);
  }
  updateMemoryBest();
  setGameLock((memoryState.moves > 0 || memoryState.revealed.length > 0) && !memoryState.finished, '#btn-memory-new');
}
function updateMemoryBest() {
  const score = loadGameScore(`memory_${memoryMode}`, { facil: null, medio: null, dificil: null });
  const best = score[memoryDifficulty];
  $('#memory-best').textContent = best != null ? String(best) : '-';
}
function stopMemoryTimer() { if (memoryTimer) clearInterval(memoryTimer); memoryTimer = null; }
function updateMemoryTime() {
  const seconds = memoryStartTime ? Math.floor((Date.now() - memoryStartTime) / 1000) : 0;
  if (memoryMode === 'contra_tempo') {
    const remaining = Math.max(0, MEMORY_TIME_LIMITS[memoryDifficulty] - seconds);
    $('#memory-time').textContent = fmtClock(remaining);
    if (remaining <= 0 && !memoryState.finished) {
      memoryState = memoryTimeUp(memoryState);
      renderMemory();
    }
  } else {
    $('#memory-time').textContent = fmtClock(seconds);
  }
}
function startMemory() {
  memoryState = createMemoryGame(MEMORY_PAIRS[memoryDifficulty], Math.floor(Math.random() * 1e9));
  buildMemoryGrid();
  renderMemory();
  memoryStartTime = Date.now();
  stopMemoryTimer();
  memoryTimer = setInterval(updateMemoryTime, 500);
  updateMemoryTime();
  if (!tutorialSeen('memory')) showTutorial('memory');
}
function clickMemoryCard(i) {
  if (memoryState.locked || memoryState.finished) return;
  memoryState = flipCard(memoryState, i);
  renderMemory();
  if (memoryState.locked) {
    setTimeout(() => { memoryState = resolveMismatch(memoryState); renderMemory(); }, 700);
  }
}

// ----- placar -----
const DIFF_MEDAL = { facil: '🥉', medio: '🥈', dificil: '🥇' };

function diffPill(diff, value, sub) {
  return `
    <div class="score-diff-pill" data-diff="${diff}">
      <span class="score-medal">${DIFF_MEDAL[diff]}</span>
      <span class="score-diff-name">${t(LABEL_KEY[diff])}</span>
      <span class="score-diff-value">${value}</span>
      ${sub ? `<span class="score-diff-sub">${sub}</span>` : ''}
    </div>`;
}
function scoreModeSection(mode, pillsHtml) {
  return `
    <div class="score-mode-section">
      <h4 class="score-mode-title">${MODE_ICON[mode]} ${t(MODE_LABEL_KEY[mode])}</h4>
      <div class="score-diff-row">${pillsHtml}</div>
    </div>`;
}
function scoreGameCard(icon, title, bodyHtml) {
  return `
    <div class="score-game-card">
      <div class="score-game-head"><span class="score-game-icon">${icon}</span><h3>${title}</h3></div>
      ${bodyHtml}
    </div>`;
}

function renderScoreboard() {
  const list = $('#scoreboard-list');

  const minesBody = MODES.map((mode) => {
    const pills = ORDER.map((diff) => {
      const score = loadScore(diff, mode);
      const bestTime = score.bestTime == null ? t('noTimeYet') : fmtClock(score.bestTime);
      return diffPill(diff, score.wins, `${bestTime} · 🔥${score.bestStreak}`);
    }).join('');
    return scoreModeSection(mode, pills);
  }).join('');

  const snakeScore = loadGameScore('snake', DIFF_SCORE_DEFAULTS);
  const snakePills = ORDER.map((diff) => diffPill(diff, snakeScore[diff])).join('');

  const t2048Score = loadGameScore('2048', DIFF_SCORE_DEFAULTS);
  const t2048Pills = ORDER.map((diff) => diffPill(diff, t2048Score[diff])).join('');

  const sudokuBody = MODES.map((mode) => {
    const score = loadGameScore(mode === 'contra_tempo' ? 'sudoku_contra_tempo' : 'sudoku', DIFF_SCORE_DEFAULTS);
    return scoreModeSection(mode, ORDER.map((diff) => diffPill(diff, score[diff])).join(''));
  }).join('');

  const tttScore = loadGameScore('ttt', TTT_SCORE_DEFAULTS);
  const tttPills = ORDER.map((diff) => {
    const s = tttScore[diff];
    return diffPill(diff, s.wins, `🤝${s.draws} 💔${s.losses}`);
  }).join('');

  const memoryBody = MODES.map((mode) => {
    const score = loadGameScore(`memory_${mode}`, { facil: null, medio: null, dificil: null });
    const pills = ORDER.map((diff) => diffPill(diff, score[diff] ?? t('noTimeYet'))).join('');
    return scoreModeSection(mode, pills);
  }).join('');

  list.innerHTML = [
    scoreGameCard('🚩', t('title'), minesBody),
    scoreGameCard('🐍', t('gameSnake'), `<div class="score-diff-row">${snakePills}</div>`),
    scoreGameCard('🎮', t('game2048'), `<div class="score-diff-row">${t2048Pills}</div>`),
    scoreGameCard('🔢', t('gameSudoku'), sudokuBody),
    scoreGameCard('❌', t('gameTtt'), `<div class="score-diff-row">${tttPills}</div>`),
    scoreGameCard('🍎', t('gameMemory'), memoryBody),
  ].join('');
}

// ----- configuracoes -----
function applyPrefsToUI() {
  if (prefs.volume == null) prefs.volume = 0.7;
  $('#toggle-sound').checked = prefs.sound;
  $('#toggle-music').checked = prefs.music;
  $('#toggle-vibration').checked = prefs.vibration;
  $('#lang-select').value = prefs.lang;
  $('#range-volume').value = Math.round(prefs.volume * 100);
  sfx.setSoundEnabled(prefs.sound);
  sfx.setVibrationEnabled(prefs.vibration);
  sfx.setVolume(prefs.volume);
  sfx.setMusicEnabled(prefs.music);
}

// ----- init -----
async function init() {
  screens.identity = $('#screen-identity');
  screens.hub = $('#screen-hub');
  screens.start = $('#screen-start');
  screens.intro = $('#screen-intro');
  screens.game = $('#screen-game');
  screens.sessionend = $('#screen-sessionend');
  screens.scoreboard = $('#screen-scoreboard');
  screens.settings = $('#screen-settings');
  screens.gridEl = $('#grid');
  screens.snake = $('#screen-snake');
  screens.sudoku = $('#screen-sudoku');
  screens['2048'] = $('#screen-2048');
  screens.ttt = $('#screen-ttt');
  screens.memory = $('#screen-memory');

  await setLang(prefs.lang);
  applyTexts();
  applyPrefsToUI();

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    const mines = DIFFICULTIES[btn.dataset.diff].mines;
    btn.querySelector('.diff-mines-n').textContent = `${mines} ${t('minesLabel')}`;
    btn.classList.toggle('active', btn.dataset.diff === selectedDifficulty);
    btn.addEventListener('click', () => {
      selectedDifficulty = btn.dataset.diff;
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
    });
  });

  $('#btn-play').addEventListener('click', () => startSession(selectedDifficulty));
  document.querySelectorAll('#mode-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const changed = selectedMode !== btn.dataset.mode;
      selectedMode = btn.dataset.mode;
      document.querySelectorAll('#mode-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      $('#mode-select').dataset.mode = selectedMode;
      if (changed && selectedMode === 'contra_tempo') playTimerFx();
    });
  });
  document.querySelectorAll('#memory-mode-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      memoryMode = btn.dataset.mode;
      document.querySelectorAll('#memory-mode-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      startMemory();
    });
  });
  document.querySelectorAll('#memory-diff-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      memoryDifficulty = btn.dataset.diff;
      document.querySelectorAll('#memory-diff-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      startMemory();
    });
  });
  document.querySelectorAll('#snake-diff-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (snakeInProgress()) return;
      snakeDifficulty = btn.dataset.diff;
      document.querySelectorAll('#snake-diff-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      startSnake();
    });
  });
  document.querySelectorAll('#sudoku-diff-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sudokuDifficulty = btn.dataset.diff;
      document.querySelectorAll('#sudoku-diff-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      startSudoku();
    });
  });
  document.querySelectorAll('#t2048-diff-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      t2048Difficulty = btn.dataset.diff;
      document.querySelectorAll('#t2048-diff-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      start2048();
    });
  });
  document.querySelectorAll('#ttt-diff-select .mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      tttDifficulty = btn.dataset.diff;
      document.querySelectorAll('#ttt-diff-select .mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      startTtt();
    });
  });
  $('#btn-scoreboard').addEventListener('click', () => { renderScoreboard(); showScreen('scoreboard'); });
  $('#btn-intro-score').addEventListener('click', () => { renderScoreboard(); showScreen('scoreboard'); });
  $('#btn-intro-back').addEventListener('click', () => showScreen('hub'));
  document.querySelectorAll('#intro-diff .mode-btn').forEach((btn) => btn.addEventListener('click', () => {
    introDiff = btn.dataset.diff;
    markIntro();
  }));
  document.querySelectorAll('#intro-mode .mode-btn').forEach((btn) => btn.addEventListener('click', () => {
    const changed = introMode !== btn.dataset.mode;
    introMode = btn.dataset.mode;
    markIntro();
    if (changed && introMode === 'contra_tempo') playTimerFx(INTRO_GAMES[introGame].limits[introDiff]);
  }));
  $('#btn-intro-play').addEventListener('click', () => {
    const cfg = INTRO_GAMES[introGame];
    cfg.setDiff(introDiff);
    if (cfg.setMode) cfg.setMode(introMode);
    cfg.start();
    showScreen(cfg.screen);
  });
  let settingsReturn = 'start';
    $('#btn-hub-settings').addEventListener('click', () => { settingsReturn = 'hub'; showScreen('settings'); });
  $('#btn-scoreboard-back').addEventListener('click', () => showScreen('hub'));
  $('#btn-settings-back').addEventListener('click', () => showScreen(settingsReturn));

  // ----- menu geral (botao ☰): idioma, inicio, configuracoes, placar -----
  const menuSheet = $('#menu-sheet');
  const menuBtn = $('#btn-menu');
  const GAME_KEYS = ['snake', 'sudoku', '2048', 'ttt', 'memory', 'game'];
  const BACK_SELECTOR = '#btn-back-game, #btn-start-back, #btn-intro-back, #btn-back-snake, #btn-back-sudoku, #btn-back-2048, #btn-back-ttt, #btn-back-memory, #btn-settings-back, #btn-scoreboard-back';
  const activeKey = () => Object.keys(screens).find((k) => screens[k] && screens[k].classList && screens[k].classList.contains('active'));
  function openMenu() {
    const k = activeKey();
    const inGame = GAME_KEYS.includes(k);
    $('#menu-help').hidden = !(inGame && screens[k].querySelector('.tutorial-btn'));
    $('#menu-home').hidden = k === 'hub' || k === 'identity';
    $('#menu-scoreboard').hidden = inGame || k === 'identity' || k === 'scoreboard';
    $('#menu-settings').hidden = k === 'identity' || k === 'settings';
    document.querySelectorAll('.menu-lang-btn').forEach((b) => b.classList.toggle('active', b.dataset.lang === prefs.lang));
    menuSheet.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
  }
  function closeMenu() {
    menuSheet.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
  }
  // volta uma tela (usado pelo botao voltar do Android); false se ja esta no inicio
  function goBackOne() {
    const k = activeKey();
    if (!k || k === 'hub' || k === 'identity') return false;
    const back = screens[k].querySelector(BACK_SELECTOR);
    if (back) back.click(); else showScreen('hub');
    return true;
  }
  menuBtn.addEventListener('click', () => (menuSheet.hidden ? openMenu() : closeMenu()));
  $('#menu-backdrop').addEventListener('click', closeMenu);
  $('#menu-close').addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menuSheet.hidden) closeMenu(); });
  document.querySelectorAll('.menu-lang-btn').forEach((b) => b.addEventListener('click', () => {
    const sel = $('#lang-select');
    sel.value = b.dataset.lang;
    sel.dispatchEvent(new Event('change'));
    document.querySelectorAll('.menu-lang-btn').forEach((x) => x.classList.toggle('active', x === b));
  }));
  $('#menu-help').addEventListener('click', () => {
    closeMenu();
    const k = activeKey();
    const b = k && screens[k].querySelector('.tutorial-btn');
    if (b) b.click();
  });
  $('#menu-home').addEventListener('click', () => {
    closeMenu();
    if ($('#tutorial-overlay').classList.contains('show')) hideTutorial();
    for (let i = 0; i < 4 && activeKey() !== 'hub'; i++) { if (!goBackOne()) break; }
  });
  $('#menu-settings').addEventListener('click', () => {
    closeMenu();
    settingsReturn = activeKey() || 'hub';
    showScreen('settings');
  });
  $('#menu-scoreboard').addEventListener('click', () => { closeMenu(); renderScoreboard(); showScreen('scoreboard'); });

  // botao voltar do Android (Capacitor): fecha menu/tutorial, volta uma tela, e no inicio sai do app
  const capApp = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if (capApp && capApp.addListener) {
    capApp.addListener('backButton', () => {
      if (!menuSheet.hidden) { closeMenu(); return; }
      const cf = $('#confirm-overlay');
      if (cf.classList.contains('show')) { cf.classList.remove('show'); return; }
      if ($('#tutorial-overlay').classList.contains('show')) { hideTutorial(); return; }
      if (!goBackOne()) capApp.exitApp();
    });
  }
  $('#btn-back-game').addEventListener('click', () => { stopTimer(); showScreen('start'); });
  $('#btn-tutorial').addEventListener('click', () => showTutorial('campoMinado'));
  $('#btn-tutorial-snake').addEventListener('click', () => showTutorial('snake'));
  $('#btn-tutorial-sudoku').addEventListener('click', () => showTutorial('sudoku'));
  $('#btn-tutorial-2048').addEventListener('click', () => showTutorial('t2048'));
  $('#btn-tutorial-ttt').addEventListener('click', () => showTutorial('ttt'));
  $('#btn-tutorial-memory').addEventListener('click', () => showTutorial('memory'));
  $('#btn-tutorial-close').addEventListener('click', hideTutorial);
  $('#btn-start-back').addEventListener('click', () => showScreen('hub'));

  $('#btn-play-anon').addEventListener('click', () => {
    saveIdentity({ mode: 'anon', id: 'anon-' + Math.random().toString(36).slice(2) });
    if (!tryResumeSession()) showScreen('hub');
  });

  document.querySelectorAll('.game-card[data-game]').forEach((card) => {
    card.addEventListener('click', () => {
      const game = card.dataset.game;
      if (game === 'campo-minado') showScreen('start');
      else openIntro(game);
    });
  });
  $('#btn-hub-scoreboard').addEventListener('click', () => { renderScoreboard(); showScreen('scoreboard'); });

  buildSudokuGrid();
  buildTttGrid();
  for (let n = 1; n <= 9; n++) {
    const b = document.createElement('button');
    b.textContent = n;
    b.addEventListener('click', () => setSudokuNumber(n));
    $('#sudoku-numpad').appendChild(b);
  }
  const eraseBtn = document.createElement('button');
  eraseBtn.textContent = '⌫';
  eraseBtn.addEventListener('click', () => setSudokuNumber(0));
  $('#sudoku-numpad').appendChild(eraseBtn);

  $('#btn-back-snake').addEventListener('click', () => { saveSnakeRecord(); stopSnakeTimer(); showScreen('intro'); });
  $('#btn-snake-restart').addEventListener('click', () => { if (!snakeInProgress()) startSnake(); });
  $('#snake-up').addEventListener('click', () => setSnakeDir({ x: 0, y: -1 }));
  $('#snake-down').addEventListener('click', () => setSnakeDir({ x: 0, y: 1 }));
  $('#snake-left').addEventListener('click', () => setSnakeDir({ x: -1, y: 0 }));
  $('#snake-right').addEventListener('click', () => setSnakeDir({ x: 1, y: 0 }));

  $('#btn-back-2048').addEventListener('click', () => { save2048Record(); showScreen('intro'); });
  $('#btn-2048-restart').addEventListener('click', start2048);
  $('#t2048-up').addEventListener('click', () => move2048('up'));
  $('#t2048-down').addEventListener('click', () => move2048('down'));
  $('#t2048-left').addEventListener('click', () => move2048('left'));
  $('#t2048-right').addEventListener('click', () => move2048('right'));

  $('#btn-back-sudoku').addEventListener('click', () => { stopSudokuTimer(); showScreen('intro'); });
  $('#btn-sudoku-new').addEventListener('click', startSudoku);

  $('#btn-back-ttt').addEventListener('click', () => showScreen('intro'));
  $('#btn-ttt-restart').addEventListener('click', startTtt);
  $('#btn-back-memory').addEventListener('click', () => { stopMemoryTimer(); showScreen('intro'); });
  $('#btn-memory-new').addEventListener('click', startMemory);

  document.addEventListener('keydown', (e) => {
    if (screens.snake.classList.contains('active')) {
      if (e.key === 'ArrowUp') setSnakeDir({ x: 0, y: -1 });
      else if (e.key === 'ArrowDown') setSnakeDir({ x: 0, y: 1 });
      else if (e.key === 'ArrowLeft') setSnakeDir({ x: -1, y: 0 });
      else if (e.key === 'ArrowRight') setSnakeDir({ x: 1, y: 0 });
    } else if (screens['2048'].classList.contains('active')) {
      if (e.key === 'ArrowUp') move2048('up');
      else if (e.key === 'ArrowDown') move2048('down');
      else if (e.key === 'ArrowLeft') move2048('left');
      else if (e.key === 'ArrowRight') move2048('right');
    }
  });

  $('#btn-hint').addEventListener('click', () => doAction({ type: 'dica' }));
  $('#btn-flag').addEventListener('click', () => setFlagMode(true));
  $('#btn-open').addEventListener('click', () => setFlagMode(false));
  window.addEventListener('resize', sizeGrid);
  // reiniciar: se ha progresso, pergunta num cartao igual ao de resultado
  const confirmOv = $('#confirm-overlay');
  $('#btn-restart').addEventListener('click', () => {
    const g = session.currentGame;
    if ((g.started || session.matchIndex > 0) && !g.finished) confirmOv.classList.add('show');
    else restartJourney();
  });
  $('#btn-confirm-no').addEventListener('click', () => confirmOv.classList.remove('show'));
  $('#btn-confirm-yes').addEventListener('click', () => { confirmOv.classList.remove('show'); restartJourney(); });
  $('#btn-result-restart').addEventListener('click', () => restartJourney());
  $('#btn-result-next').addEventListener('click', () => { hideResultOverlay(); advanceMatch(); });
  $('#btn-play-again').addEventListener('click', () => { clearSession(currentDifficulty); startSession(currentDifficulty); });
  $('#btn-change-difficulty').addEventListener('click', () => showScreen('start'));

  $('#toggle-sound').addEventListener('change', (e) => { prefs.sound = e.target.checked; sfx.setSoundEnabled(prefs.sound); savePrefs(prefs); });
  $('#toggle-music').addEventListener('change', (e) => { prefs.music = e.target.checked; sfx.setMusicEnabled(prefs.music); savePrefs(prefs); });
  $('#toggle-vibration').addEventListener('change', (e) => { prefs.vibration = e.target.checked; sfx.setVibrationEnabled(prefs.vibration); savePrefs(prefs); });
  $('#range-volume').addEventListener('input', (e) => {
    prefs.volume = Number(e.target.value) / 100;
    sfx.setVolume(prefs.volume);
    savePrefs(prefs);
  });
  $('#lang-select').addEventListener('change', async (e) => {
    prefs.lang = e.target.value;
    savePrefs(prefs);
    await setLang(prefs.lang);
    applyTexts();
    refreshActiveScreen();
  });

  setupGridInput(screens.gridEl);
  if (!loadIdentity()) showScreen('identity');
  else if (!tryResumeSession()) showScreen('hub');
}

init();

// No app Android (Capacitor) os arquivos ja ficam dentro do app: sem service worker.
const noApp = !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
if (noApp && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
