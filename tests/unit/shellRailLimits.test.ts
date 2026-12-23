import { describe, expect, it } from "vitest";
import { MIN_SHELL_RAIL_SIZE, SHELL_RAIL_KINDS, SHELL_RAIL_LAND, clampShellRailSize, shellRailMaxSize, shellRailSeat, shellSideRail } from "@/lib/shellRailLimits";

/* The measures of a drawer's rails (Discussion #2953). */

describe("a drawer's rails", () => {
  it("keeps the size to what is offered", () => {
    expect(clampShellRailSize(undefined)).toBe(4);
    expect(clampShellRailSize(Number.NaN)).toBe(4);
    expect(clampShellRailSize(-3)).toBe(2);
    expect(clampShellRailSize(99)).toBe(10);
    expect(shellRailSeat(null)).toBe(0);
  });

  it("puts a rail at the side and the runner over it in the middle of the drawer's height", () => {
    const rail = shellSideRail(4, 30)!;
    expect(rail.high - rail.low).toBeCloseTo(SHELL_RAIL_LAND, 9);
    expect(rail.low - 4 + rail.runnerTop).toBeCloseTo(30, 9);
    expect(shellSideRail(4, 11.4)).not.toBeNull();
    expect(shellSideRail(4, 11.3)).toBeNull();
    expect(shellSideRail(4, Number.NaN)).toBeNull();
  });

  it("offers no larger rails than the box takes, and none in a box too small", () => {
    for (const kind of SHELL_RAIL_KINDS) {
      expect(shellRailMaxSize(kind, 100, 100)).toBe(10);
      expect(shellRailMaxSize(kind, 3, 100)).toBe(0);
      expect(shellRailMaxSize(kind, 100, 13)).toBe(0);
      expect(shellRailMaxSize(kind, 100, 20)).toBeGreaterThanOrEqual(MIN_SHELL_RAIL_SIZE);
    }
    // Whatever is offered at the sides has room.
    for (let tall = 7; tall < 40; tall += 0.1) {
      const size = shellRailMaxSize("sides", tall, 200);
      if (size > 0) expect(shellSideRail(size, tall)).not.toBeNull();
    }
  });
});
