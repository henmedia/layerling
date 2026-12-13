import { afterEach, describe, expect, it } from "vitest";
import { getPrinterPlayFor, printerPlaySource, replacePrinterPlays, setPrinterPlayFor } from "@/lib/printerPlay";

describe("printerPlay prototype key lookup (audit gp-14)", () => {
  afterEach(() => {
    replacePrinterPlays({});
    setPrinterPlayFor("", null);
  });

  it("does not treat Object.prototype keys as printer-specific plays", () => {
    replacePrinterPlays({});
    setPrinterPlayFor("", 0.2);

    expect(printerPlaySource("toString")).toBe("general");
    expect(getPrinterPlayFor("toString")).toBe(0.2);
    expect(printerPlaySource("constructor")).toBe("general");
    expect(getPrinterPlayFor("constructor")).toBe(0.2);

    // Clearing a printer without its own play clears the general play, even for prototype key names.
    expect(setPrinterPlayFor("toString", null)).toBeNull();
    expect(getPrinterPlayFor("")).toBeNull();
    expect(printerPlaySource("toString")).toBeNull();
  });
});
