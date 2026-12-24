const ASKED_KEY = "layerling.persistentStorageAsked";

/** Asked already on this visit: a page asks at most once, however often its list of designs changes. */
let askedThisVisit = false;

/**
 * Asks the browser to keep this site's storage (designs, thumbnails, fonts) even when it is short of room
 * (Jürgen Keller, 24.10.2026). Without the request every browser may clear it first; Chrome and Edge decide on their
 * own, Firefox asks the person once, Safari grants it only to an installed web app. The answer is not needed: the
 * designs work either way. Only when there is a design to keep.
 *
 * Chrome and Edge answer without asking anyone and may say no at first, granting it later as the site is used more
 * (installed, bookmarked, visited often). Asked only once, a first no stayed for good, and a full disk could then
 * clear the designs while their cards stayed (#2411). So they are asked again on every visit until they keep it.
 * Firefox, which shows the person a question, is asked once per browser as before.
 */
export async function requestPersistentStorage() {
  try {
    if (typeof navigator === "undefined" || !navigator.storage?.persist || !navigator.storage.persisted) return;
    if (askedThisVisit) return;
    askedThisVisit = true;
    const asksThePerson = /firefox/i.test(navigator.userAgent);
    if (asksThePerson && window.localStorage.getItem(ASKED_KEY)) return;
    if (await navigator.storage.persisted()) return;
    if (asksThePerson) {
      try {
        window.localStorage.setItem(ASKED_KEY, "1");
      } catch {
        // Full: just then the designs are the first to go, so it is asked, and again on the next visit.
      }
    }
    await navigator.storage.persist();
  } catch {
    // Storage that cannot be asked is no reason to stop.
  }
}
