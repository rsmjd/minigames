// Persistencia por interface (spec secao 14): hoje localStorage, trocavel depois sem mexer no jogo.
const PREFIX = 'cm.';

// devolve copia do padrao: quem recebe pode alterar o objeto sem contaminar a constante compartilhada.
function copyOf(v) { return v === null || typeof v !== 'object' ? v : JSON.parse(JSON.stringify(v)); }

function load(key, fallback) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : copyOf(fallback);
  } catch {
    return copyOf(fallback);
  }
}

function save(key, value) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // ponytail: storage indisponivel (modo privado, cota cheia) - segue sem persistir.
  }
}

export function loadPrefs() {
  return load('prefs', { lang: 'pt', sound: true, music: false, vibration: true, volume: 0.7 });
}
export function savePrefs(prefs) { save('prefs', prefs); }

export function loadSession(difficulty) {
  return load(`session.${difficulty}`, null);
}
export function saveSession(difficulty, session) { save(`session.${difficulty}`, session); }
export function clearSession(difficulty) {
  try { localStorage.removeItem(PREFIX + `session.${difficulty}`); } catch { /* noop */ }
}

export function loadScore(difficulty, mode = 'livre') {
  return load(`score.${difficulty}.${mode}`, { wins: 0, bestTime: null, streak: 0, bestStreak: 0 });
}
export function saveScore(difficulty, mode, score) { save(`score.${difficulty}.${mode}`, score); }

// Identidade do jogador (spec secao 14: identidade anonima local, trocavel por login futuro).
export function loadIdentity() { return load('identity', null); }
export function saveIdentity(identity) { save('identity', identity); }

// Placar generico por jogo (snake, sudoku, 2048, jogo da velha).
export function loadGameScore(gameId, defaults) { return load(`gscore.${gameId}`, defaults); }
export function saveGameScore(gameId, score) { save(`gscore.${gameId}`, score); }
