import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { getManifoldRuntime, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { outlineOffsetPlan } from "@/lib/outlineOffset";
import { normalizeTagCable } from "@/lib/tagCable";
import { growsPastItsCorners } from "@/lib/tagCableOffset";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Audit gp37 (26.12.2026, B6.1): whether an offset tag grew past its corners was asked of every corner against every
 * triangle of the old body, seconds long on a finely drawn one. Only the triangles near a corner are asked now, and the
 * answer has to be the same one, to the last bit of a distance at the limit.
 */

type Asked = Parameters<typeof growsPastItsCorners>;
const asked: Asked[] = [];
vi.mock("@/lib/tagCableOffset", async (original) => {
  const real = await original<typeof import("@/lib/tagCableOffset")>();
  return { ...real, growsPastItsCorners: (...args: Asked) => { asked.push(args); return real.growsPastItsCorners(...args); } };
});

/** As it was before. */
function askedOfAll(old: ArrayLike<number>, grown: ArrayLike<number>, z: number, reach: number, limit: number): boolean {
  const triangle = new THREE.Triangle();
  const point = new THREE.Vector3();
  const nearest = new THREE.Vector3();
  for (let at = 0; at + 2 < grown.length; at += 3) {
    if (Math.abs(grown[at + 2] - z) > reach) continue;
    point.set(grown[at], grown[at + 1], grown[at + 2]);
    let near = false;
    for (let from = 0; from + 8 < old.length && !near; from += 9) {
      if ([0, 1, 2].some((axis) => Math.min(old[from + axis], old[from + 3 + axis], old[from + 6 + axis]) - grown[at + axis] > limit || grown[at + axis] - Math.max(old[from + axis], old[from + 3 + axis], old[from + 6 + axis]) > limit)) continue;
      triangle.a.fromArray(old, from);
      triangle.b.fromArray(old, from + 3);
      triangle.c.fromArray(old, from + 6);
      near = triangle.closestPointToPoint(point, nearest).distanceTo(point) <= limit;
    }
    if (!near) return true;
  }
  return false;
}

/** The same numbers every run. */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const tag = (text: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "t", name: "t", kind: "text", text, font: "Sans", color: "#2266cc", x: 0, z: 0, elevation: 0, rotation: 0, width: text.length * 11, depth: 16, size: 40, height: 8,
  textPlate: true, textCable: normalizeTagCable({ diameter: 4, grip: 1, play: 0.2 })!, ...more,
} as WorkplaneShape);

let runtime: Awaited<ReturnType<typeof getManifoldRuntime>>;
beforeAll(async () => {
  setManifoldAssetBase(pathToFileURL(resolve("apps/web/public") + "/").href);
  runtime = await getManifoldRuntime();
  await loadTextFonts();
}, 60_000);

describe("whether an offset tag grew past its corners", () => {
  it("is told as before for real tags, at the limit given and at others", () => {
    asked.length = 0;
    for (const shape of [tag("Anna"), tag("Anna", { textPlate: false }), tag("Kai 7", { width: 90 })]) {
      for (const [distance, edges] of [[0.5, "round"], [1.5, "sharp"]] as const) outlineOffsetPlan(runtime, shape, distance, false, edges, false, true);
    }
    const real = asked.splice(0);
    expect(real.length).toBeGreaterThan(3);
    const told = new Set<boolean>();
    for (const [old, grown, z, reach, limit] of real) {
      for (const share of [1, 0.98, 0.9, 0.5, 0.1]) {
        const answer = growsPastItsCorners(old, grown, z, reach, limit * share);
        expect(answer).toBe(askedOfAll(old, grown, z, reach, limit * share));
        told.add(answer);
      }
    }
    expect([...told].sort()).toEqual([false, true]);
  });

  it("is told as before for each corner by itself, long triangles and a distance right at the limit included", () => {
    const random = dice(37);
    let near = 0;
    let far = 0;
    for (let round = 0; round < 40; round += 1) {
      const spread = [2, 30, 400][round % 3];
      const old: number[] = [];
      for (let index = 0; index < 60; index += 1) {
        const middle = [random() * spread, random() * 6, (random() - 0.5) * 20];
        // Every fifth one runs along the whole body.
        const size = index % 5 === 0 ? spread : 1.5;
        for (let corner = 0; corner < 3; corner += 1) old.push(middle[0] + (random() - 0.5) * size, middle[1] + (random() - 0.5) * 2, middle[2] + (random() - 0.5) * 3);
      }
      for (let index = 0; index < 40; index += 1) {
        const corner = [(random() * 1.2 - 0.1) * spread, random() * 8 - 1, (random() - 0.5) * 24];
        const limits = [0.05, 0.7, 3];
        // Its own distance to the triangle it is nearest to, one step of a number less, and one more.
        const triangle = new THREE.Triangle();
        const point = new THREE.Vector3().fromArray(corner);
        let least = Infinity;
        for (let from = 0; from < old.length; from += 9) {
          triangle.a.fromArray(old, from);
          triangle.b.fromArray(old, from + 3);
          triangle.c.fromArray(old, from + 6);
          least = Math.min(least, triangle.closestPointToPoint(point, new THREE.Vector3()).distanceTo(point));
        }
        limits.push(least, least * (1 - Number.EPSILON), least * (1 + Number.EPSILON));
        for (const limit of limits) {
          const answer = growsPastItsCorners(old, corner, 0.5, 9, limit);
          expect(answer).toBe(askedOfAll(old, corner, 0.5, 9, limit));
          if (answer) far += 1;
          else near += 1;
        }
      }
    }
    expect(Math.min(near, far)).toBeGreaterThan(1000);
  });

  it("is told as before of nothing, of a single point and of numbers that are none", () => {
    const one = [0, 0, 0, 1, 0, 0, 0, 0, 1];
    const cases: [number[], number[], number][] = [
      [[], [0, 0, 0], 1], [one, [], 1], [[2, 2, 2, 2, 2, 2, 2, 2, 2], [2, 2, 3], 1], [[2, 2, 2, 2, 2, 2, 2, 2, 2], [2, 2, 3], 0.5], [one, [0.2, 0, 0.2], 0],
      [one, [NaN, 0, 0], 1], [one, [0, 0, NaN], 1], [[NaN, 0, 0, 1, 0, 0, 0, 0, 1], [0.1, 0, 0.1], 1], [[NaN, 0, 0, 1, 0, 0, 0, 0, 1, ...one], [0.1, 0, 0.1], 1], [one, [0, 0, 0], NaN],
    ];
    for (const [old, grown, limit] of cases) expect(growsPastItsCorners(old, grown, 0, 5, limit)).toBe(askedOfAll(old, grown, 0, 5, limit));
  });

  it("asks only the triangles near a corner", () => {
    // A bar of 50 mm in fine strips: each corner is near a few of them.
    const strips: number[] = [];
    const grown: number[] = [];
    for (let index = 0; index < 1000; index += 1) {
      const x = index / 20;
      strips.push(x, 0, -1, x + 0.05, 0, -1, x, 0, 1);
      if (index % 5 === 0) grown.push(x, 0.5, 0);
    }
    let read = 0;
    const old = new Proxy(strips, { get: (target, key, self) => { read += 1; return Reflect.get(target, key, self); } });
    expect(growsPastItsCorners(old, grown, 0, 5, 1)).toBe(false);
    // A few times for each of the 9000 numbers, not for each number and corner.
    expect(read).toBeLessThan(60_000);
  });
});
