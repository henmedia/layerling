import { describe, expect, it } from "vitest";
import {
  expandBundles,
  exportBundleOriginOf,
  exportBundleScopeOf,
  groupedShape,
  separateBundleParts,
  visibleExportShapes,
} from "@/lib/editorBooleans";
import { meshForShape, type MeshData } from "@/lib/editorMeshCore";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { pipeTestRingsShape } from "@/lib/pipeTestRings";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function signedMeshVolume(mesh: MeshData): number {
  let vol = 0;
  for (const [a, b, c] of mesh.faces) {
    const v0 = mesh.vertices[a]!;
    const v1 = mesh.vertices[b]!;
    const v2 = mesh.vertices[c]!;
    vol +=
      (v0[0] * (v1[1] * v2[2] - v1[2] * v2[1]) +
        v0[1] * (v1[2] * v2[0] - v1[0] * v2[2]) +
        v0[2] * (v1[0] * v2[1] - v1[1] * v2[0])) /
      6;
  }
  return vol;
}

function shapesVolumeAndBbox(shapes: readonly WorkplaneShape[]) {
  let vol = 0;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const s of shapes) {
    if (s.hole || s.hidden) continue;
    const m = meshForShape(s);
    const sv = signedMeshVolume(m);
    expect(sv).toBeGreaterThan(0);
    vol += sv;
    for (const [x, y, z] of m.vertices) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (z < minZ) minZ = z;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (z > maxZ) maxZ = z;
    }
  }
  return { vol, bbox: [maxX - minX, maxY - minY, maxZ - minZ] as [number, number, number] };
}

function makeAsset(id: string, x = 0, z = 0, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((a) => a.id === id)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x, z, elevation: 0 }), ...extra });
}

function makeBundle(parts: WorkplaneShape[], name = "bundle", extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const g = groupedShape(parts, { name, groupOperation: "bundle" });
  return canonicalizeShape({ ...g, groupOperation: "bundle", ...extra });
}

function stretchShape(shape: WorkplaneShape, sx: number, sy: number, sz: number): WorkplaneShape {
  const w = shapeWidth(shape) * sx;
  const h = shape.height * sy;
  const d = shapeDepth(shape) * sz;
  return canonicalizeShape({ ...shape, width: w, height: h, depth: d, size: Math.max(w, d) });
}

function expectMatchesShown(shownShape: WorkplaneShape, exported: readonly WorkplaneShape[]) {
  const shown = shapesVolumeAndBbox([shownShape]);
  const exp = shapesVolumeAndBbox(exported);
  const relVol = Math.abs(exp.vol - shown.vol) / shown.vol;
  expect(relVol).toBeLessThan(0.001);
  for (let axis = 0; axis < 3; axis++) {
    expect(Math.abs(exp.bbox[axis]! - shown.bbox[axis]!)).toBeLessThan(0.01);
  }
}

function makeScaledTestRings() {
  const asset = libraryShapeAssets.find((entry) => entry.id === "pipeFitting")!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 });
  const fitting = canonicalizeShape({
    ...base,
    ...pipeFittingResolvedPatch(base, {
      pipeFittingType: "elbow",
      pipeFittingAngle: 135,
      pipeFittingEndADiameter: 25,
      pipeFittingEndBDiameter: 20,
      pipeFittingEndACentre: 35,
      pipeFittingEndBCentre: 30,
    }),
  });
  const rings = canonicalizeShape(pipeTestRingsShape(fitting));
  const scaled = scaleShapesByPercent([rings], 120, "each", () => 1000);
  if (!scaled.ok) throw new Error("scaleShapesByPercent failed");
  return canonicalizeShape({ ...rings, ...scaled.patches[0]!.patch });
}

