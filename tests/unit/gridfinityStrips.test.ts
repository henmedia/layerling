import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { createShapeObject, shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { meshForShape } from "@/lib/editorMeshCore";
import { cadModifierGridfinityForShape } from "@/lib/cadProfileExtrusion";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  gridfinityFootprintPatch,
  gridfinityLabelledTriangles,
  gridfinityPaddingPatch,
  gridfinityPaddingStripShapes,
  gridfinityPaddingStrips,
  gridfinityPlan,
  gridfinityPlatePieceClips,
  gridfinityPlatePieceKeys,
  gridfinityPlatePieces,
  gridfinityPlateSplit,
  gridfinityPlateToWorld,
  gridfinityShapePatch,
  gridfinityStripSides,
  gridfinityTriangles,
  MIN_GRIDFINITY_STRIP,
} from "@/lib/gridfinityGeometry";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { piecesOntoOwnPlates, plateOfShape, plateOverhangs } from "@/lib/buildPlates";
import { shapeBedFootprint } from "@/lib/printBed";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS, MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS, MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS, mcpGridfinityPatch, mcpGridfinitySplitCheck } from "@/lib/mcpShapeSettings";
import { sceneShape } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Triangle = [number, number, number][];
/** The front strip of a plate 6 units wide: 252 mm long, 20 mm deep, a join under each cell at its back and one at each end. */
const CELLS = [-105, -63, -21, 21, 63, 105];
const strip = (fields: Record<string, unknown> = {}) => ({ width: 252, depth: 20, height: 5, gridfinityType: "baseplate" as const, gridfinityStrip: { back: CELLS, left: [0], right: [0] }, ...fields });
const shapeOf = (fields: Record<string, unknown> = {}) => ({ id: "s", name: "strip", kind: "gridfinity", x: 0, z: 0, elevation: 0, size: 252, rotation: 0, color: "#4f7fa8", ...strip(fields) }) as WorkplaneShape;

let runtime: ManifoldToplevel;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function solidOf(triangles: Triangle[]) {
  const positions = triangles.flat().flat();
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: new Uint32Array(positions.length / 3).map((_, k) => k) });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

