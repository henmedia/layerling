import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { brickSolid } from "@/lib/brickSolid";
import { brickManifold } from "@/lib/brickGeometry";
import type { BrickFields } from "@/lib/brick";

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

let cad: OcctKernel;
let rt: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  rt = await manifoldModule();
  rt.setup();
  rememberManifoldRuntime(rt);
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

describe("audit gp18-11: brickV2 hollow pinHole & cone speedup", () => {
  const cases: { name: string; fields: BrickFields }[] = [
    { name: "pinHole 5x6 hollow", fields: { brickType: "pinHole", brickLength: 5, brickWidth: 6, brickPlates: 3, brickHollow: true, brickV2: true } },
    { name: "pinHole 8x5 hollow", fields: { brickType: "pinHole", brickLength: 8, brickWidth: 5, brickPlates: 3, brickHollow: true, brickV2: true } },
    { name: "pinHole 20x2 hollow", fields: { brickType: "pinHole", brickLength: 20, brickWidth: 2, brickPlates: 3, brickHollow: true, brickV2: true } },
    { name: "cone 10x10 hollow", fields: { brickType: "cone", brickLength: 10, brickWidth: 10, brickPlates: 3, brickHollow: true, brickV2: true } },
  ];

  for (const { name, fields } of cases) {
    it(`${name} builds in time and matches display mesh volume`, () => {
      const mark = cad.checkpoint();
      try {
        const t0 = performance.now();
        const solid = brickSolid(cad, fields);
        const ms = performance.now() - t0;
        const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
        expect(solids.length, name).toBe(1);
        // Wall clock on a loaded machine: only the pin-hole cases have a wide margin (old path 12.6-65 s, new 0.8-2.3 s);
        // the cone (10.3 -> 5.6 s) is checked for a valid body only.
        if (fields.brickType === "pinHole") expect(ms, `${name} took ${Math.round(ms)} ms`).toBeLessThan(10_000);

        const vol = cad.getVolume(solid);
        const mesh = brickManifold(rt, fields);
        const meshVol = mesh.volume();
        mesh.delete();
        expect(Math.abs(vol - meshVol) / meshVol, `${name} vol ${vol} vs mesh ${meshVol}`).toBeLessThan(0.015);
      } finally {
        cad.releaseSince(mark);
      }
    });
  }
});
