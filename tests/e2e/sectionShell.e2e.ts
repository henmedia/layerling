import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { adapterForShapes } from "@/lib/adapterBody";
import { ADAPTER_DEFAULTS, type AdapterOptions } from "@/lib/adapterOptions";
import { buildHullShapeFromSelection, manifoldFromMeshData } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape } from "@/lib/editorMeshCore";
import { quaternionForShape } from "@/lib/geometryRotation";
import { sectionShellPositions } from "@/lib/sectionShell";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";

// Manifold loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };
const body = (kind: WorkplaneShape["kind"], more: Partial<WorkplaneShape>): WorkplaneShape => canonicalizeShape({
  id: `${kind}-${more.id ?? "a"}`, name: kind, kind, color: "#d97706", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 20, rotation: 0, ...more,
} as WorkplaneShape);

const adapter = async (first: WorkplaneShape, second: WorkplaneShape, options: Partial<AdapterOptions> = {}) =>
  (await adapterForShapes([first, second], { ...ADAPTER_DEFAULTS, ...options })).adapter!;
const round = body("cylinder", { id: "round" });
const square = body("box", { id: "square", width: 60, depth: 30, x: 10, elevation: 60 });
const gear = body("gear", { id: "gear", height: 6 });
const shaft = body("cylinder", { id: "shaft", width: 20, depth: 20, elevation: 40 });

/** The hollowed body and the one it was made of, both cut level by `at`: the ring's area, its pieces and how thin its wall is. */
const hollowed = async (shape: WorkplaneShape, wall: number, open: ShellSide[], floor: number | null = null) => {
  const result = await sectionShellPositions(shape, wall, open, "round", floor);
  if (!("positions" in result)) throw new Error(JSON.stringify(result));
  const runtime = await getManifoldRuntime();
  const { positions } = result;
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: new Float32Array(positions), triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  const solid = new runtime.Manifold(mesh);
  const outside = manifoldFromMeshData(runtime, meshForShape(shape));
  const level = (from: typeof solid, y: number) => from.rotate([90, 0, 0]).slice(y);
  return {
    solid,
    openings: (y: number) => level(solid, y).toPolygons().filter((loop) => loop.length > 2).length - 1,
    /** How much of the ring this far inside the outline is missing: 0 when the wall is at least that thick, seen level. */
    missing: (y: number, deep: number) => {
      const outline = level(outside, y);
      return outline.subtract(outline.offset(-deep, "Round", 2, 64)).subtract(level(solid, y)).area();
    },
    /** How much is left further inside than this. */
    beyond: (y: number, deep: number) => level(solid, y).intersect(level(outside, y).offset(-deep, "Round", 2, 64)).area(),
  };
};

