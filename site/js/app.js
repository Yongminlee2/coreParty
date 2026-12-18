import { unlock, decrypt } from './crypto.js';
import { sfx, startMusic, toggleMusic, isOn } from './sound.js';

const $app = document.getElementById('app');
const S = { me: null, key: null, man: null, quiz: null, q: null, prog: {}, tab: 'home', pending: null };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------- 시드 난수(사람마다 다른 문제) ----------
function rngFor(str) {
  let h = 1779033703 ^ str.length;
  for (const c of str) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const shuffle = (arr, r) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------- 암호화 파일 → 사진 ----------
const cache = new Map();
async function blobUrl(file) {
  if (!cache.has(file)) cache.set(file, (async () => {
    const r = await fetch('data/' + file); if (!r.ok) throw new Error(file);
    const bytes = await decrypt(S.key, new Uint8Array(await r.arrayBuffer()));
    return URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
  })());
  return cache.get(file);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; io.unobserve(e.target);
  blobUrl(e.target.dataset.f).then(u => { e.target.src = u; e.target.classList.add('in'); }).catch(() => e.target.classList.add('bad'));
}), { rootMargin: '300px' });
const hydrate = root => root.querySelectorAll('img[data-f]').forEach(i => io.observe(i));
const IMG = (f, cls = '', alt = '') => `<img class="ph ${cls}" data-f="${f}" alt="${alt}">`;

// ---------- 미션 만들기 ----------
function missions() {
  const r = rngFor(S.me.id + '|christmas'); const man = S.man, qz = S.quiz;
  const others = man.people.filter(p => p.id !== S.me.id);
  const names = man.people.map(p => p.name);
  const opts4 = (ans, pool) => { const o = shuffle([ans, ...shuffle(pool.filter(x => x !== ans), r).slice(0, 3)], r); return { opts: o, ans: o.indexOf(ans) }; };
  const out = [];
  // 얼굴 조각 5개: 서로 다른 사람·다른 사진 위주
  const used = new Set(), order = shuffle(others, r); let i = 0, guard = 0;
  while (out.filter(q => q.kind === 'face').length < 14 && guard++ < 80) {
    const p = order[i++ % order.length];
    const f = shuffle(p.faces, r).find(x => !used.has(x.photo)); if (!f) continue; used.add(f.photo);
    const label = { eye: '눈', nose: '코', mouth: '입' }[f.part];
    out.push({ id: 'f' + f.file, kind: 'face', title: `이 ${label}은 누구의 ${label}일까?`, img: f.file, hint: f.hint, reveal: p.photos.find(x => x.img === f.photo).thumb, ...opts4(p.name, names), who: p.name });
  }
  shuffle(qz.chat, r).slice(0, 7).forEach((c, k) => out.push({ id: 'c' + c.text.slice(0, 8) + k, kind: 'chat', title: '누가 한 말일까?', text: `“${c.text}”`, note: c.date + ' 단톡방', ...opts4(c.who, qz.speakers) }));
  shuffle(qz.blank, r).slice(0, 4).forEach((b, k) => out.push({ id: 'b' + k + b.a, kind: 'blank', title: '빈칸을 채워요', text: `“${b.q}”`, note: '누군가 단톡방에서 한 말', ...opts4(b.a, [b.a, ...b.wrong]) }));
  shuffle(qz.habit, r).slice(0, 5).forEach((h, k) => out.push({ id: 'h' + k + h.q.slice(0, 6), kind: 'habit', title: '말버릇 퀴즈', text: h.q, ...opts4(h.a, qz.speakers.includes(h.a) ? [h.a, ...h.wrong] : [h.a, ...h.wrong]) }));
  qz.slang.forEach((n, k) => out.push({ id: 'n' + k + n.a[0], kind: 'slang', type: 'text', title: '2026 신조어, 뭘까요?', text: n.q, note: '정답을 직접 입력해요 ✍️', answers: n.a, chosung: n.chosung, explain: n.note }));
  shuffle(qz.stats, r).slice(0, 3).forEach((s, k) => out.push({ id: 's' + k + s.q.slice(0, 6), kind: 'stat', title: '단톡방 상식', text: s.q, ...opts4(s.a, [s.a, ...s.wrong]) }));
  return out;
}
const HINTS = [
  ['🥺 정말 크게 볼 거야?', '나를 못 맞혀? 내가 누군지 진짜 모르겠어?'],
  ['😳 벌써 포기하는 거야?', '조금만 더 눈 크게 뜨고 봐줘요… 그래도 볼 거예요?'],
  ['🕵️ 탐정님, 힌트가 필요하세요?', '힌트를 쓰면 탐정 자존심이 살짝 다쳐요. 괜찮아요?'],
  ['🎅 산타가 보고 있어요', '착한 어른은 힌트 없이 맞힌대요… 그래도 보여줄까요?'],
  ['🙈 이거 보면 너무 쉬워지는데?', '진짜로 크게 보여줘도 되겠어요?'],
  ['🦌 루돌프가 한마디', '"이 정도도 모르면 선물 없다~" 그래도 힌트 볼래요?'],
  ['🍪 쿠키 하나 걸고 물어볼게요', '정말 힌트 쓸 거예요? 마지막 기회예요!'],
];
function popup([title, msg]) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'pop';
    d.innerHTML = `<div class="popbox"><h3>${title}</h3><p>${msg}</p><div class="popbtns"><button class="no">아니, 더 볼래!</button><button class="yes">응, 확인</button></div></div>`;
    document.body.appendChild(d); sfx.pop();
    const done = v => { d.remove(); res(v); };
    d.querySelector('.no').onclick = () => done(false); d.querySelector('.yes').onclick = () => done(true);
  });
}
const KIND = { face: ['👀', '얼굴 조각'], chat: ['💬', '카톡 추억'], stat: ['📊', '단톡방 상식'], blank: ['✏️', '빈칸 채우기'], habit: ['🗣️', '말버릇'], slang: ['🆕', '2026 신조어'] };
const pk = () => 'cp_prog_' + S.me.id;
const saveProg = () => localStorage.setItem(pk(), JSON.stringify(S.prog));
const done = () => S.q.filter(q => S.prog[q.id]).length;

