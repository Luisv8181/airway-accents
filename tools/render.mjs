// Render every phrase in every accent to WAV (for checking, and for the README).
import { Voice } from '../src/engine.js';
import { compile } from '../src/speech.js';
import { PHRASES, ACCENTS } from '../src/accents.js';
import { writeFileSync, mkdirSync } from 'fs';
const sr = 48000;
export function renderPhrase(ipa, acc) {
  const a = ACCENTS[acc];
  const { tracks, segs, dur } = compile(ipa, { lang: a.lang, pitch0: a.pitch[0], pitch1: a.pitch[1], tune: a.tune, finalLen: a.finalLen });
  const v = new Voice(sr); v.play(tracks);
  const n = Math.ceil((dur + 0.2) * sr / 128) * 128, out = new Float32Array(n), blk = new Float32Array(128);
  for (let i = 0; i < n; i += 128) { v.render(blk); out.set(blk, i); }
  return { out, segs };
}
function wav(path, x) {
  let peak = 0; for (const s of x) peak = Math.max(peak, Math.abs(s));
  const g = 0.8 / (peak || 1), b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40);
  x.forEach((s, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s * g)) * 32767), 44 + i * 2));
  writeFileSync(path, b); return peak;
}
if (process.argv[1].endsWith('render.mjs')) {
  mkdirSync('out', { recursive: true });
  for (const ph of PHRASES) for (const [acc, ipa] of Object.entries(ph.say)) {
    const { out } = renderPhrase(ipa, acc);
    const nan = out.some(Number.isNaN);
    const peak = wav(`out/${ph.id}-${acc}.wav`, out);
    console.log(ph.id, acc, (out.length / sr).toFixed(2) + 's', 'peak', peak.toFixed(3), nan ? 'NaN!' : '');
  }
}
