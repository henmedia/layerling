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

export type FolderViewKey = { openFolderId: string | null; sharedPath: string; searching: boolean };

/** Whether the start page just switched folders (or left search back to a folder) - not initial mount or starting a search. */
export function didFolderViewChange(previous: FolderViewKey, next: FolderViewKey) {
  return previous.openFolderId !== next.openFolderId
    || previous.sharedPath !== next.sharedPath
    || (previous.searching && !next.searching);
}

/** Controls where a double click belongs to the control itself (inputs, dialogs, top bar). */
const EXEMPT_DOUBLE_CLICK_SELECTOR = 'input, textarea, select, [contenteditable="true"], [contenteditable=""], [role="dialog"], [aria-modal="true"], .dashboard-topbar';

/** Whether a click target belongs to an input, dialog or top bar whose own double clicks must not be dropped. */
export function isFolderDoubleClickExemptTarget(target: EventTarget | null) {
  return typeof Element !== "undefined" && target instanceof Element && target.closest(EXEMPT_DOUBLE_CLICK_SELECTOR) !== null;
}
