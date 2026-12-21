/*
 * A folder of the start page opens on the first click. Someone who double-clicks it, as in a file explorer,
 * would otherwise land the second click on whatever now lies under the pointer - and open that design.
 */

/** How long after another folder shows the second click of a double click is still dropped, in ms. */
export const FOLDER_DOUBLE_CLICK_MS = 700;

/** Whether a click (its `detail` counts the clicks in a row) is the tail of a double click that just changed the folder. */
export function isFolderDoubleClickTail(detail: number, now: number, folderChangedAt: number) {
  return detail > 1 && now - folderChangedAt < FOLDER_DOUBLE_CLICK_MS;
}
