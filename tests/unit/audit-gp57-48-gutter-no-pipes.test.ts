import { describe, expect, it } from "vitest";
import { gutterFromParams, gutterLimits, normalizeGutter } from "@/lib/gutter";
import { idleSettingNote } from "@/lib/mcpIdleSettings";

describe("audit gp57-48: roof gutter limits and MCP idle note when pipes is none", () => {
  it("does not let a hidden hollow-pipe flag tighten wall.max when pipes is none", () => {
    expect(gutterLimits({ width: 4, wall: 1, hollow: true, pipes: "none" }).wall.max).toBe(1);
    expect(normalizeGutter({ width: 4, wall: 1, hollow: true, pipes: "none" }).wall).toBe(1);
    expect(gutterFromParams({ width: 4, wall: 1, hollowPipe: true, pipes: "none" })).toMatchObject({
      width: 4,
      wall: 1,
      pipes: "none",
    });
    // Turning pipes back on still enforces the hollow bore margin.
    expect(gutterLimits({ width: 4, wall: 1, hollow: true, pipes: "right" }).wall.max).toBeCloseTo(0.95, 9);
    expect(() => gutterFromParams({ width: 4, wall: 1, hollowPipe: true, pipes: "right" })).toThrow(/wall must be from 0\.4 to 0\.95 mm/);
  });

  it("reports idle downpipe settings on add_moulding when profile is gutter and pipes is none", () => {
    const answer = { object: { id: "g1" }, profile: "gutter", pipes: "none", downpipes: [] };
    expect(idleSettingNote("add_moulding", { profile: "gutter", pipes: "none", pipeDiameter: 4, hollowPipe: true, pipeBrackets: true }, answer, [])).toMatch(
      /pipeDiameter, hollowPipe, pipeBrackets had no effect/,
    );
    expect(idleSettingNote("add_moulding", { profile: "gutter", pipes: "none", hollowPipe: false, pipeBrackets: false }, answer, [])).toBeNull();
    expect(idleSettingNote("add_moulding", { profile: "gutter", pipes: "right", pipeDiameter: 4, hollowPipe: true }, { ...answer, pipes: "right" }, [])).toBeNull();
  });
});