describe("Hollowing a mesh body level by level", () => {
  it("hollows an adapter from a round end to a square one, open at both ends", async () => {
    const { solid, openings, missing, beyond } = await hollowed(await adapter(round, square), 2, ["top", "bottom"]);
    expect(solid.status()).toBe("NoError");
    expect(solid.genus()).toBe(1);
    for (const y of [20.1, 27, 33, 41, 52, 59.9]) {
      expect(openings(y)).toBe(1);
      expect(missing(y, 1.8)).toBeLessThan(0.2);
      expect(beyond(y, 3.2)).toBeLessThan(0.2);
    }
  });

  it("leaves the ends closed that are not open, as thick as the wall or the floor asked for", async () => {
    const shape = await adapter(round, square);
    const cup = await hollowed(shape, 2, ["top"]);
    expect([cup.openings(21.9), cup.openings(22.1), cup.openings(59.9)]).toEqual([0, 1, 1]);
    const floored = await hollowed(shape, 2, ["top"], 5);
    expect([floored.openings(24.9), floored.openings(25.1)]).toEqual([0, 1]);
    const sealed = await hollowed(shape, 2, []);
    expect([sealed.openings(21.9), sealed.openings(40), sealed.openings(58.1)]).toEqual([0, 1, 0]);
  });

  it("keeps the teeth of a gear outside, on an adapter and on a hull", async () => {
    const made = await hollowed(await adapter(gear, shaft), 1.5, ["top", "bottom"]);
    expect(made.missing(6.1, 1.4)).toBeLessThan(0.2);
    expect(made.openings(23)).toBe(1);
    const { group } = await buildHullShapeFromSelection([gear, shaft], 1_000_000);
    const hull = await hollowed(group!, 2, ["top"]);
    for (const y of [3, 20, 45]) {
      expect(hull.openings(y)).toBe(1);
      expect(hull.missing(y, 1.8)).toBeLessThan(0.2);
    }
  }, 60_000);

  it("leaves the middle of a tooth filled where the wall takes nearly all of it", async () => {
    // At this wall a speck of each of the twelve teeth would be left beside the inside.
    const twelve = body("gear", { id: "twelve", width: 28, depth: 28, height: 6, teeth: 12, toothSize: 2.5, gearBacklash: 0.2 });
    const { openings } = await hollowed(await adapter(twelve, shaft), 1.5, ["top", "bottom"]);
    expect(openings(6.1)).toBe(1);
  });

  it("hollows a curved adapter whose teeth get too narrow for the inside on the way", async () => {
    // The inside reaches into the teeth at the gear and ends in them at a stroke, at 14.4 mm.
    const wide = body("gear", { id: "wide", size: 44, width: 44, depth: 44, height: 10, teeth: 12, toothSize: 2.5, gearBacklash: 0.2, gearProfile: "involute", gearPressureAngle: 20 });
    const post = body("cylinder", { id: "post", size: 22, width: 22, depth: 22, height: 14, elevation: 42, sides: 108 });
    const made = await hollowed(await adapter(wide, post, { smooth: 40 }), 2, ["top", "bottom"]);
    expect(made.solid.genus()).toBe(1);
    for (const y of [10.1, 14.3, 14.5, 18, 26, 34, 41.9]) {
      expect(made.openings(y)).toBe(1);
      expect(made.missing(y, 1.8)).toBeLessThan(0.3);
    }
  }, 60_000);

  it("hollows a body turned out of every axis just as it does the upright one", async () => {
    const shape = await adapter(round, square);
    const upright = await hollowed(shape, 2, ["top"]);
    const turned = await hollowed({ ...shape, rotationX: 33, rotation: 21, rotationZ: -47 }, 2, ["top"]);
    expect(turned.solid.status()).toBe("NoError");
    expect(turned.solid.volume() / upright.solid.volume()).toBeCloseTo(1, 3);
    expect(turned.solid.surfaceArea() / upright.solid.surfaceArea()).toBeCloseTo(1, 3);
  });

  it("hollows an adapter made between two tilted bodies, square to its own ends", async () => {
    const [rotationZ, away] = [40, 60];
    const turn = quaternionForShape({ rotation: 0, rotationZ });
    const up = new THREE.Vector3(0, away, 0).applyQuaternion(turn);
    const low = body("cylinder", { id: "low", elevation: 50, rotationZ });
    const far = body("box", { id: "far", width: 60, depth: 30, x: up.x, z: up.z, elevation: 50 + up.y, rotationZ });
    const shape = await adapter(low, far, { sideA: "top", sideB: "bottom" });
    const whole = manifoldFromMeshData(await getManifoldRuntime(), meshForShape(shape)).volume();
    const through = await hollowed(shape, 2, ["top", "bottom"]);
    expect(through.solid.genus()).toBe(1);
    const cup = await hollowed(shape, 2, ["top"]);
    expect(cup.solid.genus()).toBe(0);
    // The floor of the cup is square to its axis: 2 mm over the opening of the round end.
    expect((cup.solid.volume() - through.solid.volume()) / (Math.PI * 18 * 18 * 2)).toBeCloseTo(1, 1);
    expect(cup.solid.volume()).toBeLessThan(whole * 0.35);
  });

  it("goes from side to side as well", async () => {
    const lying = await adapter(body("box", { id: "a", width: 20 }), body("box", { id: "b", width: 20, depth: 20, height: 12, x: 60, elevation: 4 }));
    const { solid } = await hollowed(lying, 2, ["left", "right"]);
    expect(solid.genus()).toBe(1);
    // Closed all round it stands along its own axis, not the upright one; a floor is only the bottom's.
    const sealed = await hollowed(lying, 2, []);
    expect(sealed.solid.volume()).toBeGreaterThan(solid.volume());
    expect(await sectionShellPositions(lying, 2, [], "round", 5)).toEqual({ cannot: true });
  });

  it("keeps the wall as thick as asked for where the sides swing out, measured in space", async () => {
    const wide = body("cylinder", { id: "wide", width: 100, depth: 100, elevation: 35 });
    for (const [gap, wall] of [[15, 3], [20, 4], [20, 2]]) {
      const shape = await adapter(round, { ...wide, elevation: 20 + gap }, { smooth: 100 });
      const { solid } = await hollowed(shape, wall, ["top", "bottom"]);
      const outside = manifoldFromMeshData(await getManifoldRuntime(), meshForShape(shape));
      // Both are round: their radius at every level is enough to measure between the two surfaces.
      const volume = outside.volume();
      const [whole, hollow] = [outside, solid].map((from) => from.rotate([90, 0, 0]));
      const areaAt = (from: typeof solid, y: number) => {
        const section = from.slice(y);
        const area = section.area();
        section.delete();
        return area;
      };
      const profile = Array.from({ length: gap * 10 - 1 }, (_, i) => {
        const y = 20 + (i + 1) / 10;
        const full = areaAt(whole, y);
        return { y, outer: Math.sqrt(full / Math.PI), inner: Math.sqrt((full - areaAt(hollow, y)) / Math.PI) };
      });
      [whole, hollow, outside, solid].forEach((made) => made.delete());
      // Closed all round the cavity stays, also where a splinter of rounding was left out.
      const sealed = await hollowed(shape, wall, []);
      expect(sealed.solid.volume(), `sealed, gap ${gap}, wall ${wall}`).toBeLessThan(volume * 0.9);
      expect(sealed.openings(20 + gap / 2)).toBe(1);
      const thinnest = Math.min(...profile.map((a) => Math.min(...profile.map((b) => Math.hypot(a.y - b.y, a.inner - b.outer)))));
      expect(thinnest, `gap ${gap}, wall ${wall}`).toBeGreaterThan(wall * 0.94);
      expect(thinnest, `gap ${gap}, wall ${wall}`).toBeLessThan(wall * 1.1);
    }
  }, 60_000);

  it("says when the wall is too thick, and leaves bodies that are no one outline per level to the kernel", async () => {
    const shape = await adapter(round, square);
    expect(await sectionShellPositions(shape, 19, ["top"])).toEqual({ tooThick: true });
    expect(await sectionShellPositions(shape, 2, ["top", "left"])).toEqual({ cannot: true });
    expect(await sectionShellPositions(await adapter(round, square, { inside: "wall" }), 0.5, ["top"])).toEqual({ cannot: true });
    expect(await sectionShellPositions(body("sphere", { height: 40 }), 2, ["top"])).toEqual({ cannot: true });
  });
});
