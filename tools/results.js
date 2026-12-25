// Produces the result tables used in the reports (mid-term and final).
// Run: node tools/results.js   (prints JSON to stdout)
// Each noisy figure is the average of 8 independent noise samples.
const D = require('../dsp.js');
const base = { msg: 'tone', fm: 1000, fc: 20000, W: 4000, noise: true };
const avg = (p) => {
  let s = 0; const runs = 8;
  for (let seed = 1; seed <= runs; seed++) s += D.simulate({ ...base, ...p, seed }).snrOutDb;
  return s / runs;
};
const one = (p) => D.simulate({ ...base, ...p });

const out = {};

out.am = [0.25, 0.5, 0.75, 1.0, 1.25].map((mu) => {
  const r = one({ scheme: 'am', mu, snr: 30 });
  return { mu, eta: 100 * r.efficiency, theory: r.snrTheoryDb, measured: avg({ scheme: 'am', mu, snr: 30 }), clean: r.distortionDb };
});

out.fm = [0.5, 1, 2, 5].map((beta) => {
  const r = one({ scheme: 'fm', beta, snr: 30 });
  return { beta, carson: 2 * (beta + 1) * base.fm, bw99: r.bandOccupied, theory: r.snrTheoryDb, measured: avg({ scheme: 'fm', beta, snr: 30 }) };
});

out.schemes = ['am', 'dsbsc', 'usb', 'lsb', 'vsb', 'fm'].map((scheme) => {
  const p = { scheme, mu: 1, beta: 5, snr: 20 };
  const r = one(p);
  return { scheme: D.SCHEMES[scheme], bw: r.bandTheory, theory: r.snrTheoryDb, measured: avg(p) };
});

out.threshold = [5, 10, 15, 20, 25, 30].map((snr) => {
  const fm = one({ scheme: 'fm', beta: 5, snr });
  const am = one({ scheme: 'am', mu: 1, snr });
  return { snr, fmTheory: fm.snrTheoryDb, fmMeasured: avg({ scheme: 'fm', beta: 5, snr }),
    amTheory: am.snrTheoryDb, amMeasured: avg({ scheme: 'am', mu: 1, snr }) };
});

out.bessel = one({ scheme: 'fm', beta: 2, noise: false }).lines
  .filter((l) => l.f >= base.fc)
  .map((l) => ({ label: l.label, theory: l.a, measured: l.measured }));

out.preemph = [1, 2, 5].map((beta) => {
  const p = { scheme: 'fm', beta, snr: 30 };
  const off = one(p), on = one({ ...p, preemph: true });
  return { beta, theoryOff: off.snrTheoryDb, measuredOff: avg(p), theoryOn: on.snrTheoryDb, measuredOn: avg({ ...p, preemph: true }) };
});

out.pm = [0.5, 1, 2, 3].map((beta) => {
  const p = { scheme: 'pm', beta, snr: 30 };
  const r = one(p);
  return { kp: beta, carson: 2 * (r.deltaF + base.fm), bw99: r.bandOccupied, theory: r.snrTheoryDb, measured: avg(p) };
});

out.sync = [0, 15, 30, 45, 60, 75].map((phaseErr) => {
  const d = { scheme: 'dsbsc', phaseErr, snr: 30 }, s = { scheme: 'usb', phaseErr, snr: 30 };
  return { phaseErr, dsbTheory: one(d).snrTheoryDb, dsbMeasured: avg(d), ssbTheory: one(s).snrTheoryDb, ssbMeasured: avg(s) };
});

console.log(JSON.stringify(out, null, 1));
