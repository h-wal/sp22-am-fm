# SP22 AM/FM Signal Lab

A web app that simulates analog modulation (AM, DSB-SC, SSB, VSB, FM, PM). It shows the waveform, the spectrum,
the recovered message and the output SNR, each next to the textbook prediction.

- Course: EE4999 Signal Processing, IIT Madras BS Electronic Systems, Term T3 2026. Individual project.
- Author: Harsh Agarwal, 23f3000123. Instructor: Vishal. Submission date: 27-12-2026.
- Live app: https://h-wal.github.io/sp22-am-fm/v2/ (GitHub Pages, served from `main` at the repo root).
- **The repo is public.** Everything you commit can be read by anyone, including classmates.

## Skills to load (required)

Load these with the Skill tool before the matching work. They are not optional.

| Work | Skill | Why |
|---|---|---|
| Any change to how the app looks: `v2/page.html` styles, layout, copy, the plot frame | `frontend-design:frontend-design` | Gives the app its own look instead of a template look. Plan tokens first, then build, then screenshot and critique. |
| Any plot or chart: the canvas plots in `v2/ui.js`, the report charts in `tools/figures.js` | `dataviz` | Colour by job, thin marks, legends, one axis. Run its palette validator on any new plot colours (light and dark). |
| The app's own design kit | `sp22-design` (project skill in `.claude/skills/sp22-design/`) | The chosen colours, type and layout for this app. Read it before touching the UI so changes stay consistent. |
| Saying any work is finished | `superpowers:verification-before-completion` | Run the tests, rebuild, and look at the result before claiming it works. |
| A wrong number or a crash in the engine | `superpowers:systematic-debugging` | Find the cause before changing `dsp.js`. |

## Commands

```bash
node --test tools/test.js                    # 17 engine tests (about 5 s). Must stay green.
python3 v2/build.py                          # rebuild v2/index.html (the app) from dsp.js + page.html + ui.js
node tools/results.js > tools/results.json   # result tables used in the report
node tools/figures.js                        # report charts + sample-data/*.csv
node tools/chrome.js shots                   # report/img/*.png screenshots (macOS, Chrome)
node tools/chrome.js pdf                     # report/final/*.pdf, fills report/final/details.json
```

## Rules

1. **No libraries.** The FFT, filters, Hilbert transform and Bessel functions are written by hand in `dsp.js`.
   The app is one self-contained HTML file. It must still work offline: a web font may be loaded, but there must be
   a system-font fallback.
2. **Every number must match theory.** If you change `dsp.js`, run the tests, regenerate `results.json` and the
   charts, and update the report tables that use them. Never edit a test to make it pass.
3. **A UI change touches more than the app.** After changing `v2/page.html` or `v2/ui.js`:
   1. `python3 v2/build.py`
   2. `node tools/chrome.js shots`, then look at the new screenshots
   3. `node tools/chrome.js pdf` (report and slides use those screenshots)
   4. Update `VIDEO-SCRIPT.md` and `VIVA-NOTES.md` if they name a colour, label or control that changed
   5. Copy the PDFs into `submission/` and rebuild `submission/SP22-source-code.zip`
   6. Commit and push to `main`; GitHub Pages redeploys in about a minute. Check the live link afterwards.
4. **The report must stay true.** It describes what the code does. If behaviour changes, change the text.
5. **Writing:** simple English, short sentences. No AI attribution lines in commits.
