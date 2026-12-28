import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { buildGroupedShapeFromSelection, manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

// Manifold loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
  id: `${kind}-${more.id ?? "a"}`, name: kind, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 20, rotation: 0, ...more,
} as WorkplaneShape);

const make = async (first: WorkplaneShape, second: WorkplaneShape, options: Partial<AdapterOptions> = {}) => {
  const result = await adapterForShapes([first, second], { ...ADAPTER_DEFAULTS, ...options });
  if (!result.adapter) throw new Error(`${result.code}: ${result.error}`);
  return { ...result, solid: manifoldFromMeshData(await getManifoldRuntime(), meshForShape(result.adapter)) };
};
const refused = async (first: WorkplaneShape, second: WorkplaneShape, options: Partial<AdapterOptions> = {}) => {
  const result = await adapterForShapes([first, second], { ...ADAPTER_DEFAULTS, ...options });
  return result.adapter ? "made" : result.code;
};
/** How much of a body is cut level at a height: its area there, and how many openings it has. */
const cutAt = (solid: Awaited<ReturnType<typeof make>>["solid"], y: number) => {
  const section = solid.rotate([90, 0, 0]).slice(y);
  return { area: section.area(), openings: section.toPolygons().filter((loop) => loop.length > 2).length - 1 };
};

const pipe = body("cylinder", { id: "pipe", width: 40, depth: 40, height: 20 });
const duct = body("box", { id: "duct", width: 60, depth: 30, height: 25, elevation: 60, x: 10 });
const tube = body("tube", { id: "tube", width: 40, depth: 40, height: 20 });

