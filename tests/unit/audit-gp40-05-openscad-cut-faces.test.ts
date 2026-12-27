import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { recolourOpenscadCutFaces } from "@/lib/openscadCutFaces";

function boxPositions(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number, inwards = false): Float32Array {
  const g = new THREE.BoxGeometry(maxX - minX, maxY - minY, maxZ - minZ).toNonIndexed();
  g.translate((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  const pos = Float32Array.from(g.getAttribute("position").array);
  g.dispose();
  if (inwards) {
    for (let i = 0; i < pos.length; i += 9) {
      for (let k = 0; k < 3; k += 1) {
        const tmp = pos[i + 3 + k];
        pos[i + 3 + k] = pos[i + 6 + k];
        pos[i + 6 + k] = tmp;
      }
    }
  }
  return pos;
}

describe("openscadCutFaces audit gp40-05", () => {
  it("does not bridge colour across collapsed zero-length edges sharing a corner", () => {
    const b1 = boxPositions(0, 0, 0, 10, 10, 10, false);
    const b2 = boxPositions(10, 10, 10, 20, 20, 20, false);
    // Find an edge of b1 starting at (10,10,10) and an edge of b2 starting at (10,10,10).
    let e1a = [0, 0, 0], e1b = [0, 0, 0];
    for (let t = 0; t < 12; t += 1) {
      for (let s = 0; s < 3; s += 1) {
        const a = [b1[t * 9 + s * 3], b1[t * 9 + s * 3 + 1], b1[t * 9 + s * 3 + 2]];
        const b = [b1[t * 9 + ((s + 1) % 3) * 3], b1[t * 9 + ((s + 1) % 3) * 3 + 1], b1[t * 9 + ((s + 1) % 3) * 3 + 2]];
        if (a[0] === 10 && a[1] === 10 && a[2] === 10) { e1a = a; e1b = b; break; }
      }
    }
    let e2a = [0, 0, 0], e2b = [0, 0, 0];
    for (let t = 0; t < 12; t += 1) {
      for (let s = 0; s < 3; s += 1) {
        const a = [b2[t * 9 + s * 3], b2[t * 9 + s * 3 + 1], b2[t * 9 + s * 3 + 2]];
        const b = [b2[t * 9 + ((s + 1) % 3) * 3], b2[t * 9 + ((s + 1) % 3) * 3 + 1], b2[t * 9 + ((s + 1) % 3) * 3 + 2]];
        if (a[0] === 10 && a[1] === 10 && a[2] === 10) { e2a = a; e2b = b; break; }
      }
    }
    // Two degenerate triangles with collapsed edge (10,10,10)->(10,10,10), each attached to its own box.
    const deg1 = new Float32Array([...e1b, ...e1a, ...e1a]);
    const deg2 = new Float32Array([...e2b, ...e2a, ...e2a]);
    const pos = new Float32Array(b1.length + 18 + b2.length);
    pos.set(b1, 0);
    pos.set(deg1, b1.length);
    pos.set(deg2, b1.length + 9);
    pos.set(b2, b1.length + 18);
    const keys = [...Array(12).fill("blue"), "cut", "cut", ...Array(12).fill("cut")];
    recolourOpenscadCutFaces(pos, keys.map((_, i) => i), keys, "cut");
    // deg1 adjoins blue b1, deg2 adjoins cut-coloured b2 (author's own box) — blue must not jump across the collapsed corner edge.
    expect(keys[12]).toBe("blue");
    expect(keys[13]).not.toBe("blue");
    expect([...new Set(keys.slice(14))]).toEqual(["cut"]);
  });

  it("assigns a hollow cavity to its enclosing body even when an inner body sits flush against the hollow wall", () => {
    // Red outer box [0..20]^3 with hollow cavity [4..16]^3 (inwards) containing a blue inner box [5..15, 5..15, 5..16.00002]
    // whose top face protrudes by 2e-5 mm past the hollow's z=16 wall (typical float-rounding tolerance).
    const outer = boxPositions(0, 0, 0, 20, 20, 20, false);
    const hollow = boxPositions(4, 4, 4, 16, 16, 16, true);
    // Put a +Z face (z=16) first in hollow.
    const hollowTopFirst = new Float32Array(hollow.length);
    let topIdx = 0;
    for (let t = 0; t < 12; t += 1) {
      if (hollow[t * 9 + 2] === 16 && hollow[t * 9 + 5] === 16 && hollow[t * 9 + 8] === 16) { topIdx = t; break; }
    }
    hollowTopFirst.set(hollow.subarray(topIdx * 9, topIdx * 9 + 9), 0);
    let dst = 9;
    for (let t = 0; t < 12; t += 1) {
      if (t === topIdx) continue;
      hollowTopFirst.set(hollow.subarray(t * 9, t * 9 + 9), dst);
      dst += 9;
    }
    const innerBlue = boxPositions(5, 5, 5, 15, 15, 16.00002, false);
    const pos = new Float64Array(outer.length + hollowTopFirst.length + innerBlue.length);
    pos.set(outer, 0);
    pos.set(hollowTopFirst, outer.length);
    pos.set(innerBlue, outer.length + hollowTopFirst.length);
    const keys = [...Array(12).fill("red"), ...Array(12).fill("cut"), ...Array(12).fill("blue")];
    recolourOpenscadCutFaces(pos, keys.map((_, i) => i), keys, "cut");
    expect([...new Set(keys.slice(12, 24))]).toEqual(["red"]);
  });
});
