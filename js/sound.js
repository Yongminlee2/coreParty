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
  if (ctx) return null;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.onstatechange = () => { if (ctx.state === 'running') startMusic(); };   // 터치로 소리가 풀리는 순간에만 시작
  master = ctx.createGain(); master.gain.value = 1; master.connect(ctx.destination);
  // 울림(리버브): 소리를 잔향 방에 살짝 섞어 오르골이 더 포근하게
  const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  const rv = ctx.createConvolver(); rv.buffer = ir; const wet = ctx.createGain(); wet.gain.value = .55;
  master.connect(rv); rv.connect(wet); wet.connect(ctx.destination);
}
function note(f, t, d, vol, dest, type = 'triangle') {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.start(t); o.stop(t + d + .05);
}
// 오르골 음색: 기본음 + 오르골 특유의 어긋난 배음(2.76배, 5.4배)이 빠르게 사라짐
function bell(f, t, d, vol, dest) {
  note(f, t, d, vol, dest, 'sine'); note(f * 2.76, t, d * .35, vol * .28, dest, 'sine'); note(f * 5.4, t, d * .12, vol * .1, dest, 'sine');
}

let run = 0;   // 곡 재생 세대 번호: 옛 타이머가 늦게 깨어나도 무시
function playSong() {
  if (!playing || ctx.state !== 'running') return;
  const me = ++run, [, q, seq] = SONGS[idx % SONGS.length]; const t0 = ctx.currentTime + .15; let t = t0;
  songGain = ctx.createGain(); songGain.gain.value = .5; songGain.connect(master);
  for (const tok of seq.split(' ')) { const [n, b] = tok.split(':'); const d = +b * q; bell(freq(n) * 2, t, Math.min(d * 2.4, 2.2), .2, songGain); t += d; }
  clearTimeout(timer);
  timer = setTimeout(() => { if (me === run && playing) { idx++; playSong(); } }, (t - ctx.currentTime + .8) * 1000);
}
export function startMusic() {
  if (muted) return; init();
  if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }   // 소리 허용 전에는 예약하지 않음
  if (playing) return; playing = true; playSong();
  toast('♪ ' + SONGS[idx % SONGS.length][0]);
}
export function stopMusic() {
  playing = false; run++; clearTimeout(timer);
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
