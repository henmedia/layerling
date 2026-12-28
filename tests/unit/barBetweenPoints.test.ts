import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BAR_DIAMETER, BAR_MAX, barBetweenPoints, readBarDiameter, straightEnds, writeBarDiameter, type ScenePoint } from "@/lib/barBetweenPoints";
import { COMMAND_KEYWORDS } from "@/lib/commandKeywords";
import { searchCommands } from "@/lib/commandSearch";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** The middles of the end faces of the cylinder as the design keeps it, rounded as a shape is. */
function endsOf(from: ScenePoint, to: ScenePoint, past = 0) {
  const placement = barBetweenPoints(from, to, past)!;
  const bar = canonicalizeShape({ id: "bar", name: "Cylinder", kind: "cylinder", color: "#123456", size: 3, width: 3, depth: 3, ...placement } as WorkplaneShape);
  const turn = new THREE.Euler(...[bar.rotationX ?? 0, bar.rotation, bar.rotationZ ?? 0].map((angle) => THREE.MathUtils.degToRad(angle)) as [number, number, number], "XYZ");
  const middle = new THREE.Vector3(bar.x, (bar.elevation ?? 0) + bar.height / 2, bar.z);
  const half = new THREE.Vector3(0, bar.height / 2, 0).applyEuler(turn);
  return [middle.clone().sub(half), middle.clone().add(half)];
}
const vector = (point: ScenePoint) => new THREE.Vector3(point.x, point.y, point.z);

describe("a bar between two points (Discussion #3131)", () => {
  it("ends on both points, whichever way it leans", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const directions = Array.from({ length: 1500 }, () => new THREE.Vector3(random(), random(), random()).normalize());
    // Straight up, down and along the plate, and leaning by less than the half degree a shape rounds away.
    for (const [x, y, z] of [[0, 1, 0], [0, -1, 0], [1, 0, 0], [0, 0, -1], [0.005, 1, 0], [0, -1, 0.004], [1, 0.003, 0.002]]) directions.push(new THREE.Vector3(x, y, z).normalize());
    for (const [index, direction] of directions.entries()) {
      const length = [0.1, 1, 40, 100][index % 4];
      const from = { x: 10 * random(), y: 10 * random(), z: 10 * random() };
      const to = vector(from).addScaledVector(direction, length);
      const [start, end] = endsOf(from, to);
      expect(start.distanceTo(vector(from))).toBeLessThan(0.01);
      expect(end.distanceTo(to)).toBeLessThan(0.01);
    }
  });

  it("runs on by the same length past each point", () => {
    const [start, end] = endsOf({ x: 0, y: 10, z: 0 }, { x: 30, y: 50, z: 0 }, 5);
    expect(start.distanceTo(new THREE.Vector3(-3, 6, 0))).toBeLessThan(0.005);
    expect(end.distanceTo(new THREE.Vector3(33, 54, 0))).toBeLessThan(0.005);
  });

  it("makes none between points on top of each other, however far it is to run on", () => {
    const point = { x: 1, y: 2, z: 3 };
    expect(barBetweenPoints(point, point, 10)).toBeNull();
    expect(barBetweenPoints(point, { ...point, x: 1.04 })).toBeNull();
    expect(barBetweenPoints(point, { ...point, x: Number.NaN })).toBeNull();
  });

  it("takes a measured straight edge by its ends and leaves a curved one", () => {
    const at = (x: number, z: number) => ({ x, y: 0, z });
    expect(straightEnds([at(0, 0), at(4, 0), at(10, 0)])).toEqual([at(0, 0), at(10, 0)]);
    expect(straightEnds([at(0, 0), at(5, 1), at(10, 0)])).toBeNull();
    expect(straightEnds([at(0, 0), at(5, 5), at(0, 0)])).toBeNull();
    expect(straightEnds([at(0, 0)])).toBeNull();
  });
});

describe("the diameter of the last bar", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("is kept in the browser, and anything else there gives the first one's", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) } });
    expect(readBarDiameter()).toBe(BAR_DIAMETER);
    writeBarDiameter(4.5);
    expect(readBarDiameter()).toBe(4.5);
    for (const broken of ["", "x", "-2", "0", String(BAR_MAX + 1)]) {
      store.set([...store.keys()][0], broken);
      expect(readBarDiameter()).toBe(BAR_DIAMETER);
    }
  });
});

describe("the command search", () => {
  it("finds the bar by what it is used for, though its button is among the tape measure's", () => {
    const commands = Object.entries(COMMAND_KEYWORDS).map(([id, keywords]) => ({ id, label: id === "tape-bar" ? "Bar along a measurement" : "", group: "", keywords }));
    for (const word of ["strut", "rod", "bar", "truss", "tie rod"]) expect(searchCommands(commands, word)[0].id).toBe("tape-bar");
  });
});