// ---------- 화면 ----------
const myPhoto = () => S.man.people.find(p => p.id === S.me.id);
function shell(inner) {
  const me = myPhoto();
  const tabs = [['home', '🏠', '홈'], ['album', '📷', '앨범'], ['quiz', '🎁', '퀴즈']];
  $app.innerHTML = `<div class="wrap"><header class="top"><span class="logo">🎄 코어 크리스마스</span>
    <span class="me">${IMG(me.photos[0].thumb, 'avatar')}</span></header>
    <section class="page">${inner}</section>
    <nav class="tabs">${tabs.map(([k, e, t]) => `<button data-tab="${k}" class="${S.tab === k ? 'on' : ''}"><i>${e}</i>${t}</button>`).join('')}</nav></div>`;
  $app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; S.pending = null; render(); });
  hydrate($app);
}
function filmstrip(n = 14, seedStr = 'film') {
  const r = rngFor(S.me.id + seedStr), g = shuffle(S.man.group, r).slice(0, n);
  const cell = (p, i) => `<span class="fcell" data-img="${p.img}" style="--r:${(i * 53 % 9) - 4}deg"><i class="tape"></i>${IMG(p.thumb)}</span>`;
  return `<div class="film"><div class="track">${g.map(cell).join('')}${g.map(cell).join('')}</div></div>`;
}
function bindFilm(root) {
  root.querySelectorAll('.fcell').forEach(c => c.onclick = () => { const l = S.man.group, i = l.findIndex(p => p.img === c.dataset.img); lightbox(l, i < 0 ? 0 : i); });
}
function stars() { return S.q.map(q => `<span class="star ${S.prog[q.id] ? 'on' : ''}">★</span>`).join(''); }

