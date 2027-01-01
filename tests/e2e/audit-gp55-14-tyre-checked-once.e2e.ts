import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { wheelPresetFields } from "@/lib/modelWheel";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The exact body of a tyre with a tread (Discussion #2875) has thousands of faces, and the kernel takes seconds over each
 * look at its validity or volume. It was checked and measured several times over on the way into a STEP
 * file, each time the same body. Once is enough.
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

/** More faces than any piece has that the tyre is put together from. */
const FACES = 40;

let cad: OcctKernel;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function tyre(): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "tyre")!;
  return makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { ...wheelPresetFields("tractor", "tyre"), tyreTread: "mud", tyreTreadCount: 20, tyreTreadRows: 1, tyreTreadAngle: 0, tyreRings: 0, tyreText: "" } as Partial<WorkplaneShape>) as WorkplaneShape;
}

/** How often the kernel was asked whether a body of more than FACES faces is valid, and how large it is. */
async function questions(work: () => unknown) {
  const asked = { valid: 0, volume: 0 };
  const large = (shape: ShapeHandle) => cad.subShapeCount(shape, "face") > FACES;
  const isValid = cad.isValid.bind(cad);
  const getVolume = cad.getVolume.bind(cad);
  const spies = [
    vi.spyOn(cad, "isValid").mockImplementation((shape) => { if (large(shape)) asked.valid += 1; return isValid(shape); }),
    vi.spyOn(cad, "getVolume").mockImplementation((shape) => { if (large(shape)) asked.volume += 1; return getVolume(shape); }),
  ];
  try {
    await work();
  } finally {
    spies.forEach((spy) => spy.mockRestore());
  }
  return asked;
}

describe("Audit gp55-14: a tyre's exact body is checked once", () => {
  it("asks for validity and volume once while building, and the body in the file once", async () => {
    const shape = tyre();
    const part = cadModifierEnclosureForShape(shape)!;
    let solid: ShapeHandle | null = null;
    expect(await questions(() => { solid = enclosurePartSolid(cad, part); })).toEqual({ valid: 1, volume: 1 });
    expect(cad.isSolid(solid!)).toBe(true);
    expect(cad.isValid(solid!)).toBe(true);
    const volume = cad.getVolume(solid!);
    expect(volume).toBeGreaterThan(0);
    cad.release(solid!);

    const { exportShapesToStep } = await import("@/lib/stepExport");
    // The second time it is the body read back from the finished file (lib/stepReadBack.ts).
    let file: Awaited<ReturnType<typeof exportShapesToStep>> | null = null;
    expect(await questions(async () => { file = await exportShapesToStep([shape]); })).toEqual({ valid: 2, volume: 1 });
    expect(file!.skipped).toEqual([]);
    const read = cad.importStep(await file!.blob.text());
    expect(cad.isValid(read)).toBe(true);
    expect(cad.subShapeCount(read, "solid")).toBe(1);
    expect(Math.abs(cad.getVolume(read) / volume - 1)).toBeLessThan(1e-6);
    cad.release(read);
  }, 120_000);

  it("still checks a tyre that was stretched after it was built", async () => {
    const shape = tyre();
    const part = cadModifierEnclosureForShape({ ...shape, width: shape.width * 1.2 })!;
    expect(part.kind === "tyre" && part.stretch).toBeTruthy();
    const asked = await questions(() => cad.release(enclosurePartSolid(cad, part)));
    expect(asked.valid).toBeGreaterThanOrEqual(2);
    expect(asked.volume).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
