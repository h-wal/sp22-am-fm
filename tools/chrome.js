// Drives headless Chrome over the DevTools protocol (no npm packages).
// Used to take cropped screenshots of the app and to print the report and slides to PDF.
//
//   node tools/chrome.js shots     -> report/img/*.png  (cropped app screenshots)
//   node tools/chrome.js pdf       -> report/final/*.pdf
//   node tools/chrome.js page <file|url> <out.png> [w] [h] [light|dark]  -> one viewport screenshot
//
// Needs Google Chrome installed at the usual macOS path (or set CHROME=/path/to/chrome).
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function startChrome() {
  const port = 9300 + Math.floor(Math.random() * 500);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sp22-chrome-'));
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--remote-debugging-port=${port}`,
    `--user-data-dir=${dir}`, '--blink-settings=preferredColorScheme=1', 'about:blank'], { stdio: 'ignore' });
  let ws;
  for (let i = 0; i < 50 && !ws; i++) {
    await sleep(200);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) ws = page.webSocketDebuggerUrl;
    } catch (_) { /* not up yet */ }
  }
  if (!ws) throw new Error('Chrome did not start');
  const sock = new WebSocket(ws);
  await new Promise((res, rej) => { sock.onopen = res; sock.onerror = rej; });
  let id = 0; const waiting = new Map(); const events = [];
  sock.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && waiting.has(msg.id)) { const { res, rej } = waiting.get(msg.id); waiting.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
    else if (msg.method) events.push(msg.method);
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const k = ++id; waiting.set(k, { res, rej }); sock.send(JSON.stringify({ id: k, method, params })); });
  const close = () => { sock.close(); proc.kill(); };
  await send('Page.enable');
  const open = async (url, wait = 1500) => {
    events.length = 0;
    await send('Page.navigate', { url });
    for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
    await send('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true });
    await sleep(wait);
  };
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value;
  return { send, open, evaluate, close };
}

/* ---------------- cropped app screenshots ---------------- */

const SHOTS = [
  // name, hash, what to crop
  ['am-wave', 'scheme=am&mu=0.6&tab=wave&snr=25', 'main'],
  ['am-over', 'scheme=am&mu=1.25&tab=out&noise=0', 'main'],
  ['ssb-spec', 'scheme=ssb&msg=two&tab=spec&noise=0', 'main'],
  ['fm-spec', 'scheme=fm&beta=2&tab=spec&noise=0', 'main'],
  ['pm-spec', 'scheme=pm&beta=2&tab=spec&noise=0', 'main'],
  ['dsb-phase', 'scheme=dsbsc&phaseErr=60&tab=out&snr=30', 'main'],
  ['ssb-freq', 'scheme=ssb&freqErr=50&tab=out&noise=0', 'main'],
  ['fm-pre-snr', 'scheme=fm&beta=5&preemph=1&tab=snr&snr=25', 'main'],
  ['controls', 'scheme=fm&beta=5&preemph=1&tab=wave&snr=25&open=1', 'controls'],
  ['plot-fm-spec', 'scheme=fm&beta=2&tab=spec&noise=0', 'plot'],
  ['plot-fm-snr', 'scheme=fm&beta=5&tab=snr&snr=25', 'plot'],
  ['plot-ssb-phase', 'scheme=ssb&phaseErr=30&tab=out&snr=30', 'plot'],
];

async function shots() {
  const out = path.join(ROOT, 'report', 'img');
  fs.mkdirSync(out, { recursive: true });
  const c = await startChrome();
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1300, height: 1400, deviceScaleFactor: 2, mobile: false });
  const page = 'file://' + path.join(ROOT, 'v2', 'index.html');
  for (const [name, hash, what] of SHOTS) {
    await c.open(`${page}?v=${name}#${hash}`, 1200);
    const r = await c.evaluate(`(() => {
      const box = (el) => el.getBoundingClientRect();
      const what = ${JSON.stringify(what)};
      let a, b;
      if (what === 'controls') { a = box(document.querySelector('.panel')); b = a; }
      else if (what === 'page') { a = box(document.querySelector('.wrap')); b = a; }
      else if (what === 'plot') { a = box(document.getElementById('plot')); b = box(document.getElementById('legend')); }
      else { // plot panel on the left, controls and key numbers on the right
        const p = box(document.getElementById('plot').closest('.panel')), k = box(document.getElementById('stats')), q = box(document.querySelector('.controls'));
        a = { left: p.left, top: Math.min(p.top, q.top), right: k.right, bottom: Math.max(p.bottom, k.bottom) }; b = a; }
      return { x: Math.min(a.left, b.left) - 4, y: a.top - 4, w: Math.max(a.right, b.right) - Math.min(a.left, b.left) + 8, h: Math.max(a.bottom, b.bottom) - a.top + 8 };
    })()`);
    const img = await c.send('Page.captureScreenshot', { format: 'png', clip: { x: r.x, y: r.y, width: r.w, height: r.h, scale: 1 }, captureBeyondViewport: true });
    fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(img.data, 'base64'));
    console.log('shot', name, Math.round(r.w), 'x', Math.round(r.h));
  }
  // The whole app as a browser window shows it (Figure 5.1): a plain viewport capture, no crop.
  await c.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 940, deviceScaleFactor: 2, mobile: false });
  await c.open(`${page}?v=full#scheme=am&mu=0.6&tab=wave&snr=25`, 1200);
  const full = await c.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(out, 'full.png'), Buffer.from(full.data, 'base64'));
  console.log('shot full 1440 x 940');
  c.close();
}

/* ---------------- PDFs ---------------- */

const { execFileSync } = require('child_process');
const pdfkit = (...args) => execFileSync('swift', [path.join(__dirname, 'pdfkit.swift'), ...args], { encoding: 'utf8' }).trim();

