import { describe, expect, it } from "vitest";
import { filamentSlots, withFilamentNumber, withFilamentNumberInWindow } from "@/lib/filamentNumbers";

describe("Audit gp40-03: filamentNumbers case deduplication and non-finite guards", () => {
  it("deduplicates mixed-case colours in filamentSlots instead of assigning two slots to one colour", () => {
    expect(filamentSlots(["#ff0000", "#FF0000"], { "#FF0000": 2 })).toEqual([null, "#ff0000"]);
    expect(filamentSlots(["#ff0000", "#00ff00", "#FF0000"], { "#FF0000": 2 })).toEqual(["#00ff00", "#ff0000"]);
  });

  it("deduplicates mixed-case colours across export and design lists in withFilamentNumberInWindow", () => {
    const next = withFilamentNumberInWindow(["#ff0000", "#00ff00"], ["#FF0000", "#0000FF"], { "#FF0000": 3 }, "#ff0000", 2);
    expect(next).toEqual({ "#FF0000": 2, "#00FF00": 1, "#0000FF": 3 });
  });

  it("ignores non-finite filament numbers instead of pinning to 32 or clearing an existing number", () => {
    const start = { "#FF0000": 2, "#00FF00": 1 };
    expect(withFilamentNumber(["#FF0000", "#00FF00"], start, "#FF0000", Infinity)).toEqual(start);
    expect(withFilamentNumber(["#FF0000", "#00FF00"], start, "#FF0000", -Infinity)).toEqual(start);
    expect(withFilamentNumber(["#FF0000", "#00FF00"], start, "#FF0000", Number.NaN)).toEqual(start);
    expect(withFilamentNumberInWindow(["#FF0000", "#00FF00"], ["#FF0000", "#00FF00"], undefined, "#FF0000", Number.NaN)).toBeUndefined();
  });
});