function renderLogin(err) {
  $app.innerHTML = `<div class="login"><div class="tree">🎄</div>
    <h1>코어 크리스마스<br>파티 초대장</h1><p class="sub">12월 19일 · 우리만 들어올 수 있는 비밀의 방</p>
    <form id="f"><input id="n" autocomplete="off" autocapitalize="off" placeholder="내 이름을 입력해요" enterkeyhint="go">
    <button class="btn">문 열기 🔑</button></form><p class="err" id="e">${err || ''}</p>
    <p class="hint">힌트: 이름이 곧 비밀번호예요 ✨</p></div>`;
  const form = document.getElementById('f'), inp = document.getElementById('n');
  form.onsubmit = async ev => {
    ev.preventDefault(); const v = inp.value.trim(); if (!v) return;
    const btn = form.querySelector('button'); btn.disabled = true; btn.textContent = '열쇠 돌리는 중…';
    const ok = await enter(v, true);
    if (!ok) { btn.disabled = false; btn.textContent = '문 열기 🔑'; inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); document.getElementById('e').textContent = '앗, 파티 손님 명단에 없는 이름이에요 🎅 다시 한번!'; }
  };
}

function renderHome() {
  const n = done(), t = S.q.length, me = myPhoto();
  shell(`<div class="hello"><div class="polaroid big">${IMG(me.photos[Math.min(1, me.photos.length - 1)].thumb)}<b>${esc(me.name)}</b></div>
    <h2>${esc(me.name)}, 어서와요! 🎅</h2><p>12월 19일, 우리끼리 크리스마스 파티<br>추억도 보고 퀴즈도 풀어봐요</p></div>
    <h3 class="sect">✨ 우리의 추억 필름</h3>${filmstrip()}
    <div class="card"><div class="row"><b>내 미션</b><span>${n} / ${t}</span></div><div class="stars">${stars()}</div>
    <div class="bar"><i style="width:${n / t * 100}%"></i></div>
    ${n === t ? '<button class="btn gold" id="cardbtn">💌 크리스마스 카드 열기</button>' : '<p class="tiny">퀴즈를 모두 맞히면 비밀 카드가 열려요 🎁</p>'}</div>
    <div class="grid2"><button class="tile pink" data-go="album"><i>📷</i>추억 앨범<small>${S.man.group.length + S.man.people.reduce((a, p) => a + p.photos.length, 0)}장</small></button>
    <button class="tile green" data-go="quiz"><i>🎁</i>퀴즈 풀기<small>나만의 ${t}문제</small></button></div><p class="tiny"><a href="#" id="out">다른 이름으로 입장</a></p>`);
  document.getElementById('out').onclick = e => { e.preventDefault(); localStorage.removeItem('cp_name'); location.reload(); };
  bindFilm($app);
  $app.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { S.tab = b.dataset.go; render(); });
  const cb = document.getElementById('cardbtn'); if (cb) cb.onclick = renderCard;
}

