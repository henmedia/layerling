import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { buildGroupedShapeFromSelection, manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Manifold loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
  id: `${kind}-${more.id ?? "a"}`, name: kind, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 20, rotation: 0, ...more,
} as WorkplaneShape);
const solidOf = async (shape: WorkplaneShape) => manifoldFromMeshData(await getManifoldRuntime(), meshForShape(shape));
const make = async (first: WorkplaneShape, second: WorkplaneShape, options: Partial<AdapterOptions> = {}) => {
  const result = await adapterForShapes([first, second], { ...ADAPTER_DEFAULTS, ...options });
  if (!result.adapter) throw new Error(`${result.code}: ${result.error}`);
  return { ...result, solid: await solidOf(result.adapter) };
};
const refused = async (first: WorkplaneShape, second: WorkplaneShape, options: Partial<AdapterOptions> = {}) => {
  const result = await adapterForShapes([first, second], { ...ADAPTER_DEFAULTS, ...options });
  return result.adapter ? "made" : result.code;
};
type Solid = Awaited<ReturnType<typeof solidOf>>;
const cutAt = (solid: Solid, y: number) => solid.rotate([90, 0, 0]).slice(y);
const widthAt = (solid: Solid, y: number) => {
  const { min, max } = cutAt(solid, y).bounds();
  return max[0] - min[0];
};
const shared = async (solid: Solid, shape: WorkplaneShape) => solid.intersect(await solidOf(shape)).volume();

const tube = body("tube", { id: "tube", height: 20 });
const pipe = body("cylinder", { id: "pipe", height: 20 });
const duct = body("box", { id: "duct", width: 60, depth: 30, height: 25, elevation: 50 });
/** The opening of the tube, measured from the body itself. */
const boreOf = async (shape: WorkplaneShape, y: number) => {
  const holes = cutAt(await solidOf(shape), y).toPolygons().map((loop) => Math.max(...loop.map(([x]) => x)) - Math.min(...loop.map(([x]) => x)));
  return Math.min(...holes);
};

