import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import {
  createSkadisGeometry,
  DEFAULT_SKADIS_CLEARANCE,
  DEFAULT_SKADIS_JOINER_PLATE,
  MIN_SKADIS_EDGE_JOINER_HEIGHT,
  MIN_SKADIS_EDGE_JOINER_WIDTH,
  MIN_SKADIS_JOINER_PLATE,
  normalizeSkadisPart,
  SKADIS_EDGE_JOINER_FRONT,
  SKADIS_EDGE_JOINER_LIP,
  SKADIS_PART_START,
  SKADIS_SLOT_HEIGHT,
  skadisBoardLayout,
  skadisBoxSize,
  skadisEdgeJoinerDepth,
  skadisEdgeJoinerPlate,
  skadisFixedSize,
  skadisMinimumSize,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Directed half-edges without a partner on a 1e-4 mm grid: holes in the surface. */
function openEdges(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const key = (at: number) => `${Math.round(p[at] * 1e4)},${Math.round(p[at + 1] * 1e4)},${Math.round(p[at + 2] * 1e4)}`;
  const count = new Map<string, number>();
  for (let at = 0; at < p.length; at += 9) {
    const corners = [key(at), key(at + 3), key(at + 6)];
    if (new Set(corners).size < 3) continue;
    for (let i = 0; i < 3; i += 1) {
      const edge = `${corners[i]}|${corners[(i + 1) % 3]}`;
      count.set(edge, (count.get(edge) ?? 0) + 1);
    }
  }
  let open = 0;
  for (const [edge, n] of count) {
    const [from, to] = edge.split("|");
    if ((count.get(`${to}|${from}`) ?? 0) !== n) open += 1;
  }
  return open;
}

function signedVolume(geometry: THREE.BufferGeometry) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let volume = 0;
  for (let at = 0; at < p.length; at += 9) {
    const a = new THREE.Vector3(p[at], p[at + 1], p[at + 2]);
    const b = new THREE.Vector3(p[at + 3], p[at + 4], p[at + 5]);
    const c = new THREE.Vector3(p[at + 6], p[at + 7], p[at + 8]);
    volume += a.dot(b.cross(c)) / 6;
  }
  return volume;
}

/** Whether a point lies inside the closed mesh: a ray along +x crosses its surface an odd number of times. */
function inside(geometry: THREE.BufferGeometry, point: THREE.Vector3) {
  const p = geometry.getAttribute("position").array as Float32Array;
  const ray = new THREE.Ray(point, new THREE.Vector3(1, 0.0001234, 0.0002345).normalize());
  const hit = new THREE.Vector3();
  let crossings = 0;
  for (let at = 0; at < p.length; at += 9) {
    const a = new THREE.Vector3(p[at], p[at + 1], p[at + 2]);
    const b = new THREE.Vector3(p[at + 3], p[at + 4], p[at + 5]);
    const c = new THREE.Vector3(p[at + 6], p[at + 7], p[at + 8]);
    if (ray.intersectTriangle(a, b, c, false, hit)) crossings += 1;
  }
  return crossings % 2 === 1;
}

const DEPTH = DEFAULT_SKADIS_JOINER_PLATE + 5 + DEFAULT_SKADIS_CLEARANCE + SKADIS_EDGE_JOINER_FRONT;

