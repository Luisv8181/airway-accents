// app.js — page wiring: audio, sideways panels, accent lab, vowel map.
import { Voice, DEFAULTS, N, shapeFromParams, measureFormants } from './engine.js';
import { compile } from './speech.js';
import { ACCENTS, PHRASES, LANG_ACCENTS, TUNE_NOTES } from './accents.js';
import { VOWELS, VOWEL_GRID } from './vowels.js';
import { drawTract, hexA } from './draw.js';

const $ = (s) => document.querySelector(s);
const COL = { A: '#5fe3ff', B: '#ffb547', hero: '#5fe3ff', map: '#5fe3ff' };
const REST = { ...DEFAULTS, ...pick(VOWELS.en['ə']) };
function pick(v) { return { tongueIdx: v.tongueIdx, tongueDiam: v.tongueDiam, lip: v.lip }; }

// ---------------- audio ----------------
let ctx = null, port = null;
const live = { p: { ...REST }, t: 0, playing: false, who: null, onDone: null };

async function audio() {
  if (ctx) { if (ctx.state !== 'running') await ctx.resume(); return; }
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
  const gain = ctx.createGain(); gain.gain.value = 3.2;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6;
  gain.connect(comp).connect(ctx.destination);
  // a small, soft room: dry synthesis in empty space is part of what sounds robotic
  const rev = ctx.createConvolver(), wet = ctx.createGain(); wet.gain.value = 0.22;
  const len = Math.round(ctx.sampleRate * 0.55), ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c); let lp = 0;
    for (let i = 0; i < len; i++) {
      lp += ((Math.random() * 2 - 1) - lp) * 0.35; // darker tail
      d[i] = lp * Math.exp(-i / (ctx.sampleRate * 0.12)) * (i < ctx.sampleRate * 0.008 ? i / (ctx.sampleRate * 0.008) : 1);
    }
  }
  rev.buffer = ir; gain.connect(rev).connect(wet).connect(comp);
  let node;
  try {
    await ctx.audioWorklet.addModule(new URL('./engine.js', import.meta.url));
    node = new AudioWorkletNode(ctx, 'voice-processor', { numberOfInputs: 0, outputChannelCount: [1] });
    port = node.port;
    port.onmessage = (e) => onMsg(e.data);
  } catch (err) {
    // older browsers: same engine on the main thread
    console.warn('AudioWorklet unavailable, using ScriptProcessor', err);
    const v = new Voice(ctx.sampleRate), blk = new Float32Array(128);
    node = ctx.createScriptProcessor(1024, 0, 1);
    node.onaudioprocess = (e) => {
      const out = e.outputBuffer.getChannelData(0);
      for (let i = 0; i < out.length; i += 128) { v.render(blk); out.set(blk, i); }
      if (v.tracks && v.t > v.tracks.dur + 0.3) { v.tracks = null; onMsg({ type: 'done' }); }
      onMsg({ type: 'state', t: v.t, p: v.p, playing: !!v.tracks });
    };
    port = { postMessage: (m) => (m.type === 'play' ? v.play(m.tracks) : m.type === 'hold' ? v.hold(m.params) : v.stop()) };
  }
  node.connect(gain);
  if (ctx.state !== 'running') await ctx.resume();
}
function onMsg(m) {
  if (m.type === 'state') { live.p = m.p; live.t = m.t; }
  if (m.type === 'done') {
    live.playing = false; const f = live.onDone; live.onDone = null; live.who = null;
    document.querySelectorAll('.btn.playing').forEach((b) => b.classList.remove('playing'));
    if (f) f();
  }
}
async function say(compiled, who, btn) {
  await audio();
  live.playing = true; live.who = who; live.compiled = compiled; live.onDone = null;
  document.querySelectorAll('.btn.playing').forEach((b) => b.classList.remove('playing'));
  if (btn) btn.classList.add('playing');
  port.postMessage({ type: 'play', tracks: compiled.tracks });
}

// ---------------- canvases ----------------
function fit(c) {
  const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr);
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { g, w: r.width, h: r.height };
}

