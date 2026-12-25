/*
 * app.js — user interface for the AM/FM modulation lab.
 * Reads the controls, runs DSP.simulate(), and draws the five plots.
 * The current settings are kept in the page address (after #), so any view
 * can be bookmarked or shared and opens exactly the same.
 */
(function () {
  'use strict';
  const { FS, N, DF } = DSP;
  const $ = (id) => document.getElementById(id);

  const DEFAULTS = { scheme: 'am', msg: 'tone', fm: 1000, fc: 20000, W: 4000, mu: 0.5, beta: 2,
    noise: 1, snr: 25, seed: 1, scale: 'db', cyc: 2 };
  const state = Object.assign({}, DEFAULTS, readHash());

  function readHash() {
    const out = {};
    location.hash.replace(/^#/, '').split('&').forEach((kv) => {
      const [k, v] = kv.split('=');
      if (!k || !(k in DEFAULTS)) return;
      out[k] = typeof DEFAULTS[k] === 'number' ? Number(v) : decodeURIComponent(v);
    });
    return out;
  }
  function writeHash() {
    const h = Object.keys(DEFAULTS).map((k) => `${k}=${state[k]}`).join('&');
    try { history.replaceState(null, '', '#' + h); } catch (e) { /* some embedded viewers block this; harmless */ }
  }

  /* ------------------------------------------------------------ */
  /* Controls                                                      */
  /* ------------------------------------------------------------ */
  const ranges = ['fm', 'W', 'fc', 'mu', 'beta', 'snr'];
  const segs = { scheme: $('scheme'), msg: $('msg'), scale: $('scale') };

  function syncControls() {
    for (const [k, el] of Object.entries(segs)) {
      el.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === state[k]));
    }
    ranges.forEach((k) => { $(k).value = state[k]; });
    $('noise').checked = !!state.noise;
  }

  Object.entries(segs).forEach(([k, el]) => {
    el.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      state[k] = b.dataset.v;
      update();
    });
  });
  ranges.forEach((k) => $(k).addEventListener('input', () => {
    state[k] = Number($(k).value);
    if (k === 'fm' && state.W < state.fm) state.W = state.fm;
    if (k === 'W' && state.W < state.fm) state.fm = state.W;
    update();
  }));
  $('noise').addEventListener('change', () => { state.noise = $('noise').checked ? 1 : 0; update(); });
  $('reseed').addEventListener('click', () => { state.seed = (state.seed % 9999) + 1; update(); });

  /* ------------------------------------------------------------ */
  /* Plotting                                                      */
  /* ------------------------------------------------------------ */
  const css = getComputedStyle(document.documentElement);
  const C = (name) => css.getPropertyValue(name).trim();
  const M = { l: 50, r: 12, t: 10, b: 30 };

  function niceTicks(a, b, target) {
    const span = b - a;
    if (!(span > 0)) return [a];
    const raw = span / target, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => span / s <= target) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  }
  const fmtTick = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : +v.toFixed(3) + '');

  function plot(canvas, o) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const pw = w - M.l - M.r, ph = h - M.t - M.b;
    const X = (x) => M.l + ((x - o.x0) / (o.x1 - o.x0)) * pw;
    const Y = (y) => M.t + (1 - (y - o.y0) / (o.y1 - o.y0)) * ph;

    // shaded bands
    (o.bands || []).forEach((b) => {
      ctx.fillStyle = b.color;
      const a = Math.max(X(b.x0), M.l), z = Math.min(X(b.x1), M.l + pw);
      if (z > a) ctx.fillRect(a, M.t, z - a, ph);
    });

    // grid + labels
    ctx.font = '11px ui-sans-serif, -apple-system, sans-serif';
    ctx.lineWidth = 1;
    ctx.strokeStyle = C('--line'); ctx.fillStyle = C('--muted');
    ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    niceTicks(o.x0, o.x1, Math.max(3, Math.floor(pw / 80))).forEach((t) => {
      const x = Math.round(X(t)) + 0.5;
      ctx.beginPath(); ctx.moveTo(x, M.t); ctx.lineTo(x, M.t + ph); ctx.stroke();
      ctx.fillText(fmtTick(t), x, M.t + ph + 5);
    });
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    niceTicks(o.y0, o.y1, Math.max(3, Math.floor(ph / 45))).forEach((t) => {
      const y = Math.round(Y(t)) + 0.5;
      ctx.beginPath(); ctx.moveTo(M.l, y); ctx.lineTo(M.l + pw, y); ctx.stroke();
      ctx.fillText(fmtTick(t), M.l - 6, y);
    });
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillText(o.xlabel || '', M.l + pw, h - 1);
    ctx.save(); ctx.translate(11, M.t + ph / 2); ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.ylabel || '', 0, 0); ctx.restore();

    ctx.save();
    ctx.beginPath(); ctx.rect(M.l, M.t, pw, ph); ctx.clip();

    (o.series || []).forEach((s) => {
      ctx.strokeStyle = s.color; ctx.lineWidth = s.width || 1.4; ctx.globalAlpha = s.alpha ?? 1;
      ctx.setLineDash(s.dash || []);
      ctx.beginPath();
      const n = s.i1 - s.i0;
      if (n > pw * 2) {
        // many samples per pixel: draw the min..max of each pixel column
        let col = -1, lo = 0, hi = 0, first = true;
        const flush = () => {
          if (col < 0) return;
          if (first) { ctx.moveTo(col, Y(lo)); first = false; } else ctx.lineTo(col, Y(lo));
          ctx.lineTo(col, Y(hi));
        };
        for (let i = s.i0; i < s.i1; i++) {
          const c = Math.floor(X(s.x(i))), v = s.y[i];
          if (c !== col) { flush(); col = c; lo = hi = v; } else { if (v < lo) lo = v; if (v > hi) hi = v; }
        }
        flush();
      } else {
        for (let i = s.i0; i < s.i1; i++) {
          const px = X(s.x(i)), py = Y(s.y[i]);
          if (i === s.i0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    });
    ctx.setLineDash([]); ctx.globalAlpha = 1;

    (o.vlines || []).forEach((v) => {
      ctx.strokeStyle = v.color; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(X(v.x), M.t); ctx.lineTo(X(v.x), M.t + ph); ctx.stroke();
      ctx.setLineDash([]);
    });

    (o.points || []).forEach((p) => {
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r || 3, 0, 2 * Math.PI); ctx.fill();
      if (p.ring) { ctx.strokeStyle = p.color; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r + 4, 0, 2 * Math.PI); ctx.stroke(); }
    });
    ctx.restore();
  }

  /* ------------------------------------------------------------ */
  /* Text panels                                                   */
  /* ------------------------------------------------------------ */
  const kHz = (f) => String(+(f / 1000).toFixed(3)) + ' kHz';
  const dB = (x) => (x == null ? '—' : x > 60 ? '> 60 dB' : x.toFixed(1) + ' dB');

  const THEORY = {
    am: `<code>s(t) = A<sub>c</sub>[1 + μ·m(t)]·cos(2πf<sub>c</sub>t)</code>
      Carrier plus two sidebands. Bandwidth = 2W. The receiver is an <b>envelope detector</b>
      (rectifier + low-pass filter), so no carrier copy is needed.
      <code>η = μ²P<sub>m</sub> / (1 + μ²P<sub>m</sub>)    (tone: max 33% at μ = 1)
SNR<sub>out</sub> = η · γ</code>
      If μ &gt; 1 the envelope crosses zero (over-modulation) and the detector output is distorted.`,
    dsbsc: `<code>s(t) = A<sub>c</sub>·m(t)·cos(2πf<sub>c</sub>t)</code>
      Same two sidebands as AM, but no carrier, so no power is wasted. Bandwidth = 2W.
      Needs a <b>coherent detector</b>: multiply by 2cos(2πf<sub>c</sub>t), then low-pass.
      <code>SNR<sub>out</sub> = γ</code>`,
    usb: `<code>s(t) = m(t)cos(2πf<sub>c</sub>t) − m̂(t)sin(2πf<sub>c</sub>t)</code>
      Phasing method: m̂ is the Hilbert transform of m (every frequency shifted by −90°).
      The lower sideband cancels, so bandwidth = W (half of AM). Coherent detector.
      <code>SNR<sub>out</sub> = γ</code>`,
    lsb: `<code>s(t) = m(t)cos(2πf<sub>c</sub>t) + m̂(t)sin(2πf<sub>c</sub>t)</code>
      Phasing method with the sign flipped: the upper sideband cancels. Bandwidth = W.
      Coherent detector.
      <code>SNR<sub>out</sub> = γ</code>`,
    vsb: `<code>s(t) = DSB-SC signal passed through H(f)
H(f<sub>c</sub> + f) + H(f<sub>c</sub> − f) = 1   for |f| &lt; f<sub>v</sub></code>
      Keeps the upper sideband plus a small "vestige" f<sub>v</sub> = 0.3W of the lower one.
      Bandwidth = W + f<sub>v</sub>. Easier filters than SSB. Coherent detector.
      <code>SNR<sub>out</sub> ≈ γ</code>`,
    fm: `<code>s(t) = A<sub>c</sub>·cos(2πf<sub>c</sub>t + 2πΔf∫m(τ)dτ),   β = Δf / f<sub>m</sub></code>
      For a tone, the spectrum has lines at f<sub>c</sub> ± n·f<sub>m</sub> with height |J<sub>n</sub>(β)| (Bessel functions).
      <code>Carson bandwidth  B<sub>T</sub> ≈ 2(Δf + f<sub>m</sub>) = 2(β + 1)f<sub>m</sub></code>
      Detector: take the phase of the analytic signal, differentiate to get frequency, low-pass.
      <code>SNR<sub>out</sub> = 3·D²·P<sub>m</sub>·γ,   D = Δf / W</code>
      Valid above the <b>threshold</b> (input CNR ≈ 10 dB). Below it, clicks appear and SNR collapses.`,
  };

  function renderText(r) {
    const p = r.p;
    $('chainMod').textContent = DSP.SCHEMES[p.scheme] + ' modulator';
    $('chainDet').textContent = p.scheme === 'am' ? 'Envelope detector' : p.scheme === 'fm' ? 'FM discriminator' : 'Coherent detector';

    ['fm', 'W', 'fc'].forEach((k) => { $(k + 'Out').textContent = kHz(p[k]); });
    $('muOut').textContent = p.mu.toFixed(2) + (p.mu > 1 ? ' (over)' : '');
    $('betaOut').textContent = p.beta.toFixed(2);
    $('snrOut').textContent = p.snr + ' dB';
    $('muRow').classList.toggle('disabled', p.scheme !== 'am');
    $('betaRow').classList.toggle('disabled', p.scheme !== 'fm');
    $('mu').disabled = p.scheme !== 'am';
    $('beta').disabled = p.scheme !== 'fm';
    $('snr').disabled = !p.noise;
    $('snr').closest('.row').classList.toggle('disabled', !p.noise);
    $('idxNote').textContent =
      p.scheme === 'am' ? 'μ = 1 is 100% modulation. Above 1 the signal is over-modulated.'
      : p.scheme === 'fm' ? `Frequency deviation Δf = β·fm = ${kHz(r.deltaF)}. β < 0.3 is narrow-band FM.`
      : 'Suppressed-carrier schemes have no modulation index: the message amplitude drives the signal directly.';

    const rows = [];
    if (p.noise) {
      rows.push(['Output SNR (measured)', dB(r.snrOutDb), 'big']);
      rows.push(['Output SNR (theory)', dB(r.snrTheoryDb)]);
      rows.push(['Gain over baseband (SNR<sub>out</sub> − γ)', (r.snrOutDb - p.snr).toFixed(1) + ' dB']);
    } else {
      rows.push(['Output SNR (theory at γ = ' + p.snr + ' dB)', dB(r.snrTheoryDb)]);
    }
    rows.push(['Output quality, no noise', dB(r.distortionDb)]);
    rows.push(['Receiver filter width', kHz(r.bandTheory)]);
    rows.push(['Measured 99% power bandwidth', kHz(r.bandOccupied)]);
    if (p.scheme === 'fm') {
      rows.push(['Carson 2(β+1)f<sub>m</sub>', kHz(2 * (p.beta + 1) * p.fm)]);
      rows.push(['Deviation ratio D = Δf / W', (r.deltaF / p.W).toFixed(2)]);
    }
    if (r.efficiency != null) rows.push(['Power efficiency η', (100 * r.efficiency).toFixed(1) + ' %']);
    rows.push(['Transmitted power S<sub>i</sub>', r.Si.toFixed(3)]);
    $('readouts').innerHTML = rows.map(([k, v, c]) => `<dt>${k}</dt><dd class="${c || ''}">${v}</dd>`).join('');
    $('warnings').innerHTML = r.warnings.map((w) => `<div class="warn">${w}</div>`).join('');
    $('theory').innerHTML = THEORY[p.scheme];

    if (!r.lines.length) {
      $('lines').innerHTML = '<tr><td class="note">Choose “Single tone” to compare each spectral line with theory.</td></tr>';
    } else {
      $('lines').innerHTML = '<tr><th>Spectral line</th><th>Frequency</th><th>Theory</th><th>Measured</th><th>Error</th></tr>' +
        r.lines.map((l) => {
          const err = Math.abs(l.measured - l.a);
          return `<tr><td>${l.label}</td><td>${kHz(l.f)}</td><td>${l.a.toFixed(4)}</td><td>${l.measured.toFixed(4)}</td><td class="${err < 1e-3 ? 'ok' : ''}">${err.toExponential(1)}</td></tr>`;
        }).join('');
    }
  }

  /* ------------------------------------------------------------ */
  /* Draw                                                          */
  /* ------------------------------------------------------------ */
  let last = null, sweepKey = '', sweepPts = [], sweepTimer = 0;

  function draw(r) {
    const p = r.p;
    const nWin = Math.min(N, Math.round((FS * state.cyc) / r.msg.fLow));
    const tx = (i) => (i / FS) * 1000; // ms
    const tWin = { x0: 0, x1: tx(nWin), i0: 0, i1: nWin };

    plot($('cMsg'), { x0: tWin.x0, x1: tWin.x1, y0: -1.25, y1: 1.25, xlabel: 'time (ms)', ylabel: 'amplitude',
      series: [{ y: r.msg.m, x: tx, i0: 0, i1: nWin, color: C('--msg'), width: 2 }] });

    let peak = 0; for (let i = 0; i < nWin; i++) peak = Math.max(peak, Math.abs(r.received[i]));
    const yl = Math.max(1.2, peak * 1.08);
    const modSeries = [];
    if (p.noise) modSeries.push({ y: r.received, x: tx, i0: 0, i1: nWin, color: C('--rx'), width: 1, alpha: 0.55 });
    modSeries.push({ y: r.s, x: tx, i0: 0, i1: nWin, color: C('--mod'), width: 1.2 });
    if (p.scheme === 'am') {
      const env = r.msg.m.map((v) => 1 + p.mu * v);
      modSeries.push({ y: env, x: tx, i0: 0, i1: nWin, color: C('--env'), width: 1.6, dash: [6, 4] });
      modSeries.push({ y: env.map((v) => -v), x: tx, i0: 0, i1: nWin, color: C('--env'), width: 1.6, dash: [6, 4] });
    }
    plot($('cMod'), { x0: tWin.x0, x1: tWin.x1, y0: -yl, y1: yl, xlabel: 'time (ms)', ylabel: 'amplitude', series: modSeries });

    // spectrum window around the signal band
    const [lo, hi] = r.band;
    const span = Math.max(hi - lo, 4000);
    const f0 = Math.max(0, lo - 0.6 * span), f1 = Math.min(FS / 2, hi + 0.6 * span);
    const k0 = Math.floor(f0 / DF), k1 = Math.ceil(f1 / DF) + 1;
    const toY = state.scale === 'db' ? (a) => Math.max(20 * Math.log10(a + 1e-12), -110) : (a) => a;
    const specS = r.spectrum.map(toY);
    const specSeries = [];
    if (r.spectrumRx) specSeries.push({ y: r.spectrumRx.map(toY), x: (k) => (k * DF) / 1000, i0: k0, i1: k1, color: C('--rx'), width: 1, alpha: 0.6 });
    specSeries.push({ y: specS, x: (k) => (k * DF) / 1000, i0: k0, i1: k1, color: C('--mod'), width: 1.5 });
    let maxA = 0; for (let k = k0; k < k1; k++) maxA = Math.max(maxA, r.spectrum[k]);
    plot($('cSpec'), { x0: f0 / 1000, x1: f1 / 1000,
      y0: state.scale === 'db' ? -100 : 0, y1: state.scale === 'db' ? 5 : maxA * 1.12,
      xlabel: 'frequency (kHz)', ylabel: state.scale === 'db' ? 'amplitude (dB)' : 'amplitude',
      bands: [{ x0: Math.max(lo, 0) / 1000, x1: hi / 1000, color: C('--band') }], series: specSeries });

    plot($('cOut'), { x0: tWin.x0, x1: tWin.x1, y0: -1.6, y1: 1.6, xlabel: 'time (ms)', ylabel: 'amplitude',
      series: [
        { y: r.msg.m, x: tx, i0: 0, i1: nWin, color: C('--msg'), width: 2.5, alpha: 0.6 },
        { y: r.output, x: tx, i0: 0, i1: nWin, color: C('--out'), width: 1.4 },
      ] });

    drawSweep(r);
  }

  function drawSweep(r) {
    const p = r.p;
    const pts = sweepPts;
    let yMax = 20, yMin = -10;
    pts.forEach((q) => { yMax = Math.max(yMax, q.out, q.theory); yMin = Math.min(yMin, q.out); });
    yMax = Math.min(yMax, 90) + 5; yMin = Math.max(yMin, -30) - 2;
    const th = Float64Array.from(pts.map((q) => q.theory));
    const points = pts.map((q) => ({ x: q.in, y: q.out, color: C('--out'), r: 3 }));
    if (p.noise && r.snrOutDb != null) points.push({ x: p.snr, y: r.snrOutDb, color: C('--now'), r: 4, ring: true });
    plot($('cSnr'), { x0: 0, x1: 50, y0: yMin, y1: yMax, xlabel: 'channel SNR γ (dB)', ylabel: 'output SNR (dB)',
      series: pts.length ? [
        { y: th, x: (i) => pts[i].in, i0: 0, i1: pts.length, color: C('--theory'), width: 1.8 },
      ] : [],
      vlines: [{ x: p.snr, color: C('--now') }], points });
  }

  function scheduleSweep(p) {
    const key = ['scheme', 'msg', 'fm', 'fc', 'W', 'mu', 'beta', 'seed'].map((k) => p[k]).join('|');
    if (key === sweepKey) return;
    sweepKey = key;
    clearTimeout(sweepTimer);
    sweepTimer = setTimeout(() => {
      sweepPts = DSP.sweep(p);
      if (last) drawSweep(last);
    }, 120);
  }

  function update() {
    syncControls();
    writeHash();
    const r = DSP.simulate({ scheme: state.scheme, msg: state.msg, fm: state.fm, fc: state.fc, W: state.W,
      mu: state.mu, beta: state.beta, noise: !!state.noise, snr: state.snr, seed: state.seed });
    last = r;
    renderText(r);
    draw(r);
    scheduleSweep(r.p);
  }

  new ResizeObserver(() => last && draw(last)).observe(document.querySelector('.plots'));
  window.addEventListener('hashchange', () => { Object.assign(state, readHash()); update(); });
  update();
})();
