# AM / FM Modulation Lab (SP22)

A web app that simulates AM variants (AM, DSB-SC, SSB upper/lower, VSB) and FM.
You can change the modulation index and see the waveform, spectrum, demodulated output and SNR.

## Run it
**Live:** https://h-wal.github.io/sp22-am-fm/

Open `index.html` in any browser (double-click it). No install and no internet needed.
On a phone, host the folder anywhere (for example GitHub Pages) and open the link.

## Files
| File | What it does |
|------|--------------|
| `index.html`, `style.css` | Page layout |
| `app.js` | Controls and the five plots |
| `dsp.js` | The signal processing: FFT, Hilbert transform, modulators, detectors, noise, SNR |
| `tools/results.js` | Prints the result tables used in the report (`node tools/results.js`) |
| `report/report.html` → `report/SP22-midterm-report.pdf` | Mid-term report |
| `VIDEO-SCRIPT.md` | Script for the 3–5 minute demo video |

## Rebuild the report PDF
```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --no-pdf-header-footer --print-to-pdf=report/SP22-midterm-report.pdf "file://$PWD/report/report.html"
```
