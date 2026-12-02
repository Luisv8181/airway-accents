// engine.js — a voice made of air.
// LF glottal source -> Kelly-Lochbaum waveguide vocal tract (44 sections) with a nasal branch.
// Tract geometry and glottal pulse shape follow the approach of Pink Trombone
// (Neil Thapen, MIT licence); everything else here is new.
// Runs in an AudioWorklet (live) and in Node (offline renders, formant measurement).

export const N = 44;            // tract sections, glottis (0) -> lips (N-1)
export const BLADE = 10, TIP = 32, LIP = 39;
export const NOSE_LEN = 28, NOSE_START = N - NOSE_LEN + 1; // velum junction at section 17

const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ---------- tract shape from articulator parameters ----------
export function restDiameters(out, tongueIndex, tongueDiam) {
  for (let i = 0; i < N; i++) {
    let v = i < 7 ? 0.6 : i < 12 ? 1.1 : 1.5;
    if (i >= BLADE && i < LIP) {
      const t = (1.1 * Math.PI * (tongueIndex - i)) / (TIP - BLADE);
      const fixed = 2 + (tongueDiam - 2) / 1.5;
      let curve = (1.5 - fixed) * Math.cos(t);
      if (i === LIP - 1) curve *= 0.8;
      if (i === BLADE || i === LIP - 2) curve *= 0.94;
      v = 1.5 - curve;
    }
    out[i] = v;
  }
  return out;
}

// narrow the tube around `index` down to `diam` (0 = full closure)
export function constrict(d, index, diam) {
  if (!(diam < 3)) return;
  let width = index < 25 ? 10 : index >= TIP ? 5 : 10 - (5 * (index - 25)) / (TIP - 25);
  for (let j = 0; j < N; j++) {
    const rel = Math.abs(j - index) - 0.5;
    let shrink;
    if (rel <= 0) shrink = 0;
    else if (rel > width) continue;
    else shrink = 0.5 * (1 - Math.cos((Math.PI * rel) / width));
    if (diam < d[j]) d[j] = diam + (d[j] - diam) * shrink;
  }
}

export function lips(d, lip) {
  // last four sections taper to the lip aperture
  const w = [0.35, 0.7, 1, 1];
  for (let k = 0; k < 4; k++) {
    const j = N - 4 + k;
    const target = lip + (d[j] - lip) * (1 - w[k]);
    if (target < d[j]) d[j] = target;
  }
}

export function shapeFromParams(d, p) {
  restDiameters(d, p.tongueIdx, p.tongueDiam);
  constrict(d, p.backIdx, p.backDiam);
  constrict(d, p.tipIdx, p.tipDiam);
  lips(d, p.lip);
  for (let i = 0; i < N; i++) if (d[i] < 0) d[i] = 0;
  return d;
}

// ---------- the waveguide ----------
export class Tract {
  constructor() {
    this.R = new Float64Array(N); this.L = new Float64Array(N);
    this.jR = new Float64Array(N + 1); this.jL = new Float64Array(N + 1);
    this.D = new Float64Array(N); this.A = new Float64Array(N);
    this.k0 = new Float64Array(N + 1); this.k1 = new Float64Array(N + 1);
    this.nR = new Float64Array(NOSE_LEN); this.nL = new Float64Array(NOSE_LEN);
    this.njR = new Float64Array(NOSE_LEN + 1); this.njL = new Float64Array(NOSE_LEN + 1);
    this.nD = new Float64Array(NOSE_LEN); this.nA = new Float64Array(NOSE_LEN);
    this.nk = new Float64Array(NOSE_LEN + 1);
    for (let i = 0; i < NOSE_LEN; i++) {
      let d = (2 * i) / NOSE_LEN;
      d = d < 1 ? 0.4 + 1.6 * d : 0.5 + 1.5 * (2 - d);
      this.nD[i] = Math.min(d, 1.9);
      this.nA[i] = this.nD[i] * this.nD[i];
    }
    for (let i = 1; i < NOSE_LEN; i++) this.nk[i] = (this.nA[i - 1] - this.nA[i]) / (this.nA[i - 1] + this.nA[i]);
    this.jl0 = 0; this.jl1 = 0; this.jr0 = 0; this.jr1 = 0; this.jn0 = 0; this.jn1 = 0;
    this.glottalRefl = 0.75; this.lipRefl = -0.85; this.fade = 0.999;
    this.lipOut = 0; this.noseOut = 0;
    restDiameters(this.D, 12.9, 2.43);
    this.update(0.01); this.update(0.01);
  }

