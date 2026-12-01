// draw.js — mid-sagittal view of the simulated airway, drawn from the same numbers the sound uses.
import { N, NOSE_START, NOSE_LEN, shapeFromParams, DEFAULTS } from './engine.js';

const PH = 14, ARC = 10; // sections in the pharynx, sections in the bend
const D = new Float64Array(N);
const parts = Array.from({ length: 70 }, (_, i) => ({ u: Math.random() * N, o: Math.random(), k: i }));
let foldPhase = 0;

function geom(w, h) {
  const s = Math.min((w * 0.74) / 27.5, (h * 0.78) / 22);
  const k = s * 1.9;
  const R = (ARC * s * 2) / Math.PI;
  const width = R + (N - PH - ARC) * s, height = PH * s + R;
  const cx = (w - width) / 2 - s * 0.5, gy = (h + height) / 2 + s * 0.2;
  return { s, k, R, cx, gy };
}

// point on the fixed outer wall (back of throat, then palate) at position u (in sections)
function wall(g, u) {
  const { s, R, cx, gy } = g;
  const a = u * s;
  if (a <= PH * s) return { x: cx, y: gy - a, nx: -1, ny: 0 };
  if (a <= PH * s + (ARC * s)) {
    const phi = (a - PH * s) / R;
    const dx = Math.sin(phi), dy = -Math.cos(phi);
    return { x: cx + R * (1 - Math.cos(phi)), y: gy - PH * s - R * Math.sin(phi), nx: dy, ny: -dx };
  }
  return { x: cx + R + (a - PH * s - ARC * s), y: gy - PH * s - R, nx: 0, ny: -1 };
}

