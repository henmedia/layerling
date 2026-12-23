import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildFlushHatchMesh, computeFlushHatch, type FlushHatchBodyInput, type FlushHatchResult } from "@/lib/flushHatch";

/*
 * Discussion #2406: the stripes of flush faces were as wide as all hatched spots together lay apart, so with Ctrl+A a
 * small face kept two or three coarse ones. Every spot has its own spacing now.
 */

/** A box from its lowest corner. */
function box(id: string, [x, y, z]: number[], [w, h, d]: number[], turn = new THREE.Matrix4()): FlushHatchBodyInput {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  mesh.position.set(x + w / 2, y + h / 2, z + d / 2);
  mesh.updateMatrix();
  return { id, meshes: [{ geometry: mesh.geometry, matrixWorld: mesh.matrix.clone().premultiply(turn) }] };
}

/** The spacings of the triangles whose middle lies in this part of the x axis. */
function spacingsBetween(result: FlushHatchResult, from: number, to: number) {
  const found = new Set<number>();
  for (let triangle = 0; triangle < result.triangleCount; triangle += 1) {
    const x = (result.positions[triangle * 9] + result.positions[triangle * 9 + 3] + result.positions[triangle * 9 + 6]) / 3;
    if (x > from && x < to) found.add(Number(result.spacings[triangle].toFixed(3)));
  }
  return [...found];
}

const post = box("post", [0, 0, 0], [7, 20, 35]);
const beam = box("beam", [0, 0, 16], [52, 20, 19]);
const farPlate = box("far-plate", [400, 0, 0], [60, 20, 60]);
const farLid = box("far-lid", [400, 20, 0], [60, 5, 60]);
const all = [post, beam, farPlate, farLid];
const ids = all.map((body) => body.id);

