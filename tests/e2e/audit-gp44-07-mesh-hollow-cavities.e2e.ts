import { beforeAll, describe, expect, it } from "vitest";
import Module, { type ManifoldToplevel } from "manifold-3d";
import { manifoldFromMeshData, manifoldMeshToPositions } from "@/lib/editorBooleans";
import { meshHollowPositions } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import type { Vec3 } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

type Solid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;
let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await Module();
  runtime.setup();
});

const source = {
  id: "src", name: "Box", kind: "box", color: "#888888",
  x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 40, rotation: 0,
} as WorkplaneShape;

function toShape(solid: Solid, id: string): WorkplaneShape {
  return splitShapeFromWorldPositions(source, manifoldMeshToPositions(solid.getMesh()), id, id)!;
}

function toSolid(positions: number[]): Solid {
  const vertices: Vec3[] = [];
  const faces: [number, number, number][] = [];
  for (let i = 0; i < positions.length; i += 9) {
    const base = vertices.length;
    vertices.push(
      [positions[i], positions[i + 1], positions[i + 2]],
      [positions[i + 3], positions[i + 4], positions[i + 5]],
      [positions[i + 6], positions[i + 7], positions[i + 8]],
    );
    faces.push([base, base + 1, base + 2]);
  }
  return manifoldFromMeshData(runtime, { name: "out", vertices, faces }) as Solid;
}

describe("Audit gp44-07: meshHollow preserves cavities when filtering grid bubbles and loose splinters", () => {
  it("keeps an existing cavity's walls and nested solid when a grid crumb bubble is dropped (line 570)", async () => {
    const created: Array<{ delete?: () => void }> = [];
    const k = <T extends { delete?: () => void }>(x: T): T => { created.push(x); return x; };
    try {
      // 40^3 hollow box (16^3 cavity + 8^3 solid standing inside) plus a 4.8^3 cube whose grid bubble is <= crumb.
      const outer = k(runtime.Manifold.cube([40, 40, 40], true).translate([0, 20, 0]));
      const inner = k(runtime.Manifold.cube([16, 16, 16], true).translate([0, 20, 0]));
      const island = k(runtime.Manifold.cube([8, 8, 8], true).translate([0, 20, 0]));
      const smallCube = k(runtime.Manifold.cube([4.8, 4.8, 4.8], true).translate([30, 2.4, 0]));
      const combo = k(outer.subtract(inner).add(island).add(smallCube));

      const res = await meshHollowPositions(toShape(combo, "hollow-570"), 2, [], { levels: false }, runtime);
      expect("positions" in res).toBe(true);
      if (!("positions" in res)) return;
      const out = k(toSolid(res.positions));
      const shells = out.decompose().map(k);
      const vols = shells.map((s) => s.volume()).sort((a, b) => b - a);
      // Must preserve outer box (+64000), wall around existing 16^3 cavity (~+7840), nested 8^3 island (+512),
      // small 4.8^3 cube (+110.59, whose crumb bubble was dropped), original 16^3 cavity (-4096),
      // and outer hollowing cavity (~-46495). Before fix, compose(kept) wiped the inner wall and nested island.
      expect(out.volume()).toBeGreaterThan(21_000);
      expect(out.volume()).toBeLessThan(23_000);
      expect(vols.some((v) => Math.abs(v - (-4096)) < 2)).toBe(true);
      expect(vols.some((v) => Math.abs(v - 512) < 2)).toBe(true);
      expect(vols.some((v) => v > 7000 && v < 8500)).toBe(true);
      // The small cube's crumb bubble was dropped, so no tiny cavity remains inside the 4.8^3 cube.
      expect(vols.some((v) => v < 0 && v > -5)).toBe(false);
    } finally {
      new Set(created).forEach((x) => { try { x.delete?.(); } catch {} });
    }
  });

  it("keeps the closed hollowing cavity when a loose splinter is dropped (line 574)", async () => {
    const created: Array<{ delete?: () => void }> = [];
    const k = <T extends { delete?: () => void }>(x: T): T => { created.push(x); return x; };
    try {
      // 40^3 box + 0.8^3 splinter (0.512 mm3 <= crumb): dropping the splinter must keep the -46,500 mm3 cavity.
      const box = k(runtime.Manifold.cube([40, 40, 40], true).translate([0, 20, 0]));
      const splinter = k(runtime.Manifold.cube([0.8, 0.8, 0.8], true).translate([23, 0.4, 0]));
      const body = k(box.add(splinter));

      const res = await meshHollowPositions(toShape(body, "hollow-574"), 2, [], { levels: false }, runtime);
      expect("positions" in res).toBe(true);
      if (!("positions" in res)) return;
      const out = k(toSolid(res.positions));
      const shells = out.decompose().map(k);
      // Splinter (0.512 mm3) was dropped, while the closed hollowing cavity (~-46,500 mm3) stayed intact.
      expect(shells).toHaveLength(2);
      expect(shells.some((s) => s.volume() < -45_000)).toBe(true);
      expect(out.volume()).toBeGreaterThan(16_500);
      expect(out.volume()).toBeLessThan(18_500);
    } finally {
      new Set(created).forEach((x) => { try { x.delete?.(); } catch {} });
    }
  });
});
