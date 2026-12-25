# SP22 final demo video: script (about 5 minutes)

**Open the app:** https://h-wal.github.io/sp22-am-fm/v2/
(or double-click `v2/index.html`; it works offline).

**Before recording (Mac):**
1. Press **Cmd + Shift + 5** → **Options** → untick **Show Floating Thumbnail**, set **Save to: Desktop**,
   and **Microphone: MacBook microphone**.
2. Choose **Record Entire Screen** → **Record**. Stop with the ⏹ icon in the menu bar.
3. Turn the volume up a little: the Listen buttons play sound, and the recording picks it up through the speakers.
4. When it is saved, upload the file to Google Drive and set sharing to **Anyone with the link → Viewer**.

The app starts on AM, μ = 0.6, noise on at 25 dB, Waveform tab.

---

## 0:00 – 0:25 · Introduction

> "Hi, I'm Harsh Agarwal, roll number 23f3000123. This is my SP22 project, AM/FM Signal Lab. It simulates seven
> analog modulation schemes. It shows the waveform, the spectrum and the SNR, and checks every number against
> theory. All the signal processing (FFT, filters, Hilbert transform, demodulators) is written from scratch in
> JavaScript."

Point at the screen: "The plot is on the left, with four tabs. On the right are the controls, four key numbers and an explanation."

## 0:25 – 1:20 · AM and the modulation index μ

- **Waveform tab.** "The dashed line is the envelope, 1 + μ·m(t). The envelope detector reads it."
- **Drag μ slowly from 0.2 to 1.0.** "More power goes into the message. Efficiency rises to 33% and the output
  SNR improves. Measured and theory stay together."
- **Drag μ to 1.25.** "Over-modulation: the envelope crosses zero. The hint under the slider now says so."
- **Recovered tab.** "The output (green) is clipped compared with the message (blue). This is distortion, not noise."
- **Click Listen → Recovered output**, then **Stop**. "You can hear the distortion."
- Set μ back to **0.5**.

## 1:20 – 2:00 · The other AM types

Go to the **Spectrum** tab and click through:

- **DSB-SC:** "No carrier line, so no power is wasted on it."
- **SSB:** "One sideband only, built with the Hilbert transform. Half the bandwidth: look at 'Bandwidth used'."
- **VSB:** "One sideband plus a small vestige of the other."

## 2:00 – 2:50 · Carrier errors (coherent detectors)

Click **DSB-SC**, open the **Recovered** tab, and open **More settings**.

- **Drag 'Receiver carrier phase error' to 60°.** "The receiver's local carrier is 60° out of phase. The output
  keeps its shape but shrinks by cos 60°. SNR follows γ·cos²φ: measured and theory agree."
- **Click SSB** (keep 60°, then try 10°). "SSB is far more sensitive. At just 10° its SNR drops from 25 dB to about
  15 dB, because the Hilbert part leaks in as distortion."
- **Set phase back to 0, drag 'frequency error' to 50 Hz.** "Now the carrier is 50 Hz off. The output tone has
  moved to 950 Hz." **Listen → Recovered output.** "Voices would sound wrong. This is why real SSB radios need a
  fine-tuning control."
- Set the frequency error back to **0**.

## 2:50 – 3:40 · FM, PM and the index β

Click **FM**, **Spectrum** tab.

- **Drag β from 0.2 up to 5.** "Small β gives one pair of sidebands, which is narrowband FM. As β grows, more
  sidebands appear, with Bessel-function heights."
- At **β ≈ 2.4**: "The carrier line almost vanishes, because J₀(2.4) is zero."
- Point at the key numbers: "The measured 99% bandwidth matches Carson's rule, 2(Δf + f_m)."
- Open **Line-by-line check against theory**: "Every line matches J_n(β) to four decimal places."
- **Click PM.** "Phase modulation: for a single tone the spectrum is the same as FM."

## 3:40 – 4:40 · Noise, threshold and pre-emphasis

Click **FM**, set **β = 5**, channel SNR **30 dB**, open **Noise test**.

> "Each dot runs the whole chain with fresh noise, averaged over three runs. The red line is theory."

- "Above about 15 dB the dots sit on the line. FM gives a cleaner output than the channel."
- **Drag channel SNR down to 10 dB.** "Below about 15 dB the dots fall off the line. This is the FM threshold."
- **Recovered tab:** "And this is what it looks like: the message is badly corrupted."
- Back to **Noise test**, SNR **25 dB**. In **More settings**, tick **FM pre-emphasis**. "Pre-emphasis boosts high
  frequencies before sending and cuts them after. The curve moves up by about 3.6 dB for free."
- "There's also Copy CSV, to take this data into a spreadsheet."

## 4:40 – 5:00 · Wrap-up

> "To sum up: seven schemes, live waveform, spectrum and SNR, measured within 0.6 dB of theory, plus the FM
> threshold, over-modulation and carrier errors. The engine is checked by 17 automated tests. Thank you."

*(Optional, 10 s): open the link on your phone and show it running.*