describe("gridfinity padding strips (Discussion #2236)", () => {
  it("has no cells, keeps its size in mm, and has its pockets and clip notches where it lists them", () => {
    const plan = gridfinityPlan(strip({ gridfinitySwallowtail: true }));
    expect(plan.cells).toHaveLength(0);
    expect(plan.size).toEqual({ width: 252, depth: 20, height: 7.4 });
    expect(plan.padding).toEqual({ back: 0, front: 0, left: 0, right: 0 });
    expect(plan.pockets).toEqual([...CELLS.map((x) => ({ side: "back", x, z: -10 })), { side: "left", x: -126, z: 0 }, { side: "right", x: 126, z: 0 }]);
    expect(plan.clips).toEqual([]);
    expect(gridfinityPlan(strip({ gridfinityClipNotches: true })).clips).toHaveLength(8);
    // Corner pockets only is the plates': a strip has the pockets its neighbours left it.
    expect(gridfinityPlan(strip({ gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true })).pockets).toHaveLength(8);
    // Magnets stand it on their floor, with no holes, and half cells and the puzzle are not on a strip.
    expect(gridfinityPlan(strip({ gridfinityMagnets: true, gridfinityHalfCells: true, gridfinityPuzzle: true, gridfinityPuzzleSides: ["back"] }))).toMatchObject({ size: { height: 8.6 }, magnetHoles: [], halfCells: [], puzzle: { back: false, front: false, left: false, right: false } });
    // Padding and half cells given to a strip, as the MCP can, change nothing.
    expect(gridfinityPlan(strip({ gridfinityPaddingBack: 21, gridfinityPaddingLeft: 10, gridfinityHalfCells: true }))).toMatchObject({ size: { width: 252, depth: 20 }, padding: { back: 0, front: 0, left: 0, right: 0 }, halfCells: [], centre: { x: 0, z: 0 } });
  });

  it("keeps its box when its size is snapped, its padding set or Swallowtail switched, and drops the strip as another type", () => {
    expect(gridfinityFootprintPatch(strip({ width: 252.004 }))).toEqual({ width: 252, depth: 20, height: 5 });
    expect(gridfinityPaddingPatch(strip(), { back: 10 })).toEqual({ width: 252, depth: 20, height: 5 });
    expect(gridfinityShapePatch(strip(), { swallowtail: true })).toMatchObject({ gridfinitySwallowtail: true, width: 252, depth: 20, height: 7.4 });
    expect(gridfinityShapePatch(strip(), { type: "bin" })).toMatchObject({ gridfinityType: "bin", gridfinityStrip: undefined });
    // A strip given another type some other way, as the MCP can, loses its joins too.
    expect(canonicalizeShape(shapeOf({ gridfinityType: "bin" })).gridfinityStrip).toBeUndefined();
    // A side strip longer than a small bed is not split again into plates of cells.
    expect(gridfinityPlateSplit(shapeOf({ width: 20, depth: 376, gridfinityStrip: { right: [0] } }), { width: 120, depth: 120 })).toBeNull();
  });

  it("is a closed slab, square where it meets the next part and rounded at the drawer's corners", () => {
    // A strip joined only at its back: 252 x 20 x 5 less the front corners' rounding of 4 mm.
    const corner = 16 - 4 * Math.PI;
    const plain = solidOf(gridfinityTriangles(strip({ gridfinityStrip: { back: CELLS } })) as Triangle[]);
    expect(plain.status()).toBe("NoError");
    // The rounding is drawn in steps, so to within 5 mm³; square corners would add 34.
    expect(plain.volume()).toBeCloseTo(5 * (252 * 20 - 2 * corner), -1);
    // Joined at both ends too, as a front strip between the side strips is, every corner is square.
    expect(solidOf(gridfinityTriangles(strip()) as Triangle[]).volume()).toBeCloseTo(5 * 252 * 20, 3);
    for (const fields of [{ gridfinitySwallowtail: true }, { gridfinityClipNotches: true }, { gridfinityMagnets: true, gridfinitySwallowtail: true }, { gridfinityCornerRadius: 0, gridfinityClipNotches: true }]) {
      const shape = strip(fields);
      const solid = solidOf(gridfinityLabelledTriangles(runtime, shape) as Triangle[]);
      expect(solid.status(), JSON.stringify(fields)).toBe("NoError");
      expect(solid.decompose(), JSON.stringify(fields)).toHaveLength(1);
      expect(solid.volume(), JSON.stringify(fields)).toBeLessThan(solidOf(gridfinityTriangles(shape) as Triangle[]).volume() - 1);
    }
  });

  it("is drawn and exported at its own depth, not as a row of cells", () => {
    // A strip 20 mm deep; without its joins it would be read as a plate of whole cells, 42 mm deep.
    const shape = canonicalizeShape(shapeOf({ gridfinitySwallowtail: true }));
    const zs = meshForShape(shape).vertices.map(([, , z]) => z);
    expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(20, 3);
    const size = new THREE.Box3().setFromObject(createShapeObject(shape, false, undefined, false)).getSize(new THREE.Vector3());
    expect(size.z).toBeCloseTo(20, 3);
  });

  it("is kept with the shape: normalised, compared, signed, sent to the kernel, read and set by the MCP and saved, but not made a default", async () => {
    const shape = canonicalizeShape(shapeOf({ gridfinityStrip: { back: [21, -21.0004, 21, "x"], up: [1] } }));
    expect(shape).toMatchObject({ width: 252, depth: 20, gridfinityStrip: { back: [-21, 21] } });
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityStrip: { back: [-21, 21] } })).toBe(true);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityStrip: { back: [-21] } })).toBe(false);
    expect(workplaneShapesEqual(shape, { ...shape, gridfinityStrip: undefined })).toBe(false);
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature({ ...shape, gridfinityStrip: { back: [-21] } }));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey({ ...shape, gridfinityStrip: { back: [-21] } }));
    expect(cadModifierGridfinityForShape(shape)).toMatchObject({ width: 252, depth: 20, gridfinityStrip: { back: [-21, 21] } });
    expect(sceneShape(shape)).toMatchObject({ gridfinityStrip: { back: [-21, 21] } });
    expect(shapeDefaultsFromShape(shape)).not.toHaveProperty("gridfinityStrip");
    // The MCP reads the joins as text and takes them back so, or as an object.
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: { gridfinityStrip: "{\"back\":[-21,21]}" } });
    expect(mcpGridfinityPatch({ gridfinityStrip: "{\"back\":[-21,21]}" })).toEqual({ gridfinityStrip: { back: [-21, 21] } });
    expect(mcpGridfinityPatch({ gridfinityStrip: { left: [0] } })).toEqual({ gridfinityStrip: { left: [0] } });
    expect(() => mcpGridfinityPatch({ gridfinityStrip: [1] })).toThrow("gridfinityStrip must");
    // Nothing is dropped without a word, as with the puzzle's sides.
    for (const value of [{ back: "x" }, { top: [1] }, { back: [1, "a"] }, "not json"]) expect(() => mcpGridfinityPatch({ gridfinityStrip: value }), JSON.stringify(value)).toThrow("gridfinityStrip must");
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "strip", projectName: "Strip", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject({ width: 252, depth: 20, gridfinityStrip: { back: [-21, 21] } });
    // Saving keeps the joins as the geometry reads them.
    expect((await importLylProject(await save([{ ...shape, gridfinityStrip: { back: [21, "x"], up: [1] } } as unknown as WorkplaneShape]))).shapes[0].gridfinityStrip).toEqual({ back: [21] });
  });

  const CORE_ONE = { width: 250, depth: 220 };
  /** A large plate of 10 x 8 units with 20 mm of padding on every side, as a drawer of 460 x 376 mm gives it. */
  const plate = (fields: Record<string, unknown> = {}) => canonicalizeShape({ id: "p", name: "plate", kind: "gridfinity", x: 30, z: -10, elevation: 0, size: 460, rotation: 0, color: "#4f7fa8", width: 460, depth: 376, height: 5, gridfinityType: "baseplate", gridfinityLargePlate: true, gridfinityPaddingBack: 20, gridfinityPaddingFront: 20, gridfinityPaddingLeft: 20, gridfinityPaddingRight: 20, ...fields } as WorkplaneShape);
  const ids = () => { let n = 0; return () => `part${(n += 1)}`; };
  /** The plate split with its padding as strips: its plates, then its strips, each as a shape, and what each was made from. */
  const splitOf = (shape: WorkplaneShape, bed: { width: number; depth: number; round?: boolean } = CORE_ONE, staggered = false) => {
    const split = gridfinityPlateSplit(shape, bed, staggered, true)!;
    const strips = gridfinityPaddingStrips(shape, split, bed, staggered);
    const id = ids();
    const parts = [...gridfinityPlatePieces(shape, split, "Gridfinity", id, () => []), ...gridfinityPaddingStripShapes(shape, strips, "Padding", id, () => [])];
    return { split, strips, parts, made: [...split, ...strips] };
  };
  /** Where each part's pockets or clip notches lie in the world, to the 0.005 mm a cell's middle can lie on. */
  const world = (parts: WorkplaneShape[], which: "pockets" | "clips") => parts.flatMap((part) => gridfinityPlan(part)[which].map((at) => {
    const p = gridfinityPlateToWorld(at, part);
    return `${Math.round(p.x * 200)},${Math.round(p.z * 200)}`;
  }));
  /** Whether every pocket or clip notch of the parts faces exactly one other across a seam. */
  const paired = (parts: WorkplaneShape[], which: "pockets" | "clips") => {
    const counts = new Map<string, number>();
    world(parts, which).forEach((place) => counts.set(place, (counts.get(place) ?? 0) + 1));
    return [...counts.values()].every((n) => n === 2);
  };

  it("cuts the grid into plates without padding and the padding into strips that join them and each other", () => {
    const shape = plate();
    const { split, strips, parts, made } = splitOf(shape);
    // The grid of 10 x 8 cells on a bed of 250 x 220 mm: 2 x 2 plates of 5 x 4 cells, 210 x 168 mm, all alike.
    expect(split.map((piece) => piece.count)).toEqual(Array(4).fill({ x: 5, z: 4 }));
    expect(split.every((piece) => Object.values(piece.padding).every((v) => v === 0))).toBe(true);
    expect(parts.slice(0, 4).map((part) => [part.width, part.depth])).toEqual(Array(4).fill([210, 168]));
    // Left and right strips the whole 376 mm deep, cut a cell off the plates' seam; back and front 420 mm between them,
    // cut in halves, the only cut on the grid's lines whose pieces fit.
    expect(strips.map((strip) => [strip.side, strip.width, strip.depth])).toEqual([
      ["back", 210, 20], ["back", 210, 20], ["front", 210, 20], ["front", 210, 20],
      ["left", 20, 146], ["left", 20, 230], ["right", 20, 146], ["right", 20, 230],
    ]);
    // A side strip meets the back and front strips once each across their ends, its plates under every cell.
    expect(strips[4].joins).toEqual({ right: [-63, -32, 10, 52], front: [0] });
    // Every pocket faces one across a seam, none is left alone; the keys are one a pair.
    const pockets = world(parts, "pockets");
    expect(paired(parts, "pockets")).toBe(true);
    const box = { minX: -200, maxZ: 200, minY: 0 };
    const key = { ...shape, id: "key", width: 20, depth: 10 } as WorkplaneShape;
    expect(gridfinityPlatePieceKeys(parts, made, box, key, 10, "key", ids())).toHaveLength(pockets.length / 2);
    // The parts cover the drawer once: their areas add up to the plate's.
    expect(parts.reduce((sum, part) => sum + part.width * (part.depth ?? part.width), 0)).toBeCloseTo(460 * 376, 6);
    // Each fits the bed as it lies or turned.
    expect(parts.every((part) => (part.width <= 250 && part.depth! <= 220) || (part.depth! <= 250 && part.width <= 220))).toBe(true);
  });

  it("lays out a key or clip for every pair across a seam with padding on one side only, each owned by the part left of or in front of it", () => {
    // 8 x 4 units with 21 mm on the left alone, clip notches and Swallowtail: one strip, whose pairs all lie on its right.
    const shape = plate({ width: 357, depth: 168, gridfinityPaddingBack: 0, gridfinityPaddingFront: 0, gridfinityPaddingLeft: 21, gridfinityPaddingRight: 0, gridfinityClipNotches: true, gridfinitySwallowtail: true });
    const { parts, made, strips } = splitOf(shape);
    expect(strips.map((strip) => strip.side)).toEqual(["left"]);
    const inside = (places: string[]) => places.filter((place, k) => places.indexOf(place) !== places.lastIndexOf(place) && places.indexOf(place) === k);
    const notches = inside(world(parts, "clips"));
    const pockets = inside(world(parts, "pockets"));
    // The strip owns the pairs on its right: one clip and one key for each of its plates' cells beside it.
    expect(strips[0].keys).toBe(4);
    expect(gridfinityPlatePieceClips(parts, made, { minX: 0, maxZ: 0, minY: 0 }, { ...shape, id: "clip", width: 10, depth: 4 } as WorkplaneShape, 4, "clip", ids())).toHaveLength(notches.length);
    expect(gridfinityPlatePieceKeys(parts, made, { minX: 0, maxZ: 0, minY: 0 }, { ...shape, id: "key", width: 20, depth: 10 } as WorkplaneShape, 10, "key", ids())).toHaveLength(pockets.length);
  });

  it("joins with clips the same way, a clip for every pair of notches", () => {
    const shape = plate({ gridfinityClipNotches: true });
    const { parts, made } = splitOf(shape);
    const notches = world(parts, "clips");
    expect(notches.length).toBeGreaterThan(0);
    expect(paired(parts, "clips")).toBe(true);
    const clip = { ...shape, id: "clip", width: 10, depth: 4 } as WorkplaneShape;
    expect(gridfinityPlatePieceClips(parts, made, { minX: 0, maxZ: 0, minY: 0 }, clip, 4, "clip", ids())).toHaveLength(notches.length / 2);
  });

  it("gives a strip the pockets its plates have with Corner pockets only, and is the same for a turned or mirrored plate", () => {
    for (const fields of [{ gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true }, { rotation: 90 }, { mirrorX: true, rotation: 30 }]) {
      const { parts } = splitOf(plate(fields));
      expect(paired(parts, "pockets"), JSON.stringify(fields)).toBe(true);
    }
  });

  it("leaves padding narrower than a strip on the plates, and cuts no strip where none is wide enough", () => {
    expect(MIN_GRIDFINITY_STRIP).toBeCloseTo(14.2, 9);
    // 14.2 mm comes off as a strip, 14.19 stays on the plates.
    expect(gridfinityStripSides(plate({ width: 448.39, gridfinityPaddingLeft: 14.2, gridfinityPaddingRight: 14.19 }))).toMatchObject({ left: true, right: false });
    const { split, strips, parts } = splitOf(plate({ gridfinityPaddingBack: 4, gridfinityPaddingFront: 4, width: 460, depth: 344 }));
    expect(split.filter((piece) => piece.padding.back === 4)).toHaveLength(2);
    expect(strips.map((strip) => strip.side)).toEqual(["left", "left", "right", "right"]);
    // The side strips run the whole depth, the plates' thin padding beside their ends.
    expect(strips.reduce((sum, strip) => sum + strip.depth, 0)).toBeCloseTo(2 * 344, 6);
    expect(paired(parts, "pockets")).toBe(true);
    expect(gridfinityPlateSplit(plate({ gridfinityPaddingBack: 4, gridfinityPaddingFront: 4, gridfinityPaddingLeft: 4, gridfinityPaddingRight: 4, width: 428, depth: 344 }), CORE_ONE, false, true)).toBeNull();
  });

  it("is not offered with the puzzle, half cells, Corner pockets only with clip notches, or a plate that fits the bed", () => {
    expect(gridfinityPlateSplit(plate({ gridfinityPuzzle: true }), CORE_ONE, false, true)).toBeNull();
    expect(gridfinityPlateSplit(plate({ gridfinityHalfCells: true, gridfinityPaddingBack: 21, gridfinityPaddingFront: 19, depth: 376 }), CORE_ONE, false, true)).toBeNull();
    expect(gridfinityPlateSplit(plate({ gridfinityClipNotches: true, gridfinitySwallowtail: true, gridfinitySwallowtailCorners: true }), CORE_ONE, false, true)).toBeNull();
    expect(gridfinityPlateSplit(plate({ width: 186, depth: 166, gridfinityLargePlate: false }), CORE_ONE, false, true)).toBeNull();
    // One plate of grid and its strips, where only the padding made the plate too large: 6 x 6 units with 20 mm on a bed of
    // 256 mm, each side strip cut in halves, as far from its ends as it can.
    const { split, strips } = splitOf(plate({ width: 292, depth: 292, gridfinityLargePlate: false }), { width: 256, depth: 256 });
    expect(split).toHaveLength(1);
    expect(strips.map((strip) => [strip.side, strip.width, strip.depth])).toEqual([["back", 252, 20], ["front", 252, 20], ["left", 20, 146], ["left", 20, 146], ["right", 20, 146], ["right", 20, 146]]);
  });

  it("staggers the plates' seams with strips too, and cuts no strip where a plate's seam meets it", () => {
    const { split, strips, parts } = splitOf(plate(), CORE_ONE, true);
    // The right column cut 3 + 5 against the left's 4 + 4.
    expect(split.map((piece) => piece.count.z).sort()).toEqual([3, 4, 4, 5]);
    expect(paired(parts, "pockets")).toBe(true);
    // The left strip's cut lies off the seams of the column beside it.
    const seams = split.filter((piece) => piece.x < 0).map((piece) => piece.z - piece.count.z * 21);
    const cuts = strips.filter((strip) => strip.side === "left").map((strip) => strip.z - strip.depth / 2).filter((at) => at > -376 / 2 + 1e-6);
    expect(cuts).toHaveLength(1);
    expect(seams.some((seam) => Math.abs(seam - cuts[0]) < 1e-6)).toBe(false);
  });

  it("cuts a strip whose cuts lie as far from the seams either way so that its smallest piece is the largest", () => {
    // 2 x 8 units with 20 mm at the back and 30 at the front: cut 230 + 156 rather than 146 + 240 or the like.
    const { strips } = splitOf(plate({ width: 124, depth: 386, gridfinityPaddingFront: 30 }));
    expect(strips.filter((strip) => strip.side === "left").map((strip) => strip.depth)).toEqual([230, 156]);
  });

  it("takes one strip piece more with staggered seams where that keeps every cut off the plates' seams", () => {
    // 9 x 10 units, 20 mm at the back, 30 at the front, 41 on the left and 14.19 on the right, staggered: the fewest pieces
    // of the left strip would be cut where two plates of the column beside it meet.
    const shape = plate({ width: 433.19, depth: 470, gridfinityPaddingBack: 20, gridfinityPaddingFront: 30, gridfinityPaddingLeft: 41, gridfinityPaddingRight: 14.19 });
    const { split, strips, parts } = splitOf(shape, CORE_ONE, true);
    expect(paired(parts, "pockets")).toBe(true);
    const seams = split.filter((piece) => Math.abs(piece.x - piece.count.x * 21 - (-433.19 / 2 + 41)) < 1e-6).map((piece) => piece.z - piece.count.z * 21);
    const cuts = strips.filter((strip) => strip.side === "left").slice(1).map((strip) => strip.z - strip.depth / 2);
    expect(seams.length).toBeGreaterThan(1);
    expect(cuts.length).toBeGreaterThan(0);
    expect(cuts.some((cut) => seams.some((seam) => Math.abs(seam - cut) < 1e-6))).toBe(false);
  });

  it("fits a round bed with the strips' square corners", () => {
    const { parts } = splitOf(plate(), { width: 300, depth: 300, round: true });
    expect(parts.every((part) => Math.hypot(part.width, part.depth!) / 2 <= 150.01)).toBe(true);
    expect(paired(parts, "pockets")).toBe(true);
  });

  it("puts each plate of the split on a build plate of its own, its strips round them (Discussion #2242)", () => {
    for (const [bed, staggered] of [[CORE_ONE, false], [CORE_ONE, true], [{ width: 300, depth: 300, round: true }, false]] as const) {
      const { split, parts } = splitOf(plate(), bed, staggered);
      const pieces = parts.slice(0, split.length).map((part) => part.id);
      const strips = parts.slice(split.length).map((part) => part.id);
      const workspace = { width: bed.width, depth: bed.round ? bed.width : bed.depth };
      const placed = piecesOntoOwnPlates(workspace, parts, pieces, strips, bed)!;
      const after = { ...workspace, plates: placed.plates };
      const plateOf = (id: string) => plateOfShape(after, placed.shapes.find((shape) => shape.id === id)!);
      // Pieces on plates 1, 2, 3 ... in turn, nothing past a plate's edge, and no strip on a piece.
      expect(pieces.map(plateOf)).toEqual(pieces.map((_, index) => index));
      expect(plateOverhangs(placed.shapes, after, bed)).toEqual([]);
      const footprint = (id: string) => shapeBedFootprint(placed.shapes.find((shape) => shape.id === id)!);
      for (const strip of strips) {
        const a = footprint(strip);
        for (const piece of pieces) {
          const b = footprint(piece);
          expect(a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ).toBe(false);
        }
      }
    }
  });

  it("refuses one piece per build plate before anything changes without the split, for one piece, or with too few free plates", () => {
    const own = { gridfinitySplit: true, gridfinitySplitOwnPlates: true };
    expect(() => mcpGridfinitySplitCheck(plate(), { gridfinitySplitOwnPlates: true }, CORE_ONE, 12)).toThrow(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
    expect(() => mcpGridfinitySplitCheck(plate(), own, CORE_ONE, 12)).not.toThrow();
    // Four pieces: three free plates are too few, and none at all (a group open, plates smaller than the bed) too.
    expect(() => mcpGridfinitySplitCheck(plate(), own, CORE_ONE, 3)).toThrow(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
    expect(() => mcpGridfinitySplitCheck(plate(), own, CORE_ONE, null)).toThrow(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
    // 5 x 5 units with 30 mm of padding: with strips its grid stays one plate on the CORE One.
    const square = plate({ width: 270, depth: 270, gridfinityPaddingBack: 30, gridfinityPaddingFront: 30, gridfinityPaddingLeft: 30, gridfinityPaddingRight: 30, gridfinityLargePlate: false });
    expect(() => mcpGridfinitySplitCheck(square, { ...own, gridfinitySplitStrips: true }, CORE_ONE, 12)).toThrow(MCP_GRIDFINITY_SPLIT_OWN_PLATES_NEEDS);
  });

  it("refuses the MCP's strips before anything changes where they cannot be made, and takes them with staggered seams", () => {
    expect(() => mcpGridfinitySplitCheck(plate(), { gridfinitySplitStrips: true }, CORE_ONE)).toThrow(MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS);
    expect(() => mcpGridfinitySplitCheck(plate({ gridfinityPuzzle: true }), { gridfinitySplit: true, gridfinitySplitStrips: true }, CORE_ONE)).toThrow(MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS);
    expect(() => mcpGridfinitySplitCheck(plate({ width: 428, depth: 344, gridfinityPaddingBack: 4, gridfinityPaddingFront: 4, gridfinityPaddingLeft: 4, gridfinityPaddingRight: 4 }), { gridfinitySplit: true, gridfinitySplitStrips: true }, CORE_ONE)).toThrow(MCP_GRIDFINITY_SPLIT_STRIPS_NEEDS);
    expect(() => mcpGridfinitySplitCheck(plate(), { gridfinitySplit: true, gridfinitySplitStrips: true, gridfinitySplitStaggered: true }, CORE_ONE)).not.toThrow();
    // Staggered with strips is checked with them: 5 x 5 units with 30 mm of padding staggers on the CORE One as it is,
    // but its grid without the padding is one plate.
    const square = plate({ width: 270, depth: 270, gridfinityPaddingBack: 30, gridfinityPaddingFront: 30, gridfinityPaddingLeft: 30, gridfinityPaddingRight: 30, gridfinityLargePlate: false });
    expect(() => mcpGridfinitySplitCheck(square, { gridfinitySplit: true, gridfinitySplitStaggered: true }, CORE_ONE)).not.toThrow();
    expect(() => mcpGridfinitySplitCheck(square, { gridfinitySplit: true, gridfinitySplitStrips: true }, CORE_ONE)).not.toThrow();
    expect(() => mcpGridfinitySplitCheck(square, { gridfinitySplit: true, gridfinitySplitStrips: true, gridfinitySplitStaggered: true }, CORE_ONE)).toThrow(MCP_GRIDFINITY_SPLIT_STAGGERED_NEEDS);
  });
});
