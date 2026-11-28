/*
 * dsp.js — signal-processing engine for the AM/FM modulation lab (SP22).
 *
 * Everything here is plain JavaScript with no libraries, so the same file
 * runs in the browser (window.DSP) and in Node (require('./dsp.js')).
 *
 * Simulation set-up
 *   Sample rate  FS = 409 600 Hz, block length N = 16 384 samples (40 ms).
 *   One FFT bin is FS/N = 25 Hz. All tones and the carrier are snapped to a
 *   multiple of 25 Hz, so every signal repeats exactly inside the block.
 *   That lets us do all filtering in the frequency domain with "ideal"
 *   (brick-wall, zero-delay) filters and get clean spectra with no leakage.
 */
(function (root) {
  'use strict';

  const FS = 409600;
  const N = 16384;
  const DF = FS / N; // 25 Hz per bin
  const TWO_PI = 2 * Math.PI;

  /* ------------------------------------------------------------------ */
  /* FFT (radix-2, in place)                                             */
  /* ------------------------------------------------------------------ */
  const twiddleCache = {};
  function twiddles(n) {
    if (!twiddleCache[n]) {
      const c = new Float64Array(n / 2), s = new Float64Array(n / 2);
      for (let k = 0; k < n / 2; k++) {
        c[k] = Math.cos((TWO_PI * k) / n);
        s[k] = Math.sin((TWO_PI * k) / n);
      }
      twiddleCache[n] = { c, s };
    }
    return twiddleCache[n];
  }

  function fft(re, im, inverse) {
    const n = re.length;
    // bit-reversal permutation
    for (let i = 1, j = 0; i < n; i++) {
      let bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let t = re[i]; re[i] = re[j]; re[j] = t;
        t = im[i]; im[i] = im[j]; im[j] = t;
      }
    }
    const { c, s } = twiddles(n);
    const sign = inverse ? 1 : -1;
    for (let len = 2; len <= n; len <<= 1) {
      const half = len >> 1, step = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < half; k++) {
          const wr = c[k * step], wi = sign * s[k * step];
          const a = i + k, b = a + half;
          const tr = re[b] * wr - im[b] * wi;
          const ti = re[b] * wi + im[b] * wr;
          re[b] = re[a] - tr; im[b] = im[a] - ti;
          re[a] += tr; im[a] += ti;
        }
      }
    }
    if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  /** Frequency in Hz of FFT bin k (negative for the upper half). */
  function binFreq(k) { return (k <= N / 2 ? k : k - N) * DF; }

  function spectrumOf(x) {
    const re = Float64Array.from(x), im = new Float64Array(N);
    fft(re, im, false);
    return { re, im };
  }

  /** Zero-phase filter: multiply every bin by H(|f|). Real in, real out. */
  function filterReal(x, H) {
    const { re, im } = spectrumOf(x);
    for (let k = 0; k < N; k++) {
      const g = H(Math.abs(binFreq(k)));
      re[k] *= g; im[k] *= g;
    }
    fft(re, im, true);
    return re;
  }

  const lowpass = (x, fc) => filterReal(x, (f) => (f <= fc + 1e-6 ? 1 : 0));
  const bandpass = (x, lo, hi) =>
    filterReal(x, (f) => (f >= lo - 1e-6 && f <= hi + 1e-6 ? 1 : 0));

  /** Hilbert transform: shifts every positive frequency by -90 degrees. */
  function hilbert(x) {
    const { re, im } = spectrumOf(x);
    for (let k = 0; k < N; k++) {
      const f = binFreq(k);
      const a = re[k], b = im[k];
      if (f > 0) { re[k] = b; im[k] = -a; }        // multiply by -j
      else if (f < 0) { re[k] = -b; im[k] = a; }   // multiply by +j
      else { re[k] = 0; im[k] = 0; }
    }
    re[N / 2] = 0; im[N / 2] = 0;
    fft(re, im, true);
    return re;
  }

  /** Analytic signal x + j*hilbert(x): keep only positive frequencies. */
  function analytic(x) {
    const { re, im } = spectrumOf(x);
    for (let k = 1; k < N / 2; k++) { re[k] *= 2; im[k] *= 2; }
    for (let k = N / 2 + 1; k < N; k++) { re[k] = 0; im[k] = 0; }
    fft(re, im, true);
    return { re, im };
  }

  /** Running integral of a periodic, zero-mean signal (done in frequency). */
  function integrate(x) {
    const { re, im } = spectrumOf(x);
    for (let k = 0; k < N; k++) {
      const w = TWO_PI * binFreq(k);
      if (w === 0) { re[k] = 0; im[k] = 0; continue; }
      const a = re[k], b = im[k];
      re[k] = b / w; im[k] = -a / w; // divide by j*w
    }
    fft(re, im, true);
    return re;
  }

  /** One-sided amplitude spectrum: a cosine of amplitude A shows as A. */
  function amplitudeSpectrum(x) {
    const { re, im } = spectrumOf(x);
    const A = new Float64Array(N / 2 + 1);
    for (let k = 0; k <= N / 2; k++) {
      const mag = Math.hypot(re[k], im[k]) / N;
      A[k] = k === 0 || k === N / 2 ? mag : 2 * mag;
    }
    return A;
  }

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  const snap = (f) => Math.max(DF, Math.round(f / DF) * DF);
  const mean = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i]; return s / x.length; };
  const power = (x) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; return s / x.length; };
  const db = (x) => 10 * Math.log10(x);
  const removeMean = (x) => { const m = mean(x); return x.map((v) => v - m); };

  /** Seeded random numbers, so the same settings always give the same noise. */
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gaussianNoise(n, sigma, seed) {
    const r = rng(seed), out = new Float64Array(n);
    for (let i = 0; i < n; i += 2) {
      const u1 = Math.max(r(), 1e-300), u2 = r();
      const mag = sigma * Math.sqrt(-2 * Math.log(u1));
      out[i] = mag * Math.cos(TWO_PI * u2);
      if (i + 1 < n) out[i + 1] = mag * Math.sin(TWO_PI * u2);
    }
    return out;
  }

  /** Bessel function of the first kind J_n(x), by its power series. */
  function besselJ(n, x) {
    const an = Math.abs(n);
    let term = 1;
    for (let i = 1; i <= an; i++) term *= x / 2 / i;
    let sum = term;
    const q = -(x * x) / 4;
    for (let k = 0; k < 80; k++) {
      term *= q / ((k + 1) * (an + k + 1));
      sum += term;
      if (Math.abs(term) < 1e-17) break;
    }
    return n < 0 && an % 2 ? -sum : sum; // J_{-n} = (-1)^n J_n
  }

  /* ------------------------------------------------------------------ */
  /* Message signal                                                      */
  /* ------------------------------------------------------------------ */
  /**
   * Builds the message m(t), limited to bandwidth W and scaled so that its
   * peak is exactly 1. Types: 'tone', 'two' (two tones), 'tri' (triangle).
   */
  function makeMessage(type, fm, W) {
    const m = new Float64Array(N);
    const f2 = snap(0.4 * fm);
    for (let n = 0; n < N; n++) {
      const t = n / FS;
      if (type === 'two') {
        m[n] = 0.6 * Math.cos(TWO_PI * fm * t) + 0.4 * Math.cos(TWO_PI * f2 * t);
      } else if (type === 'tri') {
        const ph = (fm * t) % 1; // 0..1
        m[n] = 1 - 4 * Math.abs(ph - 0.5);
      } else {
        m[n] = Math.cos(TWO_PI * fm * t);
      }
    }
    let y = lowpass(removeMean(m), W);
    let peak = 0;
    for (let i = 0; i < N; i++) peak = Math.max(peak, Math.abs(y[i]));
    y = y.map((v) => v / peak);
    return { m: y, fLow: type === 'two' ? f2 : fm, Pm: power(y) };
  }

  /* ------------------------------------------------------------------ */
  /* Schemes                                                             */
  /* ------------------------------------------------------------------ */
  const SCHEMES = {
    am: 'AM (DSB-FC)',
    dsbsc: 'DSB-SC',
    usb: 'SSB (upper)',
    lsb: 'SSB (lower)',
    vsb: 'VSB',
    fm: 'FM',
  };

  /** Width of the VSB vestige (part of the lower sideband that is kept). */
  const vestige = (W) => 0.3 * W;

  /** VSB shaping filter, symmetric around fc so H(fc+f) + H(fc-f) = 1. */
  function vsbH(f, fc, W) {
    const fv = vestige(W);
    if (f <= fc - fv) return 0;
    if (f >= fc + fv) return 1;
    return (f - (fc - fv)) / (2 * fv);
  }

  /** Frequency band the signal occupies (theory) — also the receiver's input filter. */
  function band(p, deltaF) {
    const { scheme, fc, W } = p;
    switch (scheme) {
      case 'usb': return [fc, fc + W];
      case 'lsb': return [fc - W, fc];
      case 'vsb': return [fc - vestige(W), fc + W];
      case 'fm': return [fc - (deltaF + W), fc + (deltaF + W)]; // Carson's rule
      default: return [fc - W, fc + W];
    }
  }

  function modulate(p, msg, deltaF) {
    const { scheme, fc, mu } = p;
    const m = msg.m;
    const s = new Float64Array(N);
    const wc = TWO_PI * fc;
    if (scheme === 'fm') {
      const phase = integrate(m); // ∫ m dt
      for (let n = 0; n < N; n++) s[n] = Math.cos(wc * n / FS + TWO_PI * deltaF * phase[n]);
      return s;
    }
    if (scheme === 'usb' || scheme === 'lsb') {
      const mh = hilbert(m);
      const sg = scheme === 'usb' ? -1 : 1;
      for (let n = 0; n < N; n++) {
        const t = n / FS;
        s[n] = m[n] * Math.cos(wc * t) + sg * mh[n] * Math.sin(wc * t);
      }
      return s;
    }
    for (let n = 0; n < N; n++) {
      const c = Math.cos(wc * n / FS);
      s[n] = scheme === 'am' ? (1 + mu * m[n]) * c : m[n] * c;
    }
    if (scheme === 'vsb') return filterReal(s, (f) => vsbH(f, fc, p.W));
    return s;
  }

  function demodulate(p, y, deltaF) {
    const { scheme, fc, W } = p;
    const wc = TWO_PI * fc;
    let v;
    if (scheme === 'am') {
      // Envelope detector: half-wave rectifier followed by a low-pass filter.
      v = lowpass(y.map((x) => (x > 0 ? x : 0)), W);
    } else if (scheme === 'fm') {
      // Instantaneous frequency from the phase of the analytic signal.
      const z = analytic(y);
      const br = new Float64Array(N), bi = new Float64Array(N);
      for (let n = 0; n < N; n++) { // shift down to baseband
        const c = Math.cos(wc * n / FS), s = Math.sin(wc * n / FS);
        br[n] = z.re[n] * c + z.im[n] * s;
        bi[n] = z.im[n] * c - z.re[n] * s;
      }
      const fi = new Float64Array(N);
      for (let n = 0; n < N; n++) {
        const a = (n + 1) % N, b = (n - 1 + N) % N; // central difference
        const re = br[a] * br[b] + bi[a] * bi[b];
        const im = bi[a] * br[b] - br[a] * bi[b];
        fi[n] = (Math.atan2(im, re) * FS) / (2 * TWO_PI);
      }
      v = lowpass(fi, W).map((x) => x / deltaF);
    } else {
      // Coherent (synchronous) detector: multiply by the carrier, then low-pass.
      v = lowpass(y.map((x, n) => 2 * x * Math.cos(wc * n / FS)), W);
    }
    return removeMean(v);
  }

  /** Theoretical output SNR (linear) for channel SNR gamma = Si / (N0 W). */
  function theorySNR(p, Pm, deltaF, gamma) {
    switch (p.scheme) {
      case 'am': return (gamma * p.mu * p.mu * Pm) / (1 + p.mu * p.mu * Pm);
      case 'fm': return 3 * Math.pow(deltaF / p.W, 2) * Pm * gamma;
      default: return gamma; // DSB-SC, SSB; VSB is close to this
    }
  }

  /**
   * Compares the receiver output y with the original message m.
   * Finds the best gain g, then SNR = power of g*m / power of what is left.
   */
  function measure(y, m) {
    let ym = 0, mm = 0;
    for (let i = 0; i < N; i++) { ym += y[i] * m[i]; mm += m[i] * m[i]; }
    const g = ym / mm;
    let e = 0;
    for (let i = 0; i < N; i++) { const d = y[i] - g * m[i]; e += d * d; }
    e /= N;
    return { g, snr: ((g * g * mm) / N) / Math.max(e, 1e-30) };
  }

  /** Sends s through an AWGN channel and the receiver. Returns rx + output. */
  function channelAndReceiver(p, msg, s, Si, deltaF, gammaDb, seed) {
    const [lo, hi] = band(p, deltaF);
    let r = s;
    if (gammaDb !== null) {
      const gamma = Math.pow(10, gammaDb / 10);
      const N0 = Si / (gamma * p.W);
      const sigma = Math.sqrt((N0 * FS) / 2); // two-sided PSD N0/2 over FS
      const w = gaussianNoise(N, sigma, seed);
      r = s.map((v, i) => v + w[i]);
    }
    const y = bandpass(r, Math.max(lo, 0), hi);
    const out = demodulate(p, y, deltaF);
    return { r, out, ...measure(out, msg.m) };
  }

  function deviation(p) { return p.beta * p.fm; } // Δf = β · fm

  /** Bandwidth holding 99% of the power (0.5% cut off on each side). */
  function occupiedBandwidth(A) {
    const P = A.map((a) => a * a);
    let tot = 0; for (let k = 1; k < P.length; k++) tot += P[k];
    let c = 0, lo = 0, hi = 0;
    for (let k = 1; k < P.length; k++) {
      c += P[k];
      if (!lo && c >= 0.005 * tot) lo = k;
      if (c >= 0.995 * tot) { hi = k; break; }
    }
    return (hi - lo + 1) * DF;
  }

  /** Expected spectral lines for a single-tone message. */
  function theoryLines(p, deltaF) {
    const { scheme, fc, fm, mu } = p;
    const L = [];
    if (scheme === 'am') {
      L.push({ f: fc - fm, a: mu / 2, label: 'fc − fm' }, { f: fc, a: 1, label: 'carrier fc' }, { f: fc + fm, a: mu / 2, label: 'fc + fm' });
    } else if (scheme === 'dsbsc') {
      L.push({ f: fc - fm, a: 0.5, label: 'fc − fm' }, { f: fc, a: 0, label: 'carrier fc' }, { f: fc + fm, a: 0.5, label: 'fc + fm' });
    } else if (scheme === 'usb') {
      L.push({ f: fc - fm, a: 0, label: 'fc − fm' }, { f: fc + fm, a: 1, label: 'fc + fm' });
    } else if (scheme === 'lsb') {
      L.push({ f: fc - fm, a: 1, label: 'fc − fm' }, { f: fc + fm, a: 0, label: 'fc + fm' });
    } else if (scheme === 'vsb') {
      L.push({ f: fc - fm, a: 0.5 * vsbH(fc - fm, fc, p.W), label: 'fc − fm' }, { f: fc + fm, a: 0.5 * vsbH(fc + fm, fc, p.W), label: 'fc + fm' });
    } else if (scheme === 'fm') {
      const nMax = Math.ceil(p.beta + 3);
      for (let n = -nMax; n <= nMax; n++) {
        L.push({ f: fc + n * fm, a: Math.abs(besselJ(n, p.beta)), label: n === 0 ? 'fc (J0)' : `fc ${n > 0 ? '+' : '−'} ${Math.abs(n)}fm (J${Math.abs(n)})` });
      }
    }
    return L;
  }

  /** Normalises user parameters: snaps frequencies to the 25 Hz grid. */
  function normalise(p0) {
    const p = Object.assign({ scheme: 'am', msg: 'tone', fm: 1000, fc: 20000, W: 4000, mu: 0.5, beta: 2, noise: true, snr: 20, seed: 1 }, p0);
    p.fm = snap(p.fm); p.fc = snap(p.fc); p.W = snap(Math.max(p.W, p.fm));
    return p;
  }

  /** Runs the whole chain once for the given settings. */
  function simulate(p0) {
    const p = normalise(p0);
    const msg = makeMessage(p.msg, p.fm, p.W);
    const deltaF = deviation(p);
    const s = modulate(p, msg, deltaF);
    const Si = power(s);
    const rx = channelAndReceiver(p, msg, s, Si, deltaF, p.noise ? p.snr : null, p.seed);
    const clean = p.noise ? channelAndReceiver(p, msg, s, Si, deltaF, null, 0) : rx;
    const A = amplitudeSpectrum(s);
    const [lo, hi] = band(p, deltaF);

    const warnings = [];
    if (p.scheme === 'am' && p.mu > 1) warnings.push('Over-modulation (μ > 1): the envelope crosses zero, so the envelope detector distorts the message.');
    if (lo < 0) warnings.push('The signal band goes below 0 Hz. Raise the carrier frequency or lower β / W.');
    if (p.fc < 2 * p.W) warnings.push('Carrier is less than 2W, so the detector cannot cleanly separate message and carrier. Raise fc.');

    const lines = p.msg === 'tone'
      ? theoryLines(p, deltaF).map((l) => ({ ...l, measured: A[Math.round(l.f / DF)] || 0 }))
      : [];

    const gamma = Math.pow(10, p.snr / 10);
    return {
      p, msg, deltaF, s, Si,
      received: rx.r,
      output: rx.out.map((v) => v / (rx.g || 1)),
      outputClean: clean.out.map((v) => v / (clean.g || 1)),
      spectrum: A,
      spectrumRx: p.noise ? amplitudeSpectrum(rx.r) : null,
      snrOutDb: p.noise ? db(rx.snr) : null,
      snrTheoryDb: db(theorySNR(p, msg.Pm, deltaF, gamma)),
      distortionDb: db(clean.snr), // output quality with no noise at all
      bandTheory: hi - Math.max(lo, 0),
      bandOccupied: occupiedBandwidth(A),
      band: [lo, hi],
      efficiency: p.scheme === 'am' ? (p.mu * p.mu * msg.Pm) / (1 + p.mu * p.mu * msg.Pm) : null,
      lines, warnings,
    };
  }

  /** Output SNR against channel SNR, measured and theoretical. */
  function sweep(p0, from = 0, to = 50, step = 2.5) {
    const p = normalise(p0);
    const msg = makeMessage(p.msg, p.fm, p.W);
    const deltaF = deviation(p);
    const s = modulate(p, msg, deltaF);
    const Si = power(s);
    const pts = [];
    for (let g = from; g <= to + 1e-9; g += step) {
      const r = channelAndReceiver(p, msg, s, Si, deltaF, g, 1000 + Math.round(g * 10) + p.seed * 7919);
      pts.push({ in: g, out: db(r.snr), theory: db(theorySNR(p, msg.Pm, deltaF, Math.pow(10, g / 10))) });
    }
    return pts;
  }

  const DSP = { FS, N, DF, SCHEMES, snap, fft, besselJ, makeMessage, simulate, sweep, vestige, normalise };
  if (typeof module !== 'undefined' && module.exports) module.exports = DSP;
  else root.DSP = DSP;
})(typeof globalThis !== 'undefined' ? globalThis : this);
