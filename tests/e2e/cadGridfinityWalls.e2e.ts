import { describe, expect, it, vi } from "vitest";
import type { CadModifierGridfinityPart } from "@/lib/cadModifierTypes";
import { GRIDFINITY_LIP_HEIGHT, GRIDFINITY_OPEN_WALL_KEYS, gridfinityPlan } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { cad, bin, meshVolume, meshBounds, overlap, material, expectBuilt, floorRounded } from "./helpers/gridfinityHarness";


/*
 * Gridfinity bins and baseplates as exact bodies, held to the mesh the editor
 * draws, and to each other: a bin stands in the baseplate and on another bin
 * without the two overlapping, and moved a little sideways it would.
 */

describe("exact Gridfinity bins with a set wall", () => {
  /** One valid solid with the mesh's volume and box. */
  const expectBuilt = (part: CadModifierGridfinityPart, tolerance = 0.002) => {
    const context = JSON.stringify(part);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid), context).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(tolerance);
    const box = cad.getBoundingBox(solid);
    const { min, max } = meshBounds(part);
    [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
    expect(cad.getSubShapes(solid, "edge").filter((edge) => cad.getLength(edge) > 1e-9 && cad.getLength(edge) < 0.01), context).toHaveLength(0);
    return solid;
  };

  const wallCases: Array<[string, CadModifierGridfinityPart]> = [
    ["0.8 mm wall", bin({ gridfinityWallThickness: 0.8 })],
    ["1.75 mm wall, open front", bin({ gridfinityWallThickness: 1.75, gridfinityOpenFront: true })],
    ["2.5 mm wall", bin({ gridfinityWallThickness: 2.5 })],
    ["2.5 mm wall with scoop, label and magnets", bin({ gridfinityWallThickness: 2.5, gridfinityScoopFront: true, gridfinityLabelBack: true, gridfinityMagnets: true })],
    ["3.7 mm wall with front scoop", bin({ gridfinityWallThickness: 3.7, gridfinityScoopFront: true })],
    ["3.75 mm wall", bin({ gridfinityWallThickness: 3.75 })],
    ["6 mm wall without lip", bin({ gridfinityWallThickness: 6, gridfinityLip: false, height: 21 })],
    ["6 mm wall on half-grid bin", bin({ gridfinityWallThickness: 6, gridfinityHalfGrid: true, width: 20.5, depth: 41.5 })],
    ["2.5 mm wall on 1-unit 1U bin", bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityWallThickness: 2.5 })],
  ];

  it.each(wallCases)("builds set wall (%s) as one valid solid with the mesh's volume and box", (_name, part) => {
    expectBuilt(part);
  });

  it("builds compartments with their scoops and labels under a ledge and with square corners, the dividers flush with it", () => {
    for (const part of [
      bin({ gridfinityWallThickness: 2.5, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "back" }] }),
      bin({ gridfinityWallThickness: 4, gridfinityCompartmentsX: 2, gridfinityOpenRight: true }),
    ]) expectBuilt(part);
  });

  it("keeps an open side open with a 6 mm wall", () => {
    const solid = expectBuilt(bin({ gridfinityWallThickness: 6, gridfinityOpenFront: true }));
    // Above the floor, just inside the outline in the open side's middle, there is nothing.
    expect(material(solid, 0, 41.5 / 2 - 0.5, 8, 18)).toBeLessThan(1e-6);
  });

  it("builds a bin solid where its walls meet, with the lip's pocket kept on top", () => {
    const lipped = expectBuilt(bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 99 }));
    // Solid up to the ledge in the middle, open above it.
    expect(material(lipped, 0, 0, 6, 21 - 0.85 - 0.01)).toBeGreaterThan(0.3 * 0.3 * (21 - 0.85 - 6) * 0.99);
    expect(material(lipped, 0, 0, 21 - 0.85 + 0.01, 25)).toBeLessThan(1e-6);
    expectBuilt(bin({ width: 41.5, depth: 41.5, gridfinityLip: false, height: 21, gridfinityWallThickness: 99 }));
  });

  it("keeps a bin stacked on a thick wall's ledge 0.5 mm clear, as on the shelves", () => {
    const plain = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    // From a wall of about 3 mm the ledge reaches in under the stacked bin's feet, which start 2.95 mm in; the floor at most
    // up to the ledge, 21 - 0.85; from the lip's top up it fills the lip (#1126).
    for (const part of [bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 4 }), bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 4, gridfinityFloorHeight: 20.15 })]) {
      const thick = gridfinityPartSolid(cad, part);
      expect(overlap(thick, cad.translate(plain, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
      // Pushed 0.45 mm further down the feet cut into the lip only, as much as on a plain bin; 0.55 mm down they reach the ledge.
      const clear = cad.translate(plain, 0, 21 - 0.35 - 0.45, 0);
      expect(overlap(thick, clear)).toBeCloseTo(overlap(plain, clear), 2);
      const sunk = cad.translate(plain, 0, 21 - 0.35 - 0.55, 0);
      expect(overlap(thick, sunk)).toBeGreaterThan(overlap(plain, sunk) + 1);
    }
  });

  // Sixteen compartments' polygon corners in the mesh: 0.18 % off the exact body at 0.95 mm, 0.21 % at 0.8 with corners of 2.95.
  const tightThinWallCases: Array<[string, CadModifierGridfinityPart]> = [
    ["16 compartments with adjacent scoops at 0.8 mm wall", bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 0.8, gridfinityCompartmentsX: 4, gridfinityCompartmentsZ: 4, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityDividerPositionsX: [6.6, 13.8, 21], gridfinityDividerPositionsZ: [6.6, 13.8, 21] })],
    ["2 compartments with label ends near rounding at 0.8 mm wall", bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 0.8, gridfinityCompartmentsX: 2, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back", length: 90, align: "start" }, { column: 1, row: 0, side: "left", length: 50, align: "end" }] })],
  ];

  it.each(tightThinWallCases)("builds tightest thin-wall case (%s)", (_name, part) => {
    expectBuilt(part, 0.0025);
  });

  it("builds the smallest finger scoop at the thinnest wall, its floor rounded by 2.95 mm", () => {
    for (const part of [
      bin({ gridfinityWallThickness: 0.8, gridfinityScoopFront: true, gridfinityScoopRadius: 3.5 }),
      bin({ gridfinityWallThickness: 0.8, gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityScoopRadius: 3.5 }),
    ]) expectBuilt(part);
  });

  it("builds the same solid as before with a wall of 0.95 mm set", () => {
    // As in "builds the same solids as before open sides came in", with the floor's rounding (Discussion #2766).
    const rounded = floorRounded(40.8, 19.8, 2.8);
    for (const [part, volume, faces, edges] of [
      [bin({ gridfinityWallThickness: 0.95 }), 23248.7382 + rounded, 108, 226],
      [bin({ gridfinityLip: false, height: 21, gridfinityWallThickness: 0.95 }), 21312.6174 + rounded, 77, 170],
    ] as const) {
      const context = JSON.stringify(part);
      const solid = gridfinityPartSolid(cad, part);
      expect(Math.abs(Math.abs(cad.getVolume(solid)) - volume), context).toBeLessThan(1e-4);
      expect(cad.getSubShapes(solid, "face"), context).toHaveLength(faces);
      expect(cad.getSubShapes(solid, "edge"), context).toHaveLength(edges);
    }
  });
});

