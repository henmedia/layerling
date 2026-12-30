import { describe, expect, it } from "vitest";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { GRIDFINITY_LIP_HEIGHT, GRIDFINITY_OPEN_WALL_KEYS, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, bin, meshVolume, overlap, material, expectBuilt } from "./helpers/gridfinityHarness";

describe("exact Gridfinity bins with notch corners", () => {
  const front = (opening: Record<string, unknown>, extra: Partial<CadModifierGridfinityPart> = {}) => bin({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", ...opening }], gridfinityOpeningCornerSize: 2, ...extra });

  const notchCornerCases: Array<[string, CadModifierGridfinityPart]> = (["round", "chamfer"] as const).flatMap((gridfinityOpeningCorner) => ([
    ["front notch 30x10", front({ width: 30, depth: 10 })],
    ["front slot 20, 2.5 mm wall, magnets, corner 3", front({ width: 20 }, { gridfinityWallThickness: 2.5, gridfinityMagnets: true, gridfinityOpeningCornerSize: 3 })],
    ["lowered front 8, 4 mm wall, lip chamfer", front({ depth: 8 }, { gridfinityWallThickness: 4, gridfinityLipChamfer: 0.5 })],
    ["front notch 20x10 without lip", front({ width: 20, depth: 10 }, { gridfinityLip: false, height: 21 })],
    ["front notch start-aligned beside open left", front({ width: 20, depth: 10, align: "start", distance: 1 }, { gridfinityOpenLeft: true })],
    ["front notch end-aligned 0.5 mm with lip chamfer", front({ width: 20, depth: 10, align: "end", distance: 0.5 }, { gridfinityLipChamfer: 1 })],
    // The top corner at the start takes 9.5 of the 10 mm depth and the bottom one the rest: the two meet.
    ["front notch with meeting 9.5 mm corners", front({ width: 20, depth: 10, align: "end", distance: 3 }, { gridfinityLipChamfer: 1, gridfinityOpeningCornerSize: 9.5 })],
    ["1U bin with front notch 10x2, corner 3", bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 10, depth: 2 }], gridfinityOpeningCornerSize: 3 })],
    ["half-grid bin with left notch 12x6, corner 1", bin({ gridfinityHalfGrid: true, width: 20.5, depth: 41.5, gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "left", width: 12, depth: 6, align: "start", distance: 1.4 }], gridfinityOpeningCornerSize: 1 })],
    ["back and right notches, corner 1", bin({ gridfinityOpenBack: true, gridfinityOpenRight: true, gridfinityOpenings: [{ side: "back", width: 20, depth: 10 }, { side: "right", width: 10, depth: 6 }], gridfinityOpeningCornerSize: 1 })],
  ] as Array<[string, CadModifierGridfinityPart]>).map(([name, part]): [string, CadModifierGridfinityPart] => [`${gridfinityOpeningCorner}: ${name}`, { ...part, gridfinityOpeningCorner }]));

  it.each(notchCornerCases)("builds notch corners (%s) as one valid solid with the mesh's volume and box", (_name, part) => {
    expectBuilt(part);
  });

  const dividedNotchCornerCases: Array<[string, CadModifierGridfinityPart]> = [
    ["3x1 compartments, slot 40, corner 10", front({ width: 40 }, { gridfinityCompartmentsX: 3, gridfinityOpeningCornerSize: 10 })],
    ["3x2 compartments, 2.5 mm wall, notch 20x12 and back scoop", front({ width: 20, depth: 12 }, { gridfinityWallThickness: 2.5, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopBack: true })],
    ["3x1 compartments, 4 mm wall, chamfered slot 40", front({ width: 40 }, { gridfinityWallThickness: 4, gridfinityCompartmentsX: 3, gridfinityOpeningCorner: "chamfer" })],
    // A slot at the right end with its corner there, built clean (the unit test checks it is at the size set).
    ...[1, 2, 3.5].flatMap((gridfinityOpeningCornerSize) =>
      (["round", "chamfer"] as const).map((gridfinityOpeningCorner): [string, CadModifierGridfinityPart] => [
        `3x1 compartments end slot, ${gridfinityOpeningCorner} ${gridfinityOpeningCornerSize} mm`,
        front({ width: 20, align: "end", distance: 0 }, { gridfinityCompartmentsX: 3, gridfinityOpeningCorner, gridfinityOpeningCornerSize }),
      ]),
    ),
  ];

  it.each(dividedNotchCornerCases)("builds notch corners on a divided bin's slot (%s)", (_name, part) => {
    expectBuilt(part);
  });

  it("takes the wall off at a top corner and keeps it in a bottom corner, rounded or chamfered", () => {
    // A notch from -15 to 15 down to 15.4, its corners 2 mm; 0.5 mm in from the outside, the lip's top is at 24.9.
    const wall = 41.5 / 2 - 0.5;
    const sharp = expectBuilt(front({ width: 30, depth: 10 }, { gridfinityOpeningCornerSize: 0 }));
    expect(material(sharp, -15.3, wall, 24.7, 26)).toBeGreaterThan(1e-3);
    expect(material(sharp, -14.7, wall, 15.5, 16)).toBeLessThan(1e-6);
    for (const gridfinityOpeningCorner of ["round", "chamfer"] as const) {
      const solid = expectBuilt(front({ width: 30, depth: 10 }, { gridfinityOpeningCorner }));
      expect(material(solid, -15.3, wall, 24.7, 26), gridfinityOpeningCorner).toBeLessThan(1e-6);
      expect(material(solid, -14.7, wall, 15.5, 16), gridfinityOpeningCorner).toBeGreaterThan(1e-3);
      // Away from the corners the notch and the wall are as before.
      expect(material(solid, 0, wall, 15.5, 26), gridfinityOpeningCorner).toBeLessThan(1e-6);
      expect(material(solid, -20, wall, 15.5, 21), gridfinityOpeningCorner).toBeGreaterThan(0.3 * 0.3 * 5.5 * 0.99);
    }
  });

  it("puts each corner at its own end on a side that runs the other way, the back", () => {
    // A notch from 16 to 36 down to 15.4, 2 mm from the back's right end: its top corner there takes 2 mm, the others 3.
    const wall = -(41.5 / 2 - 0.5);
    const solid = expectBuilt(bin({ gridfinityOpenBack: true, gridfinityOpenings: [{ side: "back", width: 20, depth: 10, align: "end", distance: 2 }], gridfinityOpeningCornerSize: 3 }));
    // Just inside the notch at its right end, over the bottom corner's rounding; just outside it at its left end.
    expect(material(solid, 35.5, wall, 17.5, 20)).toBeLessThan(1e-6);
    expect(material(solid, 15.5, wall, 17.5, 20)).toBeGreaterThan(0.3 * 0.3 * 2.5 * 0.99);
  });

  it("leaves no edge under 0.01 mm where a corner nearly meets the wall's end or a crease of its section", () => {
    for (const gridfinityOpeningCorner of ["round", "chamfer"] as const) {
      // The top corner 0.005 mm short of the straight part's end, and with a size of 4 just under the lip's crease.
      expectBuilt(front({ width: 20, depth: 10, align: "end", distance: 1.905 }, { gridfinityOpeningCorner }));
      expectBuilt(front({ width: 20, depth: 10, align: "end", distance: 3.705 }, { gridfinityOpeningCorner, gridfinityOpeningCornerSize: 4 }));
    }
    // A wall lowered across the side: the bottom corners' arcs end on the corners' seams, crossing the support's foot just short of them.
    for (const side of ["front", "back"] as const) {
      expectBuilt(bin({ width: 41.5, depth: 41.5, height: 28 + GRIDFINITY_LIP_HEIGHT, [GRIDFINITY_OPEN_WALL_KEYS[side]]: true, gridfinityOpenings: [{ side, depth: 16 }], gridfinityOpeningCornerSize: 10 }));
    }
  });

  // The same forty each run: a small generator with a fixed seed (mulberry32).
  const seededNotches: Array<[number, CadModifierGridfinityPart]> = [];
  {
    let seed = 455;
    const random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const pick = <T,>(options: readonly T[]) => options[Math.floor(random() * options.length)];
    const on = (low: number, high: number, step: number) => Math.round((low + random() * (high - low)) / step) * step;
    for (let i = 0; i < 40; i += 1) {
      const side = pick(["back", "front", "left", "right"] as const);
      const [width, depth] = pick([[41.5, 41.5], [83.5, 41.5], [41.5, 83.5]]);
      const units = pick([2, 3, 4]);
      const lip = random() < 0.85;
      const part = bin({
        width, depth, height: 7 * units + (lip ? GRIDFINITY_LIP_HEIGHT : 0), gridfinityLip: lip, [GRIDFINITY_OPEN_WALL_KEYS[side]]: true,
        ...(lip && random() < 0.3 ? { gridfinityLipChamfer: pick([0.25, 0.5, 1]) } : {}),
        ...(random() < 0.4 ? { gridfinityWallThickness: pick([0.8, 1.75, 2.5, 4]) } : {}),
        ...(random() < 0.2 ? { gridfinityScoopBack: true } : {}),
        gridfinityOpenings: [{ side, width: on(5, 60, 0.5), depth: on(2, 7 * units, 0.5), align: pick(["start", "middle", "end"] as const), distance: on(0, 8, 0.005) }],
        gridfinityOpeningCorner: pick(["round", "chamfer"] as const),
        gridfinityOpeningCornerSize: on(0.5, 10, 0.01),
      });
      if (gridfinityPlan(part).notches.length === 0) continue;
      seededNotches.push([i, part]);
    }
  }

  it("generates more than 30 notched bins from the 40 seeded cases", () => {
    expect(seededNotches.length).toBeGreaterThan(30);
  });

  it.each(seededNotches)("builds seeded notch #%i as one valid solid, no edge under 0.01 mm", (_index, part) => {
    expectBuilt(part);
  });

  it("rounds the corners alike in the mesh and the exact body: within 3 % on a lowered wall, 0.01 mm³ at 1 mm", () => {
    // What the corners change in each, against the same notch with square corners.
    const change = (part: CadModifierGridfinityPart) => {
      const square = { ...part, gridfinityOpeningCornerSize: 0 };
      return [cad.getVolume(gridfinityPartSolid(cad, part)) - cad.getVolume(gridfinityPartSolid(cad, square)), meshVolume(part) - meshVolume(square)];
    };
    // A wall lowered across a 1 x 1 bin has bottom corners only, which keep wall.
    for (const gridfinityOpeningCorner of ["round", "chamfer"] as const) {
      const [exact, mesh] = change(bin({ width: 41.5, depth: 41.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", depth: 10 }], gridfinityOpeningCorner, gridfinityOpeningCornerSize: 3 }));
      expect(exact, gridfinityOpeningCorner).toBeGreaterThan(1);
      expect(Math.abs(exact - mesh) / exact, gridfinityOpeningCorner).toBeLessThan(0.03);
    }
    const [exact, mesh] = change(front({ width: 20, depth: 10 }, { gridfinityOpeningCornerSize: 1 }));
    expect(Math.abs(exact - mesh)).toBeLessThan(0.01);
  });

  it("still stacks a bin 0.35 mm on one with rounded notch corners", () => {
    const upper = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    const lower = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 17, depth: 10 }], gridfinityOpeningCornerSize: 3 }));
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0))).toBeGreaterThan(1);
  });

  it("builds the same solid as before with square corners", () => {
    const sharp = gridfinityPartSolid(cad, front({ width: 30, depth: 10 }, { gridfinityOpeningCornerSize: undefined }));
    for (const part of [front({ width: 30, depth: 10 }, { gridfinityOpeningCornerSize: 0 }), front({ width: 30, depth: 10 }, { gridfinityOpeningCornerSize: 0.45, gridfinityOpeningCorner: "chamfer" })]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(Math.abs(cad.getVolume(solid) - cad.getVolume(sharp))).toBeLessThan(1e-9);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(cad.getSubShapes(sharp, "face").length);
    }
  });
});
