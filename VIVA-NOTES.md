# SP22 viva preparation

Two parts:
1. **Speaker notes** for the 11 slides (about 18 minutes with the demo).
2. **Likely viva questions** with short answers, built up from first principles.

Know the numbers in **bold**. They come from your own results (Chapter 7 of the report).

---

## Part 1: Speaker notes (15–20 minutes)

| Slide | Time | What to say |
|------|------|-------------|
| 1 Title | 0:30 | Name, roll number, SP22. "A web app that simulates AM and FM and checks every result against theory." |
| 2 Problem | 1:30 | AM/FM are taught as formulas. Hard to see what μ or β does, or to test the formulas. The app generates the signal, adds noise, demodulates, and puts measured next to theory. Read the 4 spec cards. |
| 3 Goals | 1:00 | Go through the 6 objectives. All completed. PM is an extra. |
| 4 Method | 2:30 | Walk the chain left to right: message → (pre-emphasis) → modulator → noise → receiver → measure. Name the three detectors. Then the six DSP concepts: FFT, Hilbert, filtering, mixing, noise model, SNR estimation. |
| 5 Implementation | 2:00 | Plain JavaScript, no libraries, runs in any browser. Explain the code: coherent detector is "multiply by the local carrier, then low-pass". The discriminator reads frequency from the phase change between samples. |
| 6 Results | 2:30 | Left: FM lines equal Bessel values. Right: FM SNR follows theory, then the threshold below ~15 dB. Read 2–3 table rows. "17 of 17 tests pass." |
| 7 Demo | 5:00 | Live app (or the video). Do: AM μ 0.5 → 1.25; FM β and Bessel lines; Noise test threshold; SSB vs DSB-SC phase error; listen. |
| 8 Challenges | 2:00 | The four problem/solution pairs. Stress coherent sampling and the least-squares SNR. |
| 9 Conclusions | 1:30 | Achievements, learnings, limitations, future work. |
| 10 References | 0:15 | "Textbooks by Oppenheim, Proakis, Haykin and Lathi." |
| 11 Thank you | 0:15 | "Happy to take questions." |

**Demo safety:** keep `v2/index.html` open in a second browser tab (works offline) and the video ready, in case the
internet or the link fails.

---

## Part 2: Likely questions and answers

### A. Basics

**Why modulate at all?**
A message such as speech is low frequency (a few kHz). Antennas must be about a quarter wavelength long, so
sending 3 kHz directly would need an antenna kilometres long. Also, every station would overlap in the same band.
Modulation moves the message up to a carrier frequency. That makes antennas practical and gives each station
its own slot (frequency-division multiplexing).

**What is the modulation index?**
How strongly the message changes the carrier.
- AM: μ, the depth of the amplitude change. μ = 1 means the envelope just touches zero.
- FM: β = Δf / f_m, the peak frequency swing divided by the message frequency.
- PM: k_p, the peak phase swing in radians.

**What is channel SNR γ, and why define it as S_i / (N₀W)?**
S_i is the received signal power. N₀/2 is the noise power per hertz (two-sided). N₀W is the noise power in the
message bandwidth W. So γ is the SNR a plain baseband system would get with the same power. Using the same γ for
every scheme makes the comparison fair, because it compares them at equal received power.

### B. AM family

**Derive the AM efficiency η.**
s(t) = [1 + μm(t)] cos ωct. Its power is (1 + μ²P_m)/2. Only the μ²P_m/2 part carries the message.
So η = μ²P_m / (1 + μ²P_m). For a tone, P_m = 1/2. At μ = 1, η = 0.5 / 1.5 = **1/3 (33%)**.
Output SNR = η·γ, so AM at μ = 1 is **4.8 dB** worse than DSB-SC.

**How does the envelope detector work, and when does it fail?**
It rectifies the signal (keeps the positive half) and low-pass filters it. The average of a rectified
cosine of height A is A/π, so the output follows (1 + μm)/π: the envelope. It needs two things:
1. The envelope must never go negative: μ ≤ 1. Above that the envelope folds over and the output is distorted.
2. The carrier must be much faster than the message (f_c ≫ W), so the filter can separate them.
In the results, at **μ = 1.25** the output quality with no noise at all is only **16.9 dB**. That proves it is
distortion, not noise.

**Why does DSB-SC give SNR = γ?**
All the transmitted power is in the sidebands (no carrier), and the coherent detector is a linear operation.
It keeps the in-phase noise and rejects the quadrature noise. The output signal-to-noise ratio equals γ.

**What is SSB and how did you make it?**
Both AM sidebands carry the same information, so SSB sends only one: half the bandwidth. I used the phase
method: s = m cos ωct ∓ m̂ sin ωct, where m̂ is the Hilbert transform of m. The minus sign gives the upper
sideband and the plus sign gives the lower one.

**What is the Hilbert transform?**
A filter that shifts every frequency component by −90°. In the frequency domain, H(f) = −j·sgn(f): multiply
positive frequencies by −j and negative ones by +j. In code I do exactly that on the FFT bins. Its impulse
response is 1/(πt). It turns cos into sin.

