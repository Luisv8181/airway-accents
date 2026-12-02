// speech.js — phoneme strings -> articulator timelines for the engine.
import { VOWELS } from './vowels.js';
import { DEFAULTS, PARAMS } from './engine.js';

// places of articulation, as section indices along the tube (glottis 0 -> lips 43)
const DENT = 39.5, ALV = 37, POST = 34.5, VEL = 22, UVUL = 19.5;
const OPEN = 5;
const RHOTIC = { tip: [31, 0.6], back: [14, 0.6], lip: 0.6 };

// consonants: kind, place, settings
const C = {
  p: { stop: 'lip', voiced: 0, hz: 1200 }, b: { stop: 'lip', voiced: 1, hz: 1200 },
  t: { stop: 'tip', at: ALV, voiced: 0, hz: 4500 }, d: { stop: 'tip', at: ALV, voiced: 1, hz: 4000 },
  't̪': { stop: 'tip', at: DENT, voiced: 0, hz: 5000 }, 'd̪': { stop: 'tip', at: DENT, voiced: 1, hz: 4500 },
  k: { stop: 'back', at: VEL, voiced: 0, hz: 2000 }, ɡ: { stop: 'back', at: VEL, voiced: 1, hz: 2000 },
  tʃ: { stop: 'tip', at: POST, voiced: 0, hz: 3200, affricate: 'ʃ' },
  β: { lip: 0.35, voiced: 1, fric: 0.08, hz: 2500, dur: 55 },
  ð: { tip: [DENT, 0.35], voiced: 1, fric: 0.12, hz: 4500, dur: 50 },
  ɣ: { back: [VEL, 0.45], voiced: 1, fric: 0.06, hz: 2000, dur: 55 },
  f: { lip: 0.15, voiced: 0, fric: 0.55, hz: 8000, at: 41.5, dur: 95 },
  v: { lip: 0.2, voiced: 1, fric: 0.25, hz: 7000, at: 41.5, dur: 60 },
  θ: { tip: [40, 0.2], voiced: 0, fric: 0.6, hz: 7000, dur: 100 },
  s: { tip: [ALV, 0.22], voiced: 0, fric: 1.0, hz: 6200, dur: 100 },
  's̺': { tip: [35.8, 0.22], voiced: 0, fric: 1.0, hz: 4300, dur: 100 },   // apical s (Madrid)
  z: { tip: [ALV, 0.25], voiced: 1, fric: 0.45, hz: 6000, dur: 70 },
  ʃ: { tip: [POST, 0.3], voiced: 0, fric: 1.0, hz: 3200, dur: 100, lip: 0.9 },
  x: { back: [VEL - 1, 0.25], voiced: 0, fric: 0.9, hz: 1900, dur: 95 },
  χ: { back: [UVUL, 0.22], voiced: 0, fric: 1.15, hz: 1400, dur: 105 },  // strong back j (Madrid)
  h: { asp: 0.9, voiced: 0, dur: 75 },
  m: { lip: 0, velum: 0.4, voiced: 1, dur: 70 },
  n: { tip: [ALV, 0], velum: 0.4, voiced: 1, dur: 65 },
  ŋ: { back: [VEL, 0], velum: 0.4, voiced: 1, dur: 65 },
  l: { tip: [ALV, 0.6], voiced: 1, dur: 60 },
  ɫ: { tip: [ALV, 0.6], back: [16, 0.9], voiced: 1, dur: 70 },
  ɾ: { tip: [ALV, 0], voiced: 1, dur: 24, fast: true },
  r: { trill: 3, voiced: 1 },
  ɹ: { ...RHOTIC, voiced: 1, dur: 60 },
  j: { glide: 'i', voiced: 1, dur: 50 },
  w: { glide: 'u', voiced: 1, dur: 55, lip: 0.35 },
  'i̯': { glide: 'i', voiced: 1, dur: 85 },
  ʔ: { voiced: 0, dur: 45 },
  ',': { pause: 180 },
};

const TAU = { tongueIdx: 0.075, tongueDiam: 0.075, tipDiam: 0.016, backDiam: 0.02, lip: 0.03, velum: 0.04,
  voice: 0.012, fric: 0.012, asp: 0.015, pitch: 0.09 };
const STEP = new Set(['tipIdx', 'backIdx', 'fricIdx', 'fricHz']);

