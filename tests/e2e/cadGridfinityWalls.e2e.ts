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
