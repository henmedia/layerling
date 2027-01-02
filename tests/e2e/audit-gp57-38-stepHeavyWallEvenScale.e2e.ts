import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { expect, it, vi } from "vitest";
import { heldByMesh } from "@/lib/cadQuickVolume";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A STEP file with a heavy freeform wall, scaled evenly and turned, exported as STEP again. Only the unevenly stretched body
 * was placed in one step; this one was scaled, moved and turned one after the other, and came back from its own file invalid.
 */

vi.mock("@/lib/brepKernel", async () => {
  const brep = { ...(await import("brepjs")) };
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

it("an imported heavy wall scaled evenly and turned comes back from its STEP file valid and whole", async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  const { exportShapesToStep } = await import("@/lib/stepExport");
  await loadBrepWithOcct();
  const cad = occtKernel()!;
  const fixture = join(dirname(fileURLToPath(import.meta.url)), "../fixtures/smooth-loft-sideways-3296-shrunk.brep.gz");
  const wall = cad.fromBREP(gunzipSync(readFileSync(fixture)).toString("utf8"));
  const box = cad.getBoundingBox(wall);
  const [width, depth, height] = [box.xmax - box.xmin, box.zmax - box.zmin, box.ymax - box.ymin];
  const body = cad.translate(wall, -(box.xmin + box.xmax) / 2, -box.ymin, -(box.zmin + box.zmax) / 2);
  const held = heldByMesh(cad, body)!.volume;
  const { positions, indices } = cad.tessellate(cad.copy(body), { linearDeflection: 0.1, angularDeflection: 0.5 });
  const shape = {
    id: "wall", name: "wall", kind: "mesh", color: "#3b82f6", x: 10, z: -5, elevation: 2, rotation: 30,
    size: depth * 1.1, width: width * 1.1, depth: depth * 1.1, height: height * 1.1,
    importedMesh: {
      positions: Array.from(positions), indices: Array.from(indices), triangleCount: indices.length / 3,
      baseWidth: width, baseDepth: depth, baseHeight: height, brepStep: cad.exportStep(body),
    },
  } as unknown as WorkplaneShape;

  const before = cad.shapeCount;
  const { blob, skipped } = await exportShapesToStep([shape]);
  expect(skipped).toEqual([]);
  expect(cad.shapeCount).toBe(before);
  const back = cad.importStep(await blob.text());
  expect(cad.isValid(back)).toBe(true);
  expect(cad.subShapeCount(back, "face")).toBe(cad.subShapeCount(body, "face"));
  expect(Math.abs(heldByMesh(cad, back)!.volume / (held * 1.1 ** 3) - 1)).toBeLessThan(0.005);
});
