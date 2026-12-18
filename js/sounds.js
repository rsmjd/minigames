// Sons sintetizados via Web Audio (proprios, sem licenciamento de terceiros - spec secao 11)
// e vibracao via navigator.vibrate (spec secao 12).
let ctx = null;
function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// navegadores suspendem o AudioContext ate um gesto do usuario; retoma no primeiro toque/clique.
document.addEventListener('pointerdown', () => { if (ctx && ctx.state === 'suspended') ctx.resume(); }, { once: true });

let soundOn = true;
let vibrationOn = true;
let volume = 0.7;
export function setSoundEnabled(v) { soundOn = v; }
export function setVibrationEnabled(v) { vibrationOn = v; }
export function setVolume(v) { volume = v; }

function tone(freq, dur, type = 'sine', gainVal = 0.15) {
  if (!soundOn || volume <= 0) return;
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(gainVal * volume, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + dur);
}

export function playOpen() { tone(440, 0.08); }
export function playOpenEmpty() { tone(660, 0.06, 'triangle', 0.1); }
export function playFlag() { tone(300, 0.05, 'square', 0.08); }
export function playHint() { tone(880, 0.12, 'sine', 0.12); }
export function playWin() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.15), i * 120)); }
export function playLose() { tone(120, 0.4, 'sawtooth', 0.15); }
export function playEat() { tone(740, 0.07, 'triangle', 0.12); setTimeout(() => tone(988, 0.07, 'triangle', 0.1), 60); }
export function playTick(freq = 1100) { tone(freq, 0.03, 'square', 0.05); }
// bip duplo ao fim da animacao do modo "contra o tempo"
export function playTimerStart() { tone(880, 0.12, 'square', 0.1); setTimeout(() => tone(1320, 0.22, 'square', 0.1), 140); }

export function vibrate(pattern) {
  if (vibrationOn && navigator.vibrate) navigator.vibrate(pattern);
}

// progressao de acordes arpejados (Am-F-C-G), lenta e com decaimento longo - mais pad ambiente que jingle repetitivo.
const MUSIC_CHORDS = [
  [220.00, 261.63, 329.63], // Am
  [174.61, 220.00, 261.63], // F
  [130.81, 164.81, 196.00], // C
  [196.00, 246.94, 293.66], // G
];
let musicTimer = null;
let musicChordIdx = 0;
let musicNoteIdx = 0;
function musicTone(freq) {
  if (volume <= 0) return;
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.05 * volume, c.currentTime + 0.1);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.9);
  osc.connect(gain).connect(c.destination);
  osc.start();
  osc.stop(c.currentTime + 1);
}
function musicStep() {
  const chord = MUSIC_CHORDS[musicChordIdx];
  musicTone(chord[musicNoteIdx % chord.length]);
  musicNoteIdx += 1;
  if (musicNoteIdx % chord.length === 0) musicChordIdx = (musicChordIdx + 1) % MUSIC_CHORDS.length;
}
export function setMusicEnabled(on) {
  if (on && !musicTimer) {
    musicChordIdx = 0;
    musicNoteIdx = 0;
    musicStep();
    musicTimer = setInterval(musicStep, 650);
  } else if (!on && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
