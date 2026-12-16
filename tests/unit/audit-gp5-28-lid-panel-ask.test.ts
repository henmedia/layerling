import { describe, expect, it } from "vitest";
import { LID_DEFAULTS, lidPanelAsk, normalizeLidOptions } from "@/lib/lidTool";

describe("Audit gp5-28: lidPanelAsk effective hinge for notches", () => {
  it("keeps notches 2 and 4 on type 'both' when raw hinge is left true", () => {
    for (const notches of [2, 4] as const) {
      const asked = lidPanelAsk(normalizeLidOptions({
        ...LID_DEFAULTS,
        type: "both",
        hinge: true,
        handle: "notch",
        notches,
      }));
      expect(asked.hinge).toBe(false);
      expect(asked.notches).toBe(notches);
    }
  });

  it("still resets notches to 1 when a real hinge is active on plug", () => {
    const asked = lidPanelAsk(normalizeLidOptions({
      ...LID_DEFAULTS,
      type: "plug",
      hinge: true,
      handle: "notch",
      notches: 4,
    }));
    expect(asked.hinge).toBe(true);
    expect(asked.notches).toBe(1);
  });
});
