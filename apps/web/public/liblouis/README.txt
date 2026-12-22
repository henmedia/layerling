liblouis 3.40.0, the braille translator (https://github.com/liblouis/liblouis), LGPL-2.1-or-later, see COPYING.LESSER.
Corresponding source release: https://github.com/liblouis/liblouis/releases/tag/v3.40.0
Built unchanged to WebAssembly by scripts/build-liblouis.mjs (https://github.com/henmedia/layerling/blob/main/scripts/build-liblouis.mjs);
the files under tables/ are liblouis' own. To rebuild with a modified liblouis, install Emscripten and run:
  node scripts/build-liblouis.mjs <path to unpacked liblouis-3.40.0 source>
