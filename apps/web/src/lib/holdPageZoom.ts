import { wheelableField } from "@/lib/wheelAnyField";

/**
 * Ctrl or Cmd and the wheel zoom the whole page in a browser, ribbon and panels with it. Over a working area the wheel
 * belongs to the drawing, but what lies on top of it (a measurement, a scrollbar, the sketch's own picture) hears the
 * wheel through React, whose listeners cannot refuse that zoom (Discussion #2837, BantamMaker). This one can: it takes
 * only the browser's zoom away and leaves the turn to whoever reads it.
 *
 * The 3D view's canvas refuses it itself, and the number field that was clicked into reads the turn only while nobody
 * else has refused it, so both are left alone. A field that is merely under the pointer is held like the rest: the
 * measurements are fields too.
 */
export function holdPageZoom(area: () => Element | null, win: Window = window): () => void {
  const onWheel = (event: WheelEvent) => {
    if (!event.ctrlKey && !event.metaKey) return;
    const target = event.target as Element | null;
    if (!target?.nodeName || target.nodeName === "CANVAS" || wheelableField(target)) return;
    if (area()?.contains(target)) event.preventDefault();
  };
  // On the window and in the capture phase: a handler in between stops the event before it gets anywhere else.
  win.addEventListener("wheel", onWheel, { capture: true, passive: false });
  return () => win.removeEventListener("wheel", onWheel, { capture: true });
}