describe("exact Gridfinity bins with a lip chamfer", () => {
  /** The bin as the edge tool leaves it: its sharp lip's top edges chamfered by `size`. */
  const edgeTool = (part: CadModifierGridfinityPart, size: number) => {
    const solid = gridfinityPartSolid(cad, part);
    const top = cad.getBoundingBox(solid).ymax;
    return cad.chamfer(solid, cad.getSubShapes(solid, "edge").filter((edge) => cad.getBoundingBox(edge).ymin > top - 1e-6), size);
  };

  const chamferedBinCases: Array<[string, Partial<CadModifierGridfinityPart>, number]> = ([
    ["plain bin", {}],
    ["open front", { gridfinityOpenFront: true }],
    ["open left and back", { gridfinityOpenLeft: true, gridfinityOpenBack: true }],
    ["all sides open", { gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true }],
    ["half-grid", { gridfinityHalfGrid: true, width: 20.5, depth: 41.5 }],
    ["magnets, scoop and label", { gridfinityMagnets: true, gridfinityScoopFront: true, gridfinityLabelBack: true }],
    ["3x2 compartments with scoop and label", { gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "back" as const }] }],
    ["1-unit 1U bin", { width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT }],
  ] as Array<[string, Partial<CadModifierGridfinityPart>]>).flatMap(([name, fields]) =>
    ([0.25, 1] as const).map((gridfinityLipChamfer): [string, Partial<CadModifierGridfinityPart>, number] => [`${name}, ${gridfinityLipChamfer} mm`, fields, gridfinityLipChamfer]),
  );

  it.each(chamferedBinCases)("builds chamfered bin (%s) as one valid solid with the mesh's volume and box", (_name, fields, gridfinityLipChamfer) => {
    const part = bin({ ...fields, gridfinityLipChamfer });
    const context = JSON.stringify(part);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid), context).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(0.002);
    const box = cad.getBoundingBox(solid);
    const { min, max } = meshBounds(part);
    [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
  });

  const edgeToolMatchCases: Array<[string, Partial<CadModifierGridfinityPart>, number]> = ([
    ["closed", {}],
    ["open front", { gridfinityOpenFront: true }],
    ["open left and back", { gridfinityOpenLeft: true, gridfinityOpenBack: true }],
  ] as Array<[string, Partial<CadModifierGridfinityPart>]>).flatMap(([name, fields]) =>
    ([0.01, 0.25, 1] as const).map((size): [string, Partial<CadModifierGridfinityPart>, number] => [`${name}, ${size} mm`, fields, size]),
  );

  it.each(edgeToolMatchCases)("chamfers the lip as the edge tool does (%s)", (_name, fields, size) => {
    const context = `${JSON.stringify(fields)} ${size}`;
    const built = gridfinityPartSolid(cad, bin({ ...fields, gridfinityLipChamfer: size }));
    const chamfered = edgeTool(bin(fields), size);
    expect(Math.abs(Math.abs(cad.getVolume(built)) - Math.abs(cad.getVolume(chamfered))), context).toBeLessThan(1e-3);
    expect(overlap(built, chamfered) / Math.abs(cad.getVolume(chamfered)), context).toBeGreaterThan(1 - 1e-6);
  });

  it("still stacks a bin 0.35 mm into a chamfered lip", () => {
    const lower = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityLipChamfer: 1 }));
    const upper = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0))).toBeGreaterThan(1);
  });

  it("builds the same solid as before with no chamfer, and none without the lip", () => {
    // As in "builds the same solids as before open sides came in", with the floor's rounding (Discussion #2766).
    const rounded = floorRounded(40.8, 19.8, 2.8);
    for (const [part, volume, faces, edges] of [
      [bin({ gridfinityLipChamfer: 0 }), 23248.7382 + rounded, 108, 226],
      [bin({ gridfinityLipChamfer: 1e-6 }), 23248.7382 + rounded, 108, 226],
      [bin({ gridfinityLip: false, height: 21, gridfinityLipChamfer: 0.5 }), 21312.6174 + rounded, 77, 170],
    ] as const) {
      const context = JSON.stringify(part);
      const solid = gridfinityPartSolid(cad, part);
      expect(Math.abs(Math.abs(cad.getVolume(solid)) - volume), context).toBeLessThan(1e-4);
      expect(cad.getSubShapes(solid, "face"), context).toHaveLength(faces);
      expect(cad.getSubShapes(solid, "edge"), context).toHaveLength(edges);
    }
  });
});