let albumSel = 'group';
function renderAlbum() {
  const vids = S.man.videos || [];
  const sets = [['group', '👯 단체', S.man.group], ...(vids.length ? [['video', '🎬 영상', []]] : []), ...S.man.people.map(p => [p.id, p.name, p.photos])];
  const list = (sets.find(s => s[0] === albumSel) || sets[0])[2];
  shell(`<div class="chips">${sets.map(([k, n]) => `<button class="chip ${k === albumSel ? 'on' : ''}" data-k="${k}">${esc(n)}</button>`).join('')}</div>
    ${albumSel === 'video' ? `<div class="vids">${vids.map((v, i) => `<button class="vid" data-i="${i}"><i>▶</i><b>우리의 영상 ${i + 1}</b><small>${v.mb}MB · 누르면 재생</small></button>`).join('')}</div>` : ''}
    <div class="photos">${(albumSel === 'video' ? [] : list).map((p, i) => `<button class="polaroid sm" data-i="${i}" style="--r:${((i * 37) % 7 - 3)}deg">${IMG(p.thumb)}</button>`).join('')}</div>`);
  $app.querySelectorAll('.chip').forEach(b => b.onclick = () => { albumSel = b.dataset.k; renderAlbum(); window.scrollTo(0, 0); });
  $app.querySelectorAll('.photos .polaroid').forEach(b => b.onclick = () => lightbox(list, +b.dataset.i));
  $app.querySelectorAll('.vid').forEach(b => b.onclick = () => playVideo(vids[+b.dataset.i]));
}
const vcache = new Map();
async function playVideo(v) {
  const lb = document.createElement('div'); lb.className = 'lb';
  lb.innerHTML = '<button class="x">✕</button><p class="vload">🎬 영상 푸는 중… (' + v.mb + 'MB)</p>'; document.body.appendChild(lb);
  lb.querySelector('.x').onclick = () => lb.remove();
  try {
    if (!vcache.has(v.file)) { const r = await fetch('data/' + v.file); vcache.set(v.file, URL.createObjectURL(new Blob([await decrypt(S.key, new Uint8Array(await r.arrayBuffer()))], { type: 'video/mp4' }))); }
    lb.querySelector('.vload').remove();
    const el = document.createElement('video'); el.src = vcache.get(v.file); el.controls = true; el.autoplay = true; el.playsInline = true; lb.appendChild(el);
  } catch { const m = lb.querySelector('.vload'); if (m) m.textContent = '앗, 영상을 못 불러왔어요 🥲'; }
}
function lightbox(list, i) {
  const lb = document.createElement('div'); lb.className = 'lb';
  lb.innerHTML = `<button class="x">✕</button><button class="nav l">‹</button><img><button class="nav r">›</button><span class="cnt"></span>`;
  document.body.appendChild(lb); const im = lb.querySelector('img'), cnt = lb.querySelector('.cnt');
  const show = async () => { i = (i + list.length) % list.length; cnt.textContent = `${i + 1} / ${list.length}`; im.style.opacity = .3; im.src = await blobUrl(list[i].img); im.style.opacity = 1; blobUrl(list[(i + 1) % list.length].img); };
  lb.querySelector('.x').onclick = () => lb.remove(); lb.querySelector('.l').onclick = () => { i--; show(); }; lb.querySelector('.r').onclick = () => { i++; show(); };
  let x0 = null; lb.ontouchstart = e => x0 = e.touches[0].clientX;
  lb.ontouchend = e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) { i += dx < 0 ? 1 : -1; show(); } x0 = null; };
  show();
}

