// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";
import { manifoldFromMeshData, splitShapeByPlane } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { normalizeSplitConnectorOptions } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

type Axis = "x" | "y" | "z";
/** Kind, width, depth, height, the three turns, and across which axis it is split, the plane leaning by so many degrees. */
const BODIES: [string, number, number, number, number, number, number, Axis, number][] = [
  ["cylinder", 34.6, 34.6, 51.6, 77, 1, 0, "z", 0],
  ["box", 48.2, 44.2, 26.9, 188, 356, 0, "z", 20],
  ["box", 69.8, 45.5, 59.4, 175, 9, 21, "x", 20],
  ["box", 32.5, 74.7, 30.3, 281, 330, 0, "z", 20],
  ["box", 50, 57.2, 63.1, 116, 334, 0, "y", 20],
  ["box", 64.1, 52.8, 56.8, 0, 336, 0, "y", 20],
  ["cylinder", 71.8, 71.8, 30, 248, 357, 0, "z", 20],
  ["box", 74.8, 48.4, 25.7, 150, 355, 357, "z", 20],
];

function normalOf(axis: Axis, angle: number): [number, number, number] {
  const [cos, sin] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
  if (axis === "z") return [0, sin, cos];
  return axis === "y" ? [sin, cos, 0] : [cos, sin, 0];
}

describe("audit gp55-43: a tilted body split with a dovetail", () => {
  beforeAll(() => setManifoldAssetBase(new URL("../../apps/web/public/", import.meta.url).href));

  it("leaves no sheets of no thickness on the half with the tongues, which the print check told of", async () => {
    const runtime = await getManifoldRuntime();
    for (const [kind, width, depth, height, rotation, rotationX, rotationZ, axis, angle] of BODIES) {
      const body = canonicalizeShape({ id: "body", name: "body", kind, color: "#ff0000", x: 3, z: -7, elevation: 2, size: width, width, depth, height, rotation, rotationX, rotationZ, sides: 48 } as WorkplaneShape);
      const { vertices } = meshForShape(body);
      const normal = normalOf(axis, angle);
      const position = normal.reduce((sum, along, at) => {
        const places = vertices.map((point) => point[at]);
        return sum + (along * (Math.min(...places) + Math.max(...places))) / 2;
      }, 0);
      const { parts } = await splitShapeByPlane(body, { axis, normal, position }, normalizeSplitConnectorOptions({ kind: "dovetail" }));
      const name = `${kind} ${width} x ${depth} x ${height}`;
      expect(parts, name).toHaveLength(2);
      expect(printCheckOpenMeshes(parts!), name).toEqual([]);

      // Nothing else went with them: the halves are the body less the play round the tongues.
      const volumeOf = (shape: WorkplaneShape) => {
        const solid = manifoldFromMeshData(runtime, meshForShape(shape));
        try {
          return solid.volume();
        } finally {
          solid.delete();
        }
      };
      const lost = volumeOf(body) - volumeOf(parts![0]) - volumeOf(parts![1]);
      expect(lost, name).toBeGreaterThan(0);
      expect(lost, name).toBeLessThan(volumeOf(body) * 0.02);
      // Here a tongue of 748 mm³ hung at the half by such an edge alone: it is part of it now, not gone.
      if (width === 74.8) expect(volumeOf(parts![1]), name).toBeCloseTo(47269.516 + 748.404, 1);
    }
  });
});
