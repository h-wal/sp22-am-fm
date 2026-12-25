# AM/FM Signal Lab (SP22)

A web app that simulates analog modulation: AM, DSB-SC, SSB (upper and lower), VSB, FM and PM.
Change the modulation index, the noise level or the receiver's carrier error. You see the waveform, the
spectrum, the recovered message and the output SNR, each next to the textbook prediction. You can also
listen to the message and the receiver output.

EE4999 Signal Processing project, IIT Madras BS Electronic Systems, Term T3 2026.
Harsh Agarwal, 23f3000123.

## Run it

- **Online:** https://h-wal.github.io/sp22-am-fm/v2/
- **Offline:** open `v2/index.html` in any browser (double-click it). It is one self-contained file, so it
  needs no install and no internet.

## Run the tests and reproduce the results

You need Node.js 18 or newer. Nothing else is installed.

```bash
node --test tools/test.js      # 17 tests of the engine (about 5 s)
node tools/results.js > tools/results.json   # result tables used in the report
node tools/figures.js          # report charts (report/fig-*.svg) and sample-data/*.csv
```

To rebuild the app after editing `v2/page.html`, `v2/ui.js` or `dsp.js`:

```bash
python3 v2/build.py            # writes v2/index.html
```

To retake the report screenshots and print the report and slides to PDF (macOS, Google Chrome):

```bash
node tools/chrome.js shots     # report/img/*.png
node tools/chrome.js pdf       # report/final/*.pdf (fills in report/final/details.json)
```

## Files

| File | What it does |
|------|--------------|
| `dsp.js` | The signal-processing engine: FFT, filters, Hilbert transform, modulators, AWGN channel, receivers, SNR, theory |
| `v2/page.html`, `v2/ui.js` | The app's page and its controls, plots, explanations and audio |
| `v2/build.py` → `v2/index.html` | Joins the engine and the page into one file: this is the app |
| `tools/test.js` | 17 automated tests |
| `tools/results.js`, `tools/results.json` | Result tables for the report |
| `tools/figures.js` | Charts for the report, and the CSV files in `sample-data/` |
| `tools/chrome.js`, `tools/pdfkit.swift` | Screenshots and PDF printing (macOS helpers) |
| `sample-data/` | Averaged SNR curves (CSV) and all result tables (JSON) |
| `report/final/` | Final report and slides: HTML sources and PDFs |
| `report/report.html`, `report/SP22-midterm-report.pdf` | Mid-term report |
| `VIDEO-SCRIPT.md` | Script for the demo video |
| `VIVA-NOTES.md` | Speaker notes and viva preparation |
| `index.html`, `app.js`, `style.css` | First version of the app (kept for history). The current app is `v2/`. |

See `DEPENDENCIES.md` for what each step needs.