// ---------------- panels ----------------
const rail = $('#rail');
const tabs = [...document.querySelectorAll('#tabs button')], dots = [...document.querySelectorAll('#dots i')];
let panel = 0;
const go = (i) => rail.scrollTo({ left: i * rail.clientWidth, behavior: 'smooth' });
tabs.forEach((b) => b.addEventListener('click', () => go(+b.dataset.go)));
rail.addEventListener('scroll', () => {
  const i = Math.round(rail.scrollLeft / rail.clientWidth);
  if (i !== panel) { panel = i; tabs.forEach((b, k) => b.classList.toggle('on', k === i)); dots.forEach((d, k) => d.classList.toggle('on', k === i)); }
}, { passive: true });
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT') return;
  if (e.key === 'ArrowRight') go(Math.min(3, panel + 1));
  if (e.key === 'ArrowLeft') go(Math.max(0, panel - 1));
});

// ---------------- hero ----------------
const HERO = {
  en: compile('h ə l ˈo ʊ | , | ˈɑ ɪ | ˈæ m | ə | v ˈɔ ɪ s | m ˈe ɪ d | ə v | ˈɛ ɚ', { lang: 'en', pitch0: 128, pitch1: 96 }),
  es: compile('ˈo l a | , | s ˈo j | ˈu n a | β ˈo s | ˈe tʃ a | ð e | ˈa i ɾ e', { lang: 'es', pitch0: 132, pitch1: 98 }),
};
$('#heroEn').addEventListener('click', (e) => say(HERO.en, 'hero', e.currentTarget));
$('#heroEs').addEventListener('click', (e) => say(HERO.es, 'hero', e.currentTarget));

// ---------------- accent lab ----------------
const lab = { lang: 'es', phrase: null, A: 'sd', B: 'mx', slow: false, comp: {} };
const defaults = { es: ['sd', 'mx'], en: ['so', 'ga'] };