describe("exact Gridfinity bins with a lip chamfer on a set wall", () => {
  /** The bin as the edge tool leaves it: its sharp lip's top edges chamfered by `size`. */
  const edgeTool = (part: CadModifierGridfinityPart, size: number) => {
    const solid = gridfinityPartSolid(cad, part);
    const top = cad.getBoundingBox(solid).ymax;
    return cad.chamfer(solid, cad.getSubShapes(solid, "edge").filter((edge) => cad.getBoundingBox(edge).ymin > top - 1e-6), size);
  };

  const thickWallLipChamferCases: Array<[string, Partial<CadModifierGridfinityPart>]> = [
    ["2.5 mm wall", { gridfinityWallThickness: 2.5 }],
    ["4 mm wall, open front", { gridfinityWallThickness: 4, gridfinityOpenFront: true }],
  ];

  it.each(thickWallLipChamferCases)("builds a chamfered lip over a thick wall (%s) as the edge tool does, with the mesh's volume and box", (_name, fields) => {
    const part = bin({ ...fields, gridfinityLipChamfer: 0.25 });
    const context = JSON.stringify(part);
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid), context).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length, context).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact, context).toBeLessThan(0.002);
    const box = cad.getBoundingBox(solid);
    const { min, max } = meshBounds(part);
    [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d), context).toBeLessThan(0.01));
    const chamfered = edgeTool(bin(fields), 0.25);
    expect(Math.abs(exact - Math.abs(cad.getVolume(chamfered))), context).toBeLessThan(1e-3);
    expect(overlap(solid, chamfered) / Math.abs(cad.getVolume(chamfered)), context).toBeGreaterThan(1 - 1e-6);
  });

  it("still stacks a bin 0.35 mm into a chamfered lip over a thick wall, clear of its ledge", () => {
    const lower = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityWallThickness: 4, gridfinityLipChamfer: 1 }));
    const upper = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.34, 0))).toBeLessThan(0.01);
    expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0))).toBeGreaterThan(1);
  });
});