**Why VSB?**
For signals with energy near 0 Hz (like old analog TV video), a filter that cuts exactly one sideband is
impossible to build. VSB keeps one sideband plus a small "vestige" of the other. It needs
H(f_c + f) + H(f_c − f) = 1 around the carrier, so the two parts add back to the original after coherent
detection. My filter is a linear ramp across f_c ± 0.3W, which meets that condition.

**Why does VSB measure 0.6 dB below theory?**
The simple formula SNR = γ ignores the vestige. The VSB receiver lets in a 5.2 kHz band instead of 4 kHz. After
detection, the noise in the vestige folds onto the low message frequencies and adds a little extra noise.

### C. Carrier synchronisation (your strongest topic: you derived a result)

**What happens with a carrier phase error φ in DSB-SC?**
The receiver multiplies by cos(ωct + φ). The output becomes m(t)·cos φ. The noise power does not change
(noise is the same in every phase). So SNR = γ·cos²φ. At 30° the loss is only **1.2 dB**. At 90° the output vanishes.

**And in SSB? (Derivation)**
The SSB signal is m cos ωct − m̂ sin ωct. Multiply by 2cos(ωct + φ) and low-pass. You get m cos φ − m̂ sin φ
(the sign depends on the sideband).
- The wanted part is m cos φ, with power P_m cos²φ.
- m̂ has the same power as m, and it is orthogonal to m (its correlation with m is zero). So m̂ sin φ does
  not look like the message. It counts as distortion, with power P_m sin²φ.
- The noise power is P_m/γ (because at φ = 0 the SNR is γ).
So SNR = P_m cos²φ / (P_m sin²φ + P_m/γ) = **cos²φ / (sin²φ + 1/γ)**.
At γ = 30 dB and φ = 30°, that is **4.8 dB**: a **25 dB** loss, against 1.2 dB for DSB-SC. Measured: 4.8 dB.

**Frequency error Δf?**
- DSB-SC: the output becomes m(t)·cos(2πΔf·t). It fades in and out (beats).
- SSB: every frequency shifts by Δf. With USB and the local carrier too high, the shift is down: 1000 Hz becomes
  **950 Hz** for Δf = 50 Hz. With LSB it goes up to 1050 Hz. Voices sound unnatural ("Donald Duck").
- Neither case has a single SNR value, so the app shows "—" for theory.

**Why is AM immune?**
The envelope detector never uses a local carrier. It just follows the outline of the wave.

**How do real receivers fix this?**
With a carrier-recovery loop: a PLL, or a Costas loop for DSB-SC. That is in my future work.

### D. FM and PM

**What does the FM spectrum look like?**
For a tone, FM is a sum of lines at f_c + n·f_m with heights |J_n(β)| (Bessel functions). As β grows, more lines
appear. My measured lines match theory to **4 decimals** (for example, J₁(2) = **0.5767**).

**Why does the carrier disappear near β = 2.4?**
The carrier line has height J₀(β), and J₀ has its first zero at **β ≈ 2.405**. Labs use this to calibrate the
frequency deviation.

**What is Carson's rule?**
B ≈ 2(Δf + f_m) = 2(β + 1)f_m. It holds about 98% of the power. My measured 99% bandwidth for β = 2 is
**6.025 kHz** against Carson's **6 kHz**. The extra 25 Hz is one FFT bin.

**Why does FM improve SNR? Derive the intuition.**
The discriminator outputs the instantaneous frequency. Noise adds a small random phase, and frequency is the
derivative of phase. Differentiation multiplies the noise spectrum by f², so output noise grows with frequency.
After the low-pass filter at W, the noise power is proportional to W³/3. The signal output is proportional to Δf².
The result is SNR = 3D²P_mγ with D = Δf/W. Doubling Δf gives 4 times the SNR (**+6 dB**), at the cost of more
bandwidth. Measured: β = 0.5, 1, 2 gives 13.7, 19.7, 25.7 dB.

**What is the FM threshold?**
The formula assumes the carrier is much stronger than the noise. When the carrier-to-noise ratio in the receiver
band drops below about 10 dB, the noise sometimes swings the phase by a full 2π. That gives sharp spikes ("clicks")
in the output and the SNR collapses. In my results with β = 5, measured follows theory down to **15 dB**. At
**10 dB** it is **9 dB below theory**, and no better than AM. (Check: the receiver band is 18 kHz, 4.5 times W, so
γ = 15 dB means a carrier-to-noise ratio of about 15 − 6.5 = 8.5 dB, right at the threshold.)

**What is pre-emphasis?**
FM noise grows with frequency, so most of it sits near W. Pre-emphasis boosts high message frequencies before
sending: H = 1 + jf/f₁. De-emphasis cuts them after the discriminator, taking the noise with them. I keep the peak
deviation the same, so the bandwidth does not change. The gain is **3.6 dB** (measured 3.5 dB). The time constant
τ = 75 µs gives f₁ = 1/(2πτ) ≈ **2122 Hz**. (75 µs is the US standard; India and Europe use 50 µs.)

