// Draws the result charts for the final report as SVG files, straight from the engine.
// Run: node tools/figures.js   (writes report/fig-*.svg and sample-data/*.csv)
// Lines are theory, dots are measured (average of 8 noise runs).
const fs = require('fs');
const path = require('path');
const D = require('../dsp.js');

const OUT = path.join(__dirname, '..', 'report');
const base = { msg: 'tone', fm: 1000, fc: 20000, W: 4000, noise: true };
const C = { s1: '#257de0', s2: '#f47230', s3: '#00a888', ink: '#191919', muted: '#666666', grid: '#e4e4e4' };

function chart({ file, w = 640, h = 340, x0, x1, y0, y1, xTicks, yTicks, xlabel, ylabel, series, notes = [], keyTop = false }) {
  const m = { l: 56, r: 150, t: 14, b: 44 };
  const pw = w - m.l - m.r, ph = h - m.t - m.b;
  const X = (x) => m.l + ((x - x0) / (x1 - x0)) * pw;
  const Y = (y) => m.t + (1 - (Math.max(y0, Math.min(y1, y)) - y0) / (y1 - y0)) * ph;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Helvetica, Arial, sans-serif" font-size="12">`;
  s += `<rect width="${w}" height="${h}" fill="#ffffff"/>`;
  yTicks.forEach((t) => { s += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(t)}" y2="${Y(t)}" stroke="${C.grid}"/><text x="${m.l - 8}" y="${Y(t) + 4}" text-anchor="end" fill="${C.muted}">${t}</text>`; });
  xTicks.forEach((t) => { s += `<text x="${X(t)}" y="${m.t + ph + 18}" text-anchor="middle" fill="${C.muted}">${t}</text>`; });
  s += `<line x1="${m.l}" x2="${m.l + pw}" y1="${m.t + ph}" y2="${m.t + ph}" stroke="${C.muted}"/>`;
  s += `<text x="${m.l + pw / 2}" y="${h - 6}" text-anchor="middle" fill="${C.ink}">${xlabel}</text>`;
  s += `<text transform="translate(14 ${m.t + ph / 2}) rotate(-90)" text-anchor="middle" fill="${C.ink}">${ylabel}</text>`;
  series.forEach((se) => {
    if (se.theory) {
      const pts = se.theory.filter((p) => p.y != null).map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
      s += `<polyline points="${pts}" fill="none" stroke="${se.color}" stroke-width="2"/>`;
    }
    (se.measured || []).forEach((p) => { s += `<circle cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="4" fill="${se.color}" stroke="#ffffff" stroke-width="2"/>`; });
    if (se.label) {
      const last = se.theory ? se.theory[se.theory.length - 1] : se.measured[se.measured.length - 1];
      const ly = se.labelY != null ? se.labelY : Y(last.y) + 4;
      s += `<text x="${m.l + pw + 8}" y="${ly}" fill="${C.ink}">${se.label}</text>`;
    }
  });
  notes.forEach((n) => { s += `<text x="${X(n.x)}" y="${Y(n.y)}" fill="${C.muted}" font-size="11" text-anchor="${n.anchor || 'start'}">${n.text}</text>`; });
  // key for marks
  const ky = keyTop ? m.t + 10 : m.t + ph - 36;
  s += `<line x1="${m.l + pw + 8}" x2="${m.l + pw + 30}" y1="${ky}" y2="${ky}" stroke="${C.muted}" stroke-width="2"/><text x="${m.l + pw + 36}" y="${ky + 4}" fill="${C.muted}">theory</text>`;
  s += `<circle cx="${m.l + pw + 19}" cy="${ky + 20}" r="4" fill="${C.muted}"/><text x="${m.l + pw + 36}" y="${ky + 24}" fill="${C.muted}">measured</text>`;
  s += '</svg>';
  fs.writeFileSync(path.join(OUT, file), s);
  console.log('wrote', file);
}

const avgSweep = (p) => D.sweep({ ...base, ...p }, 0, 40, 2.5, 8);

// Figure A: output SNR vs channel SNR for AM, DSB-SC and FM
const am = avgSweep({ scheme: 'am', mu: 1 });
const dsb = avgSweep({ scheme: 'dsbsc' });
const fm = avgSweep({ scheme: 'fm', beta: 5 });
const T = (pts) => pts.map((q) => ({ x: q.in, y: q.theory }));
const M = (pts) => pts.map((q) => ({ x: q.in, y: q.out }));
chart({ file: 'fig-snr-curves.svg', x0: 0, x1: 40, y0: -10, y1: 50, xTicks: [0, 10, 20, 30, 40], yTicks: [-10, 0, 10, 20, 30, 40, 50],
  xlabel: 'channel SNR γ (dB)', ylabel: 'output SNR (dB)',
  series: [
    { color: C.s3, theory: T(fm), measured: M(fm), label: 'FM, β = 5' },
    { color: C.s2, theory: T(dsb), measured: M(dsb), label: 'DSB-SC / SSB' },
    { color: C.s1, theory: T(am), measured: M(am), label: 'AM, μ = 1' },
  ],
  notes: [{ x: 3, y: -4, text: 'FM threshold: dots fall below the line' }, { x: 39.5, y: -8.5, text: 'values below −10 dB drawn on the axis', anchor: 'end' }] });

// Figure B: output SNR vs receiver carrier phase error at γ = 30 dB
const phis = [0, 10, 20, 30, 40, 50, 60, 70, 80];
const avgOne = (p) => { let s = 0; for (let k = 1; k <= 8; k++) s += D.simulate({ ...base, ...p, seed: k }).snrOutDb; return s / 8; };
const th = (scheme) => Array.from({ length: 81 }, (_, i) => ({ x: i, y: D.simulate({ ...base, scheme, phaseErr: i, noise: false, snr: 30 }).snrTheoryDb }));
chart({ file: 'fig-phase-error.svg', x0: 0, x1: 80, y0: -20, y1: 35, xTicks: [0, 20, 40, 60, 80], yTicks: [-20, -10, 0, 10, 20, 30],
  xlabel: 'receiver carrier phase error φ (degrees)', ylabel: 'output SNR (dB), γ = 30 dB',
  series: [
    { color: C.s1, theory: th('dsbsc'), measured: phis.map((x) => ({ x, y: avgOne({ scheme: 'dsbsc', phaseErr: x, snr: 30 }) })), label: 'DSB-SC: γ cos²φ' },
    { color: C.s2, theory: th('usb'), measured: phis.map((x) => ({ x, y: avgOne({ scheme: 'usb', phaseErr: x, snr: 30 }) })), label: 'SSB: cos²φ/(sin²φ+1/γ)' },
  ], keyTop: true });

// Figure C: FM with and without pre-emphasis (β = 5)
const off = avgSweep({ scheme: 'fm', beta: 5 });
const on = avgSweep({ scheme: 'fm', beta: 5, preemph: true });
chart({ file: 'fig-preemphasis.svg', x0: 0, x1: 40, y0: -10, y1: 50, xTicks: [0, 10, 20, 30, 40], yTicks: [-10, 0, 10, 20, 30, 40, 50],
  xlabel: 'channel SNR γ (dB)', ylabel: 'output SNR (dB)',
  series: [
    { color: C.s3, theory: T(on), measured: M(on), label: 'with pre-emphasis', labelY: 31 },
    { color: C.s1, theory: T(off), measured: M(off), label: 'without', labelY: 50 },
  ] });

// Sample data: the averaged SNR curves behind the charts, as CSV.
const DATA = path.join(__dirname, '..', 'sample-data');
fs.mkdirSync(DATA, { recursive: true });
const csv = (name, pts) => {
  fs.writeFileSync(path.join(DATA, name), 'channel_snr_db,output_snr_measured_db,output_snr_theory_db\n' +
    pts.map((q) => [q.in, q.out.toFixed(3), q.theory == null ? '' : q.theory.toFixed(3)].join(',')).join('\n') + '\n');
  console.log('wrote sample-data/' + name);
};
csv('snr-am-mu1.csv', am); csv('snr-dsbsc.csv', dsb); csv('snr-fm-beta5.csv', fm); csv('snr-fm-beta5-preemph.csv', on);
fs.copyFileSync(path.join(__dirname, 'results.json'), path.join(DATA, 'results.json'));