function renderQuiz() {
  if (S.pending != null) return renderQuestion(S.q[S.pending]);
  const groups = Object.keys(KIND).map(k => [k, S.q.filter(q => q.kind === k)]).filter(g => g[1].length);
  shell(`<h2 class="h2">🎁 나만의 퀴즈 <small>${done()}/${S.q.length}</small></h2>` + groups.map(([k, qs]) => `<div class="card"><div class="row"><b>${KIND[k][0]} ${KIND[k][1]}</b><span>${qs.filter(q => S.prog[q.id]).length}/${qs.length}</span></div>
    <div class="qgrid">${qs.map(q => `<button class="qbtn ${S.prog[q.id] ? 'ok' : ''}" data-id="${S.q.indexOf(q)}">${S.prog[q.id] ? '★' : S.q.indexOf(q) + 1}</button>`).join('')}</div></div>`).join('')
    + `<p class="tiny">틀려도 괜찮아요, 몇 번이든 다시! 💪</p>`);
  $app.querySelectorAll('.qbtn').forEach(b => b.onclick = () => { S.pending = +b.dataset.id; renderQuiz(); window.scrollTo(0, 0); });
}
function renderQuestion(q) {
  const idx = S.q.indexOf(q), solved = !!S.prog[q.id];
  shell(`<button class="back" id="back">‹ 목록</button><div class="card qcard"><div class="qtag">${KIND[q.kind][0]} ${KIND[q.kind][1]} · ${idx + 1}번</div>
    <h3>${esc(q.title)}</h3>${q.img ? `<div class="crop">${IMG(q.img)}</div>` : ''}
    ${q.text ? `<p class="qtext">${esc(q.text)}</p>` : ''}${q.note ? `<p class="tiny">${esc(q.note)}</p>` : ''}
    ${q.hint || q.chosung ? '<button class="hintbtn" id="hint">💡 힌트 보기</button>' : ''}${q.type === 'text' ? '<form class="ans" id="ans"><input id="ai" autocomplete="off" placeholder="정답을 입력해요"><button class="btn">확인</button></form>' : `<div class="opts">${q.opts.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>`}
    <div id="fb" class="fb"></div></div>`);
  document.getElementById('back').onclick = () => { S.pending = null; renderQuiz(); };
  // 힌트·다음 문제 사진을 미리 받아 두면 눌렀을 때 바로 뜸
  [q, S.q[idx + 1], S.q[idx + 2]].forEach(n => { if (n && n.img) { blobUrl(n.img).catch(() => {}); if (n.hint) blobUrl(n.hint).catch(() => {}); } });
  const fb = document.getElementById('fb');
  const hb = document.getElementById('hint');
  if (hb) hb.onclick = async () => {
    const ok = await popup(HINTS[idx % HINTS.length]);
    if (!ok) return;
    if (q.chosung) { hb.outerHTML = `<p class="chos">💡 초성 힌트: <b>${q.chosung}</b></p>`; return; }
    const im = $app.querySelector('.crop img'); im.style.opacity = .3; im.src = await blobUrl(q.hint); im.style.opacity = 1; hb.remove();
  };
  const win = () => {
    fb.innerHTML = `<p class="good">정답이에요! 🎉</p>${q.explain ? `<p class="tiny">${esc(q.explain)}</p>` : ''}${q.reveal ? `<div class="polaroid sm rev">${IMG(q.reveal)}</div>` : ''}<button class="btn" id="next">${idx + 1 < S.q.length ? '다음 문제 ›' : '목록으로'}</button>`;
    hydrate(fb);
    document.getElementById('next').onclick = () => { S.pending = idx + 1 < S.q.length ? idx + 1 : null; renderQuiz(); window.scrollTo(0, 0); };
    confetti();
  };
  if (q.type === 'text') {
    const f = document.getElementById('ans'), inp = document.getElementById('ai'), nz = t => t.replace(/[^가-힣a-z0-9]/gi, '').toLowerCase();
    const fin = () => { sfx.correct(); inp.disabled = true; f.querySelector('button').disabled = true; S.prog[q.id] = 1; saveProg(); win(); if (done() === S.q.length) setTimeout(() => { S.pending = null; renderCard(); }, 2200); };
    if (solved) { inp.value = q.answers[0]; inp.disabled = true; f.querySelector('button').disabled = true; win(); return; }
    f.onsubmit = e => { e.preventDefault(); const v = nz(inp.value); if (!v) return;
      if (q.answers.some(a => nz(a) === v)) fin();
      else { sfx.wrong(); inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); fb.innerHTML = '<p class="bad">앗, 아쉬워요! 다시 써봐요 🥲</p>'; } };
    return;
  }
  if (solved) { $app.querySelectorAll('.opt')[q.ans].classList.add('right'); win(); return; }
  $app.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (+b.dataset.i === q.ans) {
      b.classList.add('right'); sfx.correct(); $app.querySelectorAll('.opt').forEach(o => o.disabled = true);
      S.prog[q.id] = 1; saveProg(); win();
      if (done() === S.q.length) setTimeout(() => { S.pending = null; renderCard(); }, 2200);
    } else { b.classList.add('wrong'); sfx.wrong(); b.disabled = true; fb.innerHTML = '<p class="bad">앗, 아쉬워요! 다시 골라봐요 🥲</p>'; }
  });
}

