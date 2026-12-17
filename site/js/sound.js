// 파일 없이 WebAudio 로 만든 오르골 BGM(퍼블릭 도메인 캐럴) + 효과음
let ctx = null, master = null, songGain = null, timer = null, idx = 0, playing = false;
let muted = localStorage.getItem('cp_mute') === '1';
const F = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freq = n => { const m = n.match(/^([A-G])(#?)(\d)$/); const semi = F[m[1]] + (m[2] ? 1 : 0) + (+m[3] - 4) * 12 - 9; return 440 * 2 ** (semi / 12); };

const SONGS = [
  ['징글벨', .3, 'E4:1 E4:1 E4:2 E4:1 E4:1 E4:2 E4:1 G4:1 C4:1.5 D4:.5 E4:4 F4:1 F4:1 F4:1.5 F4:.5 F4:1 E4:1 E4:1 E4:.5 E4:.5 E4:1 D4:1 D4:1 E4:1 D4:2 G4:2'],
  ['We Wish You a Merry Christmas', .32, 'D4:1 G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 E4:1 E4:1 E4:1 A4:1 A4:.5 B4:.5 A4:.5 G4:.5 F#4:1 D4:1 D4:1 B4:1 B4:.5 C5:.5 B4:.5 A4:.5 G4:1 E4:1 E4:.5 E4:.5 E4:1 A4:1 F#4:1 G4:3'],
  ['고요한 밤', .5, 'G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 A4:2 A4:1 C5:1.5 B4:.5 A4:1 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 F5:1.5 D5:.5 B4:1 C5:3 E5:3 C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 C4:3'],
  ['Deck the Halls', .3, 'G4:1.5 F4:.5 E4:1 D4:1 C4:1 D4:1 E4:1 C4:1 D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 C4:.5 D4:1 G3:1 C4:2'],
  ['기쁘다 구주 오셨네', .32, 'C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 E4:1 D4:1 C4:2 G4:1 A4:1 A4:1 B4:1 B4:1 C5:2 C5:.5 B4:.5 A4:.5 G4:.5 G4:1.5 F4:.5 E4:.5 C5:.5 C5:.5 B4:.5 A4:.5 G4:.5 G4:1.5 F4:.5 E4:.5 E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1 F4:.5 E4:.5 D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1 E4:.5 D4:.5 C4:2'],
];

function init() {
  if (ctx) return ctx.state === 'suspended' ? ctx.resume() : null;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
}
function note(f, t, d, vol, dest, type = 'triangle') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.start(t); o.stop(t + d + .05);
}
function bell(f, t, d, vol, dest) { note(f, t, d, vol, dest); note(f * 2, t, d * .6, vol * .35, dest, 'sine'); }

function playSong() {
  if (!playing) return;
  const [, q, seq] = SONGS[idx % SONGS.length]; const t0 = ctx.currentTime + .15; let t = t0;
  songGain = ctx.createGain(); songGain.gain.value = .5; songGain.connect(master);
  for (const tok of seq.split(' ')) { const [n, b] = tok.split(':'); const d = +b * q; bell(freq(n), t, Math.min(d * 1.6, 1.4), .22, songGain); t += d; }
  timer = setTimeout(() => { idx++; playSong(); }, (t - ctx.currentTime + .8) * 1000);
}
export function startMusic() {
  if (muted) return; init();   // 이미 만들어졌으면 첫 터치에서 resume
  if (playing) return; playing = true; playSong();
  toast('♪ ' + SONGS[idx % SONGS.length][0]);
}
export function stopMusic() {
  playing = false; clearTimeout(timer);
  if (songGain) { songGain.gain.setTargetAtTime(0, ctx.currentTime, .08); const g = songGain; setTimeout(() => g.disconnect(), 600); songGain = null; }
}
export function toggleMusic() {
  init(); muted = !muted; localStorage.setItem('cp_mute', muted ? '1' : '0');
  if (muted) stopMusic(); else startMusic();
  return !muted;
}
export const isOn = () => !muted;
function toast(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 2200);
}

// ---------- 효과음 ----------
const on = () => { if (muted && false) return false; init(); return !!ctx; };
export const sfx = {
  tap() { if (!on()) return; const t = ctx.currentTime; note(880, t, .08, .12, master, 'sine'); },
  pop() { if (!on()) return; const t = ctx.currentTime; note(520, t, .1, .15, master, 'sine'); note(780, t + .07, .14, .15, master, 'sine'); },
  correct() { if (!on()) return; const t = ctx.currentTime; [523, 659, 784, 1047].forEach((f, i) => bell(f, t + i * .08, .5, .2, master)); },
  wrong() { if (!on()) return; const t = ctx.currentTime; note(220, t, .22, .2, master, 'sawtooth'); note(165, t + .16, .35, .2, master, 'sawtooth'); },
  unlock() { if (!on()) return; const t = ctx.currentTime; [392, 523, 659, 784, 1047].forEach((f, i) => bell(f, t + i * .09, .7, .2, master)); },
  fanfare() { if (!on()) return; const t = ctx.currentTime; [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => bell(f, t + i * .13, .9, .22, master)); },
};
