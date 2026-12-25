# Builds v2/index.html: the page with the DSP engine and the UI inlined, so one file runs anywhere.
# Run: python3 v2/build.py
import pathlib
here = pathlib.Path(__file__).parent
page = (here / 'page.html').read_text()
page = page.replace('/*DSP*/', (here.parent / 'dsp.js').read_text())
page = page.replace('/*UI*/', (here / 'ui.js').read_text())
page = '<!DOCTYPE html>\n<html lang="en">\n<meta charset="utf-8">\n' + page + '</html>\n'
(here / 'index.html').write_text(page)
print('built', here / 'index.html', len(page), 'bytes')