export function drawTract(ctx, w, h, p = DEFAULTS, opt = {}) {
  const color = opt.color || '#5fe3ff', t = opt.time || 0;
  shapeFromParams(D, p);
  const g = geom(w, h), { k, s } = g;
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  const outer = [], inner = [];
  for (let i = 0; i <= N; i++) {
    const q = wall(g, i);
    const d = D[Math.min(i, N - 1)];
    outer.push([q.x, q.y]);
    inner.push([q.x - q.nx * d * k, q.y - q.ny * d * k]);
  }

  // head silhouette, for orientation
  if (opt.head !== false) {
    const top = wall(g, N);
    const back = wall(g, 0);
    ctx.save(); ctx.strokeStyle = 'rgba(160,190,210,0.18)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    const yPal = top.y, xLip = top.x;
    ctx.moveTo(back.x - s * 3, back.y + s * 6);                 // back of neck
    ctx.bezierCurveTo(back.x - s * 4, yPal, back.x - s * 6, yPal - s * 12, back.x + s * 6, yPal - s * 15); // skull
    ctx.bezierCurveTo(xLip - s * 4, yPal - s * 16, xLip, yPal - s * 12, xLip - s * 0.5, yPal - s * 7.5); // forehead
    ctx.lineTo(xLip + s * 2.4, yPal - s * 2.4);                // nose
    ctx.lineTo(xLip + s * 0.2, yPal - s * 1.4);
    ctx.quadraticCurveTo(xLip + s * 0.9, yPal - s * 0.6, xLip + s * 0.6, yPal); // upper lip
    ctx.quadraticCurveTo(xLip + s * 0.9, yPal + s * 2.2, xLip, yPal + s * 3);  // lower lip
    ctx.quadraticCurveTo(xLip + s * 0.6, yPal + s * 6, xLip - s * 3, yPal + s * 6.5); // chin
    ctx.quadraticCurveTo(back.x + s * 4, yPal + s * 7, back.x + s * 3.5, back.y + s * 6); // throat
    ctx.stroke(); ctx.restore();
  }

  // nasal passage
  const vel = Math.max(0, Math.min(1, (p.velum - 0.01) / 0.4));
  ctx.save();
  const nose = [];
  for (let j = 0; j < NOSE_LEN; j++) {
    const i = NOSE_START + j * ((N - NOSE_START) / NOSE_LEN);
    const q = wall(g, i);
    let nd = (2 * j) / NOSE_LEN; nd = nd < 1 ? 0.4 + 1.6 * nd : 0.5 + 1.5 * (2 - nd); nd = Math.min(nd, 1.9) * 0.55;
    const gap = 0.55 * k + (j < 4 ? (1 - vel) * 0 : 0);
    nose.push([q.x + q.nx * gap, q.y + q.ny * gap, q.x + q.nx * (gap + nd * k), q.y + q.ny * (gap + nd * k)]);
  }
  ctx.fillStyle = `rgba(182,156,255,${0.06 + vel * 0.22})`;
  ctx.beginPath(); nose.forEach((n, i) => (i ? ctx.lineTo(n[0], n[1]) : ctx.moveTo(n[0], n[1])));
  for (let i = nose.length - 1; i >= 0; i--) ctx.lineTo(nose[i][2], nose[i][3]);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(182,156,255,${0.35 + vel * 0.5})`; ctx.lineWidth = 1;
  ctx.beginPath(); nose.forEach((n, i) => (i ? ctx.lineTo(n[2], n[3]) : ctx.moveTo(n[2], n[3]))); ctx.stroke();
  ctx.restore();

  // velum (soft palate) flap: lowers when the nose opens
  {
    const q = wall(g, NOSE_START - 0.5);
    const ang = Math.atan2(q.ny, q.nx);
    const len = 1.6 * k;
    const tilt = vel * 0.9;
    ctx.strokeStyle = vel > 0.1 ? '#b69cff' : 'rgba(200,215,225,0.6)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(q.x + q.nx * 0.5 * k, q.y + q.ny * 0.5 * k);
    ctx.lineTo(q.x + q.nx * 0.5 * k + Math.cos(ang + Math.PI * 0.5 + tilt) * len, q.y + q.ny * 0.5 * k + Math.sin(ang + Math.PI * 0.5 + tilt) * len);
    ctx.stroke();
  }

  // hard structures: palate & back of throat (fixed)
  ctx.fillStyle = 'rgba(200,215,225,0.07)';
  ctx.beginPath(); outer.forEach((o, i) => (i ? ctx.lineTo(o[0], o[1]) : ctx.moveTo(o[0], o[1])));
  for (let i = N; i >= 0; i--) { const q = wall(g, i); ctx.lineTo(q.x + q.nx * 0.5 * k, q.y + q.ny * 0.5 * k); }
  ctx.closePath(); ctx.fill();

  // the tongue body (soft, moving)
  const t0 = 7, t1 = 40;
  const grad = ctx.createLinearGradient(0, g.gy - s * 18, 0, g.gy);
  grad.addColorStop(0, hexA(color, 0.28)); grad.addColorStop(1, hexA(color, 0.04));
  ctx.fillStyle = grad;
  ctx.beginPath();
  for (let i = t0; i <= t1; i++) i === t0 ? ctx.moveTo(...inner[i]) : ctx.lineTo(...inner[i]);
  for (let i = t1; i >= t0; i--) { const q = wall(g, i); const d = D[Math.min(i, N - 1)] + 2.6; ctx.lineTo(q.x - q.nx * d * k, q.y - q.ny * d * k); }
  ctx.closePath(); ctx.fill();

  // airway walls
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(220,232,240,0.75)';
  ctx.beginPath(); outer.forEach((o, i) => (i ? ctx.lineTo(...o) : ctx.moveTo(...o))); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.shadowColor = color; ctx.shadowBlur = 8;
  ctx.beginPath(); inner.forEach((o, i) => (i ? ctx.lineTo(...o) : ctx.moveTo(...o))); ctx.stroke();
  ctx.shadowBlur = 0;

  // closures and constrictions glow
  for (let i = 8; i < N; i++) if (D[i] < 0.32) {
    const a = 1 - D[i] / 0.32;
    ctx.fillStyle = hexA(p.fric > 0.2 ? '#ffffff' : color, 0.25 + a * 0.6);
    const m = [(outer[i][0] + inner[i][0]) / 2, (outer[i][1] + inner[i][1]) / 2];
    ctx.beginPath(); ctx.arc(m[0], m[1], 2 + a * 3, 0, 7); ctx.fill();
  }

  // vocal folds
  foldPhase += (p.voice > 0.05 ? 0.9 : 0.05);
  const gq = wall(g, 0.6);
  const open = 0.15 + (p.voice > 0.05 ? 0.25 * (0.5 + 0.5 * Math.sin(foldPhase)) * p.voice : 0.3 + p.asp * 0.3);
  const gw = D[0] * k;
  ctx.strokeStyle = p.voice > 0.05 ? '#ffb547' : 'rgba(255,181,71,0.5)'; ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(gq.x, gq.y); ctx.lineTo(gq.x - gw * (0.5 - open / 2), gq.y + 2);
  ctx.moveTo(gq.x - gw, gq.y); ctx.lineTo(gq.x - gw * (0.5 + open / 2), gq.y + 2);
  ctx.stroke();

  // moving air
  const flow = 0.15 + p.voice * 0.6 + p.fric * 0.8 + p.asp * 0.8;
  for (const q of parts) {
    q.u += flow * (0.12 + q.o * 0.12) / Math.max(0.35, D[Math.min(N - 1, Math.floor(q.u))]);
    if (q.u >= N) q.u = Math.random() * 2;
    const i = Math.floor(q.u), d = D[i];
    if (d < 0.05) { q.u -= 0.1; continue; }
    const wq = wall(g, q.u);
    const off = (0.15 + q.o * 0.7) * d * k;
    const x = wq.x - wq.nx * off, y = wq.y - wq.ny * off;
    const noisy = p.fric > 0.2 && Math.abs(q.u - p.fricIdx) < 4;
    ctx.fillStyle = noisy ? 'rgba(255,255,255,0.9)' : hexA(color, 0.2 + 0.5 * Math.min(1, flow));
    ctx.fillRect(x + (noisy ? (Math.random() - 0.5) * 4 : 0), y + (noisy ? (Math.random() - 0.5) * 4 : 0), 1.6, 1.6);
  }

  if (opt.labels !== false) {
    ctx.font = `${Math.max(9, s * 0.62)}px ui-monospace, Menlo, monospace`;
    ctx.fillStyle = 'rgba(180,200,215,0.6)';
    const lab = (u, txt, dx, dy, side = 1) => {
      const q = wall(g, u); const x = q.x + q.nx * k * 1.2 * side + dx, y = q.y + q.ny * k * 1.2 * side + dy;
      ctx.fillText(txt, x, y);
    };
    lab(1, 'VOCAL FOLDS', s * 1.2, s * 1.8, -1);
    lab(9, 'THROAT', s * 0.6, 0, -2.2);
    lab(NOSE_START + 6, 'NOSE', 0, -s * 1.8);
    lab(30, 'TONGUE', -s * 1.5, k * 2.6, -1);
    lab(N - 1, 'LIPS', s * 0.8, s * 4.4, -1);
  }
}

function hexA(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
export { hexA };
