/**
 * Where the small text for a hovered control goes (the Apple Pencil can hover over an iPad, but a
 * browser shows no title text for it). The centre sits under the control, kept far enough from the
 * sides that the text stays on the screen; near the bottom it goes above the control instead.
 * A mouse pointer hangs down from its tip and covers the text under the control, all the more when it
 * is made larger in the system settings, so for the mouse the text goes above whenever there is room.
 * Above, `top` is where the bubble's bottom edge goes: the bubble moves up by its own height.
 * `height` is the bubble's measured height: a long name runs over several lines, and a bubble of
 * several lines at the top of the window has to go below its control, or its first lines are cut off (#1333).
 */
export const PEN_TIP_HALF_WIDTH = 130;
const PEN_TIP_GAP = 8;
export const PEN_TIP_HEIGHT = 44;

export type PenTipRect = { left: number; right: number; top: number; bottom: number };

export function penTipPosition(rect: PenTipRect, viewport: { width: number; height: number }, preferAbove = false, height = PEN_TIP_HEIGHT, halfWidth = PEN_TIP_HALF_WIDTH) {
  const centre = (rect.left + rect.right) / 2;
  const effectiveHalf = Math.min(halfWidth, Math.max(0, (viewport.width - 16) / 2));
  const left = Math.min(Math.max(centre, effectiveHalf + 8), Math.max(viewport.width - effectiveHalf - 8, effectiveHalf + 8));
  const below = rect.bottom + PEN_TIP_GAP;
  const fitsBelow = below + height <= viewport.height;
  const fitsAbove = rect.top - PEN_TIP_GAP - height >= 8;
  const above = preferAbove ? fitsAbove || !fitsBelow : !fitsBelow;
  return { left, top: above ? Math.max(rect.top - PEN_TIP_GAP, height + 8) : below, above };
}

/**
 * Where a help card stands for a button in a vertical bar (the view bar, measure bar or vertical favourites bar):
 * clear of the whole bar on the side with room (right first in LTR, left first in RTL), aligned with the button
 * and clamped to the viewport. When neither side fits (a narrow window or a bar dragged to the middle), it goes
 * clear below or above the bar if there is room, otherwise on the wider side clamped inside the viewport.
 */
const MIN_SIDE_CARD_WIDTH = 220;

