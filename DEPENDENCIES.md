# Dependencies

The project uses **no third-party packages**. There is no `package.json` and nothing to install with npm or pip.
The FFT, filters, Hilbert transform and Bessel functions are written from scratch in `dsp.js`.

| Task | What you need |
|------|---------------|
| Use the app | Any modern browser: Chrome, Edge, Firefox or Safari, on desktop, Android or iOS |
| Run the tests and result scripts | Node.js 18 or newer (uses the built-in `node:test` and `node:assert`) |
| Rebuild `v2/index.html` | Python 3 (standard library only) |
| Retake screenshots, print the PDFs | macOS with Google Chrome and the Xcode command-line tools (for `swift`) |

Browser features used by the app: SVG, the Web Audio API (for the Listen buttons) and the Clipboard API (for Copy CSV).
