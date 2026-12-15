import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { torusSectionGeometry } from "@/lib/torusGeometry";

/*
 * A hollow spindle torus cut open at the top (tube angle below 360) whose hollow reaches over the axis falls into two
 * pieces outside the axis: the band round the bottom and a sliver at the inner end of the cut. The exact body refused
 * it ("could not be built as one body"), so the STEP export had no solid to write.
 */

(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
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
let occtKernel: typeof import("@/lib/brepKernel").occtKernel;
let torusSolid: typeof import("@/lib/cadTorus").torusSolid;

beforeAll(async () => {
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ torusSolid } = await import("@/lib/cadTorus"));
  const kernelModule = await import("@/lib/brepKernel");
  occtKernel = kernelModule.occtKernel;
  await kernelModule.loadBrepWithOcct();
});

function meshVolume(geometry: ReturnType<typeof torusSectionGeometry>) {
  const p = geometry.getAttribute("position");
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [i, i + 1, i + 2].flatMap((k) => [p.getX(k), p.getY(k), p.getZ(k)]);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

describe("audit gp4-10: a hollow spindle torus cut open into two pieces", () => {
  it.each([
    [2, 5, 300, 3, 180],
    [2, 5, 300, 3, 360],
    [4, 5, 300, 4.5, 270],
  ])("builds R %s, tube %s, %s degrees, hollow %s, ring %s as two valid solids the size of the mesh", (major, tube, angle, cavity, ring) => {
    const cad = occtKernel()!;
    const body = torusSolid(cad, major, tube, angle, cavity, ring);
    const solids = cad.getSubShapes(body, "solid");
    expect(solids.length).toBe(2);
    for (const solid of solids) expect(cad.isValid(solid)).toBe(true);
    const mesh = torusSectionGeometry(major, tube, cavity, angle, 64, 128, ring);
    // The mesh's chords lie a little inside the true surface.
    expect(meshVolume(mesh) / cad.getVolume(body)).toBeGreaterThan(0.99);
    expect(meshVolume(mesh) / cad.getVolume(body)).toBeLessThan(1.0001);
    mesh.dispose();
    cad.release(body);
  });

  it("writes it to the STEP file as its two solids", async () => {
    // Tube 16 about a ring of 4, the wall 10 mm: the hollow (6) reaches over the axis, its inner end does not.
    const shape = {
      id: "t", name: "Torus", kind: "torus", color: "#888888", x: 0, z: 0, elevation: 0, rotation: 0,
      width: 40, depth: 40, size: 40, height: 32, torusTubeRatio: 0.8, torusAngle: 300, torusHollow: true, torusWall: 10, torusRingAngle: 180,
    } as WorkplaneShape;
    const { blob, exportedCount, skipped } = await exportShapesToStep([shape]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    expect(((await blob.text()).match(/MANIFOLD_SOLID_BREP/g) ?? []).length).toBe(2);
  });
});