describe("Adapter: ends that push on to a body and come off again", () => {
  it("puts a plug into the opening of a tube with the clearance all round, and touches nothing of the tube", async () => {
    const plain = await make(tube, duct);
    const { adapter, solid } = await make(tube, duct, { joinA: "plug", joinDepth: 8, joinGap: 0.25 });
    const bore = await boreOf(tube, 10);
    expect(bore).toBeLessThan(39);
    expect(adapter.elevation).toBeCloseTo(12, 3);
    expect(widthAt(solid, 12.1)).toBeCloseTo(bore - 0.5, 1);
    expect(widthAt(solid, 19.9)).toBeCloseTo(bore - 0.5, 1);
    // Above the tube it is the adapter it is without the plug.
    expect(cutAt(solid, 35).area()).toBeCloseTo(cutAt(plain.solid, 35).area(), 1);
    expect(await shared(solid, tube)).toBeLessThan(0.01);
    expect(solid.decompose()).toHaveLength(1);
    expect(solid.genus()).toBe(0);
  });

  it("puts a sleeve over the outside, and the adapter begins as wide as the sleeve", async () => {
    const { adapter, solid } = await make(pipe, duct, { joinA: "sleeve", joinDepth: 6, joinGap: 0.3, joinWall: 2.5 });
    expect(adapter.elevation).toBeCloseTo(14, 3);
    expect(widthAt(solid, 14.1)).toBeCloseTo(40 + 2 * (0.3 + 2.5), 1);
    expect(widthAt(solid, 20.05)).toBeCloseTo(45.6, 0);
    expect(cutAt(solid, 17).area()).toBeCloseTo(Math.PI * (22.8 ** 2 - 20.3 ** 2), 0);
    expect(await shared(solid, pipe)).toBeLessThan(0.01);
    expect(solid.decompose()).toHaveLength(1);
    expect(solid.genus()).toBe(0);
  });

  it("keeps the passage open through a plug and a sleeve", async () => {
    const top = body("tube", { id: "top", width: 60, depth: 60, height: 20, elevation: 50 });
    for (const inside of ["wall", "openings"] as const) {
      const { adapter, solid } = await make(tube, top, { inside, joinA: "plug", joinB: "sleeve", joinDepth: 8, joinWall: 1.5 });
      expect(adapter.elevation).toBeCloseTo(12, 3);
      expect(adapter.elevation + adapter.height).toBeCloseTo(58, 3);
      expect(solid.genus()).toBe(1);
      for (const y of [12.1, 19.99, 20.01, 35, 49.99, 50.01, 57.9]) expect(cutAt(solid, y).toPolygons()).toHaveLength(2);
      const plug = cutAt(solid, 15).toPolygons().map((loop) => Math.max(...loop.map(([x]) => x))).sort((a, b) => b - a);
      expect(plug[0] - plug[1]).toBeCloseTo(1.5, 1);
      expect(await shared(solid, tube)).toBeLessThan(0.01);
      expect(await shared(solid, top)).toBeLessThan(0.01);
    }
  });

  it("fits an end of any outline: a sleeve over a square duct and over a gear", async () => {
    const { solid } = await make(duct, pipe, { joinA: "sleeve", joinDepth: 5, joinGap: 0.2, joinWall: 2 });
    const { min, max } = cutAt(solid, 53).bounds();
    expect(max[0] - min[0]).toBeCloseTo(64.4, 1);
    expect(max[1] - min[1]).toBeCloseTo(34.4, 1);
    expect(await shared(solid, duct)).toBeLessThan(0.01);
    const gear = body("gear", { id: "gear", height: 10, elevation: 50 });
    const onGear = await make(gear, pipe, { joinA: "sleeve", joinDepth: 5 });
    expect(await shared(onGear.solid, gear)).toBeLessThan(0.01);
    expect(onGear.solid.decompose()).toHaveLength(1);
  });

  it("goes along a tilted tube, and round a bend that keeps its size", async () => {
    const tilted = body("tube", { id: "tilted", height: 20, rotationZ: 90, elevation: 50, x: 60 });
    const { solid } = await make(tube, tilted, { inside: "wall", keepSize: true, joinA: "plug", joinB: "plug", joinDepth: 6 });
    expect(solid.genus()).toBe(1);
    expect(solid.decompose()).toHaveLength(1);
    expect(await shared(solid, tube)).toBeLessThan(0.01);
    expect(await shared(solid, tilted)).toBeLessThan(0.01);
    const bounds = solid.boundingBox();
    expect(bounds.min[1]).toBeCloseTo(14, 2);
    // The tilted tube begins at x = 50 and the plug goes 6 mm into it.
    expect(bounds.max[0]).toBeCloseTo(56, 1);
  });

  it("goes into a pocket with room left under it, and through a ring level with its far side", async () => {
    const { group } = await buildGroupedShapeFromSelection([pipe, body("cylinder", { id: "pocket", width: 20, depth: 20, height: 7, elevation: 13, hole: true })], 1_000_000);
    expect(await refused(group!, duct, { joinA: "plug", joinDepth: 6.7 })).toBe("made");
    expect(await refused(group!, duct, { joinA: "plug", joinDepth: 7 })).toBe("joinTooDeep");
    expect(await refused(tube, duct, { joinA: "plug", joinDepth: 20 })).toBe("made");
    expect(await refused(tube, duct, { joinA: "plug", joinDepth: 20.5 })).toBe("joinTooDeep");
  });

  it("begins as wide as the neck it goes into, however wide the body gets below it", async () => {
    const { group } = await buildGroupedShapeFromSelection([
      body("cylinder", { id: "housing", width: 60, depth: 60, height: 20 }),
      body("cylinder", { id: "neck", width: 20, depth: 20, height: 26 }),
      body("cylinder", { id: "bore", width: 14, depth: 14, height: 26, hole: true }),
    ], 1_000_000);
    const { solid } = await make(group!, duct, { joinA: "plug", joinDepth: 10 });
    expect(widthAt(solid, 16.1)).toBeCloseTo(13.6, 1);
    expect(widthAt(solid, 26.05)).toBeCloseTo(20, 0);
    expect(await shared(solid, group!)).toBeLessThan(0.01);
  });

  it("fits exactly without a clearance", async () => {
    const plug = await make(tube, duct, { joinA: "plug", joinGap: 0 });
    expect(widthAt(plug.solid, 15)).toBeCloseTo(await boreOf(tube, 10), 2);
    expect(await shared(plug.solid, tube)).toBeLessThan(0.05);
    const sleeve = await make(pipe, duct, { joinA: "sleeve", joinGap: 0, joinWall: 2 });
    expect(widthAt(sleeve.solid, 15)).toBeCloseTo(44, 1);
    expect(await shared(sleeve.solid, pipe)).toBeLessThan(0.05);
  });

  it("says why nothing can be pushed on", async () => {
    expect(await refused(pipe, duct, { joinA: "plug" })).toBe("joinNoOpening");
    expect(await refused(tube, duct, { joinB: "plug" })).toBe("joinNoOpening");
    expect(await refused(pipe, duct, { joinA: "sleeve", joinDepth: 21 })).toBe("joinTooDeep");
    const cone = body("cone", { id: "cone", height: 20, topRadius: 10, bottomRadius: 20 } as Partial<WorkplaneShape>);
    expect(await refused(cone, duct, { joinA: "sleeve", joinDepth: 10 })).toBe("joinNotStraight");
    expect(await refused(tube, duct, { inside: "wall", joinA: "plug", joinWall: 20 })).toBe("wallTooThick");
    // A tube on a wider plate takes a sleeve down to the plate and no further.
    const { group } = await buildGroupedShapeFromSelection([body("box", { id: "plate", width: 80, depth: 80, height: 10 }), body("cylinder", { id: "stub", height: 20 })], 1_000_000);
    expect(await refused(group!, duct, { joinA: "sleeve", joinDepth: 9.5 })).toBe("made");
    expect(await refused(group!, duct, { joinA: "sleeve", joinDepth: 11 })).toBe("joinNotStraight");
  });

  it("begins at the body where it pushes on, whatever the reach", async () => {
    const { adapter } = await make(tube, duct, { reach: 5, joinA: "plug", joinDepth: 8 });
    expect(adapter.elevation).toBeCloseTo(12, 3);
    // The other end still begins 5 mm inside its body.
    expect(adapter.elevation + adapter.height).toBeCloseTo(55, 3);
  });
});
