import { describe, expect, it } from "vitest";
import { printCheckOverhangs } from "@/lib/printCheckOverhangs";

/** Closing the print check gives Show overhangs back as it was before the check switched it (Discussions #2336, #3226). */
describe("print check and Show overhangs", () => {
  it("switches off on close what the check switched on", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedByCheck(false, true);
    tracker.seen(true);
    expect(tracker.close(true)).toBe(false);
  });

  it("leaves Show overhangs on that was on by hand before the check", () => {
    const tracker = printCheckOverhangs();
    tracker.seen(true);
    expect(tracker.close(true)).toBeNull();
  });

  it("switches back on what the reader had on and the check's Hide put away", () => {
    const tracker = printCheckOverhangs();
    tracker.seen(true);
    tracker.switchedByCheck(true, false);
    tracker.seen(false);
    expect(tracker.close(false)).toBe(true);
  });

  it("has nothing to give back when Show and Hide brought it back to what it was", () => {
    const off = printCheckOverhangs();
    off.switchedByCheck(false, true);
    off.seen(true);
    off.switchedByCheck(true, false);
    off.seen(false);
    expect(off.close(false)).toBeNull();
    const on = printCheckOverhangs();
    on.switchedByCheck(true, false);
    on.seen(false);
    on.switchedByCheck(false, true);
    on.seen(true);
    expect(on.close(true)).toBeNull();
    // Hidden, shown and hidden again it is still the reader's that was on.
    on.switchedByCheck(true, false);
    on.switchedByCheck(false, true);
    on.switchedByCheck(true, false);
    expect(on.close(false)).toBe(true);
  });

  it("leaves it as it is when the reader switched it by hand while the check was open", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedByCheck(false, true);
    tracker.seen(true);
    tracker.seen(false);
    tracker.seen(true);
    expect(tracker.close(true)).toBeNull();
    // On before, hidden by the check, on again by its own button: the reader's.
    tracker.switchedByCheck(true, false);
    tracker.seen(false);
    tracker.seen(true);
    tracker.seen(false);
    expect(tracker.close(false)).toBeNull();
    // Hidden by hand after the check showed it; the check shows it once more: off again with the check.
    tracker.switchedByCheck(false, true);
    tracker.seen(true);
    tracker.seen(false);
    tracker.switchedByCheck(false, true);
    expect(tracker.close(true)).toBe(false);
  });

  it("has nothing to switch off when it is already off, and forgets once closed", () => {
    const tracker = printCheckOverhangs();
    tracker.switchedByCheck(false, true);
    expect(tracker.close(false)).toBeNull();
    tracker.switchedByCheck(false, true);
    expect(tracker.close(true)).toBe(false);
    // Switched on by hand after the check closed, it stays on when the next check closes.
    expect(tracker.close(true)).toBeNull();
  });
});
