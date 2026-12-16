import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { meshForShape } from "@/lib/editorMeshCore";
import {
  GRIDFINITY_FOOT_HEIGHT,
  GRIDFINITY_LIP_HEIGHT,
  GRIDFINITY_SWAP_LABEL_THICKNESS,
  gridfinityLabelFits,
  gridfinityLabelOutsidePieces,
  gridfinityLabelOutsideStates,
  gridfinityLabelledTriangles,
  gridfinitySwapLabels,
  gridfinityTriangles,
} from "@/lib/gridfinityGeometry";
import { gridfinityLabelTextLeftOut, gridfinityShelfSwapLabel } from "@/lib/gridfinityLabelText";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - likewise.
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { gridfinityLabelsToFollow, gridfinityLabelsTooLow, gridfinitySceneWithLabelsFollowed, gridfinitySwapLabelShapes } from "@/lib/gridfinitySwapLabelShapes";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { checkLayersOfSolid } from "@/lib/layerCheck";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Labels in a bin's outside wall (Discussion #2509): a pocket in the wall's outer face, open at the top, for a label
 * printed apart, slid in from above with its ends under a lip at each side. The numbers are worked out by hand for a bin
 * of 1 x 1 x 3 units with the 0.95 mm wall and the lip: 41.5 mm square, its walls straight for 41.5 - 2 x 3.75 = 34 mm,
 * the wall's top at 21 mm. The label is 30 x 17 mm, its top 2 mm over the wall's top, so it stands on the pocket's floor at
 * 21 + 2 - 17 = 6 mm; the pocket runs 30 + 2 x 0.4 = 30.8 mm along the wall, 1.8 mm deep, with a pad inside the wall
 * that makes it 2.6 mm thick behind the pocket, and the stacking lip is cut away over the pocket.
 */

type V = [number, number, number];
type Runtime = Awaited<ReturnType<typeof manifoldModule>>;
let runtime: Runtime;