describe("exact Gridfinity bins opened partly", () => {
  const front = (opening: Record<string, unknown>, extra: Partial<CadModifierGridfinityPart> = {}) => bin({ gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", ...opening }], ...extra });

  const partialOpeningCases: Array<[string, CadModifierGridfinityPart]> = [
    ["front notch 30x10", front({ width: 30, depth: 10 })],
    ["front slot 20 on 2.5 mm wall with magnets", front({ width: 20 }, { gridfinityWallThickness: 2.5, gridfinityMagnets: true })],
    ["lowered front wall 8 mm on 4 mm wall with lip chamfer", front({ depth: 8 }, { gridfinityWallThickness: 4, gridfinityLipChamfer: 0.5 })],
    ["front notch 20x10 without lip", front({ width: 20, depth: 10 }, { gridfinityLip: false, height: 21 })],
    ["1U bin with front slot 10", bin({ width: 41.5, depth: 41.5, height: 7 + GRIDFINITY_LIP_HEIGHT, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 10 }] })],
    ["half-grid bin with left notch", bin({ gridfinityHalfGrid: true, width: 20.5, depth: 41.5, gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "left", width: 12, depth: 6, align: "start", distance: 1.4 }] })],
    ["open left with front notch, lowered back and right scoop", bin({ gridfinityOpenLeft: true, gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityScoopRight: true, gridfinityOpenings: [{ side: "front", width: 30, depth: 10, align: "end", distance: 3 }, { side: "back", depth: 5 }] })],
  ];

  it.each(partialOpeningCases)("builds partial opening (%s) as one valid solid with the mesh's volume and box", (_name, part) => {
    expectBuilt(part);
  });

  const dividedNotchCases: Array<[string, CadModifierGridfinityPart]> = [
    ["3x1 compartments, slot 40", front({ width: 40 }, { gridfinityCompartmentsX: 3 })],
    ["3x2 compartments, 2.5 mm wall, notch 20x12 and back scoop", front({ width: 20, depth: 12 }, { gridfinityWallThickness: 2.5, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopBack: true })],
    ["3x1 compartments, 4 mm wall, slot 40", front({ width: 40 }, { gridfinityWallThickness: 4, gridfinityCompartmentsX: 3 })],
  ];

  it.each(dividedNotchCases)("cuts a notch to the floor of a divided bin (%s)", (_name, part) => {
    expectBuilt(part);
  });

  it("takes out only the wall over the notch: the wall under it and beside it stays", () => {
    const solid = expectBuilt(front({ width: 30, depth: 10 }));
    const wall = 41.5 / 2 - 0.5;
    expect(material(solid, 0, wall, 15.5, 26)).toBeLessThan(1e-6);
    expect(material(solid, 0, wall, 8, 15.3)).toBeGreaterThan(0.3 * 0.3 * 7.3 * 0.99);
    expect(material(solid, -16, wall, 15.5, 21)).toBeGreaterThan(0.3 * 0.3 * 5.5 * 0.99);
  });

  it("leaves no ridge of the floor's rounding across a slot to the floor", () => {
    // 1 mm in from the wall, inside the 2.8 mm rounding of a divided bin's floor.
    const at = 41.5 / 2 - 0.95 - 1;
    expect(material(gridfinityPartSolid(cad, bin({ gridfinityCompartmentsX: 3 })), 0, at, 5.96, 20)).toBeGreaterThan(1e-3);
    expect(material(expectBuilt(front({ width: 20 }, { gridfinityCompartmentsX: 3 })), 0, at, 5.96, 20)).toBeLessThan(1e-6);
  });

  it("stacks a bin 0.35 mm on one with a notch half its width or a lowered wall, and it does not drop", () => {
    const upper = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5 }));
    for (const opening of [{ width: 17, depth: 10 }, { depth: 10 }]) {
      const lower = gridfinityPartSolid(cad, bin({ width: 41.5, depth: 41.5, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", ...opening }] }));
      expect(overlap(lower, cad.translate(upper, 0, 21 - 0.34, 0)), JSON.stringify(opening)).toBeLessThan(0.01);
      expect(overlap(lower, cad.translate(upper, 0, 21 - 0.5, 0)), JSON.stringify(opening)).toBeGreaterThan(1);
    }
  });

  it("refuses a notched bin whose dividers the kernel lost instead of building it without them", () => {
    const common = vi.spyOn(cad, "common").mockImplementationOnce((_, inside) => inside);
    try {
      expect(() => gridfinityPartSolid(cad, front({ width: 40 }, { gridfinityCompartmentsX: 3 }))).toThrow("The Gridfinity bin's dividers could not be cut");
    } finally {
      common.mockRestore();
    }
  });

  it("builds the same solid as an open side with an entry for the whole side", () => {
    const open = gridfinityPartSolid(cad, bin({ gridfinityOpenFront: true }));
    for (const part of [front({}), front({ width: 76, depth: 19.45 })]) {
      const solid = gridfinityPartSolid(cad, part);
      expect(Math.abs(cad.getVolume(solid) - cad.getVolume(open))).toBeLessThan(1e-6);
      expect(cad.getSubShapes(solid, "face")).toHaveLength(cad.getSubShapes(open, "face").length);
    }
  });
});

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

