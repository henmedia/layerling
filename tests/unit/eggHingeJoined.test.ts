import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { meshForShape } from "@/lib/editorMeshCore";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggHinge } from "@/lib/eggHinge";
import { eggPlan, type EggFields } from "@/lib/eggPlan";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { meshExportFile } from "@/lib/meshExportFile";
import { meshPartCount } from "@/lib/meshPartCount";
import { separateMeshParts } from "@/lib/separatedParts";
import { HALVES_HOLLOW_MESSAGE } from "@/lib/shellLimits";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";

/*
 * The hinged egg (Discussion #3161) with the mesh kernel there: its knuckles and its tab are part of the halves, so
 * "Separate parts" gives two bodies, a file gets two closed ones, and the walls' check sees through them.
 */
const sizes: Array<[string, EggFields]> = [
  ["as it comes", {}],
  ["the smallest", { eggWidth: 20, eggHeight: 30, eggWall: 0.8 }],
  ["thick, base and hole", { eggWidth: 60, eggHeight: 80, eggWall: 6, eggBase: 0.4, eggHole: 4 }],
  ["large", { eggWidth: 150, eggHeight: 200, eggWall: 4 }],
  ["flat and wide", { eggWidth: 80, eggHeight: 30 }],
];
const egg = (extra: EggFields = {}) => makeShapeFromAsset(shapeDefaultsAsset("egg")!, undefined, { eggParts: "hinge", ...extra }) as WorkplaneShape;
const drawnVolume = (extra: EggFields) => {
  const p = createEggGeometry({ ...egg(extra) }).getAttribute("position");
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2].map((k) => [p.getX(k), p.getY(k), p.getZ(k)]);
    volume += (a[0] * (b[1] * c[2] - c[1] * b[2]) - a[1] * (b[0] * c[2] - c[0] * b[2]) + a[2] * (b[0] * c[1] - c[0] * b[1])) / 6;
  }
  return volume;
};

describe("the hinged egg in one piece per half", () => {
  const loose = new Map<string, number>();
  beforeAll(async () => {
    // Before the kernel is there the pieces are drawn as they are, and that drawing is not kept.
    expect(meshPartCount(meshForShape(egg()), 1e-4)).toBe(6);
    for (const [name, extra] of sizes) loose.set(name, drawnVolume(extra));
    const runtime = await manifoldModule();
    runtime.setup();
    rememberManifoldRuntime(runtime);
  });

  it.each(sizes)("%s", (name, extra) => {
    const shape = egg(extra);
    const parts = separateMeshParts(shape);
    expect(parts).toHaveLength(2);
    // Each closed, and together only the overlap of the pieces smaller than before.
    const volumes = parts.map((part) => {
      const { vertices, faces } = meshForShape(part);
      return closedMeshVolume(vertices, faces);
    });
    for (const volume of volumes) expect(volume).toBeGreaterThan(0);
    const share = volumes.reduce<number>((sum, volume) => sum + volume, 0) / loose.get(name)!;
    expect(share).toBeLessThan(1);
    expect(share).toBeGreaterThan(0.95);
    const { width, height } = eggPlan(shape).frame;
    const box = createEggGeometry(shape).boundingBox!;
    expect(box.max.x - box.min.x).toBeCloseTo(width, 2);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.y).toBeCloseTo(height, 3);
  });

  it("goes into an STL file as two bodies", async () => {
    const shape = egg();
    const file = await meshExportFile([shape], "stl", "egg");
    const view = new DataView(file.bytes.buffer, file.bytes.byteOffset);
    const count = view.getUint32(80, true);
    const vertices: [number, number, number][] = [];
    const faces: [number, number, number][] = [];
    for (let i = 0; i < count; i += 1) {
      faces.push([vertices.length, vertices.length + 1, vertices.length + 2]);
      for (let k = 0; k < 3; k += 1) vertices.push([0, 4, 8].map((at) => view.getFloat32(84 + i * 50 + 12 + k * 12 + at, true)) as [number, number, number]);
    }
    expect(count).toBeGreaterThan(1000);
    expect(meshPartCount({ name: "stl", vertices, faces }, 1e-4)).toBe(2);
  });

  it("is refused at once when its walls leave no room to hollow it", () => {
    for (const open of ["none", "top", "bottom"] as const) expect(hollowedAlreadyRefusal(egg(), 2, open), open).toBe(HALVES_HOLLOW_MESSAGE);
    expect(hollowedAlreadyRefusal(egg({ eggWidth: 20, eggHeight: 30, eggWall: 0.8 }), 2, "none")).toBe(HALVES_HOLLOW_MESSAGE);
    // Walls with room in them are still tried.
    expect(hollowedAlreadyRefusal(egg({ eggWidth: 80, eggHeight: 100, eggWall: 10 }), 1, "none")).toBeNull();
  });

  it("never has less play than its neck needs to swing out", () => {
    for (const eggWidth of [20, 25, 35, 45, 80, 200, 1000]) for (const eggHeight of [30, 200]) for (const eggWall of [0.8, 10]) for (const eggGap of [0.05, 0.6]) {
      const { joint, hinge } = eggPlan({ eggParts: "hinge", eggWidth, eggHeight, eggWall, eggGap });
      expect(joint!.gap).toBeGreaterThanOrEqual((hinge!.axis - joint!.tip) ** 2 / (2 * (hinge!.x + joint!.outer)));
      expect(joint!.gapFloor).toBeLessThanOrEqual(joint!.gapLimit);
      expect(joint!.outer).toBeGreaterThan(eggHinge(eggWidth / 2).radius);
    }
    expect(eggPlan({ eggParts: "click", eggWidth: 20, eggGap: 0.05 }).joint!.gap).toBeCloseTo(0.05, 9);
  });
});