beforeAll(async () => {
  await loadTextFonts();
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const bin = (fields: Record<string, unknown> = {}) => ({ width: 41.5, depth: 41.5, height: 21 + GRIDFINITY_LIP_HEIGHT, gridfinityType: "bin" as const, gridfinityLip: true, ...fields });
const front = (fields: Record<string, unknown> = {}) => bin({ gridfinityLabelOutsideFront: "wall", ...fields });
const stateOf = (fields: Record<string, unknown>, wall: "back" | "front" | "left" | "right") => gridfinityLabelOutsideStates(fields)[wall];

function solidOf(triangles: V[][]) {
  const vertProperties = new Float32Array(triangles.flat(2));
  const triVerts = new Uint32Array(triangles.flatMap((_, i) => [3 * i, 3 * i + 1, 3 * i + 2]));
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts, tolerance: 1e-4 });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function boundsOf(triangles: V[][]) {
  const min: V = [Infinity, Infinity, Infinity];
  const max: V = [-Infinity, -Infinity, -Infinity];
  triangles.flat().forEach((p) => p.forEach((value, axis) => {
    min[axis] = Math.min(min[axis], value);
    max[axis] = Math.max(max[axis], value);
  }));
  return { min, max };
}

/** How much of a box [x0, x1] x [y0, y1] x [z0, z1] the body fills, in mm³. */
function filled(triangles: V[][], [x0, x1]: [number, number], [y0, y1]: [number, number], [z0, z1]: [number, number]) {
  const solid = solidOf(triangles);
  const box = runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
  const common = solid.intersect(box);
  const volume = common.volume();
  [solid, box, common].forEach((value) => value.delete());
  return volume;
}

/**
 * The area of the faces within `region` that lean towards the plate more than `angle` degrees from the vertical, the
 * triangles wound outwards as gridfinityLabelledTriangles leaves them.
 */
function overhangIn(triangles: V[][], angle: number, region: (p: V) => boolean) {
  const limit = Math.sin((angle * Math.PI) / 180) + 1e-6;
  return triangles.reduce((sum, [a, b, c]) => {
    if (![a, b, c].every(region)) return sum;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const length = Math.hypot(n[0], n[1], n[2]);
    return length > 0 && -n[1] / length > limit ? sum + length / 2 : sum;
  }, 0);
}

describe("labels in a bin's outside wall", () => {
  it("cuts a pocket for a 30 x 17 mm label centred in the wall, its top 2 mm over the wall's", () => {
    const pieces = gridfinityLabelOutsidePieces(front())!;
    expect(pieces.pockets).toHaveLength(1);
    const [pocket] = pieces.pockets;
    expect(pocket.wall).toBe("front");
    expect(pocket.label).toEqual({ length: 30, width: 17 });
    expect(pocket.from).toBeCloseTo(-15.4, 9);
    expect(pocket.to).toBeCloseTo(15.4, 9);
    expect(pocket.bottom).toBeCloseTo(6, 9);
    expect(pocket.bottom + pocket.label.width).toBeCloseTo(21 + 2, 9);
    // Every wall takes one, each in its own frame.
    const all = gridfinityLabelOutsidePieces(bin({ gridfinityLabelOutsideBack: "wall", gridfinityLabelOutsideFront: "wall", gridfinityLabelOutsideLeft: "wall", gridfinityLabelOutsideRight: "wall" }))!;
    expect(all.pockets.map(({ wall }) => wall).sort()).toEqual(["back", "front", "left", "right"]);
  });

  it("keeps the label's length on a longer wall, and shortens it only where the wall's straight run is too short", () => {
    // 2 x 1 units: the front runs 83.5 mm, the label stays 30 mm and centred, as on every bin with room for it.
    const wide = gridfinityLabelOutsidePieces(front({ width: 83.5 }))!.pockets[0];
    expect(wide.label.length).toBe(30);
    expect((wide.from + wide.to) / 2).toBeCloseTo(0, 9);
    // On the half grid a wall of one cell, 20.5 mm, is straight for 13 mm: a label would be under 10 mm, so none.
    expect(gridfinityLabelOutsidePieces(front({ width: 20.5, depth: 20.5, gridfinityHalfGrid: true }))).toBeNull();
    expect(stateOf(front({ width: 20.5, depth: 20.5, gridfinityHalfGrid: true }), "front")).toBe("noRoom");
    // Two cells, 41.5 mm, take the full label.
    expect(gridfinityLabelOutsidePieces(front({ width: 41.5, depth: 41.5, gridfinityHalfGrid: true }))!.pockets[0].label.length).toBe(30);
  });

  it("leaves a wall without its pocket under 3 units, on a side switched open or with an overhang, and beside a label shelf", () => {
    // 2 units, as for label shelves: the label would stand on 14 + 2 - 17 = -1 mm, under the feet. Such a wall shows no
    // choice for it.
    expect(gridfinityLabelOutsidePieces(front({ height: 14 + GRIDFINITY_LIP_HEIGHT }))).toBeNull();
    expect(stateOf(front({ height: 14 + GRIDFINITY_LIP_HEIGHT }), "front")).toBe("unfit");
    // Switched open or with an overhang, the side has no wall of the bin's own outline to put it in, and its row says so;
    // the other sides keep theirs.
    expect(stateOf(front({ gridfinityOpenFront: true }), "front")).toBe("blocked");
    expect(gridfinityLabelOutsidePieces(front({ gridfinityOpenFront: true }))).toBeNull();
    expect(stateOf(front({ gridfinityOverhangFront: 10 }), "front")).toBe("blocked");
    expect(gridfinityLabelOutsidePieces(front({ gridfinityOverhangFront: 10 }))).toBeNull();
    expect(gridfinityLabelOutsidePieces(front({ gridfinityOverhangBack: 10 }))!.pockets).toHaveLength(1);
    // A label shelf on the same wall: the pad would fill its slot, so the wall takes one or the other.
    expect(gridfinityLabelOutsidePieces(front({ gridfinityLabelFront: true }))).toBeNull();
    expect(stateOf(front({ gridfinityLabelFront: true }), "front")).toBe("shelf");
    // A shelf on another wall does not stop it.
    expect(gridfinityLabelOutsidePieces(front({ gridfinityLabelBack: true }))!.pockets).toHaveLength(1);
    expect(stateOf(front(), "front")).toBe("built");
    expect(stateOf(front(), "back")).toBe("off");
  });

  it("leaves a wall without its pocket where a compartment's label shelf stands against it, not where a shelf is only set", () => {
    // Two compartments across a 2 x 1 bin, each with a swappable label on its front shelf against the front wall: the pad
    // would fill their slots.
    const divided = { width: 83.5, gridfinityCompartmentsX: 2, gridfinityLabelSwap: true };
    const labelled = front({ ...divided, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "front" }, { column: 1, row: 0, side: "front" }] });
    expect(stateOf(labelled, "front")).toBe("shelf");
    expect(gridfinitySwapLabels(labelled).map(({ shelf }) => shelf)).toEqual([{ column: 0, row: 0 }, { column: 1, row: 0 }]);
    // A compartment's shelf against the back leaves the front free.
    expect(stateOf(front({ ...divided, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] }), "front")).toBe("built");
    // The front shelf's switch kept from before the dividers builds no shelf, and stops nothing.
    expect(stateOf(front({ ...divided, gridfinityLabelFront: true }), "front")).toBe("built");
    // Two compartments one behind the other: the front one's back shelf stands against the divider, not the back wall.
    const rows = { depth: 83.5, gridfinityCompartmentsZ: 2, gridfinityLabelSwap: true, gridfinityLabelOutsideBack: "wall" };
    expect(stateOf(bin({ ...rows, gridfinityCompartmentLabels: [{ column: 0, row: 1, side: "back" }] }), "back")).toBe("built");
    expect(stateOf(bin({ ...rows, gridfinityCompartmentLabels: [{ column: 0, row: 0, side: "back" }] }), "back")).toBe("shelf");
  });

  it("builds a pocket where label shelves have no room inside, with its choice", () => {
    // A floor raised to 16 mm or a 6 mm wall leaves no room for a shelf; the wall's outside still takes its label.
    const raised = front({ gridfinityFloorHeight: 16 });
    const thick = bin({ width: 20.5, depth: 41.5, gridfinityHalfGrid: true, gridfinityWallThickness: 6, gridfinityLabelOutsideLeft: "wall" });
    expect([gridfinityLabelFits(raised), gridfinityLabelFits(thick)]).toEqual([false, false]);
    expect(stateOf(raised, "front")).toBe("built");
    expect(stateOf(thick, "left")).toBe("built");
  });

  it("keeps the bin's box and its outside, and adds no hole through it", () => {
    const plain = gridfinityLabelledTriangles(runtime, bin());
    const pocketed = gridfinityLabelledTriangles(runtime, front());
    const [a, b] = [boundsOf(plain), boundsOf(pocketed)];
    a.min.forEach((value, axis) => expect(b.min[axis]).toBeCloseTo(value, 3));
    a.max.forEach((value, axis) => expect(b.max[axis]).toBeCloseTo(value, 3));
    const [s0, s1] = [solidOf(plain), solidOf(pocketed)];
    expect(s1.status()).toBe("NoError");
    expect(s1.genus()).toBe(s0.genus());
    [s0, s1].forEach((value) => value.delete());
  });

  it("opens the pocket at the top and leaves the label's way in from above clear of the lip", () => {
    const triangles = gridfinityLabelledTriangles(runtime, front());
    const face = 20.75;
    const t = GRIDFINITY_SWAP_LABEL_THICKNESS;
    // Where the label goes, 0.8 to 1.8 mm in from the outer face against the pocket's back, from its floor up past the
    // lip's top: its full length deep in the pocket, and clear of the 45 degree roofs under the lips at its outer face.
    expect(filled(triangles, [-14.95, 14.95], [6.05, 21 + GRIDFINITY_LIP_HEIGHT + 2], [face - 1.75, face - 1.65])).toBeLessThan(1e-6);
    expect(filled(triangles, [-14.3, 14.3], [6.05, 21 + GRIDFINITY_LIP_HEIGHT + 2], [face - 1.8 + 0.05, face - 1.8 + t - 0.05])).toBeLessThan(1e-6);
    // The lip is gone over the pocket, down to the bin's top, and stands on either side of it.
    expect(filled(triangles, [-15.3, 15.3], [21.05, 21 + GRIDFINITY_LIP_HEIGHT], [face - 2.5, face])).toBeLessThan(1e-6);
    expect(filled(triangles, [16, 17], [21.05, 23], [face - 1.5, face])).toBeGreaterThan(0.5);
    // The window between the lips, 28.8 mm wide, shows the label from outside; the lips stand 0.6 mm thick over its ends.
    expect(filled(triangles, [-14.3, 14.3], [6.05, 20.95], [face - 0.6, face])).toBeLessThan(1e-6);
    expect(filled(triangles, [14.5, 15.3], [6.5, 20.5], [face - 0.55, face - 0.05])).toBeGreaterThan(0.5);
  });

  it("thickens the wall inside behind the pocket to 2.6 mm, standing on the floor of a 3-unit bin", () => {
    const triangles = gridfinityLabelledTriangles(runtime, front());
    const face = 20.75;
    // 0.8 mm of wall behind the pocket's 1.8 mm, the pad's inner face 2.6 mm in.
    expect(filled(triangles, [-15, 15], [8, 20], [face - 2.55, face - 1.85])).toBeCloseTo(30 * 12 * 0.7, 0);
    expect(filled(triangles, [-15, 15], [8, 20], [face - 3, face - 2.65])).toBeLessThan(1e-6);
    // Past each end of the pocket, 15.4 mm from the middle, the pad runs on 1.2 mm, so the wall there is three lines wide.
    expect(filled(triangles, [15.45, 16.55], [8, 20], [face - 2.55, face - 1.85])).toBeCloseTo(1.1 * 12 * 0.7, 1);
    expect(filled(triangles, [16.65, 17], [8, 20], [face - 2.55, face - 1.85])).toBeLessThan(1e-6);
    // A 6-unit bin keeps the 3-unit label at its top, the pad's underside sloping back to the wall at 40 degrees.
    const tall = gridfinityLabelledTriangles(runtime, front({ height: 42 + GRIDFINITY_LIP_HEIGHT }));
    expect(gridfinityLabelOutsidePieces(front({ height: 42 + GRIDFINITY_LIP_HEIGHT }))!.pockets[0].bottom).toBeCloseTo(27, 9);
    // Above the floor's 2.8 mm rounding (Discussion #2766), which ends 8.75 mm up.
    expect(filled(tall, [-15, 15], [8.75, 22], [face - 2.55, face - 1])).toBeLessThan(1e-6);
    // Without the lip a floor raised to the wall's top fills the wall behind the pocket: no pad, and the pocket is drawn.
    const full = front({ gridfinityLip: false, height: 21, gridfinityFloorHeight: 21 });
    expect(gridfinityLabelOutsidePieces(full)!.pockets[0].pad).toBeNull();
    // Nor a pad that would add next to nothing, under a floor just below the top.
    expect(gridfinityLabelOutsidePieces(front({ gridfinityLip: false, height: 21, gridfinityWallThickness: 2.5, gridfinityFloorHeight: 20.9 }))!.pockets[0].pad).toBeNull();
    expect(gridfinityLabelOutsidePieces(front({ gridfinityLip: false, height: 21, gridfinityWallThickness: 2.5, gridfinityFloorHeight: 20 }))!.pockets[0].pad).not.toBeNull();
    expect(filled(gridfinityLabelledTriangles(runtime, full), [-14.3, 14.3], [6.05, 20.95], [face - 1.75, face - 1.65])).toBeLessThan(1e-6);
  });

  it("needs no supports: nothing at a pocket leans more than 40 degrees, and no layer starts in the air", () => {
    for (const fields of [{}, { height: 42 + GRIDFINITY_LIP_HEIGHT }, { gridfinityLip: false, height: 21 }, { gridfinityWallThickness: 2 }, { width: 83.5, gridfinityLabelOutsideLeft: "wall" }]) {
      const shape = front(fields);
      const triangles = gridfinityLabelledTriangles(runtime, shape);
      const { min, max } = boundsOf(triangles);
      // Over the feet, past the pad's run along each wall with a pocket (1.2 mm past the pocket's ends, and the nudge) and
      // 3.5 mm in from its outer face. Where the display mesh's nudge (LABEL_MESH_NUDGE) moves the pad's top a little
      // under the lip's own 45 degree support, a sliver of it under 0.01 mm² is left.
      const near = gridfinityLabelOutsidePieces(shape)!.pockets.map(({ wall, from, to }) => ([x, y, z]: V) => {
        const [a, d] = { front: [x, max[2] - z], back: [x, z - min[2]], left: [z, x - min[0]], right: [z, max[0] - x] }[wall];
        return y > GRIDFINITY_FOOT_HEIGHT + 0.01 && a > from - 1.3 && a < to + 1.3 && d < 3.5;
      });
      expect(overhangIn(triangles, 40, (p) => near.some((test) => test(p)))).toBeLessThan(0.01);
      const solid = solidOf(triangles);
      const result = checkLayersOfSolid(runtime, solid as never, {});
      solid.delete();
      expect(result.findings.filter((finding) => finding.kind === "unsupported" || finding.kind === "floatsAbove")).toEqual([]);
    }
  });

  it("stays above the bin's feet", () => {
    const triangles = gridfinityLabelledTriangles(runtime, front());
    // Under the wall's foot the outside is the bin's own, with or without the pocket.
    const plain = gridfinityTriangles(bin());
    expect(filled(triangles, [-20, 20], [0, GRIDFINITY_FOOT_HEIGHT], [0, 21])).toBeCloseTo(filled(plain, [-20, 20], [0, GRIDFINITY_FOOT_HEIGHT], [0, 21]), 3);
  });

  it("gives the pocket a label of its own, after the shelves', with its wall's text, also without swappable labels", () => {
    const labels = gridfinitySwapLabels(front({ gridfinityLabelFrontText: "M3", gridfinityLabelBack: true, gridfinityLabelBackText: "M4", gridfinityLabelSwap: true, height: 42 + GRIDFINITY_LIP_HEIGHT }));
    expect(labels.map(({ shelf, text }) => ({ shelf, text }))).toEqual([{ shelf: "back", text: "M4" }, { shelf: { outside: "front" }, text: "M3" }]);
    const [only] = gridfinitySwapLabels(front({ gridfinityLabelFrontText: "Bolts" }));
    expect(only).toMatchObject({ shelf: { outside: "front" }, text: "Bolts", length: 30, width: 17 });
    // Its letters keep clear of the lips over its ends and 0.4 mm of its edges.
    expect(only.room.length).toBeCloseTo(30 - 2 * (0.6 + 0.4), 9);
    expect(only.room.height).toBeCloseTo(17 - 0.8, 9);
    // The label in the wall is not the shelf's on that wall.
    expect(gridfinityShelfSwapLabel(front({ gridfinityLabelFrontText: "Bolts" }), "front")).toBeUndefined();
    expect(gridfinityShelfSwapLabel(front({ gridfinityLabelFrontText: "Bolts" }), { outside: "front" })?.text).toBe("Bolts");
    expect(gridfinityLabelTextLeftOut(front({ gridfinityLabelFrontText: "Bolts" }), { outside: "front" })).toBe(false);
    // 24 capitals across a 30 mm label would be under 3 mm high: the label is made without them.
    expect(gridfinityLabelTextLeftOut(front({ gridfinityLabelFrontText: "M".repeat(24) }), { outside: "front" })).toBe(true);
    // Each wall's label is its own: the back's is not the front's.
    const both = front({ gridfinityLabelOutsideBack: "wall", gridfinityLabelFrontText: "M3", gridfinityLabelBackText: "Washers" });
    expect(gridfinityShelfSwapLabel(both, { outside: "back" })?.text).toBe("Washers");
    expect(gridfinityShelfSwapLabel(both, { outside: "front" })?.text).toBe("M3");
    expect(gridfinityShelfSwapLabel(both, { column: 0, row: 0 })).toBeUndefined();
  });
});

