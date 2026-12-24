import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, resolve } from "node:path";
import { FRENCH_CLEAT_DEFAULTS, FRENCH_CLEAT_TIP, frenchCleatSection, normalizeFrenchCleatSettings } from "@/lib/frenchCleat";
import type { FrenchCleatSettings, WorkplaneShape } from "@/types/layerling";

/*
 * The French cleat (Discussion #1625) through the REAL mesh kernel (Manifold) and the REAL STEP exporter on OpenCascade:
 * each rail is one solid body with the volume of its section less its screw holes, and goes out as an exact one.
 */

// The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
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

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let manifoldFromMeshData: typeof import("@/lib/editorBooleans").manifoldFromMeshData;
let exportSolidVolume: typeof import("@/lib/editorBooleans").exportSolidVolume;
let meshCore: typeof import("@/lib/editorMeshCore");
let frenchCleat: typeof import("@/lib/editorFrenchCleat");

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ manifoldFromMeshData, exportSolidVolume } = await import("@/lib/editorBooleans"));
  meshCore = await import("@/lib/editorMeshCore");
  frenchCleat = await import("@/lib/editorFrenchCleat");
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

/** The solid parts joined and the holes taken out of them, as the editor makes a group: volume and separate bodies. */
async function made(parts: WorkplaneShape[]) {
  const runtime = await meshCore.getManifoldRuntime();
  const solidsOf = (hole: boolean) => parts.filter((part) => Boolean(part.hole) === hole).map((part) => manifoldFromMeshData(runtime, meshCore.meshForShape(part)));
  const solids = solidsOf(false);
  const holes = solidsOf(true);
  const union = runtime.Manifold.union(solids);
  const cut = holes.length ? union.subtract(runtime.Manifold.union(holes)) : union;
  return { volume: cut.volume(), bodies: cut.decompose().length };
}

/** The area of a polygon given by its corners. */
function area(corners: Array<[number, number]>) {
  return Math.abs(corners.reduce((sum, [x, y], index) => {
    const [nextX, nextY] = corners[(index + 1) % corners.length];
    return sum + x * nextY - nextX * y;
  }, 0)) / 2;
}

/** A countersunk hole through a rail this thick: the cone from the head down to the shaft, then the shaft. */
function holeVolume({ screwShaft, screwHead }: FrenchCleatSettings, thickness: number) {
  const [head, shaft] = [screwHead / 2, screwShaft / 2];
  const cone = head - shaft;
  return Math.PI * ((cone * (head * head + head * shaft + shaft * shaft)) / 3 + (thickness - cone) * shaft * shaft);
}

const CASES: Array<Partial<FrenchCleatSettings>> = [
  {},
  { part: "wall", screws: 0 },
  { part: "hanger", angle: 30, thickness: 18, railHeight: 60, screws: 3, length: 200 },
  { part: "wall", angle: 60, thickness: 6, railHeight: 25, screwShaft: 3, screwHead: 6 },
];

describe("the French cleat in the kernels (Discussion #1625)", () => {
  it.each(CASES)("%o: one body per rail with the section's volume, in the mesh and in the STEP file", async (patch) => {
    const settings = normalizeFrenchCleatSettings({ ...FRENCH_CLEAT_DEFAULTS, ...patch })!;
    const pieces = frenchCleat.frenchCleatPieces(settings);
    let expected = 0;
    for (const rail of settings.part === "pair" ? (["wall", "hanger"] as const) : [settings.part]) {
      const thickness = settings.thickness + (rail === "hanger" ? settings.play : 0);
      const volume = settings.length * area(frenchCleatSection(settings, thickness)) - settings.screws * holeVolume(settings, thickness);
      const mesh = await made(pieces.filter((piece) => piece.rail === rail).map((piece) => piece.shape));
      expect(mesh.bodies).toBe(1);
      // The mesh draws the round holes with flat sides, so they are a little smaller than the exact ones.
      expect(Math.abs(mesh.volume - volume) / volume).toBeLessThan(0.002);
      expected += volume;
    }

    // The shape itself as the mesh formats export it: its holes cut out, its pieces one body.
    const shape = await frenchCleat.frenchCleatShape(settings);
    expect(Boolean(shape.importedMesh)).toBe(settings.screws > 0);
    const printed = await exportSolidVolume([shape]);
    expect(printed.unionFailed).toBe(0);
    expect(Math.abs(printed.volumeMm3 - expected) / expected).toBeLessThan(0.002);

    const { blob, exportedCount, skipped } = await exportShapesToStep([shape]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBeGreaterThanOrEqual(1);
    const text = await blob.text();
    // Exact faces: flat ones, and the holes as a cone and a cylinder.
    expect(text).toContain("PLANE(");
    expect(text.includes("CONICAL_SURFACE(")).toBe(settings.screws > 0);
    expect(text.includes("CYLINDRICAL_SURFACE(")).toBe(settings.screws > 0);
    const read = await brep.importSTEP(blob);
    if (!read.ok) throw new Error("reimport failed");
    // One solid per rail, not the pieces it was made from.
    expect(brep.getSolids(read.value)).toHaveLength(settings.part === "pair" ? 2 : 1);
    const volume = brep.measureVolume(read.value);
    if (!volume.ok) throw new Error("measureVolume failed");
    expect(Math.abs(volume.value - expected) / expected).toBeLessThan(0.0005);
  });

  it("the slope is on the far side of the rail and leans inward, so that it prints without supports", () => {
    const pieces = frenchCleat.frenchCleatPieces({ ...FRENCH_CLEAT_DEFAULTS, part: "wall", screws: 0 });
    const points = meshCore.meshForShape(pieces.find((piece) => piece.shape.kind === "wedge")!.shape).vertices;
    const { railHeight, thickness } = FRENCH_CLEAT_DEFAULTS;
    const reach = (level: number) => Math.max(...points.filter(([, y]) => Math.abs(y - level) < 1e-4).map(([, , z]) => z));
    expect(reach(FRENCH_CLEAT_TIP)).toBeCloseTo(railHeight / 2, 3);
    expect(reach(thickness)).toBeCloseTo(railHeight / 2 - (thickness - FRENCH_CLEAT_TIP), 3);
  });

  it("the screw heads lie in the large face, on the plate", () => {
    const hole = frenchCleat.frenchCleatPieces(FRENCH_CLEAT_DEFAULTS).find((piece) => piece.shape.hole)!.shape;
    const points = meshCore.meshForShape(hole).vertices;
    const radius = (level: number) => Math.max(...points.filter(([, y]) => Math.abs(y - level) < 1e-4).map(([x, , z]) => Math.hypot(x - hole.x, z - hole.z)));
    expect(radius(0)).toBeCloseTo(FRENCH_CLEAT_DEFAULTS.screwHead / 2, 3);
    expect(radius(FRENCH_CLEAT_DEFAULTS.thickness)).toBeCloseTo(FRENCH_CLEAT_DEFAULTS.screwShaft / 2, 3);
  });
});