/** Replaces {{KEY}} with values from report/final/details.json. Empty values become a yellow "to fill" box. */
function fillDetails(html, details) {
  return html.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => {
    const v = (details[k] || '').trim();
    if (!v) return `<span class="fill">[to fill: ${k.toLowerCase().replace(/_/g, ' ')}]</span>`;
    return /^https?:\/\//.test(v) ? `<a href="${v}">${v}</a>` : v;
  });
}

/** Contents entries from the report's own headings: chapters (h1) and sections (h2). */
function tocEntries(html) {
  const plain = (t) => t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const out = [];
  const re = /<section class="chapter[^"]*" id="([^"]+)"[\s\S]*?(?=<section |<\/body>)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[1] === 'toc-page') continue;
    const sec = m[0];
    const cn = (sec.match(/<div class="cn">Chapter (\d+)<\/div>/) || [])[1];
    const title = plain(sec.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
    out.push({ level: 1, num: cn || '', title, find: cn ? `Chapter ${cn}${title}` : title });
    for (const h of sec.matchAll(/<h2 id="[^"]+"><span class="n">([\d.]+)<\/span>([\s\S]*?)<\/h2>/g)) {
      out.push({ level: 2, num: h[1], title: plain(h[2]), find: h[1] + plain(h[2]) });
    }
  }
  return out;
}
const tocHtml = (entries, pages) => entries.map((e, i) =>
  `<div class="${e.level === 1 ? 'c' : 's'}"><span class="t"><span class="n">${e.num}</span>${e.title.replace(/&/g, '&amp;')}</span><span class="dots"></span><span class="pg">${pages ? pages[i] : '00'}</span></div>`).join('\n');

async function printPdf(c, file, opts) {
  await c.open('file://' + file, 2500);
  const res = await c.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true, ...opts });
  return Buffer.from(res.data, 'base64');
}

async function pdf() {
  const dir = path.join(ROOT, 'report', 'final');
  const details = JSON.parse(fs.readFileSync(path.join(dir, 'details.json'), 'utf8'));
  const c = await startChrome();
  const tmp = (name) => path.join(dir, '.build-' + name);
  const footer = {
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font-family:\'CMU Serif\',\'Times New Roman\',serif;font-size:10.5px;color:#000"><span class="pageNumber"></span></div>',
  };

  // Report: pass 1 finds the page of every heading, pass 2 writes those numbers into the contents.
  if (fs.existsSync(path.join(dir, 'report.html'))) {
    const html = fillDetails(fs.readFileSync(path.join(dir, 'report.html'), 'utf8'), details);
    const entries = tocEntries(html);
    let pages = null;
    for (let pass = 1; pass <= 2; pass++) {
      fs.writeFileSync(tmp('report.html'), html.replace('<!--TOC-->', tocHtml(entries, pages)));
      fs.writeFileSync(tmp('title.pdf'), await printPdf(c, tmp('report.html'), { pageRanges: '1', displayHeaderFooter: false }));
      fs.writeFileSync(tmp('body.pdf'), await printPdf(c, tmp('report.html'), { pageRanges: '2-', ...footer }));
      // The contents may run over more than one page: start the search where the abstract text begins.
      const start = pdfkit('find', tmp('body.pdf'), '1', 'Amplitude and frequency modulation are usually taught');
      // Body page i (1-based) is page i + 1 of the whole document, which is the number in its footer.
      const found = pdfkit('find', tmp('body.pdf'), start, ...entries.map((e) => e.find)).split('\n').map(Number);
      found.forEach((f, i) => { if (f < 0) console.warn('heading not found in PDF:', entries[i].find); });
      pages = found.map((f) => (f < 0 ? '?' : String(f + 1)));
    }
    pdfkit('merge', path.join(dir, 'SP22-final-report.pdf'), tmp('title.pdf'), tmp('body.pdf'));
    console.log('pdf SP22-final-report.pdf,', pdfkit('pages', path.join(dir, 'SP22-final-report.pdf')), 'pages');
  }

  if (fs.existsSync(path.join(dir, 'slides.html'))) {
    fs.writeFileSync(tmp('slides.html'), fillDetails(fs.readFileSync(path.join(dir, 'slides.html'), 'utf8'), details));
    fs.writeFileSync(path.join(dir, 'SP22-presentation.pdf'), await printPdf(c, tmp('slides.html'), { displayHeaderFooter: false }));
    console.log('pdf SP22-presentation.pdf,', pdfkit('pages', path.join(dir, 'SP22-presentation.pdf')), 'pages');
  }
  c.close();
  for (const f of fs.readdirSync(dir)) if (f.startsWith('.build-')) fs.unlinkSync(path.join(dir, f));
}

/* ---------------- one page screenshot (design checks) ---------------- */

async function page(src, out, width = 1440, height = 900, scheme = 'light') {
  const c = await startChrome();
  await c.send('Emulation.setDeviceMetricsOverride', { width: +width, height: +height, deviceScaleFactor: 1, mobile: +width < 600 });
  await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
  const url = /^https?:|^file:/.test(src) ? src : 'file://' + path.resolve(src);
  await c.open(url, 1500);
  const img = await c.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(out, Buffer.from(img.data, 'base64'));
  console.log('page', out);
  c.close();
}

const what = process.argv[2];
(what === 'shots' ? shots() : what === 'pdf' ? pdf() : what === 'page' ? page(...process.argv.slice(3))
  : Promise.reject(new Error('usage: node tools/chrome.js shots|pdf|page <file|url> <out.png> [width] [height] [light|dark]')))
  .catch((e) => { console.error(e.message); process.exit(1); });