describe("audit gp48-45: resized bundles export what is shown", () => {
  it("matches shown volume and bbox for 120% pipeTestRings via visibleExportShapes and separateBundleParts", () => {
    const scaled = makeScaledTestRings();
    const { visible } = visibleExportShapes([scaled]);
    expect(visible.length).toBe(2);
    expectMatchesShown(scaled, visible);
    // Non-STEP mesh export must not attach transient exportBundleOrigin (keeps worker payloads small and prevents leaks).
    for (const part of visible) {
      expect(exportBundleOriginOf(part)).toBeUndefined();
    }
    // Exact STEP export (keepExact: true) keeps exportBundleOrigin.
    for (const part of visibleExportShapes([scaled], { keepExact: true }).visible) {
      expect(exportBundleOriginOf(part)).toBeDefined();
    }

    const separated = separateBundleParts(scaled);
    expect(separated.length).toBe(2);
    expectMatchesShown(scaled, separated);
    // Scene parts from Separate Parts must not carry transient export-only fields.
    for (const part of separated) {
      expect(exportBundleOriginOf(part)).toBeUndefined();
      expect(exportBundleScopeOf(part)).toBeUndefined();
    }
  });

  it("matches shown volume and bbox across inner-measure part kinds (even and uneven stretch)", () => {
    const cases: Array<{ label: string; parts: () => WorkplaneShape[] }> = [
      { label: "tube", parts: () => [makeAsset("tube", -15, 0), makeAsset("tube", 15, 0)] },
      { label: "ring", parts: () => [makeAsset("tube", 0, 0, { height: 6, bevel: 2.5 }), makeAsset("box", 35, 0)] },
      { label: "roundedBox", parts: () => [makeAsset("roundedBox", 0, 0), makeAsset("box", 35, 0)] },
      { label: "spring", parts: () => [makeAsset("spring", 0, 0), makeAsset("box", 40, 0)] },
      { label: "hinge", parts: () => [makeAsset("hinge", 0, 0), makeAsset("box", 50, 0)] },
      { label: "pipeFitting", parts: () => [makeAsset("pipeFitting", 0, 0), makeAsset("box", 60, 0)] },
      { label: "skadis", parts: () => [makeAsset("skadis", 0, 0), makeAsset("box", 60, 0)] },
    ];
    for (const entry of cases) {
      for (const [sx, sy, sz] of [[1.2, 1.2, 1.2], [1.4, 1.0, 0.8]] as const) {
        const b = stretchShape(makeBundle(entry.parts(), entry.label), sx, sy, sz);
        expectMatchesShown(b, visibleExportShapes([b]).visible);
      }
    }
  });

  it("preserves positive winding, volume and bbox when turned or mirrored", () => {
    const base = makeBundle([makeAsset("tube", -15, 0), makeAsset("tube", 15, 0)], "tubes");
    const turned = canonicalizeShape({ ...stretchShape(base, 1.2, 1.2, 1.2), rotation: 35, rotationX: 25, rotationZ: 15 });
    const mirrored = canonicalizeShape({ ...stretchShape(base, 1.2, 1.2, 1.2), mirrorX: true });
    expectMatchesShown(turned, visibleExportShapes([turned]).visible);
    expectMatchesShown(mirrored, visibleExportShapes([mirrored]).visible);
  });

  it("handles nested bundles including rotated inner bundle under uneven outer stretch", () => {
    const inner = canonicalizeShape({
      ...makeBundle([makeAsset("tube", -15, 0), makeAsset("box", 15, 0)], "inner"),
      rotation: 37,
    });
    const outer = stretchShape(makeBundle([inner, makeAsset("box", 55, 0)], "outer"), 1.4, 1.0, 0.8);
    const { visible } = visibleExportShapes([outer]);
    expect(visible.length).toBe(3);
    expectMatchesShown(outer, visible);

    // keepExact keeps parametric parts and records the outer transform chain for STEP.
    const exact = expandBundles([outer], undefined, { keepExact: true });
    expect(exact.length).toBe(3);
    expect(exact[0]!.kind).toBe("tube");
    expect(exportBundleOriginOf(exact[0]!)?.outer?.length).toBe(1);
  });

  it("keeps threads parametric and matches what is drawn (groupedThreadAtStretch)", () => {
    const b = stretchShape(makeBundle([makeAsset("thread", 0, 0), makeAsset("box", 35, 0)], "withThread"), 1.25, 1.25, 1.25);
    const { visible } = visibleExportShapes([b]);
    expect(visible.length).toBe(2);
    expect(visible[0]!.kind).toBe("thread");
    expect(visible[1]!.kind).toBe("box");
    expectMatchesShown(b, visible);
  });

  it("respects multicolor: false on resized bundles", () => {
    const b = canonicalizeShape({
      ...stretchShape(makeBundle([makeAsset("tube", -15, 0, { color: "#d41721" }), makeAsset("tube", 15, 0, { color: "#2ecc71" })]), 1.2, 1.2, 1.2),
      multicolor: false,
      color: "#3498db",
    });
    const { visible } = visibleExportShapes([b]);
    expect(visible.map((s) => s.color)).toEqual(["#3498db", "#3498db"]);
    expectMatchesShown(b, visible);
  });
});