describe("exact Gridfinity trays", () => {
  /** A tray of 80 x 40 x 20 mm (#837): walls of 0.95, a floor of 1.2, corners of 3.75 outside and 2.8 inside. */
  const tray = (extra: Partial<CadModifierGridfinityPart> = {}): CadModifierGridfinityPart => ({ width: 80, depth: 40, height: 20, gridfinityType: "tray", gridfinityLip: true, gridfinityMagnets: true, ...extra });
  const area = (w: number, d: number, r: number) => w * d - (4 - Math.PI) * r * r;
  /** The outline over the height less the inside over its depth, as calculated by hand. */
  const exact = (w: number, d: number, h: number, wall: number, floor: number) => area(w, d, 3.75) * h - area(w - 2 * wall, d - 2 * wall, Math.max(0, 3.75 - wall)) * (h - floor);
  /** The floor's edges rounded by the inner corners' radius (Discussion #2766). */
  const rounded = (wall: number) => floorRounded(40 - wall, 20 - wall, 3.75 - wall);

  it("builds a tray as one valid solid with the mesh's volume and box, and the volume calculated by hand", () => {
    for (const [extra, volume] of [
      [{}, exact(80, 40, 20, 0.95, 1.2) + rounded(0.95)],
      [{ gridfinityWallThickness: 2 }, exact(80, 40, 20, 2, 1.2) + rounded(2)],
      [{ gridfinityFloorHeight: 5 }, exact(80, 40, 20, 0.95, 5) + rounded(0.95)],
      [{ gridfinityFloorHeight: 20 }, area(80, 40, 3.75) * 20],
      [{ gridfinityWallThickness: 99 }, area(80, 40, 3.75) * 20],
    ] as const) {
      const solid = expectBuilt(tray(extra));
      expect(Math.abs(cad.getVolume(solid)), JSON.stringify(extra)).toBeCloseTo(volume, 3);
    }
    expect(exact(80, 40, 20, 0.95, 1.2)).toBeCloseTo(7943.63, 2);
    // It stands on y = 0 with no feet, magnet holes or lip, whatever is stored: no baseplate and no bin.
    const solid = gridfinityPartSolid(cad, tray());
    expect(cad.getBoundingBox(solid)).toMatchObject({ ymin: expect.closeTo(0, 6), ymax: expect.closeTo(20, 6) });
    expect(material(solid, 0, 0, 0, 1.2)).toBeCloseTo(0.3 * 0.3 * 1.2, 6);
    expect(material(solid, 0, 0, 1.25, 20)).toBeLessThan(1e-6);
    expect(material(solid, -40 + 0.6, 0, 0, 20)).toBeCloseTo(0.3 * 0.3 * 20, 6);
  });

  const trayFeatureCases: Array<[string, CadModifierGridfinityPart, number | undefined]> = [
    ["3x2 compartments with four scoops", tray({ gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopBack: true, gridfinityScoopFront: true, gridfinityScoopLeft: true, gridfinityScoopRight: true }), undefined],
    ["3x1 compartments with compartment labels", tray({ gridfinityCompartmentsX: 3, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }, { column: 2, row: 0, side: "left" }] }), undefined],
    ["front and back scoops", tray({ gridfinityScoopFront: true, gridfinityScoopBack: true }), undefined],
    ["back and left labels", tray({ gridfinityLabelBack: true, gridfinityLabelLeft: true }), undefined],
    ["open front", tray({ gridfinityOpenFront: true }), undefined],
    ["all four sides open", tray({ gridfinityOpenBack: true, gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenRight: true }), undefined],
    ["open front, 2x1 compartments, back label", tray({ gridfinityOpenFront: true, gridfinityCompartmentsX: 2, gridfinityLabelBack: true }), undefined],
    ["openings on all four sides with rounded corners", tray({ gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true, gridfinityOpenRight: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 8 }, { side: "back", width: 20, depth: 8 }, { side: "left", width: 10, depth: 8 }, { side: "right", width: 10 }], gridfinityOpeningCornerSize: 2 }), undefined],
    ["2.5 mm wall, 2x1 compartments, front scoop", tray({ gridfinityWallThickness: 2.5, gridfinityCompartmentsX: 2, gridfinityScoopFront: true }), undefined],
    ["8 mm floor, front scoop, back label", tray({ gridfinityFloorHeight: 8, gridfinityScoopFront: true, gridfinityLabelBack: true }), undefined],
    // Small ones: the mesh's polygon corners are 0.57 of the smallest's 157.8 mm³ (0.36 %), and the compartments' floors,
    // drawn by the mesh as balls of 32 sides as in a bin, 16 of a low tray's 6223 mm³ (0.24 %).
    ["tiny 10x10x3 tray", tray({ width: 10, depth: 10, height: 3 }), 0.004],
    ["low 4x1 compartment tray", tray({ width: 92.5, depth: 31.2, height: 7.3, gridfinityCompartmentsX: 4 }), 0.003],
    // Forty compartments: the same balls under each, on a tray with no feet to take up the difference, are 0.55 % (up to
    // 0.62 % on a smaller tray with scoops as well).
    ["40 compartments (8x5)", tray({ gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 5 }), 0.006],
  ];

  it.each(trayFeatureCases)("builds tray (%s) as one valid solid", (_name, part, tolerance) => {
    expectBuilt(part, tolerance);
  });

  // The compartments' cutters stand apart up to the top, so the box over them joins them to the notch.
  const trayPartialOpeningCases: Array<[string, CadModifierGridfinityPart]> = [
    ["120x60x25, 3x2 compartments, front notch 20x10", tray({ width: 120, depth: 60, height: 25, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] })],
    ["1x2 compartments, front notch 20x10", tray({ gridfinityCompartmentsZ: 2, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }] })],
    ["3x1 compartments, front slot 20", tray({ gridfinityCompartmentsX: 3, gridfinityOpenFront: true, gridfinityOpenings: [{ side: "front", width: 20 }] })],
    ["120x60x25, 3x2 compartments, scoops, labels, open left, front notch", tray({ width: 120, depth: 60, height: 25, gridfinityCompartmentsX: 3, gridfinityCompartmentsZ: 2, gridfinityScoopFront: true, gridfinityScoopBack: true, gridfinityLabelBack: true, gridfinityCompartmentLabels: [{ column: 1, row: 1, side: "back" }], gridfinityOpenFront: true, gridfinityOpenLeft: true, gridfinityOpenings: [{ side: "front", width: 20, depth: 10 }], gridfinityOpeningCornerSize: 2, gridfinityWallThickness: 1.6 })],
  ];

  it.each(trayPartialOpeningCases)("builds a tray with compartments and an opening cut partly (%s), as one solid", (_name, part) => {
    expectBuilt(part);
  });

  // Each notch down to the floor takes the floor's rounding as the section draws it, in chords, a little more than the
  // arc: the dividers' check counts it so, or it would refuse these trays, whose short dividers leave it no slack.
  const fourOpen = { gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenLeft: true, gridfinityOpenRight: true };
  const lowTrayCases: Array<[string, CadModifierGridfinityPart]> = [
    ["37.3x21.9x4.2, 5x2 compartments, four-side openings", tray({ width: 37.3, depth: 21.9, height: 4.2, ...fourOpen, gridfinityOpenings: [{ side: "front", width: 10, depth: 3 }, { side: "back", width: 10, depth: 3 }, { side: "left", width: 6, depth: 3 }, { side: "right", width: 6 }], gridfinityCompartmentsX: 5, gridfinityCompartmentsZ: 2 })],
    ["57.4x89.1x6.2, 7x1 compartments, front/back openings", tray({ width: 57.4, depth: 89.1, height: 6.2, gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenings: [{ side: "front", width: 8, align: "middle", distance: 3 }, { side: "back", width: 34, depth: 10.5, align: "start", distance: 4 }], gridfinityCompartmentsX: 7, gridfinityDividerThickness: 2.8, gridfinityLabelFront: true })],
    ["45.3x70.5x8.2, 8x2 compartments, chamfered three-side openings", tray({ width: 45.3, depth: 70.5, height: 8.2, gridfinityOpenFront: true, gridfinityOpenBack: true, gridfinityOpenRight: true, gridfinityOpenings: [{ side: "front", width: 18, align: "end", distance: 3 }, { side: "back", width: 6, align: "middle", distance: 3 }, { side: "right", width: 32, depth: 8.5, align: "start", distance: 3 }], gridfinityOpeningCorner: "chamfer", gridfinityCompartmentsX: 8, gridfinityCompartmentsZ: 2, gridfinityLabelRight: true, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "front" }] })],
  ];

  it.each(lowTrayCases)("builds a low tray with compartments and openings down to the floor (%s)", (_name, part) => {
    expectBuilt(part, 0.006);
  });

  it("builds a tray whose finger scoop ends under an opening's rounded corner, as one solid", () => {
    // The scoop runs out on the floor under the notch's rounded corners, which the kernel cannot fuse into the inside, so
    // the notch is cut after it. Edges under 0.01 mm are left where the three meet the floor, as on a notched bin.
    const part = tray({ width: 64.6, depth: 19.1, height: 39.6, gridfinityOpenBack: true, gridfinityOpenings: [{ side: "back", width: 10, align: "middle", distance: 1 }], gridfinityOpeningCornerSize: 2.5, gridfinityDividerThickness: 3, gridfinityLabelBack: true, gridfinityScoopFront: true, gridfinityFloorHeight: 1.89 });
    const solid = gridfinityPartSolid(cad, part);
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.isSolid(solid) ? 1 : cad.getSubShapes(solid, "solid").length).toBe(1);
    const exact = Math.abs(cad.getVolume(solid));
    expect(Math.abs(exact - meshVolume(part)) / exact).toBeLessThan(0.002);
    const box = cad.getBoundingBox(solid);
    const { min, max } = meshBounds(part);
    [box.xmin - min[0], box.ymin - min[1], box.zmin - min[2], box.xmax - max[0], box.ymax - max[1], box.zmax - max[2]].forEach((d) => expect(Math.abs(d)).toBeLessThan(0.01));
  });

  it("runs the dividers and the shelves up to the top", () => {
    const solid = expectBuilt(tray({ gridfinityCompartmentsX: 2 }));
    // The divider stands in the middle from the floor right up to the top.
    expect(material(solid, 0, 0, 1.5, 20)).toBeCloseTo(0.3 * 0.3 * 18.5, 6);
    const shelf = expectBuilt(tray({ gridfinityLabelBack: true }));
    expect(material(shelf, 0, -20 + 0.95 + 2, 19.5, 20)).toBeCloseTo(0.3 * 0.3 * 0.5, 6);
  });

  it("takes a fillet and a chamfer on its flat bottom's edge", () => {
    const solid = gridfinityPartSolid(cad, tray());
    const edges = cad.getSubShapes(solid, "edge").filter((edge) => cad.getBoundingBox(edge).ymax < 1e-6);
    expect(edges.length).toBeGreaterThan(0);
    const filleted = cad.fillet(solid, edges, 0.4);
    expect(cad.isValid(filleted)).toBe(true);
    expect(Math.abs(cad.getVolume(filleted))).toBeLessThan(Math.abs(cad.getVolume(solid)));
    expect(cad.isValid(cad.chamfer(solid, edges, 0.4))).toBe(true);
  });
});
