import { describe, expect, it } from "vitest";
import { shellDrawerOffered, shellKeptForOpenings } from "@/lib/shellGridLimits";

/* Which open sides take a loose tray as a drawer (Discussions #2221, #2256), and what the tray keeps when they change. */

describe("a loose tray as a drawer", () => {
  it("is offered for a box open at one upright side, with the top open or closed", () => {
    expect(shellDrawerOffered(["top", "front"])).toBe(true);
    expect(shellDrawerOffered(["front"])).toBe(true);
    expect(shellDrawerOffered(["left"])).toBe(true);
    expect(shellDrawerOffered(["top"])).toBe(false);
    expect(shellDrawerOffered([])).toBe(false);
    expect(shellDrawerOffered(["front", "back"])).toBe(false);
    expect(shellDrawerOffered(["top", "front", "back"])).toBe(false);
    expect(shellDrawerOffered(["bottom", "front"])).toBe(false);
  });

  it("stays with its knob when the top is closed over a box open at the front", () => {
    const tray = { x: 0, z: 0, insert: true, insertPlay: 0.3, height: 20, insertKnob: "bar" as const, insertKnobSize: 18 };
    expect(shellKeptForOpenings(["front"], tray, 0).dividers).toEqual(tray);
    expect(shellKeptForOpenings(["top", "front"], tray, 0).dividers).toEqual(tray);
    // Open at two sides, or closed all round, it goes; dividers never stay in a box closed at the top.
    expect(shellKeptForOpenings(["front", "back"], tray, 0).dividers).toBeNull();
    expect(shellKeptForOpenings([], tray, 0).dividers).toBeNull();
    expect(shellKeptForOpenings(["front"], { x: 2, z: 0, insert: true }, 0).dividers).toBeNull();
  });

  it("keeps its rails and its front only while it is a drawer (Discussion #2953)", () => {
    const drawer = { x: 0, z: 0, insert: true, insertRails: "sides" as const, insertRailSize: 3, insertFront: "frame" as const };
    expect(shellKeptForOpenings(["front"], drawer, 0).dividers).toEqual(drawer);
    expect(shellKeptForOpenings(["top", "left"], drawer, 0).dividers).toEqual(drawer);
    expect(shellKeptForOpenings(["top"], drawer, 0).dividers).toEqual({ x: 0, z: 0, insert: true });
  });
});
