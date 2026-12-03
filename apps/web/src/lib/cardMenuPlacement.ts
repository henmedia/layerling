/** Where a card menu on the start page opens: below its ⋮ button, as in globals.css (.project-card-menu). */
export const CARD_MENU_TOP = 52;
/** Opened upwards, it ends this far below the card's top edge, just above the ⋮ button (.project-card-menu.opens-up). */
export const CARD_MENU_UP_BOTTOM = 8;
const MARGIN = 8;

/**
 * Whether a card menu opens upwards. Below the card's ⋮ button it opens when it fits in the window; otherwise
 * upwards when it fits there in the window, or above the card on the page, where the window can always scroll up to it.
 * At the foot of the page the window cannot scroll further down, so the last entries, Delete among them, lay under the
 * taskbar (Discussion #2318).
 */
export function cardMenuShouldOpenUp(cardTop: number, menuHeight: number, windowHeight: number, scrollY = 0) {
  const roomBelow = windowHeight - MARGIN - (cardTop + CARD_MENU_TOP);
  if (menuHeight <= roomBelow) return false;
  const roomAboveInWindow = cardTop + CARD_MENU_UP_BOTTOM - MARGIN;
  const roomAboveOnPage = roomAboveInWindow + scrollY;
  return menuHeight <= roomAboveInWindow || menuHeight <= roomAboveOnPage;
}
