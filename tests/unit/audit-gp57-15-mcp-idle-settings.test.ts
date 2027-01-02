import { describe, expect, it } from "vitest";
import { idleSettingNote, withIdleSettingNote } from "@/lib/mcpIdleSettings";

describe("Audit gp57-15: cookie_cutter idle settings note in MCP", () => {
  it("reports stamp* settings as idle when stamp is false or omitted", () => {
    const note = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stampClearance: 0.6, stampThickness: 5, stampRelief: 3, stampPattern: "filled", stampHandle: false, stampPocketFit: 0.2 },
      { object: { id: "c1" } },
      [],
    );
    expect(note).toContain("stampClearance, stampThickness, stampRelief, stampPattern, stampHandle, stampPocketFit had no effect");
    expect(note).toContain("stamp: true");

    const explicitFalse = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stamp: false, stampClearance: 0.5 },
      { object: { id: "c1" } },
      [],
    );
    expect(explicitFalse).toContain("stampClearance had no effect");
  });

  it("reports inner-wall, bridge and plate settings as idle when stamp is true", () => {
    const note = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stamp: true, plate: 2, imprint: 3, innerEdge: true, inner: false, bridgeCount: 4, bridge: 5, bridgeHeight: 4 },
      { object: { id: "c1" } },
      [],
    );
    for (const key of ["plate", "imprint", "innerEdge", "inner", "bridgeCount", "bridge", "bridgeHeight"]) {
      expect(note).toContain(key);
    }
    expect(note).toContain("had no effect");
  });

  it("reports stampPocketFit when stampHandle is false and stampPattern when stampRelief is 0", () => {
    const noHandle = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stamp: true, stampHandle: false, stampPocketFit: 0.2 },
      { object: { id: "c1" } },
      [],
    );
    expect(noHandle).toContain("stampPocketFit had no effect");

    const noHandleString = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stamp: "true", stampHandle: "false", stampPocketFit: 0.2 },
      { object: { id: "c1" } },
      [],
    );
    expect(noHandleString).toContain("stampPocketFit had no effect");

    const noRelief = idleSettingNote(
      "cookie_cutter",
      { ids: ["a"], stamp: true, stampRelief: 0, stampPattern: "filled" },
      { object: { id: "c1" } },
      [],
    );
    expect(noRelief).toContain("stampPattern had no effect");
  });

  it("returns null when all given cookie_cutter settings are active", () => {
    expect(idleSettingNote("cookie_cutter", { ids: ["a"], stamp: true, stampClearance: 0.4, stampThickness: 4, stampRelief: 2, stampPattern: "filled", stampHandle: true, stampPocketFit: 0.15 }, { object: { id: "c1" } }, [])).toBeNull();
    expect(idleSettingNote("cookie_cutter", { ids: ["a"], plate: 2, imprint: 3 }, { object: { id: "c1" } }, [])).toBeNull();
    expect(idleSettingNote("cookie_cutter", { ids: ["a"], stamp: true, plate: 0, imprint: 0, innerEdge: false, inner: true }, { object: { id: "c1" } }, [])).toBeNull();
    const res = withIdleSettingNote("cookie_cutter", { ids: ["a"], stamp: true, stampClearance: 0.4 }, { object: { id: "c1" } }, []);
    expect("note" in res).toBe(false);
  });
});