  // new diameters for this block; reflections are interpolated across the block
  update(velum) {
    const { D, A, k0, k1 } = this;
    k0.set(k1); this.jl0 = this.jl1; this.jr0 = this.jr1; this.jn0 = this.jn1;
    for (let i = 0; i < N; i++) A[i] = D[i] * D[i];
    for (let i = 1; i < N; i++) {
      const s = A[i - 1] + A[i];
      k1[i] = s === 0 ? 0.999 : (A[i - 1] - A[i]) / s;
    }
    this.nD[0] = velum; this.nA[0] = velum * velum;
    this.nk[1] = (this.nA[0] - this.nA[1]) / (this.nA[0] + this.nA[1]);
    const s = A[NOSE_START] + A[NOSE_START + 1] + this.nA[0];
    this.jl1 = (2 * A[NOSE_START] - s) / s;
    this.jr1 = (2 * A[NOSE_START + 1] - s) / s;
    this.jn1 = (2 * this.nA[0] - s) / s;
  }

  noiseAt(noise, index) {
    const i = Math.floor(index), dl = index - i;
    if (i < 0 || i + 2 >= N) return;
    const a = noise * (1 - dl), b = noise * dl;
    this.R[i + 1] += a / 2; this.L[i + 1] += a / 2;
    this.R[i + 2] += b / 2; this.L[i + 2] += b / 2;
  }

  step(glottal, lambda) {
    const { R, L, jR, jL, k0, k1, fade } = this;
    jR[0] = L[0] * this.glottalRefl + glottal;
    jL[N] = R[N - 1] * this.lipRefl;
    for (let i = 1; i < N; i++) {
      const r = k0[i] * (1 - lambda) + k1[i] * lambda;
      const w = r * (R[i - 1] + L[i]);
      jR[i] = R[i - 1] - w;
      jL[i] = L[i] + w;
    }
    const i = NOSE_START, nL = this.nL;
    let r = this.jl0 * (1 - lambda) + this.jl1 * lambda;
    jL[i] = r * R[i - 1] + (1 + r) * (nL[0] + L[i]);
    r = this.jr0 * (1 - lambda) + this.jr1 * lambda;
    jR[i] = r * L[i] + (1 + r) * (R[i - 1] + nL[0]);
    r = this.jn0 * (1 - lambda) + this.jn1 * lambda;
    this.njR[0] = r * nL[0] + (1 + r) * (L[i] + R[i - 1]);
    for (let j = 0; j < N; j++) { R[j] = jR[j] * fade; L[j] = jL[j + 1] * fade; }
    this.lipOut = R[N - 1];

    const { nR, njR, njL, nk } = this;
    njL[NOSE_LEN] = nR[NOSE_LEN - 1] * this.lipRefl;
    for (let j = 1; j < NOSE_LEN; j++) {
      const w = nk[j] * (nR[j - 1] + nL[j]);
      njR[j] = nR[j - 1] - w;
      njL[j] = nL[j] + w;
    }
    for (let j = 0; j < NOSE_LEN; j++) { nR[j] = njR[j] * fade; nL[j] = njL[j + 1] * fade; }
    this.noseOut = nR[NOSE_LEN - 1];
  }
}

// ---------- the vocal folds (Liljencrants-Fant pulse) ----------
export class Glottis {
  constructor(sr) {
    this.sr = sr; this.t = 0; this.freq = 120; this.period = 1 / 120;
    this.setTenseness(0.6);
  }
  setTenseness(tense) {
    let Rd = clamp(3 * (1 - tense), 0.5, 2.7);
    const Ra = -0.01 + 0.048 * Rd, Rk = 0.224 + 0.118 * Rd;
    const Rg = (Rk / 4) * (0.5 + 1.2 * Rk) / (0.11 * Rd - Ra * (0.5 + 1.2 * Rk));
    const ta = Ra, tp = 1 / (2 * Rg), te = tp + tp * Rk;
    const eps = 1 / ta, shift = Math.exp(-eps * (1 - te)), delta = 1 - shift;
    let rhs = (1 / eps) * (shift - 1) + (1 - te) * shift; rhs /= delta;
    const lower = -(te - tp) / 2 + rhs, upper = -lower;
    const omega = Math.PI / tp, s = Math.sin(omega * te);
    const y = (-Math.PI * s * upper) / (tp * 2), z = Math.log(y);
    const alpha = z / (tp / 2 - te), E0 = -1 / (s * Math.exp(alpha * te));
    Object.assign(this, { alpha, E0, eps, shift, delta, te, omega });
  }
  wave(x) {
    if (x > this.te) return (-Math.exp(-this.eps * (x - this.te)) + this.shift) / this.delta;
    return this.E0 * Math.exp(this.alpha * x) * Math.sin(this.omega * x);
  }
  step(freq, r = 0) {
    this.t += 1 / this.sr;
    if (this.t > this.period) {
      // each cycle slightly different in length (jitter) and strength (shimmer), like real folds
      this.t -= this.period; this.freq = freq * (1 + 0.007 * r); this.period = 1 / this.freq;
      this.amp = 1 + 0.06 * Math.sin(r * 12.9898);
    }
    return this.wave(this.t / this.period) * (this.amp || 1);
  }
  get phase() { return this.t / this.period; }
}

