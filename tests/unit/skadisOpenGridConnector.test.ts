import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { canonicalizeShape, hasFixedSize } from "@/lib/workplaneShapes";
import {
  createSkadisGeometry,
  normalizeSkadisPart,
  OPEN_GRID_CONNECTOR_LENGTH,
  OPEN_GRID_CONNECTOR_PLAY,
  OPEN_GRID_CONNECTOR_THICKNESS,
  OPEN_GRID_CONNECTOR_WIDTH,
  openGridConnectorOutline,
  openGridPocketRing,
  SKADIS_PARTS,
  skadisFixedSize,
  skadisMinimumSize,
  skadisNeedsKernel,
  skadisPartWithoutHooks,
} from "@/lib/skadisGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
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

describe("openGrid connector that joins two boards (Discussion #2714)", () => {
  let runtime: ManifoldToplevel;
  const keep = <T,>(value: T) => value;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  /** Both boards' pockets at a seam along u = 0, as the board cuts them: one turned to face the other. */
  const pockets = () => {
    // The ring starts at u = -1, so its tail reaches across the seam: clip it to u >= 0 before mirroring, or the
    // mirrored tail fills the humps (Antigravity, round 1).
    const pocket = new runtime.CrossSection([openGridPocketRing(32)], "Positive")
      .intersect(runtime.CrossSection.square([10, 20]).translate([0, -10]));
    return pocket.add(pocket.mirror([1, 0]));
  };

  it("lies inside both pockets with the play all round and is thinner than them", () => {
    const outline = openGridConnectorOutline(runtime, keep);
    // Nothing of the connector reaches into a board's material beside the pockets.
    expect(outline.subtract(pockets()).area()).toBeLessThan(1e-3);
    // The play: grown by a little less than it, the connector still fits; grown by a little more, it would not.
    expect(outline.offset(OPEN_GRID_CONNECTOR_PLAY * 0.9, "Round", 2, 48).subtract(pockets()).area()).toBeLessThan(1e-3);
    expect(outline.offset(OPEN_GRID_CONNECTOR_PLAY * 1.5, "Round", 2, 48).subtract(pockets()).area()).toBeGreaterThan(1e-3);
    expect(OPEN_GRID_CONNECTOR_THICKNESS).toBeCloseTo(2.2, 9);
    const bounds = outline.bounds();
    expect(bounds.max[0] - bounds.min[0]).toBeCloseTo(OPEN_GRID_CONNECTOR_LENGTH, 2);
    expect(bounds.max[1] - bounds.min[1]).toBeCloseTo(OPEN_GRID_CONNECTOR_WIDTH, 2);
  });

  it("holds the boards together: pulled half a millimetre out of either pocket it runs into the hump", () => {
    const outline = openGridConnectorOutline(runtime, keep);
    // Only the half of the board it is pulled out of counts: the far end running into the other pocket's back wall
    // would otherwise hide whether the humps catch it (Antigravity, round 2).
    for (const shift of [0.5, -0.5]) {
      const pulledFrom = runtime.CrossSection.square([10, 20]).translate([shift > 0 ? -10 : 0, -10]);
      expect(outline.translate([shift, 0]).subtract(pockets()).intersect(pulledFrom).area()).toBeGreaterThan(0.05);
    }
    // The round end is wider than the mouth between the humps, so it clicks in behind them.
    const slice = (u: number) => {
      const strip = runtime.CrossSection.square([0.01, 20]).translate([u, -10]);
      return outline.intersect(strip).bounds();
    };
    const neck = slice(0.3);
    const end = slice(2.5);
    expect(end.max[1] - end.min[1]).toBeGreaterThan(neck.max[1] - neck.min[1] + 0.3);
  });

  it("builds a closed body lying flat, the seam across its middle", () => {
    const geometry = createSkadisGeometry({ width: 99, height: 99, depth: 99, skadisPart: "openGridConnector" });
    expect(openEdges(geometry)).toBe(0);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(OPEN_GRID_CONNECTOR_LENGTH, 2);
    expect(box.min.x).toBeCloseTo(-box.max.x, 3);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.max.y).toBeCloseTo(OPEN_GRID_CONNECTOR_THICKNESS, 3);
    expect(box.max.z - box.min.z).toBeCloseTo(OPEN_GRID_CONNECTOR_WIDTH, 2);
    expect(signedVolume(geometry)).toBeCloseTo(openGridConnectorOutline(runtime, keep).area() * OPEN_GRID_CONNECTOR_THICKNESS, 2);
  });

  it("is a part of one size without hooks, built by Manifold", () => {
    expect(SKADIS_PARTS).toContain("openGridConnector");
    expect(normalizeSkadisPart("openGridConnector")).toBe("openGridConnector");
    expect(skadisPartWithoutHooks("openGridConnector")).toBe(true);
    expect(skadisNeedsKernel("openGridConnector")).toBe(true);
    expect(skadisFixedSize({ skadisPart: "openGridConnector", width: 50, height: 50, depth: 50 })).toEqual({ width: 10, height: 2.2, depth: 5 });
    expect(skadisMinimumSize("openGridConnector")).toEqual({ width: 10, height: 2.2 });
    const base = { id: "c", name: "C", kind: "skadis", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0 };
    const connector = canonicalizeShape({ ...base, skadisPart: "openGridConnector", width: 30, depth: 30, height: 30, size: 30 } as WorkplaneShape);
    expect([connector.width, connector.height, connector.depth]).toEqual([10, 2.2, 5]);
    expect(hasFixedSize(connector)).toBe(true);
  });

  it("comes from the library right after the snap, in its own size, and opens the Wall-System guide", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisOpenGridConnector")!;
    const made = makeShapeFromAsset(asset, { x: 0, z: 0 });
    expect(made).toMatchObject({ kind: "skadis", skadisPart: "openGridConnector", width: 10, height: 2.2, depth: 5 });
    const ids = libraryShapeAssets.map((entry) => entry.id);
    expect(ids.indexOf("skadisOpenGridConnector")).toBe(ids.indexOf("skadisOpenGridSnap") + 1);
    const section = SHAPE_LIBRARY_SECTIONS.find((entry) => entry.id === "wallSystem")!.shapes;
    expect(section.indexOf("skadisOpenGridConnector")).toBe(section.indexOf("skadisOpenGridSnap") + 1);
    expect(guideSectionForShape(made)).toBe("skadis");
    expect(displayShapeName(made)).toBe(shapeAssetLabel(asset));
  });
});