// parse 'ˈa', 'ɑː', 'tʰ', 's̺' ... ; '|' separates words
export function parse(ipa) {
  const words = ipa.trim().split(/\s*\|\s*/);
  const out = [];
  words.forEach((w, wi) => {
    for (let tok of w.split(/\s+/).filter(Boolean)) {
      const t = { word: wi, raw: tok, stress: false, long: false, asp: false };
      if (tok.startsWith('ˈ')) { t.stress = true; tok = tok.slice(1); }
      if (tok.endsWith('ː')) { t.long = true; tok = tok.slice(0, -1); }
      if (tok.endsWith('ʰ')) { t.asp = true; tok = tok.slice(0, -1); }
      t.sym = tok;
      out.push(t);
    }
  });
  return { tokens: out, words: words.length };
}

function vowelFor(sym, table) {
  for (const t of table) if (VOWELS[t] && VOWELS[t][sym]) return VOWELS[t][sym];
  return null;
}
const isVowel = (sym, table) => sym === 'ɚ' || !!vowelFor(sym, table);

// ---------- intonation ----------
// Tunes follow autosegmental-metrical (Sp_ToBI / ToBI) descriptions:
//   pre: prenuclear accents.  'L*+H' = low through the stressed syllable, peak after it (Dominican, Willis 2003/2010)
//                             'L+<H*' = rise with the peak slipping just past the syllable (Madrid, Estebas-Vilaplana & Prieto 2010)
//                             'H*'    = peak inside the stressed syllable (English)
//   nuc: last accent + end.   'H+L*'  = high just before the last stress, falling through it (Dominican)
//                             'L*'    = low, flat ending (Madrid broad-focus statements)
//                             'circ'  = rise then fall on the last stress, the circumflex (Mexico City)
//                             'H*L'   = peak then fall to the bottom (English H* L-L%)
export const SPANISH_DEFAULT = { pre: 'L+<H*', nuc: 'L*' };
export const ENGLISH_DEFAULT = { pre: 'H*', nuc: 'H*L' };

function intonation(segs, vs, nuclear, lead, end, p0, p1, tune) {
  const pts = [[0, p0], [lead, p0]];
  const span = Math.max(0.01, end - lead);
  const base = (t) => p0 + (p1 - p0) * Math.min(1, Math.max(0, (t - lead) / span));
  const nextV = (s) => vs[vs.indexOf(s) + 1];
  for (const s of vs) {
    const d = s.end - s.start, i = segs.indexOf(s);
    const beforePause = segs[i + 1]?.kind === 'pause';
    if (s === nuclear) {
      const b = base(s.start);
      if (tune.nuc === 'H+L*') {
        pts.push([s.start - 0.02, b * 1.2], [s.start + d * 0.75, p1 * 0.84]);
      } else if (tune.nuc === 'L*') {
        pts.push([s.start, b * 0.95], [s.start + d * 0.6, p1 * 0.86]);
      } else if (tune.nuc === 'circ') {
        pts.push([s.start, b * 0.98], [s.start + d * 0.5, b * 1.24], [s.end - d * 0.05, p1 * 0.86]);
      } else { // H*L
        pts.push([s.start, b * 1.02], [s.start + d * 0.3, b * 1.16], [s.start + d * 0.8, p1 * 0.84]);
      }
      continue;
    }
    if (beforePause) { pts.push([s.start, base(s.start) * 0.98], [s.end, base(s.start) * 1.13]); continue; }
    if (!s.stress) continue;
    const b = base(s.start), nv = nextV(s), nd = nv ? nv.end - nv.start : 0.08;
    if (tune.pre === 'L*+H') {
      pts.push([s.start, b * 0.94], [s.end - d * 0.1, b * 0.95]);
      pts.push([nv && nv !== nuclear ? nv.start + nd * 0.6 : s.end + 0.06, b * 1.2]);
    } else if (tune.pre === 'L+<H*') {
      pts.push([s.start, b * 0.96]);
      pts.push([nv && nv !== nuclear ? nv.start + nd * 0.25 : s.end + 0.03, b * 1.18]);
    } else {
      pts.push([s.start - 0.03, b * 0.97], [s.start + d * 0.45, b * 1.17]);
    }
  }
  pts.push([end, p1 * 0.82], [end + 0.2, p1 * 0.8]);
  pts.sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const [t, v] of pts) { if (out.length && t <= out[out.length - 2]) continue; out.push(t, v); }
  return out;
}