class Biquad {
  constructor() { this.x1 = this.x2 = this.y1 = this.y2 = 0; this.set(1000, 1, 48000); }
  set(fc, q, sr) {
    const w = (2 * Math.PI * clamp(fc, 50, sr * 0.45)) / sr, a = Math.sin(w) / (2 * q), c = Math.cos(w);
    const a0 = 1 + a;
    this.b0 = a / a0; this.b2 = -a / a0; this.a1 = (-2 * c) / a0; this.a2 = (1 - a) / a0;
  }
  run(x) {
    const y = this.b0 * x + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

// ---------- parameter timelines ----------
export const PARAMS = ['tongueIdx', 'tongueDiam', 'tipIdx', 'tipDiam', 'backIdx', 'backDiam', 'lip',
  'velum', 'voice', 'fric', 'fricIdx', 'fricHz', 'asp', 'pitch', 'tense'];
export const DEFAULTS = { tongueIdx: 12.9, tongueDiam: 2.43, tipIdx: 36, tipDiam: 5, backIdx: 22, backDiam: 5,
  lip: 1.5, velum: 0.01, voice: 0, fric: 0, fricIdx: 36, fricHz: 5000, asp: 0, pitch: 120, tense: 0.62 };

// tracks: { name: [t0,v0,t1,v1,...] } sorted by time; linear interpolation
export function sampleTracks(tracks, t, out = {}) {
  for (const name of PARAMS) {
    const a = tracks[name];
    if (!a || a.length === 0) { out[name] = DEFAULTS[name]; continue; }
    if (t <= a[0]) { out[name] = a[1]; continue; }
    const n = a.length;
    if (t >= a[n - 2]) { out[name] = a[n - 1]; continue; }
    let lo = 0, hi = n / 2 - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[2 * m] <= t) lo = m; else hi = m; }
    const t0 = a[2 * lo], t1 = a[2 * hi];
    const f = t1 > t0 ? (t - t0) / (t1 - t0) : 1;
    out[name] = a[2 * lo + 1] + (a[2 * hi + 1] - a[2 * lo + 1]) * f;
  }
  return out;
}

// ---------- the whole voice ----------
export class Voice {
  constructor(sr) {
    this.sr = sr;
    this.tract = new Tract();
    this.glottis = new Glottis(sr);
    this.fricF = new Biquad(); this.fricF2 = new Biquad(); this.aspF = new Biquad(); this.aspF.set(900, 0.7, sr);
    this.lp = 0; this.lpA = 1 - Math.exp(-2 * Math.PI * 3800 / sr);
    this.p = { ...DEFAULTS }; this.prev = { ...DEFAULTS };
    this.tracks = null; this.t = 0; this.live = null;
    this.dc = 0; this.wob = 0; this.wobT = 0; this.seed = 22222;
  }
  rand() { // deterministic noise so offline renders repeat
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed / 2147483647) * 2 - 1;
  }
  play(tracks) { this.tracks = tracks; this.t = 0; this.live = null; }
  hold(params) { this.live = { ...DEFAULTS, ...params }; this.tracks = null; }
  stop() { this.tracks = null; this.live = null; }

  // fill `out` (Float32Array) with samples; returns false when idle
  render(out) {
    const n = out.length, sr = this.sr;
    const prev = this.prev;
    Object.assign(prev, this.p);
    const target = this.tracks ? sampleTracks(this.tracks, this.t + n / sr, {})
      : this.live ? this.live : { ...this.p, voice: 0, fric: 0, asp: 0 };
    // live mode glides; timeline mode is already smooth
    if (this.live) for (const k of PARAMS) target[k] = prev[k] + (target[k] - prev[k]) * 0.15;
    this.p = { ...target };
    const p = this.p;

    shapeFromParams(this.tract.D, p);
    this.tract.update(clamp(p.velum, 0.01, 0.6));
    const q = p.fricHz > 4000 ? 1.4 : 1.8;
    this.fricF.set(p.fricHz, q, sr); this.fricF2.set(p.fricHz * 1.1, q, sr);
    this.glottis.setTenseness(clamp(p.tense, 0.3, 0.85));

    let energy = 0;
    for (let s = 0; s < n; s++) {
      const f = (s + 1) / n;
      const voice = prev.voice + (p.voice - prev.voice) * f;
      const fric = prev.fric + (p.fric - prev.fric) * f;
      const asp = prev.asp + (p.asp - prev.asp) * f;
      const fricIdx = prev.fricIdx + (p.fricIdx - prev.fricIdx) * f;
      let pitch = prev.pitch + (p.pitch - prev.pitch) * f;
      // vibrato + slow wobble so it is not a perfectly steady machine
      this.wobT += 1 / sr;
      if (this.wobT > 0.05) { this.wobT = 0; this.wobTarget = this.rand() * 0.012; }
      this.wob += ((this.wobTarget || 0) - this.wob) * 0.0008;
      pitch *= 1 + this.wob + 0.004 * Math.sin(2 * Math.PI * 5.5 * this.t);

      const g = this.glottis.step(pitch, this.rand());
      const ph = this.glottis.phase;
      const white = this.rand(), white2 = this.rand();
      const breath = this.aspF.run(white) * ((0.03 + 0.25 * Math.max(0, 0.62 - p.tense)) * voice * (ph < 0.5 ? 1 : 0.4) + 0.5 * asp);
      this.lp += (g - this.lp) * this.lpA; // soften the buzz
      const glottal = this.lp * voice * 1.1 + breath;
      const turb = this.fricF2.run(this.fricF.run(white2)) * 2.2 * fric * (voice > 0.2 ? 0.55 + 0.45 * (ph < 0.6 ? 1 : 0.3) : 1);

      let o = 0;
      this.tract.noiseAt(turb * 0.66, fricIdx);
      this.tract.step(glottal, (s + 0.5) / n);
      o += this.tract.lipOut + this.tract.noseOut;
      this.tract.noiseAt(turb * 0.66, fricIdx);
      this.tract.step(glottal, (s + 1) / n);
      o += this.tract.lipOut + this.tract.noseOut;

      o *= 0.125;
      this.dc += (o - this.dc) * 0.0015; // gentle high-pass
      out[s] = o - this.dc;
      energy += Math.abs(out[s]);
      this.t += 1 / sr;
    }
    return !!(this.tracks || this.live) || energy > 1e-4;
  }
}

