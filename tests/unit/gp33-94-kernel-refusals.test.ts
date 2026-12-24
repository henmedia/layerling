import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { hollowAskOf, KernelRefusals } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const catalog = (kind: string, over: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!), hole: false, ...over } as WorkplaneShape);

describe("what the kernel refused to hollow (gp33-94)", () => {
  const egg = () => catalog("egg", { eggParts: "slip" });

  it("is remembered for a parametric body: with this wall, these sides and these edges", () => {
    const refusals = new KernelRefusals();
    refusals.add(egg(), 0.6, "none", {}, { message: TOO_THICK_MESSAGE });
    expect(refusals.find(egg(), 0.6, "none")).toMatchObject({ message: TOO_THICK_MESSAGE, meshToo: false });
    // Moved, renamed and in another colour it is the same body.
    expect(refusals.has({ ...egg(), id: "other", x: 30, z: -4, elevation: 5, color: "#123456", name: "Egg 2" }, 0.6, "none")).toBe(true);
    // Whatever else is built in, the walls come first.
    expect(refusals.has(egg(), 0.6, "none", hollowAskOf(0.6, "none", "round", { stack: 4 }))).toBe(true);
    for (const [body, wall, openings, edges] of [
      [egg(), 0.2, "none", "round"], [egg(), 0.7, "none", "round"], [egg(), 0.6, "bottom", "round"], [egg(), 0.6, "none", "sharp"],
      [catalog("egg", { eggParts: "slip", eggWall: 3 }), 0.6, "none", "round"], [catalog("egg", { eggParts: "slip", rotationX: 90 }), 0.6, "none", "round"],
    ] as const) expect(refusals.has(body, wall, openings, { edges })).toBe(false);
    // "At no wall" too: a body of many faces has no time left for a thin wall.
    refusals.add(egg(), 1, "none");
    expect(refusals.has(egg(), 1, "none")).toBe(true);
    expect(refusals.has(egg(), 0.9, "none")).toBe(false);
  });

  it("with a floor of its own says nothing about the body without it", () => {
    const refusals = new KernelRefusals();
    const box = catalog("box");
    refusals.add(box, 1, "top", hollowAskOf(1, "top", "round", { floor: 3 }));
    expect(refusals.has(box, 1, "top", hollowAskOf(1, "top", "round", { floor: 3 }))).toBe(true);
    expect(refusals.has(box, 1, "top", hollowAskOf(1, "top", "round", {}))).toBe(false);
    expect(refusals.has(box, 1, "top", hollowAskOf(1, "top", "round", { floor: 4 }))).toBe(false);
  });

  /** A tetrahedron: a mesh of few faces. */
  const mesh = () => {
    const [a, b, c, d] = [[0, 0, 0], [30, 0, 0], [0, 0, 30], [0, 30, 0]];
    return splitShapeFromWorldPositions(catalog("box"), [a, b, c, a, d, b, a, c, d, b, d, c].flat(), "mesh", "Mesh")!;
  };

  it("counts for a mesh hollowed level by level by its open sides, not for the mesh as such", () => {
    const refusals = new KernelRefusals();
    const body = mesh();
    refusals.add(body, 2, "top", {}, { message: TOO_THICK_MESSAGE, byLevels: true });
    expect(refusals.has(body, 2, "top")).toBe(true);
    expect(refusals.has(body, 5, "top")).toBe(true);
    // The kernel said "too thick": a thinner wall, or another side, may come out exact.
    expect(refusals.has(body, 1, "top")).toBe(false);
    expect(refusals.has(body, 2, "bottom")).toBe(false);
    refusals.add(body, 2, "bottom", {}, { message: "Timed out waiting for the CAD worker", byLevels: true });
    expect(refusals.has(body, 0.5, "bottom")).toBe(true);
    refusals.add(body, 2, "none");
    expect(refusals.has(body, 0.5, "none")).toBe(true);
  });

  it("counts for its own wall alone where the kernel has the body exactly, as time may have run out before a thin one", () => {
    const refusals = new KernelRefusals();
    const step = mesh();
    step.importedMesh = { ...step.importedMesh!, brepStep: "ISO-10303-21; ..." };
    refusals.add(step, 2, "top");
    expect(refusals.has(step, 2, "top")).toBe(true);
    expect(refusals.has(step, 0.5, "top")).toBe(false);
  });

  it("knows where the mesh gave no walls either, for that wall alone", () => {
    const refusals = new KernelRefusals();
    const body = mesh();
    refusals.add(body, 9, "none", {}, { meshToo: true });
    expect(refusals.find(body, 9, "none")?.meshToo).toBe(true);
    expect(refusals.find(body, 1, "none")).toBeNull();
    // The kernel is not asked for a floor on top of those walls either, but the mesh is.
    expect(refusals.find(body, 9, "none", hollowAskOf(9, "none", "round", { floor: 1 }))).toMatchObject({ message: CANNOT_HOLLOW_MESSAGE, meshToo: false });
    refusals.add(body, 1, "none", {}, { message: CANNOT_HOLLOW_MESSAGE });
    expect(refusals.find(body, 9, "none")?.meshToo).toBe(true);
    expect(refusals.find(body, 1, "none")?.meshToo).toBe(false);
  });
});