export function compile(ipa, opts = {}) {
  const lang = opts.lang || 'es';
  const table = lang === 'es' ? ['es'] : lang === 'rp' ? ['rp', 'en'] : ['en'];
  const { tokens } = parse(ipa);
  const segs = [];
  const add = (s) => segs.push(s);

  // find the next / previous vowel so consonants can coarticulate
  const vowelAt = (i, dir) => {
    for (let j = i; j >= 0 && j < tokens.length; j += dir) {
      const s = tokens[j].sym;
      if (s === 'ɚ') return { ...vowelFor('ə', table), rhotic: true };
      const v = vowelFor(s, table);
      if (v) return v;
    }
    return null;
  };

  const stressDur = lang === 'es' ? 125 : 150, plainDur = lang === 'es' ? 78 : 70;
  tokens.forEach((tk, i) => {
    const s = tk.sym;
    const nextV = vowelAt(i + 1, 1) || vowelAt(i - 1, -1) || VOWELS.es.a;
    const base = { word: tk.word, label: tk.raw, i };
    if (isVowel(s, table)) {
      const rh = s === 'ɚ';
      const v = rh ? vowelFor('ə', table) : vowelFor(s, table);
      const prevIsVowel = i > 0 && isVowel(tokens[i - 1].sym, table) && tokens[i - 1].word === tk.word;
      let dur = tk.stress ? stressDur : (s === 'ə' ? 58 : plainDur);
      if (tk.long) dur *= 1.55;
      if (prevIsVowel) dur *= 0.8; // second half of a diphthong
      add({ ...base, kind: 'V', dur, voice: 1, tongue: v, lip: rh ? RHOTIC.lip : v.lip,
        tip: rh ? RHOTIC.tip : null, back: rh ? RHOTIC.back : null, stress: tk.stress });
      return;
    }
    const c = C[s];
    if (!c) throw new Error('unknown symbol ' + s);
    if (c.pause) { add({ ...base, kind: 'pause', dur: c.pause, voice: 0, tongue: nextV, lip: nextV.lip }); return; }
    if (c.trill) {
      for (let k = 0; k < c.trill; k++) {
        add({ ...base, kind: 'C', dur: 22, voice: 1, tongue: nextV, lip: nextV.lip, tip: [ALV, 0], fast: true });
        add({ ...base, kind: 'C', dur: 24, voice: 1, tongue: nextV, lip: nextV.lip, tip: [ALV, 0.5], fast: true });
      }
      return;
    }
    if (c.stop) {
      const ch = c.stop;
      const closed = ch === 'lip' ? { lip: 0 } : { [ch]: [c.at, 0] };
      const atIdx = ch === 'lip' ? 41.5 : c.at;
      const prevTok = tokens[i - 1];
      const afterNasal = prevTok && ['m', 'n', 'ŋ'].includes(prevTok.sym);
      add({ ...base, kind: 'C', dur: c.voiced ? 60 : 75, voice: c.voiced ? (afterNasal ? 0.7 : 0.45) : 0,
        tongue: nextV, lip: nextV.lip, ...closed });
      if (c.affricate) {
        const f = C[c.affricate];
        add({ ...base, kind: 'C', dur: 75, voice: 0, tongue: nextV, lip: f.lip ?? nextV.lip, tip: f.tip,
          fric: f.fric, fricIdx: f.tip[0], fricHz: f.hz });
        return;
      }
      const rel = ch === 'lip' ? { lip: 0.2 } : { [ch]: [c.at, 0.2] };
      add({ ...base, kind: 'C', dur: 12, voice: c.voiced ? 0.6 : 0, tongue: nextV, lip: nextV.lip, ...rel,
        fric: c.voiced ? 0.35 : 0.8, fricIdx: atIdx, fricHz: c.hz, burst: true });
      if (tk.asp) add({ ...base, kind: 'C', dur: 55, voice: 0, asp: 0.8, tongue: nextV, lip: nextV.lip });
      return;
    }
    if (c.glide) {
      const g = vowelFor(c.glide, table) || VOWELS.es[c.glide];
      add({ ...base, kind: 'G', dur: c.dur, voice: 1, tongue: { ...g, tongueDiam: g.tongueDiam - 0.06 },
        lip: c.lip ?? g.lip });
      return;
    }
    const prevSym = tokens[i - 1]?.sym;
    add({ ...base, kind: 'C', dur: c.dur, voice: c.voiced ?? 1, tongue: nextV,
      lip: c.lip ?? nextV.lip, tip: c.tip || null, back: c.back || null, velum: c.velum,
      fric: c.fric || 0, fricIdx: c.at ?? (c.tip ? c.tip[0] : c.back ? c.back[0] : 41.5), fricHz: c.hz,
      asp: c.asp ? (prevSym && isVowel(prevSym, table) ? c.asp * 0.75 : c.asp) : 0, fast: c.fast });
  });

  // final lengthening
  for (let k = segs.length - 1; k >= 0; k--) if (segs[k].kind === 'V') { segs[k].dur *= opts.finalLen || 1.45; break; }

  const rate = opts.rate || 1;
  if (rate !== 1) for (const s of segs) s.dur *= rate;

  // ---- build tracks ----
  const tracks = {}; for (const p of PARAMS) tracks[p] = [0, DEFAULTS[p]];
  const valueAt = (a, t) => {
    const n = a.length;
    if (t >= a[n - 2]) return a[n - 1];
    for (let k = n - 4; k >= 0; k -= 2) if (a[k] <= t) {
      const f = (t - a[k]) / (a[k + 2] - a[k] || 1);
      return a[k + 1] + (a[k + 3] - a[k + 1]) * f;
    }
    return a[1];
  };
  const target = (name, t, v, tau) => {
    const a = tracks[name];
    const cur = valueAt(a, t);
    while (a.length > 2 && a[a.length - 2] > t) a.length -= 2; // cut an unfinished glide
    if (STEP.has(name)) { a.push(t, cur, t + 0.0005, v); return; }
    a.push(t, cur, t + tau, v);
  };

  // small seeded timing variation so syllables aren't machine-even
  let seed = [...ipa].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  for (const s of segs) if (s.kind !== 'pause' && !s.burst && !s.fast) s.dur *= 1 + 0.08 * rnd();
  const vs = segs.filter((s) => s.kind === 'V');
  const lastV = vs[vs.length - 1];
  const nuclear = [...vs].reverse().find((s) => s.stress) || lastV;

  const lead = 0.12;
  let t = lead;
  const total = segs.reduce((s, x) => s + x.dur, 0) / 1000;
  const p0 = opts.pitch0 || 128, p1 = opts.pitch1 || 98;
  // initial state: tongue already near first vowel
  const firstV = segs.find((s) => s.tongue)?.tongue || VOWELS.es.a;
  tracks.tongueIdx = [0, firstV.tongueIdx]; tracks.tongueDiam = [0, firstV.tongueDiam];
  tracks.pitch = [0, p0]; tracks.tense = [0, 0.62];

  for (const s of segs) {
    s.start = t; s.end = t + s.dur / 1000;
    const fast = s.fast ? 0.4 : 1;
    target('tongueIdx', t, s.tongue.tongueIdx, TAU.tongueIdx);
    target('tongueDiam', t, s.tongue.tongueDiam, TAU.tongueDiam);
    target('lip', t, s.lip ?? 1.5, TAU.lip * (s.lip === 0 ? 0.6 : 1));
    if (s.tip) { target('tipIdx', t, s.tip[0]); target('tipDiam', t, s.tip[1], TAU.tipDiam * fast); }
    else target('tipDiam', t, OPEN, TAU.tipDiam * fast);
    if (s.back) { target('backIdx', t, s.back[0]); target('backDiam', t, s.back[1], TAU.backDiam); }
    else target('backDiam', t, OPEN, TAU.backDiam);
    target('velum', t, s.velum ?? 0.01, TAU.velum);
    if (s.kind !== 'V') target('voice', t, s.voice, TAU.voice);
    target('fric', t, s.fric || 0, s.burst ? 0.003 : TAU.fric);
    if (s.fric) { target('fricIdx', t, s.fricIdx); target('fricHz', t, s.fricHz); }
    target('asp', t, s.asp || 0, TAU.asp);
    if (s.kind === 'V') {
      const d = s.dur / 1000;
      // loudness and voice quality follow stress; the phrase ends breathier
      const last = s === lastV;
      const amp = s.stress ? 1 : s.label === 'ə' ? 0.7 : 0.8;
      target('voice', t, amp, 0.03);
      target('tense', t, s.stress ? 0.72 : 0.6, 0.05);
      if (last) { target('voice', t + d * 0.45, amp * 0.55, d * 0.5); target('tense', t + d * 0.4, 0.4, d * 0.5); }
    }
    t = s.end;
  }
  tracks.pitch = intonation(segs, vs, nuclear, lead, t, p0, p1, opts.tune || (lang === 'es' ? SPANISH_DEFAULT : ENGLISH_DEFAULT));

  // fade out
  target('voice', t, 0, 0.05); target('fric', t, 0, 0.02); target('asp', t, 0, 0.02);
  target('tense', t, 0.5, 0.05);
  target('lip', t + 0.05, 1.2, 0.2);
  tracks.dur = t + 0.1;
  for (const p of PARAMS) tracks[p] = Float32Array.from(tracks[p]);
  return { tracks, segs, dur: t + 0.1 };
}
