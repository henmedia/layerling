import { describe, expect, it, vi } from "vitest";
import { cad } from "./exactBodyChecks";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { flaredSolid } from "@/lib/cadFlare";
import { buildSketchLoftSolid, type SketchLoftPlace } from "@/lib/cadSketchLoft";
import { outwardEdgeSolid } from "@/lib/cadOutwardEdge";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";
import type { ShapeHandle } from "occt-wasm";

function asset(id: string, changes: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const found = toolbarShapeAssets.find((entry) => entry.id === id);
  if (!found) throw new Error("Missing asset " + id);
  return { ...makeShapeFromAsset(found), ...changes };
}

function rectangle(width: number, depth: number, cx = 0, cz = 0, ring = "r"): SketchProfile {
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const points: SketchPoint[] = corners.map(([sx, sz], index) => ({
    id: `${ring}${index}`,
    x: cx + (sx * width) / 2,
    z: cz + (sz * depth) / 2,
    mode: "corner",
  }));
  const segments: SketchSegment[] = corners.map((_, index) => ({
    id: `${ring}s${index}`,
    kind: "line",
    startId: `${ring}${index}`,
    endId: `${ring}${(index + 1) % 4}`,
  }));
  return { points, segments };
}

const at = (y: number): SketchLoftPlace => ({ centerX: 0, centerZ: 0, x: 0, z: 0, y, rotation: 0 });

function assertSingleHandle(label: string, build: () => ShapeHandle) {
  const mark = cad.checkpoint();
  try {
    const earlier = cad.makeBox(1, 2, 3);
    const before = cad.shapeCount;
    const first = build();
    expect(cad.shapeCount - before, `${label} first`).toBe(1);
    const second = build();
    expect(cad.shapeCount - before, `${label} second`).toBe(2);
    cad.release(first);
    expect(cad.isValid(second), `${label} valid`).toBe(true);
    expect(cad.getVolume(second), `${label} volume`).toBeGreaterThan(0);
    cad.release(second);
    expect(cad.shapeCount, `${label} cleanup`).toBe(before);
    expect(cad.getVolume(earlier)).toBeCloseTo(6, 9);
  } finally {
    cad.releaseSince(mark);
  }
}

describe("Audit gp17-06: intermediate OCCT handles in profile, flare, sketch, and outward-edge builders", () => {
  it.each([
    ["profile pulley", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("pulley"))!)],
    ["profile gear", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("gear"))!)],
    ["profile head", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("head"))!)],
    ["profile knurl", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("knurl"))!)],
    ["profile bentTube", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("bentTube"))!)],
    ["profile pyramid", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("pyramid"))!)],
    ["profile loft", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("loft"))!)],
    ["profile windowFrame", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("windowFrame"))!)],
    ["profile roundedBox fillet", () => profileExtrusionSolid(cad, cadModifierProfileForShape(asset("roundedBox", { filletRadius: 2 }))!)],
    ["sketch loft", () => buildSketchLoftSolid(cad, [{ profile: rectangle(20, 15), place: at(0) }, { profile: rectangle(10, 8), place: at(20) }])],
  ])("keeps only the returned handle for %s", (label, build) => {
    assertSingleHandle(label, build);
  });

  it("keeps only the returned handle for flaredSolid (fillet and chamfer)", () => {
    const mark = cad.checkpoint();
    try {
      const box = cad.makeBox(20, 15, 20);
      assertSingleHandle("flare bottom+top", () => flaredSolid(cad, box, 15, { bottom: 2, top: 1.5, chamfer: false }));
      assertSingleHandle("flare chamfer", () => flaredSolid(cad, box, 15, { bottom: 2, top: 0, chamfer: true }));
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("keeps only the returned handle for outwardEdgeSolid and releases all handles on failure", () => {
    const mark = cad.checkpoint();
    try {
      const b1 = cad.makeBox(30, 30, 10);
      const b2 = cad.translate(cad.makeBox(15, 30, 20), 0, 0, 10);
      const lShape = cad.unifySameDomain(cad.fuse(b1, b2));
      const lEdges = cad.getSubShapes(lShape, "edge");
      let chosen: ShapeHandle | null = null;
      for (const e of lEdges) {
        const probeMark = cad.checkpoint();
        try {
          outwardEdgeSolid(cad, lShape, [e], 2, false);
          chosen = e;
          cad.releaseSince(probeMark);
          break;
        } catch {
          cad.releaseSince(probeMark);
        }
      }
      expect(chosen).not.toBeNull();
      assertSingleHandle("outwardEdge fillet", () => outwardEdgeSolid(cad, lShape, [chosen!], 2, false));
      assertSingleHandle("outwardEdge chamfer", () => outwardEdgeSolid(cad, lShape, [chosen!], 2, true));

      // Failure path must release all intermediate handles.
      const before = cad.shapeCount;
      expect(() => outwardEdgeSolid(cad, b1, cad.getSubShapes(b1, "edge").slice(0, 4), 2, false)).toThrow();
      // Only the 4 edges created in the argument remain (released by releaseSince below).
      const afterArg = cad.shapeCount;
      // Call with already-fetched edges to assert exact 0 delta from outwardEdgeSolid itself.
      const boxEdges = cad.getSubShapes(b1, "edge").slice(0, 4);
      const beforeFail = cad.shapeCount;
      expect(() => outwardEdgeSolid(cad, b1, boxEdges, 2, false)).toThrow();
      expect(cad.shapeCount - beforeFail).toBe(0);
      expect(afterArg).toBeGreaterThanOrEqual(before);
    } finally {
      cad.releaseSince(mark);
    }
  });

  it("releases partially built handles on profileExtrusionSolid failure", () => {
    const pulley = cadModifierProfileForShape(asset("pulley"))!;
    const mark = cad.checkpoint();
    const before = cad.shapeCount;
    const spy = vi.spyOn(cad, "fuse").mockImplementationOnce(() => {
      throw new Error("fuse failed");
    });
    try {
      expect(() => profileExtrusionSolid(cad, pulley)).toThrow("fuse failed");
      expect(cad.shapeCount - before).toBe(0);
    } finally {
      spy.mockRestore();
      cad.releaseSince(mark);
    }
  });
});