describe("Adapter: a body between the ends of two bodies", () => {
  it("runs from a round end to a square one, with exactly the two outlines, and fills the space between", async () => {
    const { adapter, solid, sides } = await make(pipe, duct);
    expect(sides).toEqual(["top", "bottom"]);
    expect(adapter.kind).toBe("mesh");
    expect(adapter.groupedShapes).toBeUndefined();
    expect(adapter.elevation).toBeCloseTo(20, 3);
    expect(adapter.height).toBeCloseTo(40, 3);
    expect(cutAt(solid, 20.01).area).toBeCloseTo(Math.PI * 400, -1);
    expect(cutAt(solid, 59.99).area).toBeCloseTo(1800, 0);
    // Its walls are straight: half way up the outline is half way between the two.
    const half = solid.rotate([90, 0, 0]).slice(40).bounds();
    expect(half.min[0]).toBeCloseTo((-20 + -20) / 2, 1);
    expect(half.max[0]).toBeCloseTo((20 + 40) / 2, 1);
    expect(half.max[1]).toBeCloseTo((20 + 15) / 2, 1);
  });

  it("takes the bodies in either order, and grouped with them makes one body", async () => {
    const { adapter, sides } = await make(duct, pipe);
    expect(sides).toEqual(["bottom", "top"]);
    const { group } = await buildGroupedShapeFromSelection([pipe, duct, adapter], 1_000_000);
    const joined = manifoldFromMeshData(await getManifoldRuntime(), meshForShape(group!));
    expect(joined.status()).toBe("NoError");
    expect(joined.decompose()).toHaveLength(1);
  });

  it("keeps a passage open from end to end, with the wall at both ends", async () => {
    const { solid } = await make(pipe, duct, { inside: "wall", wall: 3 });
    for (const y of [20.01, 30, 40, 50, 59.99]) expect(cutAt(solid, y).openings).toBe(1);
    expect(cutAt(solid, 20.01).area).toBeCloseTo(Math.PI * (400 - 289), -1);
    expect(cutAt(solid, 59.99).area).toBeCloseTo(1800 - 54 * 24, 0);
    expect(solid.genus()).toBe(1);
  });

  it("goes on from the bodies' own openings, and says which end has one", async () => {
    const made = await make(tube, duct, { inside: "openings", wall: 5 });
    expect(made.openings).toEqual([true, false]);
    const tubeTop = (await getManifoldRuntime(), manifoldFromMeshData(await getManifoldRuntime(), meshForShape(tube)));
    expect(cutAt(made.solid, 20.01).area).toBeCloseTo(cutAt(tubeTop, 19).area, 0);
    expect(cutAt(made.solid, 59.99).area).toBeCloseTo(1800 - 50 * 20, 0);
  });

  it("begins with the teeth of a gear", async () => {
    const gear = body("gear", { id: "gear", width: 60, depth: 60, height: 10 });
    const ring = body("cylinder", { id: "ring", width: 30, depth: 30, height: 10, elevation: 50 });
    const { solid } = await make(gear, ring);
    const teeth = manifoldFromMeshData(await getManifoldRuntime(), meshForShape(gear)).rotate([90, 0, 0]).slice(9.9);
    const outline = teeth.toPolygons().reduce((most, loop) => (loop.length > most.length ? loop : most));
    const filled = (await getManifoldRuntime()).CrossSection.ofPolygons([outline]).area();
    expect(cutAt(solid, 10.005).area).toBeCloseTo(filled, -1);
    expect(cutAt(solid, 49.99).area).toBeCloseTo(Math.PI * 225, -1);
  });

  it("follows a tilted body's own axes: its end is square to the body", async () => {
    const tilted = body("cylinder", { id: "tilted", width: 20, depth: 20, height: 40, elevation: 60, x: 40, rotationZ: -40 });
    const { solid, sides } = await make(pipe, tilted, { smooth: 100 });
    expect(sides).toEqual(["top", "bottom"]);
    expect(solid.status()).toBe("NoError");
    // Every corner of the far end lies in the tilted body's end plane.
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, THREE.MathUtils.degToRad(-40))));
    const lowest = Math.min(...meshForShape(tilted).vertices.map((v) => new THREE.Vector3(...v).dot(up)));
    const reached = meshForShape((await make(pipe, tilted, { smooth: 100 })).adapter).vertices.filter((v) => Math.abs(new THREE.Vector3(...v).dot(up) - lowest) < 1e-3);
    expect(reached.length).toBeGreaterThan(20);
  });

  it("is the same body when both are turned out of every axis together", async () => {
    const straight = await make(pipe, body("box", { id: "duct", width: 60, depth: 30, height: 25, elevation: 60 }), { inside: "wall", wall: 3, smooth: 50 });
    const [rotationX, rotation, rotationZ] = [33, 21, -47];
    const turn = quaternionForShape({ rotationX, rotation, rotationZ });
    // The duct's middle is 62.5 mm above the pipe's, along the turned axis.
    const away = new THREE.Vector3(0, 62.5, 0).applyQuaternion(turn);
    const turnedPipe = body("cylinder", { id: "pipe", elevation: 100, rotationX, rotation, rotationZ });
    const turnedDuct = body("box", { id: "duct", width: 60, depth: 30, height: 25, x: away.x, z: away.z, elevation: 100 + 10 + away.y - 12.5, rotationX, rotation, rotationZ });
    const turned = await make(turnedPipe, turnedDuct, { inside: "wall", wall: 3, smooth: 50, sideA: "top", sideB: "bottom" });
    expect(turned.solid.genus()).toBe(1);
    // The points round the outlines are counted from another start, so the walls' facets lie a little differently.
    expect(Math.abs(turned.solid.volume() / straight.solid.volume() - 1)).toBeLessThan(0.01);
    expect(Math.abs(turned.solid.surfaceArea() / straight.solid.surfaceArea() - 1)).toBeLessThan(0.01);
  });

  it("bends round a corner and back over the top", async () => {
    const wallPort = body("box", { id: "port", width: 20, depth: 30, height: 30, x: 80, elevation: 60 });
    const elbow = await make(pipe, wallPort, { sideA: "top", sideB: "left", smooth: 100, inside: "wall" });
    expect(elbow.solid.genus()).toBe(1);
    const beside = body("cylinder", { id: "beside", width: 30, depth: 30, height: 20, x: 80 });
    const over = await make(pipe, beside, { sideA: "top", sideB: "top", inside: "wall" });
    expect(over.solid.genus()).toBe(1);
    expect(over.adapter.elevation).toBeCloseTo(20, 2);
    expect(over.adapter.height).toBeGreaterThan(30);
  });

  it("starts inside the bodies by the reach, past a rounded end", async () => {
    const ball = body("sphere", { id: "ball", width: 40, depth: 40, height: 40 });
    const high = { ...duct, elevation: 90 };
    expect(await refused(ball, high, { sideA: "top", sideB: "bottom" })).toBe("notFlat");
    const { adapter, solid } = await make(ball, high, { sideA: "top", sideB: "bottom", reach: 5 });
    expect(adapter.elevation).toBeCloseTo(35, 2);
    expect(adapter.height).toBeCloseTo(60, 2);
    expect(cutAt(solid, 35.01).area).toBeCloseTo(Math.PI * (400 - 225), -2);
  });

  it("draws one line round an end of several pieces", async () => {
    const legs = [-20, 20].map((x, i) => body("box", { id: `leg${i}`, width: 8, depth: 8, height: 20, x, elevation: 60 }));
    const { group } = await buildGroupedShapeFromSelection([...legs, body("box", { id: "plate", width: 60, depth: 20, height: 5, elevation: 80 })], 1_000_000);
    const { solid } = await make(pipe, group!);
    expect(cutAt(solid, 59.99).area).toBeCloseTo(48 * 8, 0);
  });

  it("says why where it cannot be made", async () => {
    expect(await refused(pipe, { ...duct, elevation: 20 })).toBe("noRoom");
    expect(await refused(pipe, { ...duct, elevation: 5, x: 5 })).toBe("noRoom");
    expect(await refused(pipe, duct, { inside: "wall", wall: 20 })).toBe("wallTooThick");
    expect(await refused(pipe, duct, { sideA: "bottom", sideB: "bottom" })).toBe("folds");
    // A reach through the whole body is named as such, and no other side is taken in its place.
    const flat = body("cylinder", { id: "flat", height: 20 });
    expect(await refused(flat, { ...duct, elevation: 60 }, { reach: 25 })).toBe("reachTooDeep");
    expect(await refused(flat, { ...duct, elevation: 60 }, { sideA: "top", sideB: "bottom", reach: 20 })).toBe("reachTooDeep");
    expect((await adapterForShapes([pipe], {})).adapter).toBeNull();
    expect((await adapterForShapes([pipe, { ...duct, hidden: true }], {})).adapter).toBeNull();
    expect((await adapterForShapes([pipe, duct, tube], {})).adapter).toBeNull();
  });

  it("is a hole between two holes, and a body otherwise", async () => {
    expect((await make({ ...pipe, hole: true }, { ...duct, hole: true })).adapter.hole).toBe(true);
    expect((await make({ ...pipe, hole: true }, duct)).adapter.hole).toBe(false);
  });
});