describe("Nordic Edge Joiner (Discussion #2533)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("keeps its front lip lower than the room between a board's edge and its first slots, so it covers none", () => {
    // A Nordic Board's top row of slots: the lip, measured from the board's top edge, stays clear of every one.
    for (const size of [100, 200, 256, 300]) {
      const layout = skadisBoardLayout(size, size, DEFAULT_SKADIS_CLEARANCE, false);
      const highest = Math.max(...layout.slots.map((slot) => slot.y + SKADIS_SLOT_HEIGHT / 2 + DEFAULT_SKADIS_CLEARANCE));
      expect(size - highest).toBeGreaterThan(SKADIS_EDGE_JOINER_LIP);
    }
  });

  it("builds a closed clip: back, bridge and lip, with the board's gap between back and lip", () => {
    const geometry = createSkadisGeometry({ width: 60, height: 25, depth: DEPTH, skadisBoard: 5, skadisPart: "edgeJoiner" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.min.x).toBeCloseTo(-30, 3);
    expect(box.max.x).toBeCloseTo(30, 3);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(25, 3);
    expect(box.min.z).toBeCloseTo(-DEPTH / 2, 3);
    expect(box.max.z).toBeCloseTo(DEPTH / 2, 3);
    const back = -DEPTH / 2;
    const gapBack = back + DEFAULT_SKADIS_JOINER_PLATE;
    const gapFront = gapBack + 5 + DEFAULT_SKADIS_CLEARANCE;
    // Solid in the back low down, in the bridge, and in the lip just under the bridge.
    expect(inside(geometry, new THREE.Vector3(0, 5, back + 1.5))).toBe(true);
    expect(inside(geometry, new THREE.Vector3(0, 24, (gapBack + gapFront) / 2))).toBe(true);
    expect(inside(geometry, new THREE.Vector3(0, 20, gapFront + 1))).toBe(true);
    // Open in the gap where the board goes, and in front below the lip, where the slots are.
    expect(inside(geometry, new THREE.Vector3(0, 10, (gapBack + gapFront) / 2))).toBe(false);
    expect(inside(geometry, new THREE.Vector3(0, 25 - 3 - SKADIS_EDGE_JOINER_LIP - 1, gapFront + 1))).toBe(false);
    // The section run along the edge: a little less than back, bridge and lip as full boxes, for the chamfers.
    const full = 60 * (DEFAULT_SKADIS_JOINER_PLATE * 25 + (5 + DEFAULT_SKADIS_CLEARANCE) * 3 + SKADIS_EDGE_JOINER_FRONT * (3 + SKADIS_EDGE_JOINER_LIP));
    const volume = signedVolume(geometry);
    expect(volume).toBeLessThan(full);
    expect(volume).toBeGreaterThan(full * 0.97);
  });

  it("keeps its back as thick when the board or the room change, and at least 1.5 mm", () => {
    expect(skadisEdgeJoinerPlate(DEPTH, 5, DEFAULT_SKADIS_CLEARANCE)).toBeCloseTo(DEFAULT_SKADIS_JOINER_PLATE, 9);
    expect(skadisEdgeJoinerDepth(3, 6, 0.3)).toBeCloseTo(3 + 6 + 0.3 + SKADIS_EDGE_JOINER_FRONT, 9);
    expect(skadisEdgeJoinerPlate(5, 5, 0.2)).toBe(MIN_SKADIS_JOINER_PLATE);
    const thin = createSkadisGeometry({ width: 60, height: 25, depth: 2, skadisBoard: 5, skadisPart: "edgeJoiner" });
    expect(openEdges(thin)).toBe(0);
    expect(thin.boundingBox!.max.z - thin.boundingBox!.min.z).toBeCloseTo(skadisEdgeJoinerDepth(MIN_SKADIS_JOINER_PLATE, 5, DEFAULT_SKADIS_CLEARANCE), 3);
    // Its box says the same, so the frame and the footprint match the mesh.
    expect(skadisBoxSize({ width: 5, height: 5, depth: 2, skadisBoard: 5, skadisPart: "edgeJoiner" })).toEqual({ width: MIN_SKADIS_EDGE_JOINER_WIDTH, height: MIN_SKADIS_EDGE_JOINER_HEIGHT, depth: skadisEdgeJoinerDepth(MIN_SKADIS_JOINER_PLATE, 5, DEFAULT_SKADIS_CLEARANCE) });
  });

  it("is held to its least size in the scene too, so a drag below it does not leave the box off the mesh", () => {
    const made = makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === "skadisEdgeJoiner")!, { x: 0, z: 0 });
    const shrunk = canonicalizeShape({ ...made, width: 4, height: 3, depth: 1, size: 4 } as WorkplaneShape);
    expect(shrunk.width).toBe(MIN_SKADIS_EDGE_JOINER_WIDTH);
    expect(shrunk.height).toBe(MIN_SKADIS_EDGE_JOINER_HEIGHT);
    expect(shrunk.depth).toBeCloseTo(skadisEdgeJoinerDepth(MIN_SKADIS_JOINER_PLATE, 5, DEFAULT_SKADIS_CLEARANCE), 9);
  });

  it("is a part without hooks, of free size, built by Manifold, and comes from the library after the joiner", () => {
    expect(normalizeSkadisPart("edgeJoiner")).toBe("edgeJoiner");
    expect(skadisPartWithoutHooks("edgeJoiner")).toBe(true);
    expect(skadisNeedsKernel("edgeJoiner")).toBe(true);
    expect(skadisFixedSize({ skadisPart: "edgeJoiner", width: 60, height: 25, depth: DEPTH })).toBeNull();
    expect(skadisMinimumSize("edgeJoiner")).toEqual({ width: MIN_SKADIS_EDGE_JOINER_WIDTH, height: MIN_SKADIS_EDGE_JOINER_HEIGHT });
    expect(SKADIS_PART_START.edgeJoiner.width).toBe(60);
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisEdgeJoiner")!;
    const made = makeShapeFromAsset(asset, { x: 0, z: 0 });
    expect(made).toMatchObject({ kind: "skadis", skadisPart: "edgeJoiner", width: 60, height: 25, skadisBoard: 5 });
    expect(made.depth).toBeCloseTo(DEPTH, 9);
    const thick = makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoard: 6 });
    expect(thick.depth).toBeCloseTo(DEPTH + 1, 9);
    const ids = libraryShapeAssets.map((entry) => entry.id);
    expect(ids.indexOf("skadisEdgeJoiner")).toBe(ids.indexOf("skadisJoiner") + 1);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")?.shapes.at(-1)).toBe("skadisEdgeJoiner");
    expect(guideSectionForShape(made)).toBe("skadis");
    expect(displayShapeName(made)).toBe(shapeAssetLabel(asset));
  });
});
