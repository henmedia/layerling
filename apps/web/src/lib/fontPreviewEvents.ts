/*
 * The font list of a text's properties shows the font under the pointer (or the arrow keys) on the text
 * itself in the 3D view, without changing the design: no history step, and the old font is back when the
 * list closes. The list is built far from the view, so it tells the view through here.
 */

const listeners = new Set<(font: string | null) => void>();

/** The font to show on the selected text for now; null ends the preview. */
export function previewTextFont(font: string | null) {
  listeners.forEach((listener) => listener(font));
}

export function onTextFontPreview(listener: (font: string | null) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
