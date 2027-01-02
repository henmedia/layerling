// The tests of energyChainExact.part1.test.ts to part4.test.ts, which share them out via partOfTests.ts.
import ManifoldModule from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "./partOfTests";
const it = itOfPart([1, 2, 3, 4]);
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnergyChainForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { stepSourceForShape } from "@/lib/stepExport";
import type { EnergyChainSettings, WorkplaneShape } from "@/types/layerling";

/*
 * The energy chain's pieces as exact CAD bodies (Discussion #2032): built from the same outlines, boxes and cylinders as
 * their meshes, every round a true arc, one valid solid each, placed where the mesh lies.
 */

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: async () => manifold.runtime }));

let cad: OcctKernel;
beforeAll(async () => {
  const runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
});

const settings = (patch: Partial<EnergyChainSettings>) => normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, ...patch })!;

function worldMesh(part: WorkplaneShape) {
  const positions = part.importedMesh!.positions;
  const vertices: Array<[number, number, number]> = [];
  const faces: Array<[number, number, number]> = [];
  for (let i = 0; i < positions.length; i += 3) vertices.push([positions[i] + part.x, positions[i + 1] + (part.elevation ?? 0), positions[i + 2] + part.z]);
  for (let i = 0; i < vertices.length; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

describe("energy chain exact bodies", () => {
  for (const [size, windows, pinPlay] of [["10x15", false, 0.3], ["10x15", true, 0.2], ["15x20", false, 0.4], ["15x20", true, 0.3]] as const) {
    it(`${size}${windows ? " with windows" : ""}, ${pinPlay} mm pin play: every kind of piece is one valid solid matching its mesh, and goes to STEP exact`, async () => {
      const chain = await energyChainShape(settings({ size, windows, pinPlay, links: 2 }));
      const seen = new Set<string>();
      for (const part of chain.groupedShapes!) {
        const piece = part.energyChainPart!.piece;
        if (seen.has(piece)) continue;
        seen.add(piece);
        const exact = cadModifierEnergyChainForShape(part);
        expect(exact, piece).not.toBeNull();
        const placed = applyCadTransform(cad, energyChainPartSolid(cad, exact!), exact!.transform);
        try {
          expect(cad.isValid(placed), piece).toBe(true);
          const mesh = worldMesh(part);
          expect(cadProfileSolidMismatch(cad, placed, cadProfileExpectation(mesh.vertices, mesh.faces)), piece).toBeNull();
          expect(stepSourceForShape(part), piece).toBe("energyChain");
        } finally {
          cad.release(placed);
        }
      }
      expect([...seen].sort()).toEqual(["door", "end", "link", "start"]);
    }, 300000);
  }

  it("has its exact bodies before the 2D kernel has loaded, as after opening a file", async () => {
    const chain = await energyChainShape(settings({ links: 2, pinPlay: 0.25 }));
    // Settings whose pieces were never made here, so nothing comes from the kept ones.
    const cold = chain.groupedShapes!.map((part) => ({ ...part, energyChainPart: { ...part.energyChainPart!, settings: settings({ links: 2, pinPlay: 0.35 }) } }));
    rememberManifoldRuntime(null as never);
    try {
      for (const part of cold) expect(stepSourceForShape(part), part.energyChainPart!.piece).toBe("energyChain");
    } finally {
      rememberManifoldRuntime(manifold.runtime as never);
    }
  }, 300000);
});
