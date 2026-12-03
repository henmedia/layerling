/**
 * Remembers whether "Show overhangs" is on because the print check switched it on (its Show on the overhang line), so
 * that closing the check can switch it off again (Discussion #2336). Left on, its line under the view stayed behind
 * after the window closed, and a reader took it for part of the check with no way to put it away. Switched on by hand,
 * before the check or after switching it off in between, it is the reader's own and stays on.
 */
export type PrintCheckOverhangs = {
  /** The check switches Show overhangs on itself. */
  switchedOnByCheck: () => void;
  /** Show overhangs was found on or off; off, it is no longer the check's to switch off. */
  seen: (shown: boolean) => void;
  /** The check closes: true when Show overhangs, still on, is to be switched off with it. */
  close: (shown: boolean) => boolean;
};

export function printCheckOverhangs(): PrintCheckOverhangs {
  let byCheck = false;
  return {
    switchedOnByCheck: () => {
      byCheck = true;
    },
    seen: (shown) => {
      if (!shown) byCheck = false;
    },
    close: (shown) => {
      const switchOff = byCheck && shown;
      byCheck = false;
      return switchOff;
    },
  };
}
