import { describe, expect, it } from "vitest";
import { idleSettingNote, withIdleSettingNote } from "@/lib/mcpIdleSettings";

describe("Audit gp52-07: make_adapter idle push-on settings note", () => {
  it("notes joinDepth, joinGap, joinWall when neither end pushes on", () => {
    const note = idleSettingNote("make_adapter", { joinDepth: 12, joinGap: 0.25, joinWall: 3 }, { object: { id: "a1" } }, []);
    expect(note).toContain("joinDepth, joinGap, joinWall");
    expect(note).toContain("had no effect");
  });

  it("notes joinWall when pushing on only with plug and inside is solid", () => {
    const note = idleSettingNote("make_adapter", { joinA: "plug", joinWall: 3 }, { object: { id: "a1" } }, []);
    expect(note).toContain("joinWall");
    expect(note).toContain("had no effect");
    expect(idleSettingNote("make_adapter", { joinA: "plug", inside: "wall", joinWall: 3 }, { object: { id: "a1" } }, [])).toBeNull();
    expect(idleSettingNote("make_adapter", { joinA: "sleeve", joinWall: 3 }, { object: { id: "a1" } }, [])).toBeNull();
  });

  it("notes reach when both ends push on", () => {
    const note = idleSettingNote("make_adapter", { joinA: "plug", joinB: "sleeve", reach: 5 }, { object: { id: "a1" } }, []);
    expect(note).toContain("reach");
    expect(note).toContain("had no effect");
    expect(idleSettingNote("make_adapter", { joinA: "plug", joinB: "none", reach: 5 }, { object: { id: "a1" } }, [])).toBeNull();
    expect(idleSettingNote("make_adapter", { joinA: "plug", joinB: "sleeve", reach: 0 }, { object: { id: "a1" } }, [])).toBeNull();
  });

  it("appends cleanly via withIdleSettingNote when all settings are active", () => {
    const res = withIdleSettingNote("make_adapter", { joinA: "plug", joinDepth: 10, joinGap: 0.2 }, { object: { id: "a1" } }, []);
    expect("note" in res).toBe(false);
  });
});
