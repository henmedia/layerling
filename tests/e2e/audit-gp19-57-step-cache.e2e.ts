import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import { groupedShape } from "@/lib/editorBooleans";

const { counter } = vi.hoisted(() => ({ counter: { importStepCalls: 0 } }));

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
        return {
          ...brep,
          importSTEP: (...args: Parameters<typeof brep.importSTEP>) => {
            counter.importStepCalls += 1;
            return brep.importSTEP(...args);
          },
        };
      })()),
  };
});

let brep: typeof import("brepjs");
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

function normalizeStepForComparison(text: string): string {
  const normalized = text
    .replace(/FILE_NAME\([\s\S]*?\);/, "FILE_NAME(...);")
    .replace(/NEXT_ASSEMBLY_USAGE_OCCURRENCE\('\d+'/g, "NEXT_ASSEMBLY_USAGE_OCCURRENCE('N'");
  // OCCT iterates TopTools_MapOfShape by pointer address when it writes the colour section at the
  // end of the file, so the order of its styled items (and the ids inside them) differs from run to
  // run. Everything before that section (geometry, topology, entity ids) is compared strictly; of the
  // colour section only the count of its entities and the sorted list of bodies it colours.
  const start = normalized.search(/#\d+ = MECHANICAL_DESIGN_GEOMETRIC_PRESENTATION_REPRESENTATION\(/);
  if (start < 0) return normalized;
  const head = normalized.slice(0, start);
  const tail = normalized.slice(start);
  const entities = (tail.match(/^#\d+ = /gm) ?? []).length;
  const coloured = [...tail.matchAll(/STYLED_ITEM\('[^']*',\(#\d+\),(#\d+)\)/g)].map((m) => m[1]).sort();
  return `${head}[colour section: ${entities} entities, styling ${coloured.join(",")}]`;
}

describe("audit gp19-57: STEP export caches parsed brepStep solids within one export", () => {
  it("exports duplicated brepStep bodies with distinct transforms identically to separate imports", async () => {
    const seedBox = {
      id: "seed", name: "Seed", kind: "box", color: "#0098c7",
      x: 0, z: 0, width: 10, depth: 10, size: 10, height: 10, rotation: 0,
    } as WorkplaneShape;
    const brepStep = await (await exportShapesToStep([seedBox])).blob.text();

    // Two identical brepStep strings (hits cache) vs two distinct-comment strings (bypasses cache)
    const makeCopy = (id: string, stepText: string, extra: Partial<WorkplaneShape>): WorkplaneShape => ({
      id, name: id, kind: "mesh", color: "#0098c7",
      x: 0, z: 0, elevation: 0, width: 10, depth: 10, size: 10, height: 10, rotation: 0,
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1,
        sourceFormat: "step", brepStep: stepText,
      },
      ...extra,
    } as WorkplaneShape);

    const configs: Partial<WorkplaneShape>[] = [
      { x: 0, z: 0, rotation: 0 },
      { x: 25, z: 0, rotation: 45, mirrorX: true },
      { x: 50, z: 0, width: 20, depth: 10, height: 10 },
      { x: 80, z: 10, width: 15, depth: 15, height: 15, rotationX: 15 },
    ];

    const cachedShapes = configs.map((cfg, i) => makeCopy(`P${i}`, brepStep, cfg));
    const uncachedShapes = configs.map((cfg, i) => makeCopy(`P${i}`, `${brepStep}\n/* copy ${i} */`, cfg));

    counter.importStepCalls = 0;
    const cachedOut = await exportShapesToStep(cachedShapes);
    expect(counter.importStepCalls).toBe(1);

    counter.importStepCalls = 0;
    const uncachedOut = await exportShapesToStep(uncachedShapes);
    expect(counter.importStepCalls).toBe(4);

    expect(cachedOut.exportedCount).toBe(4);
    expect(cachedOut.skipped).toEqual([]);
    const cachedText = normalizeStepForComparison(await cachedOut.blob.text());
    const uncachedText = normalizeStepForComparison(await uncachedOut.blob.text());
    expect(cachedText).toBe(uncachedText);

    // Round-trip volume check: 1000 + 1000 + 2000 + 3375 = 7375 mm^3
    const back = await brep.importSTEP(cachedOut.blob);
    expect(back.ok).toBe(true);
    const vol = brep.measureVolume((back as { ok: true; value: any }).value);
    expect(vol.ok).toBe(true);
    expect((vol as { ok: true; value: number }).value).toBeCloseTo(7375, 1);
  });

  it("handles cached brepStep bodies inside a group cut by a hole and skips invalid cached brepStep", async () => {
    const seedBox = {
      id: "seed", name: "Seed", kind: "box", color: "#0098c7",
      x: 0, z: 0, width: 10, depth: 10, size: 10, height: 10, rotation: 0,
    } as WorkplaneShape;
    const brepStep = await (await exportShapesToStep([seedBox])).blob.text();

    const part = (id: string, x: number): WorkplaneShape => ({
      id, name: id, kind: "mesh", color: "#0098c7",
      x, z: 0, elevation: 0, width: 10, depth: 10, size: 10, height: 10, rotation: 0,
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1,
        sourceFormat: "step", brepStep,
      },
    } as WorkplaneShape);
    const hole = {
      id: "hole", name: "Hole", kind: "box", color: "#0098c7",
      x: 2.5, z: 0, elevation: -5, width: 4, depth: 4, size: 4, height: 20, rotation: 0, hole: true,
    } as WorkplaneShape;
    const grp = { ...groupedShape([part("A", 0), part("B", 5), hole])!, multicolor: false, name: "G" } as WorkplaneShape;
    const uncachedPart = (id: string, x: number, tag: string): WorkplaneShape => ({
      ...part(id, x),
      importedMesh: { ...part(id, x).importedMesh!, brepStep: `${brepStep}\n/* ${tag} */` },
    });
    const uncachedGrp = { ...groupedShape([uncachedPart("A", 0, "a"), uncachedPart("B", 5, "b"), hole])!, multicolor: false, name: "G" } as WorkplaneShape;
    const bad1: WorkplaneShape = { ...part("Bad1", 40), importedMesh: { ...part("Bad1", 40).importedMesh!, brepStep: "NOT A STEP FILE" } };
    const bad2: WorkplaneShape = { ...part("Bad2", 60), importedMesh: { ...part("Bad2", 60).importedMesh!, brepStep: "NOT A STEP FILE" } };

    counter.importStepCalls = 0;
    const out = await exportShapesToStep([grp, bad1, bad2]);
    // Once for the shared valid brepStep (A and B) and once for the shared invalid brepStep (Bad1 and Bad2).
    expect(counter.importStepCalls).toBe(2);

    counter.importStepCalls = 0;
    const ref = await exportShapesToStep([uncachedGrp]);
    expect(counter.importStepCalls).toBe(2);
    expect(out.exportedCount).toBe(1);
    expect(out.skipped.length).toBe(2);
    expect(normalizeStepForComparison(await out.blob.text())).toBe(normalizeStepForComparison(await ref.blob.text()));
    const back = await brep.importSTEP(out.blob);
    expect(back.ok).toBe(true);
    const vol = brep.measureVolume((back as { ok: true; value: any }).value);
    expect(vol.ok).toBe(true);
    const refBack = await brep.importSTEP(ref.blob);
    const refVol = brep.measureVolume((refBack as { ok: true; value: any }).value);
    expect((vol as { ok: true; value: number }).value).toBeCloseTo((refVol as { ok: true; value: number }).value, 3);
  });
});
