import ManifoldModule from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { applyCadTransform } from "@/lib/cadModifierRuntime";
import { cadModifierEnergyChainForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { DEFAULT_ENERGY_CHAIN, normalizeEnergyChain } from "@/lib/energyChain";
import { energyChainShape } from "@/lib/editorEnergyChain";
import { energyChainPartSolid } from "@/lib/energyChainSolid";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ungroupedParts } from "@/lib/ungroupAllLevels";
import type { WorkplaneShape } from "@/types/layerling";

const manifold = vi.hoisted(() => ({ runtime: null as unknown }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => manifold.runtime,
}));

let cad: OcctKernel;
beforeAll(async () => {
  const runtime = await ManifoldModule();
  runtime.setup();
  manifold.runtime = runtime;
  rememberManifoldRuntime(runtime);
  cad = await OcctKernel.init({
    wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm"),
  });
});

function worldMesh(part: WorkplaneShape) {
  const positions = part.importedMesh!.positions;
  const vertices: Array<[number, number, number]> = [];
  const faces: Array<[number, number, number]> = [];
  for (let i = 0; i < positions.length; i += 3) {
    vertices.push([positions[i] + part.x, positions[i + 1] + (part.elevation ?? 0), positions[i + 2] + part.z]);
  }
  for (let i = 0; i < vertices.length; i += 3) faces.push([i, i + 1, i + 2]);
  return { vertices, faces };
}

describe("Audit gp29-01: energyChainSolid handle cleanup and kernel fault propagation", () => {
  it("releases all intermediate OCCT handles during cold and warm builds while preserving exact solids", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, size: "10x15", pinPlay: 0.25, windows: true, links: 2, ends: true })!);
    const seen = new Set<string>();
    const liveBefore = new Set<number>();

    const origRelease = cad.release.bind(cad);
    const released = new Set<number>();
    const releaseSpy = vi.spyOn(cad, "release").mockImplementation((h) => {
      released.add(h as unknown as number);
      return origRelease(h);
    });

    try {
      for (const part of ungroupedParts(chain)) {
        const piece = part.energyChainPart!.piece;
        if (seen.has(piece)) continue;
        seen.add(piece);
        const exact = cadModifierEnergyChainForShape(part)!;
        // Unique key so we always exercise the cold build path in this test.
        const coldPart = { ...exact, key: `${exact.key}-handle-audit-${piece}` };

        released.clear();
        const markCold = cad.checkpoint();
        const solidCold = energyChainPartSolid(cad, coldPart);
        const afterCold = cad.checkpoint();
        const createdCold = afterCold - markCold;
        // Every intermediate handle except the returned solid must have been released.
        const leakedCold = createdCold - 1 - released.size;
        expect(leakedCold, `${piece} cold leaked handles (created=${createdCold}, released=${released.size})`).toBe(0);

        // Warm cache hit should also release any wrapper handle and leave only the returned solid live.
        released.clear();
        const markWarm = cad.checkpoint();
        const solidWarm = energyChainPartSolid(cad, coldPart);
        const afterWarm = cad.checkpoint();
        const leakedWarm = (afterWarm - markWarm) - 1 - released.size;
        expect(leakedWarm, `${piece} warm leaked handles`).toBe(0);

        // Placed solid still matches mesh and is valid.
        const placed = applyCadTransform(cad, solidWarm, exact.transform);
        expect(cad.isValid(placed), piece).toBe(true);
        const wm = worldMesh(part);
        expect(cadProfileSolidMismatch(cad, placed, cadProfileExpectation(wm.vertices, wm.faces)), piece).toBeNull();
        expect(cad.getVolume(solidWarm)).toBeCloseTo(cad.getVolume(solidCold), 6);

        liveBefore.add(solidCold as unknown as number);
        if (placed !== solidWarm) origRelease(placed);
        origRelease(solidCold);
        origRelease(solidWarm);
      }
      expect(seen.size).toBe(4);
    } finally {
      releaseSpy.mockRestore();
    }
  }, 120_000);

  it("rethrows WASM kernel memory faults from cached fromBREP instead of falling through", async () => {
    const chain = await energyChainShape(normalizeEnergyChain({ ...DEFAULT_ENERGY_CHAIN, links: 2, ends: true })!);
    const door = ungroupedParts(chain).find((p) => p.energyChainPart?.piece === "door")!;
    const exact = { ...cadModifierEnergyChainForShape(door)!, key: "audit-gp29-01-fault-door" };
    // Prime cache
    const first = energyChainPartSolid(cad, exact);
    cad.release(first);

    const spy = vi.spyOn(cad, "fromBREP").mockImplementationOnce(() => {
      throw new Error("Aborted(OOM)");
    });
    try {
      expect(() => energyChainPartSolid(cad, exact)).toThrow("Aborted(OOM)");
    } finally {
      spy.mockRestore();
    }
  });

  it("wraps energyChain reconstruction in cadModifier.worker with withSolidHandles and releaseSince", () => {
    const source = readFileSync(resolve("apps/web/src/workers/cadModifier.worker.ts"), "utf8");
    const start = source.indexOf("if (part.energyChain)");
    expect(start).toBeGreaterThan(-1);
    const nextBranch = source.indexOf("if (part.enclosure)", start);
    expect(nextBranch).toBeGreaterThan(start);
    const block = source.slice(start, nextBranch);
    expect(block).toContain("withSolidHandles");
    expect(block).toContain("releaseSince(cad, mark)");
  });
});
