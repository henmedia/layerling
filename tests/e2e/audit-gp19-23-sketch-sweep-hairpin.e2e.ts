import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildSweptSketchSolid } from "@/lib/cadSketchSweep";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

function outline(coordinates: Array<[number, number]>, prefix: string) {
  const points: SketchPoint[] = coordinates.map(([x, z], index) => ({ id: `${prefix}-${index}`, x, z }));
  return {
    points,
    segments: points.map((point, index) => ({
      id: `${point.id}-s`,
      kind: "line" as const,
      startId: point.id,
      endId: points[(index + 1) % points.length].id,
    })),
  };
}

function path(coordinates: Array<[number, number]>, prefix: string) {
  const points: SketchPoint[] = coordinates.map(([x, z], index) => ({ id: `${prefix}-${index}`, x, z }));
  return {
    points,
    segments: points.slice(0, -1).map((point, index) => ({
      id: `${point.id}-s`,
      kind: "line" as const,
      construction: true,
      startId: point.id,
      endId: points[index + 1].id,
    })),
  };
}

function sketch(
  section: { points: SketchPoint[]; segments: SketchProfile["segments"] },
  guide: { points: SketchPoint[]; segments: SketchProfile["segments"] },
  extra: Partial<SketchProfile> = {},
): SketchProfile {
  return {
    points: [...section.points, ...guide.points],
    segments: [...section.segments, ...guide.segments],
    images: [],
    ...extra,
  };
}

describe("Audit gp19-23: mitredSections rejects 180-degree hairpin turns", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  it("rejects a 180-degree reversal before calling generalTransform for sweepAnchor left and right", () => {
    const section = outline([[-5, 0], [5, 0], [5, 6], [-5, 6]], "o");
    const hairpin = path([[0, 0], [40, 0], [0, 0]], "p");
    const original = kernel.generalTransform.bind(kernel);
    let transformCalls = 0;
    kernel.generalTransform = ((shape, matrix) => {
      transformCalls += 1;
      return original(shape, matrix);
    }) as typeof kernel.generalTransform;
    try {
      expect(() => buildSweptSketchSolid(kernel, sketch(section, hairpin, { sweepAnchor: "left", sweepEndSize: 50 }))).toThrow("sweep:invalid");
      expect(() => buildSweptSketchSolid(kernel, sketch(section, hairpin, { sweepAnchor: "right", sweepEndSize: 50 }))).toThrow("sweep:invalid");
    } finally {
      kernel.generalTransform = original;
    }
    expect(transformCalls).toBe(0);
  });

  it("still builds a valid 90-degree L-turn with sweepAnchor left and sweepEndSize 50", () => {
    const section = outline([[-5, 0], [5, 0], [5, 6], [-5, 6]], "ok");
    const corner = path([[0, 0], [40, 0], [40, 40]], "c");
    const solid = buildSweptSketchSolid(kernel, sketch(section, corner, { sweepAnchor: "left", sweepEndSize: 50 }));
    expect(kernel.isValid(solid)).toBe(true);
    expect(kernel.getVolume(solid)).toBeGreaterThan(0);
  });
});
