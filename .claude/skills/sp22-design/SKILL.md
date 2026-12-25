---
name: sp22-design
description: Design kit for the SP22 AM/FM Signal Lab app ("engineering paper"). Use before changing anything about how the app looks - v2/page.html styles, layout, copy, or the plot colours in v2/ui.js - and when slides, report figures or the video script describe the app's colours. Load frontend-design and dataviz alongside it.
---

# SP22 design kit: engineering paper

Chosen by Harsh on 2026-12-25 from three options (layout only, bench instrument, engineering paper).

## Idea

The app is a sheet of engineering paper with a textbook figure on it. White page, a faint blue graph grid
under the plot, and ink colours a lecturer would use on a figure. The plot is the hero: on desktop it sits on
the left, with the controls, the key numbers and the explanation in a 360 px column on the right, so the signal
stays in view while a slider moves. On phones everything stacks: controls, numbers, plot, explanation.

Light only, on purpose. Do not add a dark theme without asking.

## Tokens (CSS variables in v2/page.html)

| Token | Value | Job |
|---|---|---|
| `--ink` | `#1b2233` | text, heavy rules above sections |
| `--muted` | `#5b6577` | labels, hints, axis text |
| `--line` | `#d5dee5` | thin rules between items |
| `--grid` / `--grid-fine` | `#cfe3ec` / `#eef6f9` | graph-paper grid under the plot |
| `--accent` | `#2457c5` | selected button, sliders, checkboxes |
| `--mod` | `#3a4150` | graphite: transmitted signal (context ink, deliberately grey) |
| `--msg` | `#2457c5` | blue ink: the message |
| `--out` | `#14866d` | green ink: receiver output and measured points |
| `--theory` | `#d0442c` | red pencil: theory |
| `--noise` | `#b4bec8` | received signal with noise |

`--msg`, `--out`, `--theory` pass the dataviz palette validator on white (all pairs, CVD ΔE ≥ 10).
Re-run it if any plot colour changes:
`node <dataviz>/scripts/validate_palette.js "#2457c5,#14866d,#d0442c" --mode light --surface "#ffffff" --pairs all`

Plot colours are read with `tok()` from the canvas element, so the plot area can set its own `--line` (the grid).

## Type

- Source Serif 4: page title, subtitle, explanation text, plot captions.
- Source Sans 3: controls, labels, key numbers (tabular figures, no monospace for numbers).
- System monospace only for the formula boxes.
- Fallbacks are system fonts, so the app works offline.

## Structure

- No cards. Sections are separated by a 2 px ink rule on top (controls, explanation) or thin `--line` rules.
- Corners 3 px on buttons and inputs only.
- Sentence-case labels. No all-caps labels, no eyebrows, no decorative numbering.

## After any change

Follow rule 3 in the project CLAUDE.md: rebuild, retake screenshots, rebuild PDFs, and fix any colour words in
report captions, slides, VIDEO-SCRIPT.md and VIVA-NOTES.md (graphite signal, blue message, green output, red theory).
