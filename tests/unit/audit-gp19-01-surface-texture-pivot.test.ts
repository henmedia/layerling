import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { applySurfaceTexture, normalizeSurfaceTexture, surfaceTexturePositions } from "@/lib/surfaceTexture";
import { surfacePatternBundle, surfaceTexturedShape, surfaceTextureInput } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 10,
    z: -5,
    elevation: 3,
    size: 30,
    width: 30,
    depth: 20,
    height: 20,
    rotation: 25,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  });
}

function expectSameWorldPivot(actual: WorkplaneShape, expected: { x: number; y: number; z: number }) {
  const world = shapePivotWorld(actual);
  expect(world).not.toBeNull();
  expect(world!.x).toBeCloseTo(expected.x, 5);
  expect(world!.y).toBeCloseTo(expected.y, 5);
  expect(world!.z).toBeCloseTo(expected.z, 5);
}

describe("audit gp19-01: surfaceTextureShape carries rotationPivot", () => {
  const targetPivot = { x: 22, y: 12, z: -1 };
  const knurl = normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", depth: 0.6, detail: "coarse" });
  const bricks = normalizeSurfaceTexture({ pattern: "bricks", direction: "inward", depth: 0.6, detail: "coarse" });

  it("keeps the world rotationPivot on surfaceTexturedShape", () => {
    const base = makeBox();
    const withPivot = canonicalizeShape({ ...base, rotationPivot: shapePivotFromWorld(base, targetPivot) });
    const input = surfaceTextureInput(withPivot);
    const out = applySurfaceTexture(input, knurl);
    const textured = surfaceTexturedShape(withPivot, surfaceTexturePositions(out), knurl, 1);
    expect(textured).not.toBeNull();
    expectSameWorldPivot(textured!, targetPivot);
  });

  it("keeps the world rotationPivot on outward surfacePatternBundle and clears it from the body child", () => {
    const base = makeBox();
    const withPivot = canonicalizeShape({ ...base, rotationPivot: shapePivotFromWorld(base, targetPivot) });
    const out = applySurfaceTexture(surfaceTextureInput(withPivot), { ...knurl, patternPart: true });
    expect(out.part).not.toBeNull();
    const bundle = surfacePatternBundle(
      withPivot,
      surfaceTexturePositions(out),
      surfaceTexturePositions(out.part!),
      { ...knurl, patternPart: true },
      { color: "#ffffff", patternName: "Pattern" },
      1,
    );
    expect(bundle).not.toBeNull();
    expectSameWorldPivot(bundle!, targetPivot);
    expect(bundle!.groupedShapes?.[0]?.rotationPivot).toBeUndefined();
    expect(bundle!.groupedShapes?.[1]?.rotationPivot).toBeUndefined();
  });

  it("keeps the world rotationPivot on inward surfacePatternBundle", () => {
    const base = makeBox();
    const withPivot = canonicalizeShape({ ...base, rotationPivot: shapePivotFromWorld(base, targetPivot) });
    const out = applySurfaceTexture(surfaceTextureInput(withPivot), { ...bricks, patternPart: true });
    expect(out.part).not.toBeNull();
    const bundle = surfacePatternBundle(
      withPivot,
      surfaceTexturePositions(out),
      surfaceTexturePositions(out.part!),
      { ...bricks, patternPart: true },
      { color: "#ffffff", patternName: "Pattern" },
      1,
    );
    expect(bundle).not.toBeNull();
    expectSameWorldPivot(bundle!, targetPivot);
    expect(bundle!.groupedShapes?.[0]?.rotationPivot).toBeUndefined();
  });

  it("does not add rotationPivot or alter geometry for shapes without one", () => {
    const plain = makeBox();
    const out = applySurfaceTexture(surfaceTextureInput(plain), { ...knurl, patternPart: true });
    const textured = surfaceTexturedShape(plain, surfaceTexturePositions(out), knurl, 1)!;
    const bundle = surfacePatternBundle(
      plain,
      surfaceTexturePositions(out),
      surfaceTexturePositions(out.part!),
      { ...knurl, patternPart: true },
      { color: "#ffffff", patternName: "Pattern" },
      1,
    )!;
    expect("rotationPivot" in textured).toBe(false);
    expect("rotationPivot" in bundle).toBe(false);
    expect("rotationPivot" in bundle.groupedShapes![0]).toBe(false);
    expect(meshForShape(textured).faces.length).toBeGreaterThan(0);
  });
});
