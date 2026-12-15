import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_RATCHET_DIRECTION,
  DEFAULT_RATCHET_TOOTH_DEPTH,
  MAX_RATCHET_TOOTH_DEPTH,
  MIN_RATCHET_TOOTH_DEPTH,
  createGearGeometry,
  gearCenterHoleLimits,
  gearToothProfile,
  gearTypeIsModular,
  normalizeGearType,
  normalizeRatchetDirection,
  normalizeRatchetToothDepth,
  ratchetGearMeasures,
  ratchetOutlineCorners,
} from "@/lib/gearGeometry";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { stepSourceForShape } from "@/lib/stepExport";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeWorkspaceSettings } from "@/lib/workplaneSettings";
import type { RatchetDirection, WorkplaneShape } from "@/types/layerling";

/** Watertight check: every edge belongs to 2 triangles, positive signed volume. */
function checkWatertight(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index ? index.count : position.count;
  const vertexAt = (i: number) => (index ? index.getX(i) : i);
  const keyOf = (v: number) => `${Math.round(position.getX(v) * 1e5)},${Math.round(position.getY(v) * 1e5)},${Math.round(position.getZ(v) * 1e5)}`;
  const edges = new Map<string, number>();
  let volume6 = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const a = vertexAt(i);
    const b = vertexAt(i + 1);
    const c = vertexAt(i + 2);
    const ka = keyOf(a);
    const kb = keyOf(b);
    const kc = keyOf(c);
    if (ka === kb || kb === kc || ka === kc) continue;
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
    for (const [u, v] of [[ka, kb], [kb, kc], [kc, ka]] as const) {
      const k = u < v ? `${u}|${v}` : `${v}|${u}`;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  }
  const badEdges = [...edges.values()].filter((n) => n !== 2).length;
  return { badEdges, volume: volume6 / 6 };
}

/** Check whether any two non-adjacent edges of a 2D closed polygon intersect. */
function hasSelfIntersection(points: Array<{ x: number; z: number }>) {
  const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
  const segsIntersect = (p1: { x: number; z: number }, p2: { x: number; z: number }, p3: { x: number; z: number }, p4: { x: number; z: number }) => {
    const d1 = cross(p4.x - p3.x, p4.z - p3.z, p1.x - p3.x, p1.z - p3.z);
    const d2 = cross(p4.x - p3.x, p4.z - p3.z, p2.x - p3.x, p2.z - p3.z);
    const d3 = cross(p2.x - p1.x, p2.z - p1.z, p3.x - p1.x, p3.z - p1.z);
    const d4 = cross(p2.x - p1.x, p2.z - p1.z, p4.x - p1.x, p4.z - p1.z);
    return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9))
      && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
  };
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % n];
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      if (segsIntersect(a, b, points[j], points[(j + 1) % n])) return true;
    }
  }
  return false;
}

