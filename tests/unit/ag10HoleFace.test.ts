import * as THREE from "three";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The face read of the hole pattern walks the whole mesh for the triangle under the click, for the flat face round it
 * and for the round face round it. Each is done once: the read of a flat face used to look for all three again, seven
 * walks where three do.
 */

const walks = { nearest: 0, planar: 0, round: 0 };
vi.mock("@/lib/rotationPivot", async (original) => {
  const actual = await original<typeof import("@/lib/rotationPivot")>();
  return {
    ...actual,
    nearestFaceTriangle: (...args: Parameters<typeof actual.nearestFaceTriangle>) => { walks.nearest += 1; return actual.nearestFaceTriangle(...args); },
    planarFaceTriangles: (...args: Parameters<typeof actual.planarFaceTriangles>) => { walks.planar += 1; return actual.planarFaceTriangles(...args); },
  };
});
vi.mock("@/lib/roundFaceAxis", async (original) => {
  const actual = await original<typeof import("@/lib/roundFaceAxis")>();
  return { ...actual, roundFaceTriangles: (...args: Parameters<typeof actual.roundFaceTriangles>) => { walks.round += 1; return actual.roundFaceTriangles(...args); } };
});

import { isRoundWallFace, readHolePatternFace, readPerforableFace } from "@/lib/holePatternShapes";

function soup(geometry: THREE.BufferGeometry) {
  return Float64Array.from((geometry.index ? geometry.toNonIndexed() : geometry).getAttribute("position").array as Float32Array);
}

/** A tube standing on y with its rims: the outer wall and the bore in `sides` facets each. */
function tube(outer: number, inner: number, height: number, sides: number) {
  const out: number[] = [];
  const at = (radius: number, angle: number, y: number) => [radius * Math.sin(angle), y, radius * Math.cos(angle)];
  const quad = (a: number[], b: number[], c: number[], d: number[]) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let s = 0; s < sides; s += 1) {
    const a0 = (s / sides) * Math.PI * 2;
    const a1 = ((s + 1) / sides) * Math.PI * 2;
    quad(at(outer, a0, 0), at(outer, a1, 0), at(outer, a1, height), at(outer, a0, height));
    quad(at(inner, a1, 0), at(inner, a0, 0), at(inner, a0, height), at(inner, a1, height));
    quad(at(outer, a0, height), at(outer, a1, height), at(inner, a1, height), at(inner, a0, height));
    quad(at(outer, a1, 0), at(outer, a0, 0), at(inner, a0, 0), at(inner, a1, 0));
  }
  return new Float64Array(out);
}

const box = soup(new THREE.BoxGeometry(40, 20, 30, 4, 4, 4));
const wall = tube(30, 26, 40, 96);
const top = { x: 3, y: 10, z: 2 };
const up = { x: 0, y: 1, z: 0 };
const side = { x: 0, y: 20, z: 30 };
const out = { x: 0, y: 0, z: 1 };

describe("the face read of the hole pattern walks the mesh once for each thing it needs", () => {
  beforeEach(() => { walks.nearest = walks.planar = walks.round = 0; });

  it("on a flat face, read for the hole pattern", () => {
    const read = readHolePatternFace(box, top, up);
    expect(read.ok && !isRoundWallFace(read.face)).toBe(true);
    expect(walks).toEqual({ nearest: 1, planar: 1, round: 1 });
  });

  it("on a flat face, read as a flat face", () => {
    expect(readPerforableFace(box, top, up).ok).toBe(true);
    expect(walks).toEqual({ nearest: 1, planar: 1, round: 1 });
  });

  it("on a round wall", () => {
    const read = readHolePatternFace(wall, side, out);
    expect(read.ok && isRoundWallFace(read.face)).toBe(true);
    expect(walks).toEqual({ nearest: 1, planar: 1, round: 1 });
    walks.nearest = walks.planar = walks.round = 0;
    expect(readPerforableFace(wall, side, out)).toEqual({ ok: false, reason: "curved" });
    expect(walks).toEqual({ nearest: 1, planar: 1, round: 1 });
  });

  it("gives the same flat face either way", () => {
    const viaPattern = readHolePatternFace(box, top, up);
    const direct = readPerforableFace(box, top, up);
    expect(viaPattern).toEqual(direct);
    if (!direct.ok) throw new Error("no face");
    expect(direct.face.thickness).toBeCloseTo(20, 6);
    expect(direct.face.wall).toBeCloseTo(20, 6);
    expect(direct.face.outline.loops.length).toBe(1);
  });

  it("reads no face where the click faces nothing", () => {
    expect(readHolePatternFace(box, top, { x: 1, y: 1, z: 1 })).toEqual({ ok: false, reason: "noFace" });
    expect(walks).toEqual({ nearest: 1, planar: 0, round: 0 });
  });
});
