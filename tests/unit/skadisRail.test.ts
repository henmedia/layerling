import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { sizedShapesForSelection } from "@/lib/alignSize";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape, hasFixedSize } from "@/lib/workplaneShapes";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import {
  createSkadisGeometry,
  MIN_SKADIS_RAIL_DEPTH,
  normalizeSkadisPart,
  normalizeSkadisRailDepth,
  railPegHalfProfile,
  railSlotHalfProfile,
  SKADIS_PART_START,
  SKADIS_RAIL_PEG_DIAMETER,
  SKADIS_RAIL_PEG_HEIGHT,
  SKADIS_RAIL_PITCH,
  SKADIS_RAIL_SLOT_DEPTH,
  SKADIS_RAIL_SLOT_HEAD,
  SKADIS_RAIL_SLOT_NECK,
  SKADIS_RAIL_STOP,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
  skadisRailSlots,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";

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

/** The half width of a half profile at a depth (or height), read off its outer edge. */
function halfWidthAt(profile: Array<[number, number]>, at: number) {
  const outer = profile.filter(([x]) => x > 0);
  for (let i = 0; i + 1 < outer.length; i += 1) {
    const [x0, y0] = outer[i];
    const [x1, y1] = outer[i + 1];
    if (at >= y0 - 1e-9 && at <= y1 + 1e-9) return y1 - y0 < 1e-9 ? Math.min(x0, x1) : x0 + ((at - y0) / (y1 - y0)) * (x1 - x0);
  }
  return 0;
}

/** Triangles whose three corners lie on the plane z = at: the faces lying in the back face. */
function backFaceArea(geometry: THREE.BufferGeometry, at: number) {
  const p = geometry.getAttribute("position").array as Float32Array;
  let area = 0;
  for (let i = 0; i < p.length; i += 9) {
    if ([p[i + 2], p[i + 5], p[i + 8]].every((z) => Math.abs(z - at) < 1e-4)) {
      const a = new THREE.Vector3(p[i], p[i + 1], 0);
      const b = new THREE.Vector3(p[i + 3], p[i + 4], 0);
      const c = new THREE.Vector3(p[i + 6], p[i + 7], 0);
      area += b.sub(a).cross(c.sub(a)).length() / 2;
    }
  }
  return area;
}

describe("Wall-System slot back and peg (Discussion #2449)", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it("puts its slots 25 mm apart and centred, as many as the width holds with a rim beside them", () => {
    expect(skadisRailSlots(75)).toEqual([-25, 0, 25]);
    expect(skadisRailSlots(100)).toEqual([-37.5, -12.5, 12.5, 37.5]);
    expect(skadisRailSlots(10)).toEqual([0]);
    for (const width of [24.3, 50, 75, 99, 250]) {
      const slots = skadisRailSlots(width);
      for (let i = 1; i < slots.length; i += 1) expect(slots[i] - slots[i - 1]).toBeCloseTo(SKADIS_RAIL_PITCH);
      expect(slots[0] + slots[slots.length - 1]).toBeCloseTo(0);
      expect(slots[slots.length - 1] + SKADIS_RAIL_SLOT_HEAD / 2).toBeLessThanOrEqual(Math.max(width, 24.3) / 2 - 2 + 1e-9);
    }
  });

  it("lets the peg slide into the slot with room on every side, and keeps its head from coming out at the front", () => {
    const slot = railSlotHalfProfile();
    const peg = railPegHalfProfile();
    expect(SKADIS_RAIL_PEG_HEIGHT).toBeLessThan(SKADIS_RAIL_SLOT_DEPTH);
    // The peg stands on the wall, where the back face lies: its height above the wall is the depth in the slot.
    for (let h = 0; h <= SKADIS_RAIL_PEG_HEIGHT; h += 0.05) {
      expect(halfWidthAt(slot, h) - halfWidthAt(peg, h), `at ${h.toFixed(2)} mm`).toBeGreaterThanOrEqual(0.1);
    }
    // The head is wider than the slot's mouth.
    expect(SKADIS_RAIL_PEG_DIAMETER).toBeGreaterThan(SKADIS_RAIL_SLOT_NECK + 4);
    // The slot widens at 45 degrees, so it prints without supports lying on its back.
    const [, , [nx, nd], [hx, hd]] = slot;
    expect(hx - nx).toBeCloseTo(hd - nd);
  });

  it("lies flat against the wall on a grid wall's own peg, whose head widens 0.5 mm above the wall (Discussion #2449)", () => {
    // Measured on the peg that jammed: 15 mm neck for 0.5 mm, widening at 45 degrees to 20 mm, 4 mm tall in all.
    const wallPeg: Array<[number, number]> = [[0, 0], [7.5, 0], [7.5, 0.5], [10, 3], [10, 4], [0, 4]];
    const slot = railSlotHalfProfile();
    expect(SKADIS_RAIL_SLOT_DEPTH - 4).toBeCloseTo(0.15);
    for (let h = 0; h <= 4; h += 0.05) {
      expect(halfWidthAt(slot, h) - halfWidthAt(wallPeg, h), `at ${h.toFixed(2)} mm`).toBeGreaterThanOrEqual(0.1);
    }
  });

  it("builds the slot back as a closed body that fills its box, its slots cut into the back face", () => {
    const width = 75;
    const height = 75;
    const depth = 6.5;
    const geometry = createSkadisGeometry({ width, height, depth, skadisPart: "rail" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(width, 3);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(height);
    expect(box.min.z).toBeCloseTo(-depth / 2);
    expect(box.max.z).toBeCloseTo(depth / 2);
    // The plate less three slots: their cross-section run from the bottom to the stop, and half a turned one above it.
    // Narrow for 0.438 mm, widening at 45 degrees by 2.5 mm a side, wide for the rest of the 4.15 mm.
    const neck = SKADIS_RAIL_SLOT_NECK / 2;
    const head = SKADIS_RAIL_SLOT_HEAD / 2;
    const narrow = 0.438;
    const widening = head - neck;
    const wide = SKADIS_RAIL_SLOT_DEPTH - narrow - widening;
    const slotArea = 2 * (neck * narrow + ((neck + head) / 2) * widening + head * wide);
    const turned = Math.PI * (neck * neck * narrow + (widening / 3) * (neck * neck + neck * head + head * head) + head * head * wide);
    const expected = width * height * depth - 3 * (slotArea * (height - SKADIS_RAIL_STOP) + turned / 2);
    expect(signedVolume(geometry) / expected).toBeCloseTo(1, 2);
    // The back face keeps the plate less the slots' mouths.
    const mouths = 3 * SKADIS_RAIL_SLOT_NECK * (height - SKADIS_RAIL_STOP) + 3 * (Math.PI * (SKADIS_RAIL_SLOT_NECK / 2) ** 2) / 2;
    expect(backFaceArea(geometry, -depth / 2) / (width * height - mouths)).toBeCloseTo(1, 2);
  });

  it("builds the peg in its one size, standing on its neck with a hole for the screw", () => {
    const geometry = createSkadisGeometry({ width: 80, height: 30, depth: 50, skadisPart: "railPeg" });
    expect(openEdges(geometry)).toBe(0);
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(SKADIS_RAIL_PEG_DIAMETER, 1);
    expect(box.max.z - box.min.z).toBeCloseTo(SKADIS_RAIL_PEG_DIAMETER, 1);
    expect(box.min.y).toBeCloseTo(0);
    expect(box.max.y).toBeCloseTo(SKADIS_RAIL_PEG_HEIGHT);
    const solid = Math.PI * (7.5 ** 2 * 0.45 + (2.5 / 3) * (7.5 ** 2 + 7.5 * 10 + 10 ** 2) + 10 ** 2 * 1);
    const volume = signedVolume(geometry);
    expect(volume).toBeLessThan(solid - Math.PI * 2.25 ** 2 * SKADIS_RAIL_PEG_HEIGHT);
    expect(volume).toBeGreaterThan(solid * 0.75);
  });

  it("is a part without hooks, built by Manifold, with a thickness of at least the slot and something in front", () => {
    expect(normalizeSkadisPart("rail")).toBe("rail");
    expect(normalizeSkadisPart("railPeg")).toBe("railPeg");
    expect(skadisPartWithoutHooks("rail")).toBe(true);
    expect(skadisPartWithoutHooks("railPeg")).toBe(true);
    expect(skadisPartWithoutHooks("bin")).toBe(false);
    expect(skadisNeedsKernel("rail")).toBe(true);
    expect(normalizeSkadisRailDepth(2)).toBe(MIN_SKADIS_RAIL_DEPTH);
    expect(normalizeSkadisRailDepth(undefined)).toBe(SKADIS_PART_START.rail.holder);
    expect(MIN_SKADIS_RAIL_DEPTH).toBeGreaterThan(SKADIS_RAIL_SLOT_DEPTH);
  });

  it("comes from the library after the board, in its own size, and opens the Wall-System guide", () => {
    const make = (id: string) => makeShapeFromAsset(libraryShapeAssets.find((asset) => asset.id === id)!, { x: 0, z: 0 });
    const rail = make("skadisRail");
    expect(rail).toMatchObject({ kind: "skadis", skadisPart: "rail", width: 75, height: 75, depth: 6.5 });
    expect(rail.skadisFillet).toBeUndefined();
    const peg = make("skadisRailPeg");
    expect(peg).toMatchObject({ kind: "skadis", skadisPart: "railPeg", width: 20, height: 3.95, depth: 20 });
    for (const shape of [rail, peg]) {
      expect(guideSectionForShape(shape)).toBe("skadis");
      expect(displayShapeName(shape)).toBe(shapeAssetLabel(libraryShapeAssets.find((asset) => asset.name === shape.name)!));
    }
  });
});

describe("the Slot Peg's one size", () => {
  it("does not take another size, so the stored box stays the geometry's", () => {
    const peg = canonicalizeShape({ id: "peg", name: "Peg", kind: "skadis", skadisPart: "railPeg", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0, width: 50, depth: 40, height: 20, size: 50 } as WorkplaneShape);
    expect([peg.width, peg.depth, peg.height, peg.size]).toEqual([20, 20, 3.95, 20]);
    expect(hasFixedSize(peg)).toBe(true);
    expect(hasFixedSize({ kind: "skadis", skadisPart: "rail" })).toBe(false);
  });
});

describe("the Slot Peg beside parts that are resized", () => {
  const base = { name: "P", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0 };
  const peg = { ...base, id: "peg", kind: "skadis", skadisPart: "railPeg", width: 20, depth: 20, height: 3.95, size: 20, elevation: 10 } as WorkplaneShape;
  const box = { ...base, id: "box", kind: "box", width: 60, depth: 60, height: 20, size: 60 } as WorkplaneShape;

  it("is not scaled by percent: alone it stays, in a layout it only moves", () => {
    const alone = scaleShapesByPercent([peg], 200, "each", () => 1000);
    expect(alone.ok && alone.patches).toEqual([]);
    const both = scaleShapesByPercent([peg, box], 200, "together", () => 1000);
    const moved = both.ok ? both.patches.find((entry) => entry.id === "peg")!.patch : {};
    expect(Object.keys(moved).sort()).toEqual(["elevation", "x", "z"]);
    // 10 mm above the bottom of the layout becomes 20 mm: what sat on a face stays on it.
    expect(moved.elevation).toBeCloseTo(20, 6);
  });

  it("stays on its own in the usual mode too, and never goes under the plate", () => {
    const onPlate = { ...peg, elevation: 0 };
    for (const percent of [50, 200]) {
      const alone = scaleShapesByPercent([onPlate], percent, "together", () => 1000);
      expect(alone.ok && alone.patches).toEqual([]);
    }
    const both = scaleShapesByPercent([onPlate, box], 50, "together", () => 1000);
    expect(both.ok && both.patches.find((entry) => entry.id === "peg")!.patch.elevation).toBeCloseTo(0, 6);
  });

  it("comes out of a stretched group at its own size, in the middle the group gave it", () => {
    const group = { ...base, id: "group", kind: "box", width: 40, depth: 40, height: 7.9, size: 40, groupedShapes: [{ ...peg, elevation: 0 }], groupedBounds: undefined } as unknown as WorkplaneShape;
    const [part] = restoreGroupedChildren(group);
    expect([part.width, part.depth, part.height]).toEqual([20, 20, 3.95]);
    expect(part.elevation! + part.height / 2).toBeCloseTo(3.95, 6);
  });

  it("is left where it is by a size alignment", () => {
    const result = sizedShapesForSelection([peg, box], ["peg", "box"], [peg, box], "box", "x", "middle");
    expect(result.nextShapes[0]).toBe(peg);
  });
});

describe("the slot's depth in the inspector's hints", () => {
  it("is the depth the slot is built with, in every language", () => {
    const directory = path.resolve("apps/web/src/lib");
    const files = readdirSync(directory).filter((name) => /^messages\.[a-z-]+\.ts$/.test(name));
    expect(files.length).toBeGreaterThan(20);
    for (const name of files) {
      const lines = readFileSync(path.join(directory, name), "utf8").split("\n");
      for (const key of ["skadis.railFitsHint", "skadis.railDepthHint"]) {
        const line = lines.find((entry) => entry.includes(`"${key}"`));
        expect(line?.replaceAll(",", "."), `${name}: ${key}`).toContain(String(SKADIS_RAIL_SLOT_DEPTH));
      }
    }
  });
});
