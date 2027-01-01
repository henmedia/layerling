import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { meshExportFile } from "@/lib/meshExportFile";
import { buildGroupedShapeFromSelection } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * GP55-28: a hole grouped into a painted body: in the 3MF the upper half of its wall had the colour painted on the top
 * face, as the nearest painted face gave it. The view shows the wall in the body's own colour.
 */
const kernel = vi.hoisted(() => ({ runtime: null as any }));
const written = vi.hoisted(() => ({ bodies: [] as Array<{ vertices: number[][]; faces: number[][]; color?: string; faceColors?: string[] }> }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
vi.mock("@/lib/threemfExport", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/threemfExport")>();
  return {
    ...original,
    exportMeshesTo3mfAsync: async (...args: Parameters<typeof original.exportMeshesTo3mfAsync>) => {
      written.bodies = args[0] as unknown as typeof written.bodies;
      return original.exportMeshesTo3mfAsync(...args);
    },
  };
});
beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  kernel.runtime = runtime;
  rememberManifoldRuntime(runtime);
});

const BLUE = "#2563eb";
const RED = "#e11d48";
const GREEN = "#16a34a";
const fill = (point: number[], normal: number[], color: string) => ({ mode: "fill", size: [24, 14, 24], point, normal, angle: 30, color });
const box = (extra: object = {}) => ({
  id: "box", name: "Box", kind: "box", color: BLUE, x: 0, z: 0, elevation: 0, size: 24, width: 24, depth: 24, height: 14, rotation: 0,
  paint: [fill([0, 14, 0], [0, 1, 0], RED)], ...extra,
}) as unknown as WorkplaneShape;
const drill = (extra: object = {}) => ({
  id: "drill", name: "Hole", kind: "cylinder", color: "#888888", hole: true, x: 4, z: 4, elevation: -1, size: 6, width: 6, depth: 6, height: 18, rotation: 0, ...extra,
}) as unknown as WorkplaneShape;

/** The area in each colour that the file gets, mm². */
async function areasOf(...parts: WorkplaneShape[]) {
  const group = (await buildGroupedShapeFromSelection(parts, 250_000)).group!;
  await meshExportFile([group], "3mf", "painted");
  const areas: Record<string, number> = {};
  for (const { vertices, faces, color, faceColors } of written.bodies) {
    faces.forEach((face, index) => {
      const [a, b, c] = face.map((corner) => vertices[corner]);
      const [u, v] = [b, c].map((corner) => corner.map((value, axis) => value - a[axis]));
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      const key = (faceColors?.[index] ?? color ?? "").toLowerCase();
      areas[key] = (areas[key] ?? 0) + area;
    });
  }
  return areas;
}

describe("the wall a hole cuts into a painted body, in the exported file", () => {
  it.each([0, 17, 51, 90, 153])("has the body's own colour, the box turned by %i degrees", async (rotation) => {
    const areas = await areasOf(box({ rotation }), drill());
    const bore = Math.PI * 9;
    expect(areas[RED]).toBeGreaterThan(24 * 24 - bore - 1);
    expect(areas[RED]).toBeLessThan(24 * 24 - bore + 1);
    expect(areas[BLUE]).toBeGreaterThan(24 * 24 - bore + 4 * 24 * 14 + 6 * Math.PI * 14 - 5);
  }, 30_000);

  it("leaves every painted face its paint, on a tilted body with two colours and a pocket", async () => {
    const paint = [fill([0, 14, 0], [0, 1, 0], RED), fill([12, 7, 0], [1, 0, 0], GREEN)];
    const pocket = drill({ kind: "box", x: 0, z: 0, elevation: 9, width: 8, depth: 8, height: 30 });
    const straight = await areasOf(box({ paint }), pocket);
    expect(straight[RED]).toBeCloseTo(24 * 24 - 64, 0);
    expect(straight[GREEN]).toBeCloseTo(24 * 14, 0);
    const tilted = await areasOf(box({ paint, rotationX: 31, rotationZ: -18, rotation: 40 }), drill({ x: 60 }), box({ id: "other", paint: undefined, x: 60 }));
    expect(tilted[RED]).toBeCloseTo(24 * 24, 0);
    expect(tilted[GREEN]).toBeCloseTo(24 * 14, 0);
  }, 30_000);
});
