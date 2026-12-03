import { describe, expect, it } from "vitest";
import { printCheckOverhangs } from "@/lib/printCheckOverhangs";

/** Closing the print check switches Show overhangs off only when the check switched it on (Discussion #2336). */
describe("print check and Show overhangs", () => {
  it("switches off on close what the check switched on", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedOnByCheck();
    tracker.seen(true);
    expect(tracker.close(true)).toBe(true);
  });

  it("leaves Show overhangs on that was on by hand before the check", () => {
    const tracker = printCheckOverhangs();
    tracker.seen(true);
    expect(tracker.close(true)).toBe(false);
  });

  it("leaves it on when the reader switched it off and on again while the check was open", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedOnByCheck();
    tracker.seen(true);
    tracker.seen(false);
    tracker.seen(true);
    expect(tracker.close(true)).toBe(false);
  });

  it("has nothing to switch off when it is already off, and forgets once closed", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedOnByCheck();
    expect(tracker.close(false)).toBe(false);
    tracker.switchedOnByCheck();
    expect(tracker.close(true)).toBe(true);
    // Switched on by hand after the check closed, it stays on when the next check closes.
    expect(tracker.close(true)).toBe(false);
  });
});
