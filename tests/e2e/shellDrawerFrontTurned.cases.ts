// The tests of shellDrawerFrontTurned.part1.e2e.ts to part4.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
const it = itOfPart([1, 8, 10, 12]);
import { createDrawerFrontHarness, drawerBench, type DrawerFrontRow as Row } from "./helpers/drawerFrontHarness";

describe("a drawer on rails ends its front below what the lid latches and swings over, turned and wall-filled (PR #2985)", () => {
  let run: ReturnType<typeof createDrawerFrontHarness>["run"];
  let measured: ReturnType<typeof createDrawerFrontHarness>["measured"];
  beforeAll(async () => {
    ({ run, measured } = createDrawerFrontHarness(await drawerBench()));
  });

  // An exact diagonal: which of two sides the lid takes the drawer's for is in the last digit.
  const diagonal: Row[] = (["sharp", "round6"] as const).flatMap((name) => [45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, 60, { hinge: true, hingeSide, hingeStyle: "flush", hingeKnuckles: name === "sharp" ? 15 : 0 }, { degrees, at: name === "sharp" ? [37.3, -81.7] : [0, 0] }])));
  const besideLatched = [
    ["sharp", 38, 40, { latchStyle: "clip", latches: 2 }], ["sharp", 38, 40, { latchStyle: "clip", latches: 2, latchInPlace: true }], ["sharp", 38, 40, { latchStyle: "draw", latches: 2 }],
    ["round4", 32, 40, { latchStyle: "clip", latches: 1, latchWidth: 18 }], ["round6", 36, 40, { latchStyle: "draw", latches: 1, latchWidth: 18 }],
  ] as const;

  it.each([45, 135, 225, 315])("ends below a hinge over it, and only below that one, in a box turned by %s degrees", (degrees) => {
    let over = 0;
    const { wrong, seen } = measured(diagonal.filter(([, , , place]) => place!.degrees === degrees), (got) => {
      if (got.hingeAt === "over") over += 1;
      return got.hingeAt === "over" ? got.front < got.over : Math.abs(got.front - 40) < 0.01;
    });
    expect(wrong).toEqual([]);
    expect(seen).toBe(8);
    expect(over).toBe(2);
  });
  it.each(besideLatched)("keeps its whole height on a diagonal with a hinge beside it and latches opposite: %s, %s mm deep, %s high, %o", (name, deep, high, more) => {
    let beside = 0;
    const rows = [45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, 60, { hinge: true, hingeSide, hingeStyle: "flush", ...more }, { degrees, high, deep }]));
    // Behind the drawer the hinge puts the latches over it.
    const { wrong, seen } = measured(rows, ({ front, over, hingeAt }) => {
      if (hingeAt === "beside") beside += 1;
      return hingeAt === "beside" ? Math.abs(front - high) < 0.01 : front < over;
    });
    expect(wrong).toEqual([]);
    expect([seen, beside]).toEqual([16, 8]);
  });
  // The wall filled to the knuckles' depth joins them, two and two or all in one, and reaches far down behind the front.
  it.each([["wider", 40, 0, 10], ["frontLeansOut", 40, 3, 10], ["frontLeansOut", 60, 0, 10], ["leftInFrontOut", 40, 0, 5]] as const)("ends below the knuckles, not below the wall filled under them, turned or not: %s, %s mm wide, %s knuckles", (name, width, hingeKnuckles, besides) => {
    let over = 0;
    let beside = 0;
    const rows = [0, 45, 135, 225, 315].flatMap((degrees) => (["front", "right", "back", "left"] as const).map((hingeSide): Row => [name, width, { hinge: true, hingeSide, hingeStyle: "flush", hingeWallFill: true, hingeKnuckles }, { degrees, deep: 50 }]));
    // 42 mm to the top of the lid, less the knuckles' 5.35 mm and the room below them.
    const { wrong } = measured(rows, ({ front, hingeAt }) => {
      if (hingeAt === "over") over += 1;
      if (hingeAt === "beside") beside += 1;
      return Math.abs(front - (hingeAt === "over" ? 35.65 : 40)) < 0.02;
    });
    expect(wrong).toEqual([]);
    expect([over, beside]).toEqual([5, besides]);
  });
  it("makes no drawer where the wall filled under the knuckles closes the mouth down to the floor", () => {
    for (const degrees of [0, 45, 135]) for (const hingeSide of ["front", "right"] as const) {
      const got = run(["frontLeans", 60, { hinge: true, hingeSide, hingeStyle: "flush", hingeWallFill: true }, { degrees, deep: 50 }]);
      if (typeof got === "string") expect(got).toMatch(/lipped|tooSmall/);
      else expect(got).toMatchObject({ hingeAt: "beside", front: expect.closeTo(40, 2) });
    }
  });
  it("stays where it was for a drawer of a saved design, made up to 1.212.0", () => {
    const front = { hinge: true, hingeSide: "front", hingeStyle: "flush" } as const;
    const low = run(["round4", 60, front, { high: 15 }], { rule: undefined });
    const turned = run(["sharp", 60, { ...front, hingeSide: "right" }, { degrees: 135 }], { rule: undefined });
    expect([low, turned]).toEqual([expect.objectContaining({ front: expect.closeTo(15, 2) }), expect.objectContaining({ front: expect.closeTo(40, 2), hingeAt: "over" })]);
  });
});