export function sideTipPosition(
  button: PenTipRect,
  bar: PenTipRect,
  viewport: { width: number; height: number },
  height = PEN_TIP_HEIGHT,
  width = 320,
  rtl = false,
): { left: number; top: number; above: boolean; maxWidth?: number } {
  const cardWidth = Math.min(width, Math.max(0, viewport.width - 16));
  const half = cardWidth / 2;
  const spaceRight = viewport.width - bar.right - PEN_TIP_GAP - 8;
  const spaceLeft = bar.left - PEN_TIP_GAP - 8;
  const fitsRight = spaceRight >= cardWidth;
  const fitsLeft = spaceLeft >= cardWidth;
  const clampTop = () => {
    const ideal = (button.top + button.bottom) / 2 - height / 2;
    return Math.min(Math.max(ideal, 8), Math.max(8, viewport.height - height - 8));
  };
  if (rtl ? fitsLeft : fitsRight) {
    return { left: rtl ? bar.left - PEN_TIP_GAP - half : bar.right + PEN_TIP_GAP + half, top: clampTop(), above: false };
  }
  if (rtl ? fitsRight : fitsLeft) {
    return { left: rtl ? bar.right + PEN_TIP_GAP + half : bar.left - PEN_TIP_GAP - half, top: clampTop(), above: false };
  }
  // When a wide panel (such as the shape library on a 1280 px screen) leaves enough room on one side for a slightly
  // narrower card, shrink the card to fit there instead of overlapping the panel's tiles.
  const putRightCompact = rtl ? spaceRight > spaceLeft : spaceRight >= spaceLeft;
  const bestSpace = Math.floor(putRightCompact ? spaceRight : spaceLeft);
  if (bestSpace >= MIN_SIDE_CARD_WIDTH) {
    const compactHalf = bestSpace / 2;
    return {
      left: putRightCompact ? bar.right + PEN_TIP_GAP + compactHalf : bar.left - PEN_TIP_GAP - compactHalf,
      top: clampTop(),
      above: false,
      maxWidth: bestSpace,
    };
  }
  // Neither side fits the card beside the bar: go clear below or above the bar when it fits.
  const fitsBelow = bar.bottom + PEN_TIP_GAP + height <= viewport.height - 8;
  const fitsAbove = bar.top - PEN_TIP_GAP - height >= 8;
  if (fitsBelow || fitsAbove) {
    return penTipPosition({ left: button.left, right: button.right, top: bar.top, bottom: bar.bottom }, viewport, !fitsBelow, height, half);
  }
  // Narrow and low viewport: place on the wider side, clamped inside the viewport.
  const rawLeft = putRightCompact ? bar.right + PEN_TIP_GAP + half : bar.left - PEN_TIP_GAP - half;
  const left = Math.min(Math.max(rawLeft, half + 8), Math.max(viewport.width - half - 8, half + 8));
  if (left - half >= button.right || left + half <= button.left) return { left, top: clampTop(), above: false };
  // A panel that fills the window (the shape library on a small screen): the card may lie over other tiles, never over
  // the one the pointer rests on. So beside that tile, or else below or above it.
  const besideRight = button.right + PEN_TIP_GAP + half;
  const besideLeft = button.left - PEN_TIP_GAP - half;
  const rightInside = besideRight + half <= viewport.width - 8;
  const leftInside = besideLeft - half >= 8;
  if (rightInside || leftInside) {
    return { left: rightInside && (!rtl || !leftInside) ? besideRight : besideLeft, top: clampTop(), above: false };
  }
  return penTipPosition(button, viewport, false, height, half);
}

/**
 * Which pointers get the bubble. The Apple Pencil on an iPad or iPhone, which shows no title text at all
 * (#495); and the mouse in layerling installed as an app, where the browser's own tooltip comes late or
 * not at all (#1013). In a browser tab a mouse keeps the browser's tooltip.
 */
export function hoverTipFor(pointerType: string, place: { appleTouch: boolean; installedApp: boolean }) {
  if (pointerType === "pen") return place.appleTouch;
  if (pointerType === "mouse") return place.installedApp;
  return false;
}

export const HELD_TITLE = "data-hover-title";

/** The title of a control, also while the bubble holds it back. */
export function hoverTitleOf(element: Element) {
  return (element.getAttribute("title") ?? element.getAttribute(HELD_TITLE))?.trim() || "";
}

/** The nearest control with a title, also one whose title the bubble holds back. */
export function hoverTitled(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  const element = target.closest<HTMLElement>(`[title], [${HELD_TITLE}]`);
  const text = element ? hoverTitleOf(element) : "";
  return element && text ? { element, text } : null;
}

/**
 * Takes the title off a control while the pointer rests on it, so the browser shows no tooltip of its own
 * next to the bubble; a title set again meanwhile is taken off as well. The editor names every button
 * without a title after its label, which would lose the keys in "Redo (Ctrl+Y)": that name is not kept,
 * a new title from React is. The returned function puts the title back.
 */
export function holdTitle(element: HTMLElement) {
  const take = () => {
    const title = element.getAttribute("title");
    if (title === null) return;
    const held = element.getAttribute(HELD_TITLE);
    const label = (element.getAttribute("aria-label") ?? element.textContent?.trim())?.replace(/\s+/g, " ");
    if (held === null || title !== label) element.setAttribute(HELD_TITLE, title);
    element.removeAttribute("title");
  };
  take();
  const observer = new MutationObserver(take);
  observer.observe(element, { attributes: true, attributeFilter: ["title"] });
  return () => {
    observer.disconnect();
    const held = element.getAttribute(HELD_TITLE);
    element.removeAttribute(HELD_TITLE);
    if (held !== null && element.getAttribute("title") === null) element.setAttribute("title", held);
  };
}
