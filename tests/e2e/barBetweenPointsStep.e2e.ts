import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { barBetweenPoints } from "@/lib/barBetweenPoints";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* A bar along a measurement (Discussion #3131) is an exact cylinder in the STEP file, with its ends on both points. */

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

beforeAll(async () => {
  brep = await import("brepjs");
  ({ exportShapesToStep } = await import("@/lib/stepExport"));
  const { loadBrepWithOcct } = await import("@/lib/brepKernel");
  await loadBrepWithOcct();
});

describe("a leaning bar in the STEP export", () => {
  it("is one cylinder with three faces that ends on both points", async () => {
    const [from, to] = [{ x: 10, y: 5, z: -20 }, { x: -30, y: 65, z: 17 }];
    const length = Math.hypot(40, 60, 37);
    const bar = canonicalizeShape({ id: "bar", name: "Bar", kind: "cylinder", color: "#0098c7", size: 4, width: 4, depth: 4, ...barBetweenPoints(from, to)! } as WorkplaneShape);
    const { blob, exportedCount, skipped } = await exportShapesToStep([bar]);
    expect(skipped).toEqual([]);
    expect(exportedCount).toBe(1);
    const read = await brep.importSTEP(blob);
    if (!read.ok) throw new Error("reimport failed");
    expect(brep.getFaces(read.value as never)).toHaveLength(3);
    const props = brep.measureVolumeProps(read.value as never);
    if (!props.ok) throw new Error("no volume");
    expect(props.value.volume).toBeCloseTo(Math.PI * 4 * length, 1);
    // The file stands z up: x, y and z there are the editor's x, -z and y.
    const middle = props.value.centerOfMass as unknown as number[];
    [-10, 1.5, 35].forEach((value, axis) => expect(middle[axis]).toBeCloseTo(value, 2));
    // A round end reaches past its middle by the radius times the sine of its lean against the axis.
    const box = brep.getBounds(read.value as never);
    [[box.xMin, box.xMax, -30, 10], [box.yMin, box.yMax, -17, 20], [box.zMin, box.zMax, 5, 65]].forEach(([low, high, first, last]) => {
      const reach = 2 * Math.sqrt(1 - ((last - first) / length) ** 2);
      expect(low).toBeCloseTo(first - reach, 1);
      expect(high).toBeCloseTo(last + reach, 1);
    });
  });
});