describe("ratchet gear (Discussion #2707)", () => {
  it("normalizes ratchet type and parameter bounds", () => {
    expect(normalizeGearType("ratchet")).toBe("ratchet");
    expect(gearTypeIsModular("ratchet")).toBe(false);
    expect(gearToothProfile({ gearType: "ratchet", gearProfile: "involute" })).toBe("simple");
    expect(normalizeRatchetToothDepth(undefined)).toBe(DEFAULT_RATCHET_TOOTH_DEPTH);
    expect(normalizeRatchetToothDepth(0.01)).toBe(MIN_RATCHET_TOOTH_DEPTH);
    expect(normalizeRatchetToothDepth(5)).toBe(MAX_RATCHET_TOOTH_DEPTH);
    expect(normalizeRatchetDirection(undefined)).toBe(DEFAULT_RATCHET_DIRECTION);
    expect(normalizeRatchetDirection("clockwise")).toBe("clockwise");
    expect(normalizeRatchetDirection("anticlockwise")).toBe("anticlockwise");
    expect(normalizeRatchetDirection("invalid")).toBe("clockwise");
  });

  it("produces non-self-intersecting saw-tooth outlines with exact radial steep flanks", () => {
    for (const teeth of [6, 12, 24, 60, 120]) {
      for (const direction of ["clockwise", "anticlockwise"] as const) {
        const measures = ratchetGearMeasures(40, 40, { teeth, ratchetToothDepth: 0.5, ratchetDirection: direction });
        expect(measures.outerRadius).toBeCloseTo(20, 6);
        expect(measures.rootRadius).toBeGreaterThan(0);
        expect(measures.rootRadius).toBeLessThan(measures.outerRadius);

        const corners = ratchetOutlineCorners(40, 40, { teeth, ratchetToothDepth: 0.5, ratchetDirection: direction });
        expect(corners).toHaveLength(teeth * 3);
        const points = corners.map((c) => ({ x: Math.cos(c.angle) * c.radiusX, z: Math.sin(c.angle) * c.radiusZ }));
        expect(hasSelfIntersection(points)).toBe(false);

        // Verify the steep flank of tooth 0 is radial (same angle at root and tip).
        if (direction === "clockwise") {
          expect(corners[0].angle).toBeCloseTo(corners[1].angle, 9);
          expect(corners[0].radiusX).toBeCloseTo(measures.rootX, 6);
          expect(corners[1].radiusX).toBeCloseTo(measures.outerX, 6);
        } else {
          // Last corner of tooth 0 and first corner of tooth 1 share angle 2*pi/teeth.
          expect(corners[2].angle).toBeCloseTo(corners[3].angle, 9);
          expect(corners[2].radiusX).toBeCloseTo(measures.outerX, 6);
          expect(corners[3].radiusX).toBeCloseTo(measures.rootX, 6);
        }
      }
    }
  });

  it.each<[number, RatchetDirection]>([
    [6, "clockwise"],
    [6, "anticlockwise"],
    [12, "clockwise"],
    [12, "anticlockwise"],
    [24, "clockwise"],
    [60, "anticlockwise"],
    [120, "clockwise"],
    [120, "anticlockwise"],
  ])("builds a closed watertight manifold mesh for %i teeth (%s)", (teeth, direction) => {
    const geometry = createGearGeometry({
      width: 40,
      depth: 40,
      height: 8,
      teeth,
      gearType: "ratchet",
      ratchetToothDepth: 0.45,
      ratchetDirection: direction,
      centerHoleSize: 8,
    });
    const { badEdges, volume } = checkWatertight(geometry);
    expect(badEdges).toBe(0);
    expect(volume).toBeGreaterThan(0);
    // Volume must lie between inner root cylinder minus bore and outer cylinder minus bore.
    const measures = ratchetGearMeasures(40, 40, { teeth, ratchetToothDepth: 0.45, ratchetDirection: direction });
    const boreVol = Math.PI * 4 * 4 * 8;
    const minVol = Math.PI * measures.rootRadius * measures.rootRadius * 8 - boreVol;
    const maxVol = Math.PI * measures.outerRadius * measures.outerRadius * 8 - boreVol;
    expect(volume).toBeGreaterThan(minVol * 0.9);
    expect(volume).toBeLessThan(maxVol);
    geometry.dispose();
  });

  it("supports solid hub (no bore) and D-shaped motor shaft bore", () => {
    const noBore = createGearGeometry({
      width: 36,
      depth: 36,
      height: 6,
      teeth: 18,
      gearType: "ratchet",
      ratchetToothDepth: 0.5,
      ratchetDirection: "clockwise",
      centerHoleSize: 0,
    });
    expect(checkWatertight(noBore).badEdges).toBe(0);
    noBore.dispose();

    const dBore = createGearGeometry({
      width: 36,
      depth: 36,
      height: 6,
      teeth: 18,
      gearType: "ratchet",
      ratchetToothDepth: 0.5,
      ratchetDirection: "anticlockwise",
      centerHoleSize: 5,
      boreForm: "d",
      boreFlat: 4.5,
      boreClearance: 0.15,
    });
    const dCheck = checkWatertight(dBore);
    expect(dCheck.badEdges).toBe(0);
    expect(dCheck.volume).toBeGreaterThan(0);
    dBore.dispose();

    // Centre hole limit respects ratchet root radius.
    const limits = gearCenterHoleLimits(40, 40, undefined, { gearType: "ratchet", teeth: 12, ratchetToothDepth: 0.8 });
    const measures = ratchetGearMeasures(40, 40, { teeth: 12, ratchetToothDepth: 0.8 });
    expect(limits.max).toBeCloseTo(measures.rootRadius * 1.5, 6);
  });

  it("exposes exact CAD profile extrusion for fillets and STEP export", () => {
    const gearAsset = toolbarShapeAssets.find((a) => a.id === "gear")!;
    const shape = makeShapeFromAsset(gearAsset, undefined, {
      gearType: "ratchet",
      teeth: 16,
      width: 40,
      depth: 40,
      height: 8,
      ratchetToothDepth: 0.5,
      ratchetDirection: "anticlockwise",
      centerHoleSize: 8,
    });
    expect(shape.gearType).toBe("ratchet");
    expect(shape.ratchetToothDepth).toBe(0.5);
    expect(shape.ratchetDirection).toBe("anticlockwise");

    const profile = cadModifierProfileForShape(shape);
    expect(profile).not.toBeNull();
    expect(profile!.loops.length).toBe(2); // outer saw-tooth loop + bore loop
    expect(stepSourceForShape(shape)).toBe("profile");
  });

  it("round-trips ratchet gear through .lyl save/load and rejects invalid values", async () => {
    const gearAsset = toolbarShapeAssets.find((a) => a.id === "gear")!;
    const shape: WorkplaneShape = makeShapeFromAsset(gearAsset, undefined, {
      gearType: "ratchet",
      teeth: 20,
      width: 44,
      depth: 44,
      height: 10,
      ratchetToothDepth: 0.65,
      ratchetDirection: "anticlockwise",
      centerHoleSize: 6,
    });
    const bytes = await exportLylProject({
      projectId: "ratchet-test",
      projectName: "Ratchet test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const loaded = await importLylProject(bytes);
    expect(loaded.shapes).toHaveLength(1);
    const restored = loaded.shapes[0];
    expect(restored.gearType).toBe("ratchet");
    expect(restored.teeth).toBe(20);
    expect(restored.ratchetToothDepth).toBeCloseTo(0.65, 6);
    expect(restored.ratchetDirection).toBe("anticlockwise");

    // Invalid ratchetToothDepth and ratchetDirection are rejected by parser.
    const mutate = (fn: (doc: LylProjectDocumentV1) => void) => {
      const files = unzipSync(bytes);
      const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
      fn(doc);
      files["project.json"] = strToU8(JSON.stringify(doc));
      return zipSync(files);
    };
    const badDepth = mutate((doc) => {
      (doc.states[0].nodes[0].definition as Record<string, unknown>).ratchetToothDepth = 2.5;
    });
    await expect(importLylProject(badDepth)).rejects.toThrow(/ratchetToothDepth/);

    const badDir = mutate((doc) => {
      (doc.states[0].nodes[0].definition as Record<string, unknown>).ratchetDirection = "sideways";
    });
    await expect(importLylProject(badDir)).rejects.toThrow(/ratchetDirection/);

    // Workspace shape defaults keep ratchet fields within range.
    const ws = normalizeWorkspaceSettings({
      ...DEFAULT_WORKPLANE_WORKSPACE,
      shapeCustomizations: {
        gear: { gearType: "ratchet", ratchetToothDepth: 0.7, ratchetDirection: "anticlockwise" },
      },
    });
    expect(ws.shapeCustomizations?.gear?.gearType).toBe("ratchet");
    expect(ws.shapeCustomizations?.gear?.ratchetToothDepth).toBe(0.7);
    expect(ws.shapeCustomizations?.gear?.ratchetDirection).toBe("anticlockwise");
  });
});