function fillSelects() {
  for (const [id, key] of [['#accA', 'A'], ['#accB', 'B']]) {
    const s = $(id); s.innerHTML = '';
    for (const a of LANG_ACCENTS[lab.lang]) {
      const o = document.createElement('option'); o.value = a; o.textContent = ACCENTS[a].name; s.appendChild(o);
    }
    s.value = lab[key];
  }
}
function setLang(l) {
  lab.lang = l; [lab.A, lab.B] = defaults[l];
  document.querySelectorAll('#langSeg button').forEach((b) => b.classList.toggle('on', b.dataset.lang === l));
  const chips = $('#phraseChips'); chips.innerHTML = '';
  for (const ph of PHRASES.filter((p) => p.lang === l)) {
    const b = document.createElement('button'); b.textContent = ph.text; b.dataset.id = ph.id;
    b.onclick = () => setPhrase(ph.id); chips.appendChild(b);
  }
  fillSelects();
  setPhrase(PHRASES.find((p) => p.lang === l).id);
}
function setPhrase(id) {
  lab.phrase = PHRASES.find((p) => p.id === id);
  document.querySelectorAll('#phraseChips button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
  $('#phraseText').textContent = lab.phrase.text;
  $('#phraseGloss').textContent = lab.phrase.gloss ? `“${lab.phrase.gloss}”` : '';
  rebuild();
}
function rebuild() {
  const ph = lab.phrase;
  for (const k of ['A', 'B']) {
    const a = ACCENTS[lab[k]];
    lab.comp[k] = compile(ph.say[lab[k]], { lang: a.lang, pitch0: a.pitch[0], pitch1: a.pitch[1], tune: a.tune, finalLen: a.finalLen, rate: lab.slow ? 2 : 1 });
  }
  const words = (k) => ph.say[lab[k]].split('|').map((w) => w.trim());
  const wa = words('A'), wb = words('B');
  renderIPA($('#ipaA'), wa, wb, 'A'); renderIPA($('#ipaB'), wb, wa, 'B');
  showNote(lab.A);
}
function renderIPA(el, mine, other, k) {
  el.innerHTML = '';
  let ti = 0;
  mine.forEach((w, wi) => {
    const span = document.createElement('span'); span.className = 'w' + (w !== other[wi] ? ' diff' : '');
    for (const tok of w.split(/\s+/)) {
      const s = document.createElement('span'); s.className = 's'; s.dataset.i = ti++;
      s.textContent = tok === ',' ? ',' : tok; span.appendChild(s);
    }
    el.appendChild(span);
  });
}
function showNote(acc) {
  const n = lab.phrase.notes[acc];
  $('#note').innerHTML = (n ? `<b>${ACCENTS[acc].name}.</b> ${n}` : '') + (TUNE_NOTES[acc] ? ` <span class="tune">${TUNE_NOTES[acc]}</span>` : '');
}
$('#langSeg').addEventListener('click', (e) => e.target.dataset.lang && setLang(e.target.dataset.lang));
$('#accA').addEventListener('change', (e) => { lab.A = e.target.value; rebuild(); });
$('#accB').addEventListener('change', (e) => { lab.B = e.target.value; rebuild(); });
$('#playA').addEventListener('click', (e) => { showNote(lab.A); say(lab.comp.A, 'A', e.currentTarget); });
$('#playB').addEventListener('click', (e) => { showNote(lab.B); say(lab.comp.B, 'B', e.currentTarget); });
$('#playAB').addEventListener('click', async (e) => {
  showNote(lab.A); await say(lab.comp.A, 'A', $('#playA'));
  live.onDone = () => setTimeout(() => { showNote(lab.B); say(lab.comp.B, 'B', $('#playB')); }, 250);
});
$('#slow').addEventListener('click', (e) => {
  lab.slow = !lab.slow; e.currentTarget.setAttribute('aria-pressed', lab.slow); rebuild();
});
setLang('es');

// ---------------- vowel map ----------------
const SETS = { es: { on: true, col: '#5fe3ff' }, en: { on: true, col: '#ffb547' }, rp: { on: false, col: '#b69cff' } };
document.querySelectorAll('#legend button').forEach((b) => b.addEventListener('click', () => {
  SETS[b.dataset.set].on = !SETS[b.dataset.set].on; b.classList.toggle('on', SETS[b.dataset.set].on);
}));
const F2R = [2650, 650], F1R = [200, 920];
const mapPos = (w, h, f1, f2) => {
  const pad = 34;
  const x = pad + ((Math.log(F2R[0]) - Math.log(f2)) / (Math.log(F2R[0]) - Math.log(F2R[1]))) * (w - pad - 14);
  const y = 16 + ((Math.log(f1) - Math.log(F1R[0])) / (Math.log(F1R[1]) - Math.log(F1R[0]))) * (h - 16 - 28);
  return [x, y];
};
const mapInv = (w, h, x, y) => {
  const pad = 34;
  const f2 = Math.exp(Math.log(F2R[0]) - ((x - pad) / (w - pad - 14)) * (Math.log(F2R[0]) - Math.log(F2R[1])));
  const f1 = Math.exp(Math.log(F1R[0]) + ((y - 16) / (h - 44)) * (Math.log(F1R[1]) - Math.log(F1R[0])));
  return [f1, f2];
};
const drag = { on: false, x: 0, y: 0, snap: null };
const mapEl = $('#mapCanvas');
function dragTo(e) {
  const r = mapEl.getBoundingClientRect();
  drag.x = e.clientX - r.left; drag.y = e.clientY - r.top;
  const [f1, f2] = mapInv(r.width, r.height, drag.x, drag.y);
  let best = null, be = 1e9;
  for (const g of VOWEL_GRID) {
    const e2 = 1.6 * Math.log(g[3] / f1) ** 2 + Math.log(g[4] / f2) ** 2;
    if (e2 < be) { be = e2; best = g; }
  }
  drag.snap = best;
  port && port.postMessage({ type: 'hold', params: { tongueIdx: best[0], tongueDiam: best[1], lip: best[2], voice: 1, pitch: 118 } });
}
mapEl.addEventListener('pointerdown', async (e) => {
  mapEl.setPointerCapture(e.pointerId); drag.on = true; await audio(); dragTo(e);
});
mapEl.addEventListener('pointermove', (e) => drag.on && dragTo(e));
const endDrag = () => { if (!drag.on) return; drag.on = false; port && port.postMessage({ type: 'hold', params: { ...live.p, voice: 0 } }); setTimeout(() => port && port.postMessage({ type: 'stop' }), 250); };
mapEl.addEventListener('pointerup', endDrag); mapEl.addEventListener('pointercancel', endDrag);

function drawMap() {
  const { g, w, h } = fit(mapEl);
  g.clearRect(0, 0, w, h);
  g.font = '10px ui-monospace, Menlo, monospace'; g.strokeStyle = 'rgba(160,190,210,0.1)'; g.fillStyle = 'rgba(160,190,210,0.45)';
  for (const f of [2500, 2000, 1500, 1000, 700]) {
    const [x] = mapPos(w, h, 500, f); g.beginPath(); g.moveTo(x, 10); g.lineTo(x, h - 22); g.stroke(); g.fillText(f, x - 10, h - 8);
  }
  for (const f of [300, 400, 500, 600, 700, 800]) {
    const [, y] = mapPos(w, h, f, 1000); g.beginPath(); g.moveTo(30, y); g.lineTo(w - 8, y); g.stroke(); g.fillText(f, 4, y + 3);
  }
  g.fillText('F2 Hz → back of mouth', w - 150, 14);
  g.save(); g.translate(12, 40); g.fillText('F1 ↓ open', 0, -24); g.restore();
  for (const [set, cfg] of Object.entries(SETS)) {
    if (!cfg.on) continue;
    const pts = Object.entries(VOWELS[set]).map(([v, d]) => [v, mapPos(w, h, d.F[0], d.F[1])]);
    if (set === 'es') { // Spanish 5-vowel triangle outline
      g.strokeStyle = hexA(cfg.col, 0.3); g.beginPath();
      ['i', 'e', 'a', 'o', 'u'].forEach((v, i) => { const q = pts.find((p) => p[0] === v)[1]; i ? g.lineTo(...q) : g.moveTo(...q); });
      g.closePath(); g.stroke();
    }
    for (const [v, [x, y]] of pts) {
      g.fillStyle = cfg.col; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill();
      g.font = '15px ui-monospace, Menlo, monospace';
      const lbl = set === 'en' && v === 'a' ? 'aː' : v;
      g.fillText(lbl, x + 6, y - 5);
    }
  }
  if (drag.on && drag.snap) {
    const [sx, sy] = mapPos(w, h, drag.snap[3], drag.snap[4]);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(sx, sy, 12, 0, 7); g.stroke(); g.lineWidth = 1;
    g.fillStyle = '#fff'; g.font = '11px ui-monospace, Menlo, monospace';
    g.fillText(`F1 ${drag.snap[3]} · F2 ${drag.snap[4]}`, Math.min(sx + 16, w - 120), Math.max(14, sy - 14));
  } else if (!port) {
    g.fillStyle = 'rgba(232,238,242,0.55)'; g.font = '13px -apple-system, sans-serif';
    g.fillText('Press and drag anywhere on the map', 44, 38);
  }
  const m = fit($('#miniCanvas'));
  drawTract(m.g, m.w, m.h, drag.on ? live.p : REST, { color: '#5fe3ff', labels: false });
}

// ---------------- render loop ----------------
const heroC = $('#heroCanvas'), labC = $('#labCanvas');
let fT = 0, fText = '';
function frame(now) {
  const idle = { ...REST, tongueDiam: REST.tongueDiam + Math.sin(now / 1400) * 0.05 };
  const active = live.playing || drag.on;
  const p = active ? live.p : idle;
  if (panel === 0) {
    const { g, w, h } = fit(heroC);
    drawTract(g, w, h, live.who === 'hero' || drag.on ? p : idle, { color: COL.hero });
  }
  if (panel === 1) {
    const { g, w, h } = fit(labC);
    const who = live.who === 'A' || live.who === 'B' ? live.who : null;
    drawTract(g, w, h, who ? p : idle, { color: who ? COL[who] : COL.A });
    const np = $('#nowPlaying');
    np.textContent = who ? ACCENTS[lab[who]].name.toUpperCase() : '';
    np.style.color = who ? COL[who] : '';
    // highlight the sound being made right now
    document.querySelectorAll('.ipa .s.now').forEach((s) => s.classList.remove('now'));
    if (who) {
      const seg = live.compiled.segs.find((s) => live.t >= s.start && live.t < s.end);
      if (seg) $(`#ipa${who} .s[data-i="${seg.i}"]`)?.classList.add('now');
    }
    // live formant readout, measured from the current tube shape
    if (now - fT > 120) {
      fT = now;
      if (who && p.voice > 0.5 && p.tipDiam > 0.4 && p.backDiam > 0.4 && p.lip > 0.3) {
        const f = measureFormants(p, 48000, 2048, 3400, 25).peaks;
        fText = f.length > 1 ? `F1 ${f[0]}  F2 ${f[1]}${f[2] ? '  F3 ' + f[2] : ''} Hz` : fText;
      } else if (!who) fText = '';
      $('#labFormant').textContent = fText;
    }
  }
  if (panel === 2) drawMap();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
