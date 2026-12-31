// The tests of shellDrawerFront.part1.e2e.ts to part3.e2e.ts, which share them out via partOfTests.ts.
import { beforeAll, describe, expect } from "vitest";
import { itOfPart } from "../unit/partOfTests";
import { createDrawerFrontHarness, drawerBench, type DrawerFrontRow as Row } from "./helpers/drawerFrontHarness";

/*
 * Where the front of a drawer on rails ends below what a lid put onto the box (counter-review of PR #2985). Split into
 * parts (partOfTests.ts) beside shellDrawerPrint so each worker finishes well under a minute.
 */
const it = itOfPart([1, 4, 9]);

describe("a drawer on rails ends its front below what the lid latches and swings over, and only there (PR #2985)", () => {
  let measured: ReturnType<typeof createDrawerFrontHarness>["measured"];
  beforeAll(async () => {
    ({ measured } = createDrawerFrontHarness(await drawerBench()));
  });

  const inFront: Row[] = [
    ...(["sharp", "round6", "round8", "frontRound", "frontLeans"] as const).flatMap((name) => [35, 100].flatMap((width) => [0, 3].flatMap((hingeKnuckles) => (["flush", "outside"] as const).map((hingeStyle): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle, hingeKnuckles }])))),
    ...(["frontRound", "frontLeans", "round8"] as const).flatMap((name) => ([[36, "snap", 2], [40, "clip", 2], [50, "slider", 1], [60, "turn", 2], [100, "snap", 2], [100, "clip", 2], [100, "draw", 2]] as const).map(([width, latchStyle, latches]): Row => [name, width, { hinge: true, latchStyle, latches }])),
  ];
  // Many narrow knuckles, thick pins, a box turned by quarters, and posts at the back beside a hinge at the front.
  inFront.push(
    ...(["sharp", "round6", "round8"] as const).flatMap((name) => ([[40, 7, 1.75], [60, 11, 1.75], [30, 0, 4], [100, 15, 3]] as const).map(([width, hingeKnuckles, hingePin]): Row => [name, width, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingeKnuckles, hingePin }])),
    ...(["sharp", "round6"] as const).flatMap((name) => (["right", "back", "left"] as const).map((hingeSide, index): Row => [name, 100, { hinge: true, hingeSide, hingeStyle: "flush" }, { degrees: 90 * (index + 1) }])),
    ["frontRound", 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true, hingeSide: "front", hingeKnuckles: 3 }],
  );
  // Very shallow boxes, where the knuckles reach down past the middle.
  const shallow: Row[] = (["sharp", "round4", "round6", "frontRound", "frontLeans"] as const).flatMap((name) => ([[14, 1.75, 0], [15, 1.75, 3], [18, 3, 0], [22, 4, 3], [22, 4, 7]] as const).map(([high, hingePin, hingeKnuckles]): Row => [name, 60, { hinge: true, hingeSide: "front", hingeStyle: "flush", hingePin, hingeKnuckles }, { high }]));
  shallow.push(...(["round4", "round6", "frontRound"] as const).map((name): Row => [name, 100, { hinge: true, hingeSide: "front", hingeStyle: "flush" }, { high: 12, rails: "none" }]));
  const shallowElsewhere: Row[] = (["sharp", "round4", "frontRound", "allLean"] as const).flatMap((name) => ([[15, { hingeSide: "left", hingeStyle: "flush" }], [22, { hingeSide: "right", hingeStyle: "flush", hingePin: 4, hingeKnuckles: 9 }], [15, { hingeSide: "back", hingeStyle: "flush" }], [22, { hingeSide: "left", hingeStyle: "flush", latchStyle: "snap", latches: 2 }], [22, { hingeSide: "back", hingeStyle: "pivot" }]] as const).map(([high, more]): Row => [name, 100, { hinge: true, ...more }, { high }]));
  const elsewhere: Row[] = [
    ...(["sharp", "round6", "round8", "frontRound", "frontLeans", "allLean"] as const).flatMap((name): Row[] => [
      [name, 100, { hinge: true, hingeSide: "left", hingeStyle: "flush" }], [name, 100, { hinge: true, hingeSide: "right", hingeStyle: "outside" }],
      [name, 100, { hinge: true, hingeSide: "left", latchStyle: "snap", latches: 2 }], [name, 100, { hinge: true, hingeSide: "left", latchStyle: "draw", latches: 2 }],
      [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "pivot" }], [name, 100, { hinge: true, hingeSide: "back", hingeStyle: "flush" }],
      [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2 }], [name, 100, { thickness: 4, magnets: true, magnetDiameter: 6, magnetHeight: 2, twoCorners: true, hinge: true }],
      [name, 100, { thickness: 4, cornerScrews: true, cornerScrewSize: "M3", twoCorners: true, hinge: true }],
    ]),
  ];

  it.each([["sharp", 12], ["round6", 12], ["round8", 12], ["frontRound", 12], ["frontLeans", 10]] as const)("ends below it: %s", (name, least) => {
    const { wrong, seen } = measured(inFront.filter(([one]) => one === name), ({ front, over }) => front < over);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(least);
  });
  it.each([["sharp", 4], ["round6", 4], ["round8", 4], ["frontRound", 4], ["frontLeans", 4], ["allLean", 4]] as const)("stays as high as the box otherwise: %s", (name, least) => {
    const { wrong, seen } = measured(elsewhere.filter(([one]) => one === name), ({ front }) => Math.abs(front - 40) < 0.01);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(least);
  });
  it("ends below it in very shallow boxes too, and stays as high as the box for one elsewhere", () => {
    const { wrong, seen } = measured(shallow, ({ front, over }) => front < over);
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(24);
    const other = measured(shallowElsewhere, ({ front }, [, , , place]) => Math.abs(front - place!.high!) < 0.01);
    expect(other.wrong).toEqual([]);
    expect(other.seen).toBeGreaterThanOrEqual(14);
  });
});
