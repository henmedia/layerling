import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnclosureForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { meshForShape } from "@/lib/editorMeshCore";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { lithophaneFrameFor, lithophaneStandFor } from "@/lib/lithophane/edit";
import { lithophaneStartSize, type LithophaneSettings } from "@/lib/lithophane/settings";
import { LITHOPHANE_STAND_LIGHTS, lithophaneStandBox, lithophaneStandPlan, lithophaneStandStart, type LithophaneStandSettings } from "@/lib/lithophane/stand";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The exact bodies of a lithophane's stands (Discussion #2976) against the real OCCT kernel: one valid solid with true
 * round walls that lies where its mesh lies, in every form, with every light and at the edges of the settings, turned
 * and mirrored too, and the way out to STEP and back.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let stepSourceForShape: typeof import("@/lib/stepExport").stepSourceForShape;
let cad: OcctKernel;

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  ({ exportShapesToStep, stepSourceForShape } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

const placed = (made: Partial<WorkplaneShape>, extra: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ id: "body", name: "Body", color: "#8a6f55", x: 0, z: 0, elevation: 0, rotation: 0, ...made, ...extra } as WorkplaneShape);

function stand(settings: LithophaneStandSettings, extra: Partial<WorkplaneShape> = {}) {
  const box = lithophaneStandBox({ ...lithophaneStandStart(settings), ...extra, lithophaneStand: settings });
  return placed({ kind: "lithophaneStand", lithophaneStand: settings }, { ...extra, ...box, size: Math.max(box.width, box.depth) });
}

function lithophane(settings: LithophaneSettings) {
  const box = lithophaneStartSize(settings);
  return placed({ kind: "lithophane", lithophane: settings, ...box, size: Math.max(box.width, box.depth) });
}

function facesOf(solid: ShapeHandle) {
  const counts: Record<string, number> = {};
  for (const face of cad.getSubShapes(solid, "face")) {
    const kind = cad.surfaceType(face);
    counts[kind] = (counts[kind] ?? 0) + 1;
    cad.release(face);
  }
  return counts;
}

function checkExact(shape: WorkplaneShape, name: string) {
  expect(stepSourceForShape(shape), name).toBe("enclosure");
  const mesh = meshForShape(shape)!;
  const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
  const part = cadModifierEnclosureForShape(shape)!;
  const built = enclosurePartSolid(cad, part);
  const solid = applyCadTransform(cad, built, part.transform);
  try {
    expect(cad.isValid(solid), name).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected), name).toBeNull();
    expect(Math.abs(cad.getVolume(solid)) / Math.abs(expected.volume), name).toBeCloseTo(1, 2);
    return facesOf(solid);
  } finally {
    if (solid !== built) cad.release(solid);
    cad.release(built);
  }
}

describe("a lithophane's exact stand (Discussion #2976)", () => {
  it("builds a bar out of plane faces alone, straight and leaning", () => {
    for (const lean of [0, 8, 25]) expect(checkExact(stand({ lean }), `lean ${lean}`)).toEqual({ plane: 12 });
    checkExact(stand({ lean: 25, wall: 15, grip: 30, play: 2 }, { width: 10, depth: 10, height: 4 }), "the widest slot in the smallest box");
  });

  it("builds a round base with true round walls, for every light", () => {
    for (const light of LITHOPHANE_STAND_LIGHTS) {
      const faces = checkExact(stand({ form: "round", light }), light);
      // The outside, the groove's two walls and the pocket; under a socket the hollow foot as well.
      expect(faces.cylinder, light).toBe(light === "none" ? 3 : light === "e27" || light === "e14" ? 5 : 4);
      expect(Object.keys(faces).sort(), light).toEqual(["cylinder", "plane"]);
    }
  });

  it("builds a square base with round corners, at the edges of its settings too", () => {
    for (const light of LITHOPHANE_STAND_LIGHTS) checkExact(stand({ form: "square", light }), light);
    for (const form of ["round", "square"] as const) {
      checkExact(stand({ form, wall: 0.8, play: 0, grip: 2, corner: 6 }), `${form}, the thinnest wall`);
      checkExact(stand({ form, wall: 15, play: 2, grip: 30, corner: 100 }), `${form}, the thickest wall`);
      checkExact(stand({ form, light: "own", opening: 200 }, { width: 300, depth: 300, height: 60 }), `${form}, the largest pocket`);
    }
  });

  it("lies where its mesh lies when it is turned, tilted, mirrored and moved", () => {
    const at = { x: 18, z: -12, elevation: 4, rotation: 40, rotationX: 15, mirrorX: true };
    checkExact(stand({ lean: 12 }, at), "bar");
    checkExact(stand({ form: "square", light: "e27" }, at), "square");
    checkExact(stand({ form: "round", light: "e14" }, { ...at, mirrorX: false, mirrorZ: true }), "round");
  });

  it("goes to STEP and back with the picture frame, while the photo's relief is left out and named", async () => {
    const plate = lithophane({ detail: 1.5 }), lamp = lithophane({ form: "lamp", detail: 1.5 });
    const bodies = [lithophaneStandFor(plate)!, lithophaneStandFor(lamp)!, lithophaneFrameFor(plate)!].map((made, i) => placed({ ...made, id: `body-${i}` }));
    const alone = await exportShapesToStep([bodies[0], bodies[1]]);
    expect(alone.skipped).toEqual([]);
    expect(alone.exportedCount).toBe(2);
    const read = cad.importStep(await alone.blob.text());
    const plan = lithophaneStandPlan(bodies[1]);
    const solids = cad.getSubShapes(read, "solid");
    expect(solids).toHaveLength(2);
    // The lamp's base came back round, with a pocket for a tea light.
    const radii = solids.flatMap((solid) => cad.getSubShapes(solid, "face")).filter((face) => cad.surfaceType(face) === "cylinder").map((face) => { const box = cad.getBoundingBox(face, true); return (box.xmax - box.xmin) / 2; });
    expect(radii.some((radius) => Math.abs(radius - 20) < 0.01)).toBe(true);
    expect(radii.some((radius) => Math.abs(radius - plan.width / 2) < 0.01)).toBe(true);

    const all = await exportShapesToStep([plate, ...bodies]);
    expect(all.exportedCount).toBe(3);
    expect(all.skipped).toHaveLength(1);
    expect(all.skipped[0]).toMatchObject({ name: "Body" });
  });

  it("has edges that can be rounded", () => {
    const part = cadModifierEnclosureForShape(stand({ form: "round" }))!;
    const built = enclosurePartSolid(cad, part);
    const rim = cad.getSubShapes(built, "edge").find((edge) => {
      const box = cad.getBoundingBox(edge, true);
      return Math.abs(box.ymin) < 1e-3 && Math.abs(box.ymax) < 1e-3 && box.xmax - box.xmin > 80;
    });
    const rounded = cad.fillet(built, [rim!], 1);
    expect(cad.isValid(rounded)).toBe(true);
    expect(cad.getVolume(rounded)).toBeLessThan(cad.getVolume(built));
  });
});
