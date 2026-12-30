/**
 * Remembers what "Show overhangs" was before the print check switched it (Show and Hide on the overhang line), so that
 * closing the check gives it back as it was (Discussions #2336 and #3226). Left on, its line under the view stayed
 * behind after the window closed, and a reader took it for part of the check with no way to put it away; hidden in the
 * check, it would be missing for a reader who had it on before. Switched by anyone else while the check is open - by its
 * own button, by an AI - it is the reader's own from then on and stays.
 */
export type PrintCheckOverhangs = {
  /** The check switches Show overhangs itself, on or off. */
  switchedByCheck: (from: boolean, to: boolean) => void;
  /** Show overhangs was found on or off; not as the check left it, it is no longer the check's to give back. */
  seen: (shown: boolean) => void;
  /** The check closes: what Show overhangs is to be switched back to, or null when it stays as it is. */
  close: (shown: boolean) => boolean | null;
};

export function printCheckOverhangs(): PrintCheckOverhangs {
  /** What the reader had, and what the check made of it; null while the check has not switched anything. */
  let switched: { before: boolean; now: boolean } | null = null;
  const seen = (shown: boolean) => {
    if (switched && shown !== switched.now) switched = null;
  };
  return {
    switchedByCheck: (from, to) => {
      seen(from);
      switched = { before: switched?.before ?? from, now: to };
    },
    seen,
    close: (shown) => {
      seen(shown);
      const before = switched?.before ?? null;
      switched = null;
      return before === shown ? null : before;
    },
  };
}