function renderCard() {
  const me = myPhoto(); const ph = me.photos;
  $app.innerHTML = `<div class="wrap"><section class="page cardpage">${filmstrip(8, 'card')}<div class="xmas"><div class="ribbon">🎄 MERRY CHRISTMAS 🎄</div>
    <div class="polaroid big">${IMG(ph[ph.length - 1].thumb)}<b>${esc(me.name)}</b></div>
    <h2>${esc(me.name)}, 미션 클리어! 🎉</h2>
    <p class="letter">올해도 같이 웃고 떠들어줘서 고마워요.<br>우리 코어 사람들 덕분에 매일이 조금 더 반짝였어요 ✨<br><br>12월 19일 파티에서<br>이 화면을 보여주면 <b>비밀 선물</b>이 기다리고 있어요 🎁</p>
    <button class="btn" id="home">홈으로</button></div></section></div>`;
  hydrate($app); bindFilm($app); sfx.fanfare(); confetti(40); document.getElementById('home').onclick = () => { S.tab = 'home'; render(); };
}

function render() {
  window.scrollTo(0, 0);
  ({ home: renderHome, album: renderAlbum, quiz: renderQuiz })[S.tab]();
}

// ---------- 입장 퍼즐: 내 사진 3x3 슬라이드 (1~8 순서대로, 9는 빈칸) ----------
function puzzle() {
  return new Promise(async resolve => {
    const me = myPhoto(), withFace = [...new Set(me.faces.map(f => f.photo))];  // 얼굴이 확인된 사진만
    const pool = withFace.length ? me.photos.filter(p => withFace.includes(p.img)) : me.photos, photo = pool[Math.floor(Math.random() * pool.length)];
    const url = await blobUrl(photo.img);
    const im = new Image(); im.src = url; await im.decode().catch(() => {});
    const asp = (im.naturalWidth / im.naturalHeight) || .75;
    const W = Math.floor(Math.min(innerWidth * .9, 380, innerHeight * .52 * asp)), H = Math.floor(W / asp);
    $app.innerHTML = `<div class="pz"><div class="ribbon">🧩 퍼즐을 맞추면 입장해요!</div>
      <h2>${esc(me.name)}의 사진 퍼즐</h2><p class="tiny">조각을 눌러 사진을 완성해요! 오른쪽 아래가 빈칸이에요</p>
      <div class="board" id="board" style="width:${W}px;height:${H}px"><div class="peekimg" id="pk" style="background-image:url(${url})"></div></div>
      <div class="pzbar"><span id="mv">0번 움직임</span><button id="peek">👀 원본 보기</button></div></div>`;
    const board = document.getElementById('board'), pos = [0, 1, 2, 3, 4, 5, 6, 7, 8]; let blank = 8, moves = 0, over = false, last = -1;
    const nb = c => [c - 3, c + 3, c % 3 ? c - 1 : -1, c % 3 < 2 ? c + 1 : -1].filter(x => x >= 0 && x < 9);
    const tiles = [];
    for (let id = 0; id < 9; id++) {
      const t = document.createElement('div'); t.className = 'pt'; t.dataset.id = id;
      t.style.cssText = `background-image:url(${url});background-size:300% 300%;background-position:${(id % 3) * 50}% ${Math.floor(id / 3) * 50}%`;
      if (id === 8) t.classList.add('blank'); board.appendChild(t); tiles.push(t);
    }
    const place = () => pos.forEach((id, c) => { const t = tiles[id]; t.style.left = (c % 3) * 33.333 + '%'; t.style.top = Math.floor(c / 3) * 33.333 + '%'; t.dataset.cell = c; });
    const move = c => { // c 칸의 조각을 빈칸으로
      pos[blank] = pos[c]; pos[c] = 8; last = blank; blank = c;
    };
    for (let i = 0; i < 80; i++) { const o = nb(blank).filter(x => x !== last); move(o[Math.floor(Math.random() * o.length)]); }
    if (pos.every((t, i) => t === i)) move(nb(blank)[0]);
    place();
    const solved = () => pos.every((t, i) => t === i);
    tiles.forEach(t => t.onclick = () => {
      if (over) return; const c = pos.indexOf(+t.dataset.id);
      if (!nb(c).includes(blank)) { sfx.wrong(); t.classList.add('nudge'); setTimeout(() => t.classList.remove('nudge'), 250); return; }
      sfx.tap(); move(c); place(); moves++; document.getElementById('mv').textContent = moves + '번 움직임';
      if (solved()) { over = true; board.classList.add('done'); tiles[8].classList.remove('blank'); sfx.correct(); confetti(36);
        setTimeout(() => { sfx.unlock(); resolve(); }, 1600); }
    });
    document.getElementById('peek').onclick = () => document.getElementById('pk').classList.toggle('on');
  });
}