describe("the stripes of flush faces (Discussion #2406)", () => {
  it("are as wide with everything selected as with one body", () => {
    const one = computeFlushHatch(all, ["post"]);
    const everything = computeFlushHatch(all, ids);
    expect(one.triangleCount).toBeGreaterThan(0);
    expect(spacingsBetween(one, -1, 100)).toHaveLength(1);
    expect(spacingsBetween(everything, -1, 100)).toEqual(spacingsBetween(one, -1, 100));
    expect(spacingsBetween(everything, -1, 100)[0]).toBeLessThan(3);
    // The large spot far off keeps its own, wider ones.
    expect(spacingsBetween(everything, 390, 500)).toEqual(spacingsBetween(computeFlushHatch(all, ["far-lid"]), 390, 500));
    expect(spacingsBetween(everything, 390, 500)[0]).toBeGreaterThan(8);
  });

  it("reach the drawn hatching", () => {
    const result = computeFlushHatch(all, ids);
    const overlay = buildFlushHatchMesh(result)!;
    const drawn = overlay.children.flatMap((child) => Array.from((child as THREE.Mesh).geometry.getAttribute("uv").array));
    expect(drawn).toHaveLength(result.uvs.length);
    drawn.forEach((value, index) => expect(value).toBeCloseTo(result.uvs[index] / result.spacings[Math.floor(index / 6)], 3));
  });

  it.each([["level", new THREE.Matrix4()], ["turned", new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.4, 0.7, 0.2))]])(
    "share one width where spots cover each other on a plane, %s",
    (_, turn) => {
      // Three tops at one height, one over the other: with all selected each two of them are hatched.
      const plate = box("plate", [0, 0, 0], [80, 10, 80], turn);
      const strip = box("strip", [0, 2, 0], [80, 8, 12], turn);
      const block = box("block", [0, 5, 0], [12, 5, 12], turn);
      const result = computeFlushHatch([plate, strip, block], ["plate", "strip", "block"]);
      expect(result.testedBodyPairs).toBe(3);
      expect(new Set(result.spacings).size).toBe(1);
    },
  );

  it("differ where two spots lie on one plane but apart", () => {
    const plate = box("plate", [0, 0, 0], [200, 10, 80]);
    const small = box("small", [5, 10, 5], [10, 10, 10]);
    const large = box("large", [100, 10, 0], [80, 10, 80]);
    const result = computeFlushHatch([plate, small, large], ["plate"]);
    expect(spacingsBetween(result, 0, 20)).toEqual([2]);
    expect(spacingsBetween(result, 100, 180)).toEqual([10]);
  });

  /** A right-angled wedge, its two short sides along x and z, its top at y = 0. */
  function wedge(id: string, x: number, z: number, side: number, depth: number, turn: THREE.Matrix4): FlushHatchBodyInput {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(side, 0), new THREE.Vector2(0, side)]);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    return { id, meshes: [{ geometry, matrixWorld: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, 0, z).premultiply(turn) }] };
  }

  it("share one width where lopsided spots cover each other on a plane turned in every direction", () => {
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.6, 0.5, 0.7));
    const plate = box("plate", [0, -10, 0], [100, 10, 100], turn);
    const result = computeFlushHatch([plate, wedge("big", 5, 5, 80, 6, turn), wedge("small", 10, 10, 15, 3, turn)], ["plate", "big", "small"]);
    expect(result.testedBodyPairs).toBe(3);
    expect(new Set(result.spacings).size).toBe(1);
  });

  it("stay as they are for a peg in the opening of a frame and for a block next to a larger one", () => {
    const plate = box("plate", [0, 0, 0], [400, 10, 200]);
    const outline = new THREE.Shape([[0, 0], [200, 0], [200, 200], [0, 200]].map(([x, y]) => new THREE.Vector2(x, y)));
    outline.holes.push(new THREE.Path([[20, 20], [20, 180], [180, 180], [180, 20]].map(([x, y]) => new THREE.Vector2(x, y))));
    const frame: FlushHatchBodyInput = {
      id: "frame",
      meshes: [{ geometry: new THREE.ExtrudeGeometry(outline, { depth: 10, bevelEnabled: false }), matrixWorld: new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 20, 0) }],
    };
    const bodies = [plate, frame, box("peg", [95, 10, 95], [10, 10, 10]), box("block", [250, 10, 0], [10, 10, 10]), box("neighbour", [260, 10, 0], [100, 10, 100])];
    const result = computeFlushHatch(bodies, ["plate"]);
    expect(spacingsBetween(result, 90, 110)).toContain(2);
    expect(spacingsBetween(result, 250, 260)).toEqual([2]);
    expect(spacingsBetween(result, 260, 360)).toEqual([10]);
  });

  it("share one width where the triangles are thinner than the tolerance", () => {
    // The caps of a finely made cylinder are fans of slivers, 0.024 mm wide at the rim.
    const disc = new THREE.CylinderGeometry(10, 10, 5, 2600);
    const at = (id: string): FlushHatchBodyInput => ({ id, meshes: [{ geometry: disc, matrixWorld: new THREE.Matrix4().makeTranslation(0, 12.5, 0) }] });
    const withBar = at("with-bar");
    const plate = box("plate", [-250, 0, -250], [500, 10, 500]);
    const bodies = [plate, at("disc"), { id: "with-bar", meshes: [...withBar.meshes, ...box("bar", [50, 10, 0], [150, 5, 10]).meshes] }];
    expect(new Set(computeFlushHatch(bodies, ["plate"]).spacings).size).toBe(1);
  });

  it("are found quickly among many spots", () => {
    const plate = box("plate", [0, 0, 0], [300, 5, 300]);
    const pegs = Array.from({ length: 225 }, (_, index) => box(`peg-${index}`, [(index % 15) * 20, 5, Math.floor(index / 15) * 20], [8, 8, 8]));
    const bodies = [plate, ...pegs];
    const result = computeFlushHatch(bodies, bodies.map((body) => body.id));
    expect(result.testedBodyPairs).toBe(225);
    expect(new Set(result.spacings)).toEqual(new Set([2]));
  });
});
