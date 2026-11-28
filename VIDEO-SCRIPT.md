# SP22 mid-term video demo — script (about 4 minutes)

**How to record (Mac):** open the app in Chrome — https://h-wal.github.io/sp22-am-fm/ (or the local `index.html`). Make the window full screen.
Press **Cmd + Shift + 5**, choose "Record Entire Screen", and turn on the microphone in "Options".
Press the stop button in the menu bar when you finish. The video is saved to the Desktop.

**Tip:** each step below has a link-style "settings" line. Paste it after `index.html` in the address bar
to jump straight to that view (or just move the sliders by hand — that looks better on video).

---

## 0:00 – 0:30 · Introduction

> "Hi, I'm Harsh Agarwal, roll number 23f3000123. My project is SP22: a web app for AM and FM modulation and demodulation.
> It runs in any browser, including phones, with no installation. Everything — the FFT, the filters, the modulators
> and demodulators — is written from scratch in JavaScript."

Point at the chain at the top: *message → modulator → channel + noise → receiver filter → detector → output*.

## 0:30 – 1:30 · Conventional AM and the modulation index

Settings: `#scheme=am&msg=tone&fm=1000&fc=20000&W=4000&mu=0.5&noise=0&snr=25&scale=lin`

> "This is conventional AM. The message is a 1 kHz tone on a 20 kHz carrier."

- Point at plot 2: "The dashed red line is the envelope, 1 + μ·m(t). The envelope detector follows this shape."
- Point at the spectrum: "We see the carrier at 20 kHz and two sidebands at 19 and 21 kHz. Theory says each
  sideband is μ/2. The table below shows measured equals theory to 15 decimal places."
- **Slowly drag μ from 0.2 up to 1.0.** "As μ grows, the sidebands grow and the efficiency η rises, up to 33% at μ = 1."
- **Drag μ to 1.25.** "Now we are over-modulated. The envelope crosses zero (plot 2), and the recovered signal in plot 4
  is clipped at the bottom. The warning appears, and 'output quality with no noise' drops from over 60 dB to 17 dB."

## 1:30 – 2:15 · The other AM variants

Set μ back to 0.5. Click through the buttons:

- **DSB-SC:** "No carrier line — all the power is in the sidebands. It needs a coherent detector."
- **SSB-U / SSB-L:** "Only one sideband, made with the Hilbert transform. Half the bandwidth of AM: 4 kHz instead of 8."
- **VSB:** "The upper sideband plus a small part, a vestige, of the lower one."
- Switch the message to **Two tones** so the spectra show more lines, then back to **Single tone**.

## 2:15 – 3:15 · FM and the modulation index β

Settings: `#scheme=fm&msg=tone&fm=500&fc=10000&W=2000&beta=1&noise=0&scale=db`

> "Now FM. The carrier's frequency follows the message. You can see the carrier squeeze and stretch in plot 2."

- **Drag β from 0.2 up to 5.** "With small β we only see one pair of sidebands — narrow-band FM. As β grows, more
  sidebands appear. Their heights are Bessel functions J_n(β), and the table matches them exactly."
- At **β ≈ 2.4**: "Look — the carrier line almost disappears. That is because J₀(2.4) is zero."
- Point at the readouts: "Carson's rule says the bandwidth is 2(β + 1)·fm. The measured 99%-power bandwidth matches it."

## 3:15 – 4:00 · Noise, SNR and the FM threshold

Settings: `#scheme=fm&msg=tone&fm=1000&fc=20000&W=4000&beta=5&noise=1&snr=30`

> "Now I add white Gaussian noise. Plot 5 shows output SNR against channel SNR: the pink line is theory, green dots are measured."

- "At 30 dB, measured matches theory. Output SNR is about 4 dB above the channel SNR — FM trades extra bandwidth
  for less noise. Raising β raises this gain (each doubling of β gives about 6 dB more)."
- **Drag channel SNR down to 10 dB.** "Below about 15 dB the dots fall off the line. This is the FM threshold effect —
  noise causes clicks, and the recovered signal in plot 4 is badly corrupted."
- Click **AM** with μ = 1: "AM has no threshold like this; its curve stays on the theory line, but it is lower."

## 4:00 – 4:20 · Wrap-up

> "So far: all six schemes, live waveform, spectrum and SNR, all checked against theory. Next, I'll add audio playback
> with real speech, carrier sync errors, pre-emphasis and a PLL for FM, and make it installable on phones. Thank you."

*(Optional, 10 s): open https://h-wal.github.io/sp22-am-fm/ on your phone and show it running, to prove it works on Android/iOS.*