describe("Adapter that keeps the diameter (Discussion #3057)", () => {
  const ring = (id: string, x: number, elevation: number, more: Partial<WorkplaneShape> = {}) => body("cylinder", { id, width: 40, depth: 40, height: 20, x, elevation, ...more });
  const low = ring("low", 0, 0);
  /** Side by side and one higher, as in the pictures of the Discussion: an S-bend, and an arch from top to top. */
  const aside = ring("aside", 130, 170, { z: -60 });
  const beside = ring("beside", 160, 90);
  type Solid = Awaited<ReturnType<typeof make>>["solid"];
  /** How much of a body is cut in a plane through a point; `heading` is square to the plane. */
  const cutAcross = (solid: Solid, point: THREE.Vector3, heading: THREE.Vector3) => {
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(heading.clone().normalize(), new THREE.Vector3(0, 0, 1)));
    return solid.transform(turn.elements as never).slice(point.clone().applyMatrix4(turn).z).area();
  };

  it("is as thick half way as at both ends, where the walls from point to point get thinner", async () => {
    const thick = Math.PI * 400;
    // Half way of the S-bend, which is alike both ways, is the middle between the two ends.
    const middle = new THREE.Vector3(65, 95, -30);
    const heading = new THREE.Vector3(130 * 1.5, 150 * 1.5 - 150 / 2, -60 * 1.5);
    const kept = await make(low, aside, { smooth: 100, keepSize: true });
    const plain = await make(low, aside, { smooth: 100 });
    expect(Math.abs(cutAcross(kept.solid, middle, heading) / thick - 1)).toBeLessThan(0.01);
    expect(cutAcross(plain.solid, middle, heading) / thick).toBeLessThan(0.8);
    // And at both ends it has exactly their outline.
    for (const y of [20.02, 169.98]) expect(Math.abs(cutAt(kept.solid, y).area / thick - 1)).toBeLessThan(0.01);
  });

  it("keeps it over an arch from top to top, with the wall as thick at its highest point", async () => {
    const level = ring("level", 160, 0);
    const { solid, adapter } = await make(low, level, { sideA: "top", sideB: "top", keepSize: true, inside: "wall", wall: 4 });
    expect(solid.genus()).toBe(1);
    // Its highest point is half way: cut there square to the way, it is the ring of the ends.
    const top = solid.rotate([0, -90, 0]).slice(80);
    expect(top.area()).toBeCloseTo(Math.PI * (400 - 256), -1);
    const bounds = top.bounds();
    expect(bounds.max[0] - bounds.min[0]).toBeCloseTo(40, 1);
    expect(bounds.max[1] - bounds.min[1]).toBeCloseTo(40, 1);
    expect(adapter.elevation).toBeCloseTo(20, 2);
    expect((await make(low, beside, { sideA: "top", sideB: "top", keepSize: true, inside: "wall", wall: 4 })).solid.genus()).toBe(1);
  });

  it("goes round a corner with a passage from opening to opening", async () => {
    const lying = body("tube", { id: "lying", width: 40, depth: 40, height: 20, x: 110, elevation: 90, rotationZ: -90 });
    const made = await make(tube, lying, { inside: "openings", keepSize: true, sideA: "top", sideB: "bottom" });
    expect(made.openings).toEqual([true, true]);
    expect(made.solid.genus()).toBe(1);
  });

  it("holds the outline of two ducts all the way round a bend that also goes sideways", async () => {
    const place = { x: 150, z: 60, elevation: 130 };
    const ducts = await make(body("box", { id: "up", width: 20, depth: 40, height: 20 }), body("box", { id: "side", width: 20, depth: 40, height: 20, ...place }), { sideA: "top", sideB: "left", keepSize: true });
    // A body of one outline is as large as the outline times its middle line, so on the same way a square one measures it.
    const post = await make(body("box", { id: "up", width: 20, depth: 20, height: 20 }), body("box", { id: "side", width: 20, depth: 20, height: 20, ...place }), { sideA: "top", sideB: "left", keepSize: true });
    expect(Math.abs(ducts.solid.volume() / (20 * 40) / (post.solid.volume() / (20 * 20)) - 1)).toBeLessThan(0.005);
  });

  it("does not twist a duct on its way to one of another size or shape", async () => {
    const between = async (from: [number, number], to: [number, number], z: number) => (await make(
      body("box", { id: "up", width: from[0], depth: from[1], height: 20 }),
      body("box", { id: "side", width: 30, depth: to[1], height: to[0], x: 120, z, elevation: 100 }),
      { sideA: "top", sideB: "left", keepSize: true },
    )).solid.numTri();
    // Twisted walls are cut into far more strips than those of the same two ducts round a bend that does not go sideways.
    // The small outline fits into the large one either way round, and a long duct covers most of a square one across its corners.
    for (const [from, to] of [[[10, 20], [30, 60]], [[20, 20], [20, 40]], [[20, 20], [20, 80]], [[20, 20], [80, 20]]] as Array<[[number, number], [number, number]]>) {
      const [level, aside] = [await between(from, to, 0), await between(from, to, 120)];
      expect(aside, `${from} to ${to}`).toBeLessThan(level * 1.5);
    }
  });

  it("is the straight adapter where the ends are in line", async () => {
    const above = body("box", { id: "above", width: 60, depth: 30, height: 25, elevation: 60 });
    for (const smooth of [0, 60, 100]) {
      const [kept, plain] = [await make(pipe, above, { smooth, keepSize: true, inside: "wall" }), await make(pipe, above, { smooth, inside: "wall" })];
      expect(Math.abs(kept.solid.volume() / plain.solid.volume() - 1), String(smooth)).toBeLessThan(0.005);
    }
  });

  it("goes evenly from one size to another", async () => {
    const thin = ring("thin", 130, 170, { width: 20, depth: 20, z: -60 });
    const { solid } = await make(low, thin, { keepSize: true });
    const middle = new THREE.Vector3(65, 95, -30);
    const cut = cutAcross(solid, middle, new THREE.Vector3(195, 150, -90));
    expect(Math.abs(cut / (Math.PI * 225) - 1)).toBeLessThan(0.03);
  });

  it("leaves an end less sharply where a thick tube would fold, and says so where none fits", async () => {
    // The first curve folds here: its bend at the ends is narrower than the tube.
    const near = ring("near", 70, 100);
    expect((await make(low, near, { keepSize: true, inside: "wall" })).solid.genus()).toBe(1);
    expect(await refused(low, ring("tight", 60, 25), { sideA: "top", sideB: "bottom", keepSize: true })).toBe("tooTight");
  });
});
