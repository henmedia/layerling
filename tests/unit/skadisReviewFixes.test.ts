import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { createSkadisGeometry, skadisLabelPlan } from "@/lib/skadisGeometry";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape } from "@/lib/shapeCatalog";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";

// The review of PR #2447 (merged): what a request names for the Wall-System, a pin rack on a narrow plate, and a label holder at its largest.

describe("Wall-System, review of PR #2447", () => {
  beforeAll(async () => {
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  const hookAsset = libraryShapeAssets.find((asset) => asset.id === "skadis")!;
  const bounds = (geometry: THREE.BufferGeometry) => {
    geometry.computeBoundingBox();
    return geometry.boundingBox!;
  };

  it("a new shape made from a request keeps the part and the hook's style", () => {
    const bin = makeShapeFromAsset(hookAsset, undefined, { skadisPart: "bin" });
    expect(bin.skadisPart).toBe("bin");
    const j = makeShapeFromAsset(hookAsset, undefined, { skadisHookStyle: "j", skadisArm: 50 });
    expect(j.skadisHookStyle).toBe("j");
    expect(j.skadisPart).toBeUndefined();
    // The holder's reach is part of the depth: deeper than the plain plate.
    expect(j.depth).toBeGreaterThan(makeShapeFromAsset(hookAsset).depth!);
    // A plain hook has neither mark.
    const plain = makeShapeFromAsset(hookAsset);
    expect(plain.skadisHookStyle).toBeUndefined();
    expect(plain.skadisPart).toBeUndefined();
  });

  it("a shape of a scene keeps its part", () => {
    const shape = sceneShape({ name: "Box", kind: "skadis", color: "#5f7f9a", skadisPart: "bin" });
    expect(shape.skadisPart).toBe("bin");
  });

  it("pins on a narrow plate stay within the plate's width and above its base", () => {
    const geometry = createSkadisGeometry({ width: 5, height: 13, depth: 52.4, skadisHookStyle: "pins", skadisArm: 40, skadisArmThickness: 15 } as never);
    const box = bounds(geometry);
    expect(box.min.x).toBeGreaterThanOrEqual(-2.5 - 1e-6);
    expect(box.max.x).toBeLessThanOrEqual(2.5 + 1e-6);
    expect(box.min.y).toBeGreaterThanOrEqual(-1e-6);
  });

  it("a label holder at the largest label height does not reach below the bin's base", () => {
    const base = { width: 80, height: 50, depth: 50, skadisPart: "bin" as const, skadisLabel: true };
    const maxHeight = skadisLabelPlan({ ...base, skadisLabelHeight: 999 } as never).maxHeight;
    const geometry = createSkadisGeometry({ ...base, skadisLabelHeight: maxHeight } as never);
    expect(bounds(geometry).min.y).toBeGreaterThanOrEqual(-1e-6);
  });
});