// impulse response of a static tract shape -> formant peaks (Hz). sr is the audio rate.
export function measureFormants(params, sr = 48000, nfft = 8192, maxHz = 5000, df = 10) {
  const tract = new Tract();
  shapeFromParams(tract.D, { ...DEFAULTS, ...params });
  tract.update(clamp(params.velum ?? 0.01, 0.01, 0.6)); tract.update(clamp(params.velum ?? 0.01, 0.01, 0.6));
  const fs = sr * 2, x = new Float64Array(nfft);
  for (let i = 0; i < nfft; i++) { tract.step(i === 0 ? 1 : 0, 1); x[i] = tract.lipOut + tract.noseOut; }
  // magnitude spectrum via a plain DFT on the band we care about (0-5 kHz)
  const bins = Math.floor(maxHz / df), mag = new Float64Array(bins);
  for (let b = 0; b < bins; b++) {
    const w = (2 * Math.PI * b * df) / fs;
    let re = 0, im = 0, c = 1, s = 0;
    const cw = Math.cos(w), sw = Math.sin(w);
    for (let i = 0; i < nfft; i++) {
      re += x[i] * c; im -= x[i] * s;
      const c2 = c * cw - s * sw; s = s * cw + c * sw; c = c2;
    }
    mag[b] = 20 * Math.log10(Math.hypot(re, im) + 1e-12);
  }
  const peaks = [];
  for (let b = 2; b < bins - 2; b++) {
    if (mag[b] > mag[b - 1] && mag[b] >= mag[b + 1] && mag[b] > mag[b - 2] && mag[b] >= mag[b + 2] && b * df > 150) peaks.push(b * df);
  }
  return { peaks, mag, df };
}

// ---------- AudioWorklet glue ----------
if (typeof registerProcessor === 'function') {
  class VoiceProcessor extends AudioWorkletProcessor {
    constructor() {
      super();
      this.voice = new Voice(sampleRate);
      this.port.onmessage = (e) => {
        const m = e.data;
        if (m.type === 'play') this.voice.play(m.tracks);
        else if (m.type === 'hold') this.voice.hold(m.params);
        else if (m.type === 'stop') this.voice.stop();
      };
      this.lastPost = 0;
    }
    process(_in, outputs) {
      const out = outputs[0][0];
      this.voice.render(out);
      for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
      if (this.voice.tracks && this.voice.t > (this.voice.tracks.dur || 0) + 0.3) {
        this.voice.tracks = null; this.port.postMessage({ type: 'done' });
      }
      // tell the page where the timeline is, so drawings stay locked to the sound
      if (currentTime - this.lastPost > 0.016) {
        this.lastPost = currentTime;
        this.port.postMessage({ type: 'state', t: this.voice.t, p: this.voice.p, playing: !!this.voice.tracks });
      }
      return true;
    }
  }
  registerProcessor('voice-processor', VoiceProcessor);
}
