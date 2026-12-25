// Automated tests for the DSP engine (dsp.js). No libraries needed.
// Run: node tools/test.js
// Each test checks the engine against an exact property or a textbook formula.
const test = require('node:test');
const assert = require('node:assert');
const D = require('../dsp.js');

const { N, DF } = D;
const base = { msg: 'tone', fm: 1000, fc: 20000, W: 4000, noise: true };
const one = (p) => D.simulate({ ...base, ...p });
const avg = (p, runs = 8) => {
  let s = 0;
  for (let seed = 1; seed <= runs; seed++) s += one({ ...p, seed }).snrOutDb;
  return s / runs;
};
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: got ${a.toFixed(4)}, expected ${b.toFixed(4)} ± ${tol}`);

/* ---------- 1. Transform and maths building blocks ---------- */

test('T1 FFT followed by inverse FFT gives back the input', () => {
  const x = Float64Array.from({ length: N }, (_, i) => Math.sin(i * 0.37) + 0.3 * Math.cos(i * 1.91));
  const re = Float64Array.from(x), im = new Float64Array(N);
  D.fft(re, im, false); D.fft(re, im, true);
  let err = 0; for (let i = 0; i < N; i++) err = Math.max(err, Math.abs(re[i] - x[i]), Math.abs(im[i]));
  assert.ok(err < 1e-12, `max error ${err}`);
});

test('T2 Parseval: energy in time equals energy in frequency / N', () => {
  const x = Float64Array.from({ length: N }, (_, i) => Math.cos(i * 0.05) * Math.exp(-i / 4000));
  const re = Float64Array.from(x), im = new Float64Array(N);
  D.fft(re, im, false);
  let et = 0, ef = 0;
  for (let i = 0; i < N; i++) { et += x[i] * x[i]; ef += re[i] * re[i] + im[i] * im[i]; }
  near(ef / N / et, 1, 1e-12, 'energy ratio');
});

test('T3 A cosine on bin k shows only at bins k and N − k', () => {
  const k = 40;
  const re = Float64Array.from({ length: N }, (_, n) => Math.cos((2 * Math.PI * k * n) / N)), im = new Float64Array(N);
  D.fft(re, im, false);
  for (let i = 0; i < N; i++) {
    const mag = Math.hypot(re[i], im[i]);
    if (i === k || i === N - k) near(mag, N / 2, 1e-6, `bin ${i}`);
    else assert.ok(mag < 1e-6, `leak at bin ${i}: ${mag}`);
  }
});

test('T4 Bessel function values', () => {
  near(D.besselJ(0, 2.404825557695773), 0, 1e-12, 'first zero of J0');
  near(D.besselJ(1, 1), 0.44005058574493355, 1e-12, 'J1(1)');
  near(D.besselJ(2, 5), 0.04656511627775222, 1e-12, 'J2(5)');
});

/* ---------- 2. Spectra of the modulated signals ---------- */

test('T5 AM spectrum: carrier line 1, sidebands μ/2', () => {
  const r = one({ scheme: 'am', mu: 0.5, noise: false });
  r.lines.forEach((l) => near(l.measured, l.a, 1e-6, l.label));
});

test('T6 FM spectrum lines equal Bessel values J_n(β), β = 2', () => {
  const r = one({ scheme: 'fm', beta: 2, noise: false });
  r.lines.forEach((l) => near(l.measured, l.a, 1e-3, l.label));
});

test('T7 SSB keeps one sideband only', () => {
  const u = one({ scheme: 'usb', noise: false }).lines, l = one({ scheme: 'lsb', noise: false }).lines;
  near(u[0].measured, 0, 1e-6, 'USB lower line'); near(u[1].measured, 1, 1e-6, 'USB upper line');
  near(l[0].measured, 1, 1e-6, 'LSB lower line'); near(l[1].measured, 0, 1e-6, 'LSB upper line');
});

test("T8 FM 99% bandwidth matches Carson's rule 2(β + 1)f_m within 1 bin", () => {
  [1, 2, 5].forEach((beta) => near(one({ scheme: 'fm', beta, noise: false }).bandOccupied, 2 * (beta + 1) * 1000, DF, `β = ${beta}`));
});

/* ---------- 3. Receivers with no noise ---------- */

test('T9 Every receiver recovers the message when there is no noise', () => {
  [['am', { mu: 0.8 }], ['dsbsc', {}], ['usb', {}], ['lsb', {}], ['vsb', {}], ['fm', { beta: 3 }], ['pm', { beta: 2 }]]
    .forEach(([scheme, x]) => {
      const q = one({ scheme, ...x, noise: false }).distortionDb;
      assert.ok(q > 40, `${scheme}: output quality ${q.toFixed(1)} dB`);
    });
});

test('T10 AM over-modulation (μ = 1.25) distorts the envelope detector output', () => {
  const q = one({ scheme: 'am', mu: 1.25, noise: false }).distortionDb;
  assert.ok(q < 20, `quality ${q.toFixed(1)} dB should be below 20 dB`);
});

/* ---------- 4. Noise performance against theory (γ = 30 dB, 8 runs) ---------- */

test('T11 AM output SNR = η·γ within 1 dB', () => {
  [0.5, 1].forEach((mu) => near(avg({ scheme: 'am', mu, snr: 30 }), one({ scheme: 'am', mu, snr: 30 }).snrTheoryDb, 1, `μ = ${mu}`));
});

test('T12 FM output SNR = 3D²P_m·γ and PM output SNR = k_p²P_m·γ, within 1 dB', () => {
  [2, 5].forEach((beta) => near(avg({ scheme: 'fm', beta, snr: 30 }), one({ scheme: 'fm', beta, snr: 30 }).snrTheoryDb, 1, `FM β = ${beta}`));
  near(avg({ scheme: 'pm', beta: 2, snr: 30 }), one({ scheme: 'pm', beta: 2, snr: 30 }).snrTheoryDb, 1, 'PM k_p = 2');
});

test('T13 Pre-emphasis gain matches theory within 0.5 dB', () => {
  const p = { scheme: 'fm', beta: 5, snr: 30 };
  const gainMeasured = avg({ ...p, preemph: true }) - avg(p);
  const gainTheory = one({ ...p, preemph: true }).snrTheoryDb - one(p).snrTheoryDb;
  near(gainMeasured, gainTheory, 0.5, 'pre-emphasis gain (dB)');
});

test('T14 Carrier phase error: DSB-SC = γcos²φ, SSB = cos²φ/(sin²φ + 1/γ), within 0.5 dB', () => {
  near(avg({ scheme: 'dsbsc', phaseErr: 60, snr: 30 }), one({ scheme: 'dsbsc', phaseErr: 60, snr: 30 }).snrTheoryDb, 0.5, 'DSB-SC φ = 60°');
  near(avg({ scheme: 'usb', phaseErr: 30, snr: 30 }), one({ scheme: 'usb', phaseErr: 30, snr: 30 }).snrTheoryDb, 0.5, 'SSB φ = 30°');
});

test('T15 FM threshold: at γ = 5 dB, β = 5 falls at least 5 dB below theory', () => {
  const p = { scheme: 'fm', beta: 5, snr: 5 };
  assert.ok(avg(p) < one(p).snrTheoryDb - 5, 'no threshold effect seen');
});

test('T16 SSB with the local carrier 50 Hz high: USB output 950 Hz, LSB output 1050 Hz', () => {
  // USB line at fc + 1000 mixed with fc + 50 gives 950 Hz; LSB line at fc − 1000 gives 1050 Hz.
  [['usb', 950], ['lsb', 1050]].forEach(([scheme, want]) => {
    const y = one({ scheme, freqErr: 50, noise: false }).output;
    const re = Float64Array.from(y), im = new Float64Array(N);
    D.fft(re, im, false);
    let kBest = 0, best = 0;
    for (let k = 1; k < N / 2; k++) { const m = Math.hypot(re[k], im[k]); if (m > best) { best = m; kBest = k; } }
    near(kBest * DF, want, 0, `${scheme} output tone (Hz)`);
  });
});

test('T17 Same settings and seed give exactly the same result', () => {
  const a = one({ scheme: 'fm', beta: 2, snr: 12, seed: 7 }), b = one({ scheme: 'fm', beta: 2, snr: 12, seed: 7 });
  assert.strictEqual(a.snrOutDb, b.snrOutDb);
});
