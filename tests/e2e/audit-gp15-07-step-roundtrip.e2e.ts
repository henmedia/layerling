import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { WorkplaneShape } from "@/types/layerling";
import type { OcctKernel, ShapeHandle } from "occt-wasm";

vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => {
      raw = null;
      ready = null;
    },
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

let kernel: OcctKernel;
let exportShapesToStep: typeof import("@/lib/stepExport").exportShapesToStep;
let importedShapesFromStepFile: typeof import("@/lib/stepFileImport").importedShapesFromStepFile;
let importedStepBody: typeof import("@/lib/cadImportedStep").importedStepBody;
let meshForShape: typeof import("@/lib/editorMeshCore").meshForShape;
let latchBox: typeof import("@/lib/latchShape").latchBox;

beforeAll(async () => {
  const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
  kernel = occtKernel()!;
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  ({ importedShapesFromStepFile } = await import("@/lib/stepFileImport"));
  ({ importedStepBody } = await import("@/lib/cadImportedStep"));
  ({ meshForShape } = await import("@/lib/editorMeshCore"));
  ({ latchBox } = await import("@/lib/latchShape"));
});

function makeShape(overrides: Partial<WorkplaneShape>): WorkplaneShape {
  return {
    id: Math.random().toString(36).slice(2),
    name: "Shape",
    kind: "box",
    color: "#3366cc",
    x: 0,
    z: 0,
    size: 10,
    width: 10,
    depth: 10,
    height: 10,
    rotation: 0,
    ...overrides,
  };
}

function editorBoxYUp(shape: WorkplaneShape): [number, number, number, number, number, number] {
  const mesh = meshForShape(shape);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const [x, y, z] of mesh.vertices) {
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  return [minX, minY, minZ, maxX, maxY, maxZ];
}

function stepBoxYUp(h: ShapeHandle): [number, number, number, number, number, number] {
  const b = kernel.getBoundingBox(h, true);
  // STEP is Z-up (+90° around X from Layerling Y-up): x_YUP = x_ZUP, y_YUP = z_ZUP, z_YUP = -y_ZUP
  return [b.xmin, b.zmin, -b.ymax, b.xmax, b.zmax, -b.ymin];
}

describe("Audit gp15-07: STEP export and re-import round-trip", () => {
  it("places legacy latch pins (latchPinsFitBox unset) at the same Y as the editor mesh, upright and mirrored", async () => {
    const legacyBox = latchBox({ latchPart: "pins" });
    const fitBox = latchBox({ latchPart: "pins", latchPinsFitBox: true });
    const bothBox = latchBox({ latchPart: "both" });
    const cases: Array<{ label: string; shape: WorkplaneShape; expectedSolids: number }> = [
      {
        label: "pins-legacy-upright",
        shape: makeShape({ kind: "latch", name: "PinsLegacy", latchPart: "pins", ...legacyBox, size: Math.max(legacyBox.width, legacyBox.depth) }),
        expectedSolids: 2,
      },
      {
        label: "pins-legacy-mirrorY",
        shape: makeShape({ kind: "latch", name: "PinsLegacyMY", latchPart: "pins", mirrorY: true, elevation: 5, ...legacyBox, size: Math.max(legacyBox.width, legacyBox.depth) }),
        expectedSolids: 2,
      },
      {
        label: "pins-fitBox",
        shape: makeShape({ kind: "latch", name: "PinsFit", latchPart: "pins", latchPinsFitBox: true, ...fitBox, size: Math.max(fitBox.width, fitBox.depth) }),
        expectedSolids: 2,
      },
      {
        label: "both",
        shape: makeShape({ kind: "latch", name: "Both", latchPart: "both", ...bothBox, size: Math.max(bothBox.width, bothBox.depth) }),
        expectedSolids: 3,
      },
    ];

    for (const { label, shape, expectedSolids } of cases) {
      const exported = await exportShapesToStep([shape]);
      expect(exported.skipped, label).toEqual([]);
      expect(exported.exportedCount, label).toBe(1);
      const stepText = await exported.blob.text();
      const raw = kernel.importStep(stepText);
      try {
        expect(kernel.isValid(raw), label).toBe(true);
        const solids = kernel.getSubShapes(raw, "solid");
        expect(solids.length, label).toBe(expectedSolids);
        solids.forEach((s) => kernel.release(s));

        const edBox = editorBoxYUp(shape);
        const stBox = stepBoxYUp(raw);
        for (let axis = 0; axis < 6; axis += 1) {
          expect(Math.abs(stBox[axis] - edBox[axis]), `${label} axis ${axis}: STEP=${stBox[axis].toFixed(3)} vs editor=${edBox[axis].toFixed(3)}`).toBeLessThan(0.15);
        }

        // Re-import via importedShapesFromStepFile and verify importedStepBody matches total volume and solid count.
        const buf = new TextEncoder().encode(stepText).buffer;
        const reimp = await importedShapesFromStepFile(`${label}.step`, buf);
        expect(reimp.shapes.length, `${label} reimp count`).toBe(expectedSolids);
        let reimpVol = 0;
        for (const part of reimp.shapes) {
          expect(part.color.toLowerCase(), `${label} color`).toBe(shape.color.toLowerCase());
          const h = importedStepBody(kernel, part.importedMesh!.brepStep!);
          try {
            expect(kernel.isValid(h), `${label} reimp valid`).toBe(true);
            reimpVol += kernel.getVolume(h);
          } finally {
            kernel.release(h);
          }
        }
        const rawVol = kernel.getVolume(raw);
        expect(Math.abs(reimpVol - rawVol) / rawVol, `${label} reimp vol`).toBeLessThan(0.005);
      } finally {
        kernel.release(raw);
      }
    }
  });
});
