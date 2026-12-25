/* AM/FM Signal Lab — interface. Uses the DSP engine (dsp.js) for every number it shows. */
(function () {
  'use strict';
  const { FS, N, DF } = DSP;
  const $ = (id) => document.getElementById(id);

  const st = { scheme: 'am', side: 'usb', msg: 'tone', fm: 1000, fc: 20000, W: 4000,
    mu: 0.6, beta: 2, noise: true, snr: 25, seed: 1, tab: 'wave', scale: 'db',
    phaseErr: 0, freqErr: 0, preemph: false };

  // Local screenshots can preset a view with #key=value&...; plain links ignore this.
  if (location.hash.includes('=')) {
    location.hash.slice(1).split('&').forEach((kv) => {
      const [k, v] = kv.split('=');
      if (!(k in st)) return;
      st[k] = typeof st[k] === 'number' ? Number(v) : typeof st[k] === 'boolean' ? v === '1' : v;
    });
  }
  if (location.hash.includes('open=1')) document.querySelector('details.more').open = true;
  const key = () => (st.scheme === 'ssb' ? st.side : st.scheme);

  /* ---------------- controls ---------------- */
  $('scheme').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    st.scheme = b.dataset.v; update();
  });
  $('tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    st.tab = b.dataset.v; update();
  });
  $('index').addEventListener('input', () => {
    const v = Number($('index').value);
    if (st.scheme === 'fm' || st.scheme === 'pm') st.beta = v; else st.mu = v;
    update();
  });
  $('snr').addEventListener('input', () => { st.snr = Number($('snr').value); update(); });
  $('noise').addEventListener('change', () => { st.noise = $('noise').checked; update(); });
  $('msg').addEventListener('change', () => { st.msg = $('msg').value; update(); });
  $('side').addEventListener('change', () => { st.side = $('side').value; update(); });
  $('phaseErr').addEventListener('input', () => { st.phaseErr = Number($('phaseErr').value); update(); });
  $('freqErr').addEventListener('input', () => { st.freqErr = Number($('freqErr').value); update(); });
  $('preemph').addEventListener('change', () => { st.preemph = $('preemph').checked; update(); });
  ['fm', 'fc', 'W'].forEach((k) => $(k).addEventListener('input', () => {
    st[k] = Number($(k).value);
    if (k === 'fm' && st.W < st.fm) st.W = st.fm;
    if (k === 'W' && st.W < st.fm) st.fm = st.W;
    update();
  }));

  function syncControls() {
    document.querySelectorAll('#scheme button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st.scheme));
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.v === st.tab));
    const idx = $('index');
    const hasIndex = st.scheme === 'am' || st.scheme === 'fm' || st.scheme === 'pm';
    if (st.scheme === 'fm') { idx.min = 0.1; idx.max = 10; idx.step = 0.05; idx.value = st.beta; }
    else if (st.scheme === 'pm') { if (st.beta > 5) st.beta = 5; idx.min = 0.1; idx.max = 5; idx.step = 0.05; idx.value = st.beta; }
    else { idx.min = 0; idx.max = 1.5; idx.step = 0.01; idx.value = st.mu; }
    idx.disabled = !hasIndex;
    $('indexBox').classList.toggle('off', !hasIndex);
    $('snr').value = st.snr; $('snr').disabled = !st.noise;
    $('snrBox').classList.toggle('off', !st.noise);
    $('noise').checked = st.noise;
    $('msg').value = st.msg; $('side').value = st.side;
    ['fm', 'fc', 'W'].forEach((k) => { $(k).value = st[k]; });
    const coh = ['dsbsc', 'ssb', 'vsb'].includes(st.scheme);
    $('phaseErr').value = st.phaseErr; $('freqErr').value = st.freqErr; $('preemph').checked = st.preemph;
    $('phaseErr').disabled = $('freqErr').disabled = !coh;
    $('phBox').classList.toggle('off', !coh); $('feBox').classList.toggle('off', !coh);
    $('preemph').disabled = st.scheme !== 'fm'; $('peBox').classList.toggle('off', st.scheme !== 'fm');
  }

  /* ---------------- plotting ---------------- */
  // Colours and fonts come from CSS variables; reading them at the plot lets the plot area set its own grid colour.
  const tok = (n) => getComputedStyle($('plot')).getPropertyValue(n).trim();
  const M = { l: 52, r: 14, t: 12, b: 34 };

  function ticks(a, b, target) {
    const span = b - a; if (!(span > 0)) return [a];
    const raw = span / target, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => span / s <= target) || 10 * mag;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + step * 1e-6; v += step) out.push(+v.toFixed(10));
    return out;
  }
  const fmt = (v) => (Math.abs(v) >= 100 ? v.toFixed(0) : String(+v.toFixed(3)));

  function plot(o) {
    const cv = $('plot');
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const pw = w - M.l - M.r, ph = h - M.t - M.b;
    const X = (x) => M.l + ((x - o.x0) / (o.x1 - o.x0)) * pw;
    const Y = (y) => M.t + (1 - (y - o.y0) / (o.y1 - o.y0)) * ph;

    (o.bands || []).forEach((b) => {
      const a = Math.max(X(b[0]), M.l), z = Math.min(X(b[1]), M.l + pw);
      if (z > a) { c.fillStyle = tok('--band'); c.fillRect(a, M.t, z - a, ph); }
    });
    c.font = '13px ' + (tok('--font-ui') || 'sans-serif');
    c.strokeStyle = tok('--line'); c.fillStyle = tok('--muted'); c.lineWidth = 1;
    c.textAlign = 'center'; c.textBaseline = 'top';
    ticks(o.x0, o.x1, Math.max(3, Math.floor(pw / 90))).forEach((t) => {
      const x = Math.round(X(t)) + 0.5;
      c.beginPath(); c.moveTo(x, M.t); c.lineTo(x, M.t + ph); c.stroke();
      c.fillText(fmt(t), x, M.t + ph + 6);
    });
    c.textAlign = 'right'; c.textBaseline = 'middle';
    ticks(o.y0, o.y1, Math.max(3, Math.floor(ph / 50))).forEach((t) => {
      const y = Math.round(Y(t)) + 0.5;
      c.beginPath(); c.moveTo(M.l, y); c.lineTo(M.l + pw, y); c.stroke();
      c.fillText(fmt(t), M.l - 8, y);
    });
    c.textAlign = 'right'; c.textBaseline = 'bottom'; c.fillText(o.xlabel, M.l + pw, h - 1);
    c.save(); c.translate(12, M.t + ph / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(o.ylabel, 0, 0); c.restore();

    c.save(); c.beginPath(); c.rect(M.l, M.t, pw, ph); c.clip();
    (o.series || []).forEach((s) => {
      c.strokeStyle = tok(s.color); c.lineWidth = s.width || 1.5; c.globalAlpha = s.alpha ?? 1; c.setLineDash(s.dash || []);
      c.beginPath();
      if (s.i1 - s.i0 > pw * 2) { // many samples per pixel: draw min..max per column
        let col = -1, lo = 0, hi = 0, first = true;
        const flush = () => { if (col < 0) return; if (first) { c.moveTo(col, Y(lo)); first = false; } else c.lineTo(col, Y(lo)); c.lineTo(col, Y(hi)); };
        for (let i = s.i0; i < s.i1; i++) {
          const cx = Math.floor(X(s.x(i))), v = s.y[i];
          if (cx !== col) { flush(); col = cx; lo = hi = v; } else { if (v < lo) lo = v; if (v > hi) hi = v; }
        }
        flush();
      } else {
        for (let i = s.i0; i < s.i1; i++) { const px = X(s.x(i)), py = Y(s.y[i]); i === s.i0 ? c.moveTo(px, py) : c.lineTo(px, py); }
      }
      c.stroke();
    });
    c.setLineDash([]); c.globalAlpha = 1;
    (o.vlines || []).forEach((v) => {
      c.strokeStyle = tok(v.color); c.setLineDash([4, 4]); c.beginPath(); c.moveTo(X(v.x), M.t); c.lineTo(X(v.x), M.t + ph); c.stroke(); c.setLineDash([]);
    });
    (o.points || []).forEach((p) => {
      c.fillStyle = tok(p.color); c.beginPath(); c.arc(X(p.x), Y(p.y), p.r || 3.5, 0, 2 * Math.PI); c.fill();
      if (p.ring) { c.strokeStyle = tok(p.color); c.lineWidth = 1.5; c.beginPath(); c.arc(X(p.x), Y(p.y), p.r + 4, 0, 2 * Math.PI); c.stroke(); }
    });
    c.restore();
  }

  function legend(items) {
    $('legend').innerHTML = items.map(([color, text, kind]) =>
      `<span><i class="${kind || ''}" style="background:var(${color});color:var(${color})"></i>${text}</span>`).join('');
  }

  /* ---------------- text ---------------- */
  const kHz = (f) => String(+(f / 1000).toFixed(3)) + ' kHz';
  const dB = (x) => (x == null ? '—' : x > 60 ? '> 60 dB' : x < -60 ? '< −60 dB' : x.toFixed(1) + ' dB');

  const EXPLAIN = {
    am: ['Conventional AM', 'The message changes the <b>height</b> of the carrier. The outline of the wave (the envelope) is the message, so a simple envelope detector gets it back.',
      's(t) = [1 + μ m(t)] cos ω_c t\nη = μ²P_m / (1 + μ²P_m)\nSNR_out = η·γ',
      'Raise μ: more power goes into the message, so the output gets cleaner. Above μ = 1 the envelope crosses zero and the message comes back distorted.'],
    dsbsc: ['DSB-SC', 'Same as AM but the carrier is removed, so no power is wasted on it. The receiver must regenerate the carrier exactly (coherent detection).',
      's(t) = m(t) cos ω_c t\nSNR_out = γ', 'Look at the Spectrum tab: two sidebands and no line at the carrier.'],
    usb: ['SSB (upper sideband)', 'Both sidebands of AM carry the same information, so SSB sends only one. It uses half the bandwidth. Built with the Hilbert transform.',
      's(t) = m cos ω_c t − m̂ sin ω_c t\nSNR_out = γ', 'Switch to the lower sideband under More settings.'],
    lsb: ['SSB (lower sideband)', 'Both sidebands of AM carry the same information, so SSB sends only one. It uses half the bandwidth. Built with the Hilbert transform.',
      's(t) = m cos ω_c t + m̂ sin ω_c t\nSNR_out = γ', 'Switch to the upper sideband under More settings.'],
    vsb: ['VSB', 'Keeps one full sideband plus a small slice (a vestige) of the other. The filter is easier to build than for SSB, and it was used for analog TV.',
      'H(f_c + f) + H(f_c − f) = 1\nvestige f_v = 0.3·W\nSNR_out ≈ γ', 'In the Spectrum tab the lower sideband is shrunk, not removed.'],
    fm: ['FM', 'The message changes how <b>fast</b> the carrier oscillates. The height never changes. More swing (β) spreads the signal wider but removes more noise.',
      's(t) = cos(ω_c t + 2πΔf ∫m dt)\nβ = Δf / f_m\nB ≈ 2(β + 1) f_m   (Carson)\nSNR_out = 3D²P_m·γ, D = Δf/W',
      'Spectrum lines follow Bessel functions J_n(β). At β ≈ 2.4 the carrier line vanishes. Below about 15 dB channel SNR, FM breaks down (threshold).'],
    pm: ['PM', 'The message changes the <b>phase</b> of the carrier directly. PM and FM are close cousins: FM is PM of the integrated message, and PM is FM of the differentiated message.',
      's(t) = cos(ω_c t + k_p m(t))\nΔf = k_p·max|m′(t)| / 2π\nB ≈ 2(Δf + W)   (Carson)\nSNR_out = k_p²P_m·γ',
      'For a single tone PM looks just like FM, with the same Bessel lines J_n(k_p). The receiver is the FM discriminator followed by an integrator.'],
  };

  const SYNC_NOTE = {
    dsbsc: 'With a phase error φ the output shrinks to m(t)·cos φ, so SNR = γ·cos²φ. At 90° it vanishes. A frequency error makes it beat: m(t)·cos(2πΔf t).',
    usb: 'With a phase error φ the output is m cos φ ± m̂ sin φ. The m̂ part is distortion, so SNR = cos²φ / (sin²φ + 1/γ). A frequency error Δf shifts every message frequency by Δf: down for USB and up for LSB when the local carrier is too high. Voices sound like a cartoon duck.',
    vsb: 'A phase error lets part of the quadrature component leak into the output, so the message is distorted. A frequency error makes it beat.',
  };
  SYNC_NOTE.lsb = SYNC_NOTE.usb;

  function renderText(r) {
    const p = r.p;
    // index slider
    if (st.scheme === 'pm') {
      $('indexLabel').textContent = 'PM index k_p (rad)';
      $('indexVal').textContent = p.beta.toFixed(2);
      $('indexHint').textContent = `Phase swing ±${p.beta.toFixed(2)} rad; frequency swing Δf = ${kHz(r.deltaF)}`;
    } else if (st.scheme === 'fm') {
      $('indexLabel').textContent = 'FM index β';
      $('indexVal').textContent = p.beta.toFixed(2);
      $('indexHint').textContent = `Frequency swing Δf = β·f_m = ${kHz(r.deltaF)}`;
    } else if (st.scheme === 'am') {
      $('indexLabel').textContent = 'AM index μ';
      $('indexVal').textContent = p.mu.toFixed(2);
      $('indexHint').textContent = p.mu > 1 ? 'Over-modulated: the envelope crosses zero.' : p.mu === 1 ? '100% modulation.' : `${Math.round(p.mu * 100)}% modulation.`;
    } else {
      $('indexLabel').textContent = 'Modulation index';
      $('indexVal').textContent = '—';
      $('indexHint').textContent = 'No index here: the carrier is suppressed.';
    }
    $('snrVal').textContent = st.noise ? `${p.snr} dB` : 'off';
    ['fm', 'fc', 'W'].forEach((k) => { $(k + 'Val').textContent = kHz(p[k]); });
    $('phaseErrVal').textContent = `${st.phaseErr}°`;
    $('freqErrVal').textContent = `${st.freqErr} Hz`;
    const warns = r.warnings.filter((w) => !w.startsWith('Over-modulation'));
    $('warn').hidden = !warns.length; $('warn').textContent = warns.join(' ');

    // key numbers
    const cards = [];
    if (st.noise) cards.push(['Output SNR, measured', dB(r.snrOutDb), `channel SNR ${p.snr} dB`, true]);
    else cards.push(['Output quality, no noise', dB(r.distortionDb), 'turn on noise to test SNR', true]);
    cards.push(['Output SNR, theory', dB(r.snrTheoryDb), r.snrTheoryDb == null ? 'no single value: the output beats or is distorted' : (st.noise ? 'textbook formula' : `at ${p.snr} dB channel SNR`)]);
    cards.push(['Bandwidth used', kHz(r.bandOccupied), 'holds 99% of the power']);
    if (st.scheme === 'am') cards.push(['Power efficiency η', (100 * r.efficiency).toFixed(1) + ' %', 'share of power carrying the message']);
    else if (st.scheme === 'fm' || st.scheme === 'pm') cards.push(["Carson's rule", kHz(2 * (r.deltaF + p.fm)), 'predicted bandwidth, 2(Δf + f_m)']);
    else cards.push(['Carrier power', '0 %', 'carrier suppressed']);
    $('stats').innerHTML = cards.map(([k, v, s, hl]) =>
      `<div class="stat${hl ? ' hl' : ''}"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${s}</div></div>`).join('');

    const e = EXPLAIN[key()];
    let extra = '';
    if (SYNC_NOTE[key()]) extra = `<h2 style="margin-top:14px">Receiver carrier errors</h2><p>${SYNC_NOTE[key()]}</p>`;
    if (st.scheme === 'am') extra = '<p>The envelope detector needs no local carrier, so carrier phase and frequency errors do not affect it.</p>';
    if (st.scheme === 'fm') extra = `<h2 style="margin-top:14px">Pre-emphasis</h2><p>FM noise grows with frequency. Boosting high message frequencies before sending (1 + jf/f₁, f₁ = ${Math.round(DSP.F1_PE)} Hz) and cutting them after the discriminator removes more noise than signal. ${st.preemph ? 'It is on now.' : 'Turn it on under More settings.'}</p>`;
    $('explain').innerHTML = `<h2>${e[0]}</h2><p>${e[1]}</p><div class="eq">${e[2]}</div><p>${e[3]}</p>${extra}`;
  }

  /* ---------------- views ---------------- */
  let last = null, sweepKey = '', sweepPts = [], timer = 0;

  function draw(r) {
    const p = r.p;
    const nWin = Math.min(N, Math.round((FS * 2) / r.msg.fLow));
    const tx = (i) => (i / FS) * 1000;
    const ex = $('extra');
    ex.innerHTML = '';

    if (st.tab === 'wave') {
      let peak = 1.2; for (let i = 0; i < nWin; i++) peak = Math.max(peak, Math.abs(r.received[i]) * 1.05);
      const series = [];
      if (st.noise) series.push({ y: r.received, x: tx, i0: 0, i1: nWin, color: '--noise', width: 1, alpha: 0.7 });
      series.push({ y: r.s, x: tx, i0: 0, i1: nWin, color: '--mod', width: 1.3 });
      const lg = [['--mod', 'transmitted signal']];
      if (st.noise) lg.push(['--noise', 'received (with noise)']);
      if (st.scheme === 'am' || st.scheme === 'dsbsc') {
        const env = r.msg.m.map((v) => (st.scheme === 'am' ? 1 + p.mu * v : v));
        series.push({ y: env, x: tx, i0: 0, i1: nWin, color: '--msg', width: 2, dash: [6, 4] });
        series.push({ y: env.map((v) => -v), x: tx, i0: 0, i1: nWin, color: '--msg', width: 2, dash: [6, 4] });
        lg.push(['--msg', st.scheme === 'am' ? 'envelope 1 + μ·m(t)' : '± m(t)', 'dash']);
      } else {
        series.push({ y: r.msg.m, x: tx, i0: 0, i1: nWin, color: '--msg', width: 2, dash: [6, 4] });
        lg.push(['--msg', 'message m(t)', 'dash']);
      }
      plot({ x0: 0, x1: tx(nWin), y0: -peak, y1: peak, xlabel: 'time (ms)', ylabel: 'amplitude', series });
      legend(lg);
      $('caption').textContent = st.scheme === 'am'
        ? (p.mu > 1 ? 'The envelope dips below zero. An envelope detector cannot follow that, so the recovered message will be clipped.' : 'The outline of the carrier follows the message. That is what the envelope detector reads.')
        : st.scheme === 'pm' ? 'The phase follows the message, so the carrier runs fastest where the message rises fastest (not where it is highest, as in FM).'
        : st.scheme === 'fm' ? 'Where the message is high, the carrier oscillates faster; where it is low, slower. Lower the carrier frequency under More settings to see this clearly.'
        : st.scheme === 'dsbsc' ? 'Without a carrier, the envelope is |m(t)|. Where m(t) changes sign, the carrier phase flips, so an envelope detector would fail.'
        : 'The envelope no longer looks like the message, so a coherent detector (a local copy of the carrier) is needed.';
    }

    if (st.tab === 'spec') {
      const [lo, hi] = r.band;
      const span = Math.max(hi - lo, 4000);
      const f0 = Math.max(0, lo - 0.6 * span), f1 = Math.min(FS / 2, hi + 0.6 * span);
      const k0 = Math.floor(f0 / DF), k1 = Math.ceil(f1 / DF) + 1;
      const db = st.scale === 'db';
      const T = db ? (a) => Math.max(20 * Math.log10(a + 1e-12), -110) : (a) => a;
      let maxA = 0; for (let k = k0; k < k1; k++) maxA = Math.max(maxA, r.spectrum[k]);
      const series = [];
      if (r.spectrumRx) series.push({ y: r.spectrumRx.map(T), x: (k) => (k * DF) / 1000, i0: k0, i1: k1, color: '--noise', width: 1, alpha: 0.8 });
      series.push({ y: r.spectrum.map(T), x: (k) => (k * DF) / 1000, i0: k0, i1: k1, color: '--mod', width: 1.6 });
      plot({ x0: f0 / 1000, x1: f1 / 1000, y0: db ? -100 : 0, y1: db ? 5 : maxA * 1.12, xlabel: 'frequency (kHz)',
        ylabel: db ? 'amplitude (dB)' : 'amplitude', bands: [[Math.max(lo, 0) / 1000, hi / 1000]], series });
      const lg = [['--mod', 'transmitted spectrum']];
      if (r.spectrumRx) lg.push(['--noise', 'received (with noise)']);
      lg.push(['--band', 'receiver filter', 'box']);
      legend(lg);
      $('caption').textContent = (st.scheme === 'fm' || st.scheme === 'pm')
        ? `Sideband lines sit at f_c ± n·f_m. Their heights are Bessel values J_n(${st.scheme === 'pm' ? 'k_p' : 'β'}). Measured bandwidth ${kHz(r.bandOccupied)}; Carson's rule says ${kHz(2 * (r.deltaF + p.fm))}.`
        : st.scheme === 'am' ? 'A tall carrier line in the middle, with one sideband on each side at height μ/2.'
        : 'Each line is one frequency in the signal. Compare which sidebands are present for each type.';
      let html = `<div class="row"><span class="label" style="margin:0">Scale</span><span class="mini" id="scale"><button data-v="db" aria-pressed="${db}">dB</button><button data-v="lin" aria-pressed="${!db}">Linear</button></span></div>`;
      if (r.lines.length) {
        html += '<details style="margin-top:8px"><summary style="cursor:pointer;font-size:14px;color:var(--muted)">Line-by-line check against theory</summary><div class="tbl"><table><tr><th>Line</th><th>Frequency</th><th>Theory</th><th>Measured</th><th>Error</th></tr>' +
          r.lines.map((l) => { const e = Math.abs(l.measured - l.a); return `<tr><td>${l.label}</td><td>${kHz(l.f)}</td><td>${l.a.toFixed(4)}</td><td>${l.measured.toFixed(4)}</td><td class="${e < 1e-3 ? 'ok' : ''}">${e.toExponential(1)}</td></tr>`; }).join('') +
          '</table></div></details>';
      }
      ex.innerHTML = html;
      $('scale').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { st.scale = b.dataset.v; update(); } });
    }

    if (st.tab === 'out') {
      plot({ x0: 0, x1: tx(nWin), y0: -1.6, y1: 1.6, xlabel: 'time (ms)', ylabel: 'amplitude', series: [
        { y: r.msg.m, x: tx, i0: 0, i1: nWin, color: '--msg', width: 3, alpha: 0.5 },
        { y: r.output, x: tx, i0: 0, i1: nWin, color: '--out', width: 1.6 }] });
      legend([['--msg', 'original message'], ['--out', 'recovered by the receiver']]);
      const syncTxt = st.freqErr ? `, with the local carrier ${st.freqErr} Hz off` : st.phaseErr ? `, with the local carrier ${st.phaseErr}° out of phase` : '';
      $('caption').textContent = (st.scheme === 'am' ? 'Envelope detector' : st.scheme === 'fm' ? (st.preemph ? 'FM discriminator + de-emphasis' : 'FM discriminator') : st.scheme === 'pm' ? 'FM discriminator + integrator' : 'Coherent detector') + (DSP.isCoherent(key()) ? syncTxt : '') +
        (st.noise ? `. With ${p.snr} dB channel SNR the output SNR is ${dB(r.snrOutDb)} (theory ${dB(r.snrTheoryDb)}).` : `. With no noise, output quality is ${dB(r.distortionDb)}.`);
    }

    if (st.tab === 'snr') drawSweep(r);
  }

  function drawSweep(r) {
    if (st.tab !== 'snr') return;
    const p = r.p;
    let yMax = 20, yMin = -10;
    sweepPts.forEach((q) => { yMax = Math.max(yMax, q.out, q.theory ?? -99); yMin = Math.min(yMin, q.out); });
    const hasTheory = sweepPts.length && sweepPts.every((q) => q.theory != null);
    yMax = Math.min(yMax, 90) + 5; yMin = Math.max(yMin, -30) - 2;
    const points = sweepPts.map((q) => ({ x: q.in, y: q.out, color: '--out' }));
    if (st.noise && r.snrOutDb != null) points.push({ x: p.snr, y: r.snrOutDb, color: '--mod', r: 4.5, ring: true });
    plot({ x0: 0, x1: 50, y0: yMin, y1: yMax, xlabel: 'channel SNR γ (dB)', ylabel: 'output SNR (dB)',
      series: hasTheory ? [{ y: Float64Array.from(sweepPts.map((q) => q.theory)), x: (i) => sweepPts[i].in, i0: 0, i1: sweepPts.length, color: '--theory', width: 2 }] : [],
      vlines: st.noise ? [{ x: p.snr, color: '--mod' }] : [], points });
    legend([...(hasTheory ? [['--theory', 'theory']] : []), ['--out', 'measured (average of 3 runs)', 'dot'], ['--mod', 'your current setting', 'dot']]);
    $('extra').innerHTML = '<div class="row"><span class="hint" style="margin:0">Data for this curve, as CSV:</span><button class="btn" id="copyCsv">Copy CSV</button></div>';
    $('copyCsv').addEventListener('click', async (e) => {
      const csv = 'channel_snr_db,output_snr_measured_db,output_snr_theory_db\n' + sweepPts.map((q) => [q.in, q.out.toFixed(2), q.theory == null ? '' : q.theory.toFixed(2)].join(',')).join('\n');
      try { await navigator.clipboard.writeText(csv); e.target.textContent = 'Copied'; } catch (err) { e.target.textContent = 'Copy blocked'; }
      setTimeout(() => { e.target.textContent = 'Copy CSV'; }, 1500);
    });
    $('caption').textContent = st.freqErr ? 'With a carrier frequency error the output does not match the message at any noise level.'
      : st.scheme === 'fm'
      ? 'Measured points follow the theory line until about 15 dB. Below that FM collapses: this is the threshold effect.'
      : st.scheme === 'am' && p.mu > 1 ? 'Over-modulation adds distortion, so the measured output stops improving no matter how little noise there is.'
      : 'Each point runs the full chain with fresh noise and measures how clean the output is.';
  }

  function scheduleSweep(p) {
    const k = ['scheme', 'msg', 'fm', 'fc', 'W', 'mu', 'beta', 'seed', 'phaseErr', 'freqErr', 'preemph'].map((x) => p[x]).join('|');
    if (k === sweepKey) return;
    sweepKey = k; clearTimeout(timer);
    timer = setTimeout(() => { sweepPts = DSP.sweep(p, 0, 50, 2.5, 3); if (last) drawSweep(last); }, 120);
  }

  function update() {
    syncControls();
    const r = DSP.simulate({ scheme: key(), msg: st.msg, fm: st.fm, fc: st.fc, W: st.W, mu: st.mu, beta: st.beta,
      noise: st.noise, snr: st.snr, seed: st.seed, phaseErr: st.phaseErr, freqErr: st.freqErr, preemph: st.preemph });
    last = r;
    renderText(r);
    draw(r);
    scheduleSweep(r.p);
  }

  /* ---------------- audio ---------------- */
  // The simulation block is 40 ms and every signal repeats exactly inside it, so
  // looping the block plays a seamless tone. Every message is band-limited to
  // W ≤ 8 kHz, so keeping every 8th sample (51.2 kHz) loses nothing audible.
  let actx = null, src = null;
  function stopAudio() { if (src) { try { src.stop(); } catch (e) {} src = null; } }
  function play(which) {
    if (!last) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      stopAudio();
      const D = 8, rate = FS / D, n = N / D;
      const x = which === 'msg' ? last.msg.m : last.output;
      const buf = actx.createBuffer(1, n, rate), ch = buf.getChannelData(0);
      for (let i = 0; i < n; i++) ch[i] = Math.max(-1, Math.min(1, 0.4 * x[i * D]));
      src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
      src.connect(actx.destination); src.start(); src.stop(actx.currentTime + 3);
      $('audioNote').textContent = which === 'msg' ? 'Playing the message for 3 s.' : 'Playing the receiver output for 3 s.';
    } catch (e) { $('audioNote').textContent = 'Audio is blocked in this browser.'; }
  }
  $('playMsg').addEventListener('click', () => play('msg'));
  $('playOut').addEventListener('click', () => play('out'));
  $('stopAudio').addEventListener('click', () => { stopAudio(); $('audioNote').textContent = ''; });

  const redraw = () => last && draw(last);
  new ResizeObserver(redraw).observe($('plot'));
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redraw);
  new MutationObserver(redraw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  update();
})();
