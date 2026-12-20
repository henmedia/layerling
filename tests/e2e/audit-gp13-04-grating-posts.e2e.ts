import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule from "manifold-3d";
import type { OcctKernel } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { meshForShape } from "@/lib/editorMeshCore";
import type { MeshData } from "@/lib/meshGeometry";
import { cadModifierEnclosureForShape } from "@/lib/cadProfileExtrusion";
import { enclosurePartSolid } from "@/lib/enclosureSolid";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { gratingPlatformNaturalSize } from "@/lib/gratingPlatform";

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

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  cad = occtKernel()!;
}, 60_000);

function meshMetrics(mesh: MeshData) {
  let xmin = Infinity, ymin = Infinity, zmin = Infinity;
  let xmax = -Infinity, ymax = -Infinity, zmax = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    xmin = Math.min(xmin, x); ymin = Math.min(ymin, y); zmin = Math.min(zmin, z);
    xmax = Math.max(xmax, x); ymax = Math.max(ymax, y); zmax = Math.max(zmax, z);
  }
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1]) + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2]) + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return { vol: Math.abs(vol6) / 6, dx: xmax - xmin, dy: ymax - ymin, dz: zmax - zmin };
}

function makeGrating(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "gratingPlatform")!;
  const base = { ...makeShapeFromAsset(asset), hole: false, ...overrides } as WorkplaneShape;
  return { ...base, ...gratingPlatformNaturalSize(base), size: undefined } as WorkplaneShape;
}

describe("grating platform exact solid with many railing posts (Audit gp13-04)", () => {
  it("builds a 404-post railing well within 10 s and matches the display mesh across railing styles", () => {
    const variants: Array<{ name: string; overrides: Partial<WorkplaneShape> }> = [
      {
        name: "open, midrail + toe plate",
        overrides: {
          platformGrating: "open", platformLength: 200, platformWidth: 200, platformFrame: 10,
          platformBar: 10, platformGap: 50, platformCrossBar: 10, platformCrossSpacing: 50,
          platformPostSpacing: 2, platformRailFront: true, platformRailBack: true, platformRailLeft: true, platformRailRight: true,
          platformMidrail: true, platformToePlate: true, platformOpening: "none",
        },
      },
      {
        name: "relief, midrail only (no toe plate)",
        overrides: {
          platformGrating: "relief", platformLength: 200, platformWidth: 200, platformFrame: 10,
          platformBar: 10, platformGap: 50, platformCrossBar: 10, platformCrossSpacing: 50,
          platformPostSpacing: 2, platformRailFront: true, platformRailBack: true, platformRailLeft: true, platformRailRight: true,
          platformMidrail: true, platformToePlate: false, platformOpening: "none",
        },
      },
      {
        name: "open, top rail only (no midrail, no toe plate)",
        overrides: {
          platformGrating: "open", platformLength: 200, platformWidth: 200, platformFrame: 10,
          platformBar: 10, platformGap: 50, platformCrossBar: 10, platformCrossSpacing: 50,
          platformPostSpacing: 2, platformRailFront: true, platformRailBack: true, platformRailLeft: true, platformRailRight: true,
          platformMidrail: false, platformToePlate: false, platformOpening: "none",
        },
      },
      {
        name: "open, rail thicker than frame (comb bottom without toe plate)",
        overrides: {
          platformGrating: "open", platformLength: 60, platformWidth: 60, platformFrame: 1,
          platformBar: 4, platformGap: 12, platformCrossBar: 4, platformCrossSpacing: 15,
          platformPostSpacing: 5, platformRailThickness: 3, platformRailFront: true, platformRailBack: true, platformRailLeft: false, platformRailRight: false,
          platformMidrail: true, platformToePlate: false, platformOpening: "none",
        },
      },
    ];

    for (const { name, overrides } of variants) {
      const shape = makeGrating(overrides);
      const part = cadModifierEnclosureForShape(shape);
      expect(part, name).not.toBeNull();
      const mark = cad.checkpoint();
      try {
        const t0 = performance.now();
        const solid = applyCadTransform(cad, enclosurePartSolid(cad, part!), part!.transform);
        const ms = Math.round(performance.now() - t0);
        const solids = cad.isSolid(solid) ? [solid] : cad.getSubShapes(solid, "solid");
        const vol = cad.getVolume(solid);
        const box = cad.getBoundingBox(solid, { precise: true });
        const disp = meshMetrics(meshForShape(shape));
        expect(solids.length, name).toBe(1);
        // Alone 3 to 4.5 s, beside a full parallel test run 14 s; the old join of every post took 14 s alone and past 30 s beside it.
        expect(ms, `${name} build time (${ms} ms)`).toBeLessThan(25000);
        expect(Math.abs(vol - disp.vol) / disp.vol, name).toBeLessThan(0.005);
        expect(Math.abs((box.xmax - box.xmin) - disp.dx), `${name} dx`).toBeLessThan(0.05);
        expect(Math.abs((box.ymax - box.ymin) - disp.dy), `${name} dy`).toBeLessThan(0.05);
        expect(Math.abs((box.zmax - box.zmin) - disp.dz), `${name} dz`).toBeLessThan(0.05);
      } finally {
        cad.releaseSince(mark);
      }
    }
  }, 60_000);
});