describe("labels in a bin's outside wall: laid out and following the bin", () => {
  const binShape = (fields: Record<string, unknown> = {}) => canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 41.5, rotation: 0, color: "#4f7fa8", ...front(fields) } as WorkplaneShape);
  /** Stand-ins for the plates built from each slot's section, as in gridfinityLabelSwap.test.ts. */
  const builtPlates = (shape: WorkplaneShape) => gridfinitySwapLabels(shape).map(({ length, width }) => canonicalizeShape({ id: "built", name: "built", kind: "box", x: 0, z: 0, elevation: 0, size: length, width: length, depth: GRIDFINITY_SWAP_LABEL_THICKNESS, height: width, rotation: 0, color: "#000000" }));
  const ids = () => {
    let n = 0;
    return () => `l${(n += 1)}`;
  };
  const laidOut = (shape: WorkplaneShape) => gridfinitySwapLabelShapes(shape, { minX: -20.75, maxZ: 20.75, minY: 0 }, builtPlates(shape), "Swappable label", ids());

  it("lays out a label for each pocket, marked as the bin's and its wall's outside, with the wall's text on it", () => {
    const [plain, lettered] = laidOut(binShape({ gridfinityLabelOutsideBack: "wall", gridfinityLabelFrontText: "M3" }));
    expect(plain).toMatchObject({ gridfinityLabelOf: "g", gridfinityLabelShelf: "outside back", width: expect.closeTo(30, 9), height: expect.closeTo(17, 9) });
    expect(lettered).toMatchObject({ groupOperation: "bundle", gridfinityLabelOf: "g", gridfinityLabelShelf: "outside front" });
    expect(lettered.groupedShapes![1]).toMatchObject({ kind: "text", text: "M3" });
  });

  it("makes a wall's label again when its text changes, and tells a bin made lower than 3 units", () => {
    const was = binShape({ gridfinityLabelFrontText: "M3" });
    const [label] = laidOut(was);
    const now = binShape({ gridfinityLabelFrontText: "M4" });
    expect(gridfinityLabelsToFollow(new Map([[was.id, was], [label.id, label]]), [now, label])).toEqual([{ was, bin: now }]);
    const [, followed] = gridfinitySceneWithLabelsFollowed([now, label], was, now, builtPlates(now), "Swappable label", ids()).shapes;
    expect(followed).toMatchObject({ id: label.id, gridfinityLabelShelf: "outside front" });
    expect(followed.groupedShapes![1]).toMatchObject({ kind: "text", text: "M4" });
    expect(gridfinityLabelsTooLow(was, binShape({ height: 14 + GRIDFINITY_LIP_HEIGHT }))).toBe(true);
  });
});

