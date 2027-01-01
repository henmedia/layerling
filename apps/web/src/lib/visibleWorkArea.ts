export type VisibleWorkArea = { left: number; right: number; top: number; bottom: number };

/**
 * The part of the workplane that is really seen, in pixels relative to
 * `element`: its own box less the camera bar on the left and the settings
 * panel on the right, which lie over the canvas. Dimension figures are kept
 * inside it, and the view follows bodies pushed past it with the arrow keys.
 */
export function visibleWorkArea(element: Element | null, width: number, height: number): VisibleWorkArea {
  const area = { left: 0, right: width, top: 0, bottom: height };
  if (!element) return area;
  const own = element.getBoundingClientRect();
  const middle = own.left + own.width / 2;
  element.ownerDocument.querySelectorAll(".camera-controls, .shape-inspector").forEach((panel) => {
    const rect = panel.getBoundingClientRect();
    if (rect.width === 0 || rect.bottom < own.top || rect.top > own.bottom) return;
    if (rect.right < middle) area.left = Math.max(area.left, rect.right - own.left);
    else if (rect.left > middle) area.right = Math.min(area.right, rect.left - own.left);
  });
  return area;
}

const contains = (outer: VisibleWorkArea, inner: VisibleWorkArea) =>
  outer.left <= inner.left && outer.right >= inner.right && outer.top <= inner.top && outer.bottom >= inner.bottom;

/** What stays over the workplane while one works: the view cube, the bars and fields along its edges, the object list, the pinned shapes and the properties panel. Tool windows come and go. */
const OVER_THE_VIEW = [
  ".view-cube", ".camera-controls", ".focus-mode-bar", ".plate-bar", ".history-memory-meter.over-view", ".grid-settings", ".touch-multi-select",
  ".view-scrollbar", ".view-mode-exit", ".outliner-panel", ".shape-menu-dropdown.shape-menu-under-inspector", ".shape-inspector",
].join(", ");

/**
 * The largest rectangles of the workplane that nothing of that lies over, each counted where it really is. What stands below a minimized panel or beside one dragged loose is in view, although
 * `visibleWorkArea` leaves out the whole side. They overlap one another.
 * `alsoOver` names more that lies over it, for what is placed once and stays there.
 */
export function freeWorkAreas(element: Element | null, width: number, height: number, alsoOver = ""): VisibleWorkArea[] {
  let areas: VisibleWorkArea[] = [{ left: 0, right: width, top: 0, bottom: height }];
  if (!element) return areas;
  const own = element.getBoundingClientRect();
  element.ownerDocument.querySelectorAll(alsoOver ? `${OVER_THE_VIEW}, ${alsoOver}` : OVER_THE_VIEW).forEach((panel) => {
    const rect = panel.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const left = rect.left - own.left;
    const right = rect.right - own.left;
    const top = rect.top - own.top;
    const bottom = rect.bottom - own.top;
    const pieces = areas.flatMap((area) => {
      if (left >= area.right || right <= area.left || top >= area.bottom || bottom <= area.top) return [area];
      return [{ ...area, right: left }, { ...area, left: right }, { ...area, bottom: top }, { ...area, top: bottom }]
        .filter((piece) => piece.right > piece.left && piece.bottom > piece.top);
    });
    // A piece inside another one says nothing new; of two equal ones the first stays.
    areas = pieces.filter((piece, index) => !pieces.some((other, at) => at !== index && contains(other, piece) && (at < index || !contains(piece, other))));
  });
  return areas;
}

/**
 * Where a field of this size that opens at a point can be seen whole: there, or as near to it as nothing lies over it
 * (on a phone the view cube, the bar below it and the panel leave only a strip). The point itself where no place is large enough.
 */
export function pointInFreeArea(point: { x: number; y: number }, halfWidth: number, halfHeight: number, areas: readonly VisibleWorkArea[]) {
  let best: { x: number; y: number; away: number } | null = null;
  for (const area of areas) {
    if (area.right - area.left < 2 * halfWidth || area.bottom - area.top < 2 * halfHeight) continue;
    const x = Math.min(area.right - halfWidth, Math.max(area.left + halfWidth, point.x));
    const y = Math.min(area.bottom - halfHeight, Math.max(area.top + halfHeight, point.y));
    const away = Math.hypot(x - point.x, y - point.y);
    if (!best || away < best.away) best = { x, y, away };
  }
  return best ? { x: best.x, y: best.y } : { x: point.x, y: point.y };
}