**FM vs PM?**
PM puts the message in the phase: cos(ωct + k_p·m). FM puts it in the frequency, which is the same as putting
∫m dt in the phase. For a single tone both give the same spectrum. The receivers differ: PM integrates the
discriminator output, so its SNR is k_p²P_mγ.

### E. The DSP inside the app

**Why F_s = 409.6 kHz and N = 16 384?**
N is a power of 2 for the radix-2 FFT. F_s/N = 25 Hz gives a fine frequency grid. F_s is about 20 times the
20 kHz carrier, so waveforms look smooth, and the Nyquist limit (**204.8 kHz**) is far above any signal.

**What is coherent sampling, and why does it matter?**
The FFT assumes the block repeats. If a tone does not fit a whole number of cycles in the block, its energy
spreads into nearby bins ("leakage"). Then a line looks shorter than it is: a 1010 Hz tone reads **25% low**. I
snap every frequency to a multiple of 25 Hz, so each tone lands on exactly one bin. That is why the Bessel
check is exact.

**How does the FFT work, and what does it cost?**
Radix-2 decimation in time: split the samples into even and odd, do two half-size FFTs, and combine them with
"butterflies". That gives log₂N = **14** stages of N/2 butterflies: about N log₂N operations instead of N². For
N = 16 384 that is roughly 1000 times faster than a direct DFT.

**How do you filter?**
FFT → multiply each bin by H(f) → inverse FFT. Multiplying spectra is circular convolution in time. That is exact
here because every signal repeats over the block. The filters are ideal (brick-wall) and zero-phase.

**What is the analytic signal?**
z = x + j·x̂ (x plus j times its Hilbert transform). Its spectrum has only positive frequencies. |z| is the
envelope and the angle of z is the phase. In code: double the positive FFT bins, zero the negative ones,
inverse FFT.

**How does your FM discriminator work?**
1. Make the analytic signal.
2. Multiply by e^(−jωct) to move it to baseband.
3. Take the angle of z[n+1]·z*[n−1]. This is the phase change over two samples, always in (−π, π], so no phase
   unwrapping is needed.
4. Frequency = phase change × F_s / (2·2π).

**How do you integrate (for FM and PM)?**
In the frequency domain: divide each bin by j2πf (set DC to zero). The signal repeats and has zero mean, so the
integral does not drift, unlike a running sum.

**How is the noise made?**
A seeded pseudo-random generator (mulberry32) and the Box–Muller method to turn uniform numbers into Gaussian ones.
The variance is σ² = N₀F_s/2: the two-sided density N₀/2 spread over the whole band from −F_s/2 to F_s/2. The seed
makes every run repeatable, which the tests rely on.

**How do you measure output SNR?**
Find the gain g that best fits the output m̂ to the message m (least squares): g = ⟨m̂, m⟩ / ⟨m, m⟩. Then
SNR = power of g·m / power of (m̂ − g·m). This works for every receiver, whatever its scaling. It also counts
distortion as noise, which is what a listener hears.

**Why average SNR in linear units?**
SNR is a power ratio. Averaging dB values would average logarithms, which biases the result low.

**How does audio playback work?**
The output is already low-pass filtered to 4 kHz, so I keep every 8th sample (409.6 → **51.2 kHz**) without
aliasing. The 40 ms block is looped for 3 s with the Web Audio API.

### F. Testing, results and limits

**How do you know your app is correct?**
17 automated tests (`node --test tools/test.js`). They check exact maths (FFT round trip, Parseval, no leakage,
Bessel values), spectra (AM, FM, SSB), every receiver with no noise, and the noise results against theory within
1 dB (0.5 dB for pre-emphasis and phase error). They also check the FM threshold, the frequency-shift direction
and repeatability. Every table in the report is produced by a script from the same engine.

**Why are some measured values above theory (AM μ = 1: 25.5 vs 25.2)?**
Single runs vary by about ±0.5 dB. The 8-run average is good to about ±0.2 dB, so 0.3 dB is within two standard
errors. The formulas are also large-carrier approximations.

**What are the limitations?**
Ideal filters and a periodic 40 ms block. AWGN only (no fading). A fixed carrier error but no recovery loop.
Synthetic messages (no speech file).

**What would you do next?**
A PLL / Costas loop, speech and microphone input, real RTL-SDR recordings, and digital modulation (PSK, QAM).

**Why JavaScript instead of Python/MATLAB?**
The brief asked for a web, Android or iOS app. A browser app runs on all three with nothing to install. Writing
the DSP myself, instead of calling a library, meant I had to understand every step.

### G. If asked about tools or help

Answer honestly and follow the course policy. If you used an AI assistant or any other help while building the
project, say so plainly, and be ready to explain any line of `dsp.js` yourself. The viva checks that the report and
your understanding match.