// ---------- 입장 ----------
let wraps = null;
async function enter(name, fresh = false) {
  wraps = wraps || await (await fetch('data/wraps.json')).json();
  const u = await unlock(name, wraps); if (!u) return false;
  S.key = u.key;
  const get = async f => JSON.parse(new TextDecoder().decode(await decrypt(S.key, new Uint8Array(await (await fetch('data/' + f)).arrayBuffer()))));
  [S.man, S.quiz] = await Promise.all([get('manifest.bin'), get('quiz.bin')]);
  S.me = { id: u.pid }; S.q = missions();
  try { S.prog = JSON.parse(localStorage.getItem(pk()) || '{}'); } catch { S.prog = {}; }
  localStorage.setItem('cp_name', name); sfx.unlock(); startMusic();
  if (fresh || !localStorage.getItem('cp_pz_' + u.pid)) { await puzzle(); localStorage.setItem('cp_pz_' + u.pid, '1'); }
  S.tab = 'home'; render(); return true;
}

// ---------- 눈·컨페티 ----------
function confetti(n = 24) {
  const em = ['🎉', '✨', '❄️', '⭐', '🎄', '🍬', '💖'];
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span'); s.className = 'conf'; s.textContent = em[i % em.length];
    s.style.cssText = `left:${Math.random() * 100}vw;animation-duration:${1.6 + Math.random() * 1.6}s;animation-delay:${Math.random() * .4}s;font-size:${16 + Math.random() * 16}px`;
    document.body.appendChild(s); setTimeout(() => s.remove(), 3800);
  }
}
(function snow() {
  const c = document.getElementById('snow'), x = c.getContext('2d'); let W, H, f = [];
  const fit = () => { W = c.width = innerWidth; H = c.height = innerHeight; }; fit(); addEventListener('resize', fit);
  for (let i = 0; i < 45; i++) f.push({ x: Math.random() * 3000, y: Math.random() * 2000, r: 1.5 + Math.random() * 3, v: .3 + Math.random() * .8, d: Math.random() * 6 });
  (function tick() { x.clearRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.9)';
    for (const p of f) { p.y += p.v; p.d += .01; p.x += Math.sin(p.d) * .4; if (p.y > H) { p.y = -5; p.x = Math.random() * W; }
      x.beginPath(); x.arc(p.x % W, p.y, p.r, 0, 7); x.fill(); }
    if (!document.hidden) requestAnimationFrame(tick); else setTimeout(tick, 500); })();
})();

// ---------- 시작 ----------
(async () => {
  const saved = localStorage.getItem('cp_name');
  if (saved) { try { if (await enter(saved)) return; } catch { } }
  renderLogin();
})();

document.addEventListener('pointerdown', e => {
  startMusic();
  if (e.target.closest('.opt,.qbtn,.chip,.tabs button,.tile,.polaroid,.fcell,.vid,.hintbtn,.back,.btn')) sfx.tap();
}, { capture: true });
const mb = document.getElementById('mus'); const paint = () => mb.textContent = isOn() ? '🎵' : '🔇';
mb.onclick = e => { e.stopPropagation(); toggleMusic(); paint(); }; paint();