describe("labels in a bin's outside wall: the setting", () => {
  it("is offered to an AI client for each wall of a Gridfinity bin, with none to take it off", () => {
    for (const wall of ["Back", "Front", "Left", "Right"]) {
      expect(lookupSettingSchema[`gridfinityLabelOutside${wall}`].enum).toEqual(["none", "wall", "wedge"]);
      expect(lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["gridfinity"]).kinds.gridfinity).toContain(`gridfinityLabelOutside${wall}`);
    }
  });

  it("carries the wall labels to every place that builds or keeps the bin", async () => {
    const shape = canonicalizeShape({ id: "g", name: "bin", kind: "gridfinity", x: 0, z: 0, elevation: 0, rotation: 0, color: "#4f7fa8", ...front() } as unknown as WorkplaneShape);
    const off = { ...shape, gridfinityLabelOutsideFront: undefined };
    // The pocket's floor, 6 mm up (0.0017 mm under it as drawn), is in the mesh and the view only with the label;
    // the bin's floor rounding (Discussion #2766) has a point 0.0038 mm over it.
    const floorAt = (ys: number[]) => ys.some((y) => Math.abs(y - 6) < 0.003);
    const viewYs = (s: WorkplaneShape) => {
      const ys: number[] = [];
      createShapeObject(s, false, undefined, false).traverse((child) => {
        if (child instanceof THREE.Mesh) {
          const position = child.geometry.getAttribute("position");
          for (let i = 0; i < position.count; i += 1) ys.push(position.getY(i));
        }
      });
      return ys;
    };
    expect(floorAt(meshForShape(shape).vertices.map(([, y]) => y))).toBe(true);
    expect(floorAt(meshForShape(off).vertices.map(([, y]) => y))).toBe(false);
    expect(floorAt(viewYs(shape))).toBe(true);
    expect(floorAt(viewYs(off))).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(off));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(off));
    expect(workplaneShapesEqual(shape, off)).toBe(false);
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ gridfinityLabelOutsideFront: "wall" });
    expect(sceneShape(shape)).toMatchObject({ gridfinityLabelOutsideFront: "wall" });
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityLabelOutsideFront: "wall" } });
    expect(normalizeShapeCustomizations({ gridfinity: { gridfinityLabelOutsideFront: "wall" } }, {})).toMatchObject({ gridfinity: { gridfinityLabelOutsideFront: "wall" } });
    expect(shapeDefaultsFromShape(shape)).toMatchObject({ gridfinityLabelOutsideFront: "wall" });
    const asset = toolbarShapeAssets.find((entry) => entry.kind === "gridfinity")!;
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }, { gridfinityLabelOutsideFront: "wall" })).toMatchObject({ gridfinityLabelOutsideFront: "wall" });
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "wall", projectName: "Wall", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ gridfinityLabelOutsideFront: "wall" });
    await expect(importLylProject(await save([{ ...shape, gridfinityLabelOutsideFront: "none" } as unknown as WorkplaneShape]))).rejects.toThrow("gridfinityLabelOutsideFront is invalid");
  });
});
