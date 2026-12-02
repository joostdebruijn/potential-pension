// Chiptune-geluid, volledig gesynthetiseerd met WebAudio (geen bestanden nodig).
let ac = null, master, sfxBus, musicBus;
let sfxOn = true, musicOn = false;
try { sfxOn = localStorage.getItem('pp-sfx') !== '0'; } catch {}

function ensure() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    sfxBus = ac.createGain(); sfxBus.gain.value = 1; sfxBus.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// Browsers starten audio pas na een klik
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => ensure(), { once: false, passive: true });

const N = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function f(note) {
  const m = note.match(/^([A-G]#?)(\d)$/);
  return 440 * 2 ** ((N[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12);
}

function tone(freq, dur, { type = 'square', vol = 0.12, when = 0, to = null, bus = null, attack = 0.005 } = {}) {
  if (!ensure()) return;
  bus = bus || sfxBus;
  const t = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus);
  o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(dur, { vol = 0.1, when = 0, freq = 3000, to = null, q = 1, bus = null } = {}) {
  if (!ensure()) return;
  bus = bus || sfxBus;
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = ac.currentTime + when;
  const s = ac.createBufferSource(); s.buffer = noiseBuf;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(freq, t); bp.Q.value = q;
  if (to) bp.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(bus);
  s.start(t); s.stop(t + dur + 0.02);
}
const seq = (notes, step, opts) => notes.forEach((n, i) => n && tone(f(n), step * 1.6, { ...opts, when: (opts?.when || 0) + i * step }));

export const sfx = {
  blip() { if (sfxOn) tone(1250, 0.05, { vol: 0.05, to: 950 }); },
  pop() { if (sfxOn) tone(520, 0.09, { type: 'sine', vol: 0.12, to: 980 }); },
  click() { if (sfxOn) tone(800, 0.03, { vol: 0.05 }); },
  door() { if (!sfxOn) return; tone(f('E5'), 0.14, { type: 'triangle', vol: 0.2 }); tone(f('C5'), 0.22, { type: 'triangle', vol: 0.2, when: 0.13 }); },
  denied() { if (!sfxOn) return; tone(150, 0.18, { type: 'sawtooth', vol: 0.12 }); tone(110, 0.28, { type: 'sawtooth', vol: 0.12, when: 0.2 }); },
  find() { if (sfxOn) seq(['C6', 'E6', 'G6', 'C7'], 0.06, { vol: 0.09 }); },
  correct() { if (!sfxOn) return; seq(['C5', 'E5', 'G5', 'C6'], 0.08, { vol: 0.1 }); tone(f('E6'), 0.5, { vol: 0.07, when: 0.34, type: 'triangle' }); tone(f('G6'), 0.5, { vol: 0.06, when: 0.34, type: 'triangle' }); },
  wrong() { if (!sfxOn) return; seq(['G4', 'D#4', 'C4'], 0.13, { type: 'sawtooth', vol: 0.08 }); },
  post() { if (!sfxOn) return; noise(0.45, { vol: 0.22, freq: 400, to: 4000, q: 2 }); tone(f('A6'), 0.25, { type: 'sine', vol: 0.12, when: 0.42 }); tone(f('E7'), 0.35, { type: 'sine', vol: 0.08, when: 0.5 }); },
  tick() { if (sfxOn) tone(1600, 0.025, { vol: 0.07, type: 'square' }); },
  beep() { if (sfxOn) tone(f('A5'), 0.18, { vol: 0.14 }); },
  go() { if (!sfxOn) return; seq(['C5', 'G5', 'C6'], 0.09, { vol: 0.12 }); tone(f('E6'), 0.7, { vol: 0.1, when: 0.27, type: 'triangle' }); },
  fanfare() { if (!sfxOn) return; seq(['G4', 'C5', 'E5', 'G5', null, 'E5', 'G5', 'C6'], 0.11, { vol: 0.11 }); tone(f('C6'), 0.9, { vol: 0.08, when: 0.9, type: 'triangle' }); tone(f('E6'), 0.9, { vol: 0.07, when: 0.9, type: 'triangle' }); },
  alarm() { if (!sfxOn) return; for (let i = 0; i < 3; i++) { tone(880, 0.12, { vol: 0.08, when: i * 0.25 }); tone(660, 0.12, { vol: 0.08, when: i * 0.25 + 0.12 }); } },
  sparkle() { if (sfxOn) seq(['E6', 'B6'], 0.04, { type: 'sine', vol: 0.05 }); },
};

// ------------------------------------------------------------ muziek: "Lobby Lounge"
const BPM = 112, STEP = 60 / BPM / 2;
const MEL = [
  'E5', null, 'G5', null, 'A5', 'G5', 'E5', null,
  'C5', null, 'E5', null, 'G5', null, 'E5', 'D5',
  'F5', null, 'A5', null, 'C6', null, 'A5', 'G5',
  'F5', 'E5', 'D5', null, 'B4', null, 'G4', null,
  'E5', 'F5', 'G5', null, 'C6', null, 'B5', 'G5',
  'A5', null, 'G5', 'E5', 'C5', null, 'D5', 'E5',
  'F5', null, 'E5', 'D5', 'A4', null, 'C5', 'D5',
  'B4', null, 'D5', null, 'G5', 'F5', 'D5', 'B4',
];
const CH = [['C3', 'G3', 'E4', 'B4'], ['A2', 'E3', 'C4', 'G4'], ['D3', 'A3', 'F4', 'C5'], ['G2', 'D3', 'B3', 'F4']];
let step = 0, nextT = 0, timer = null;
function schedule() {
  while (nextT < ac.currentTime + 0.25) {
    const bar = Math.floor(step / 8) % 4, s = step % 8;
    const chord = CH[bar];
    const m = MEL[step % MEL.length];
    if (m) tone(f(m), STEP * 1.5, { vol: 0.055, when: nextT - ac.currentTime, bus: musicBus, type: 'square' });
    if (s === 0 || s === 3 || s === 5) tone(f(chord[0]), STEP * (s === 0 ? 2.5 : 1.4), { vol: 0.16, when: nextT - ac.currentTime, bus: musicBus, type: 'triangle' });
    if (s === 2 || s === 6) for (const n of chord.slice(1)) tone(f(n), STEP * 1.2, { vol: 0.03, when: nextT - ac.currentTime, bus: musicBus, type: 'triangle' });
    noise(0.03, { vol: s % 2 ? 0.02 : 0.035, freq: 8000, when: nextT - ac.currentTime, bus: musicBus, q: 0.8 });
    nextT += STEP; step++;
  }
}
export function setMusic(on) {
  musicOn = on;
  if (!ensure()) return;
  musicBus.gain.cancelScheduledValues(ac.currentTime);
  musicBus.gain.linearRampToValueAtTime(on ? 0.7 : 0, ac.currentTime + 0.6);
  if (on && !timer) { nextT = ac.currentTime + 0.1; timer = setInterval(schedule, 60); }
  if (!on && timer) setTimeout(() => { if (!musicOn) { clearInterval(timer); timer = null; } }, 700);
}
export const isMusic = () => musicOn;
export function setSfx(on) { sfxOn = on; try { localStorage.setItem('pp-sfx', on ? '1' : '0'); } catch {} }
export const isSfx = () => sfxOn;
