import manifoldModule from "manifold-3d";
import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { boxFrameOpeningRadius, shapeBoxFrame, shapeTakesBoxFrame } from "@/lib/boxFrame";
import { createBoxFrameWithEndsGeometry } from "@/lib/boxFrameEnds";
import { cadModifierPrimitiveForAnalyticShape } from "@/lib/cadBakeMetadata";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { createRoundedBoxGeometry } from "@/lib/roundedBoxGeometry";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The box frame on a Rounded box whose top or bottom is rounded too: the openings keep clear of every rounding, and
 * the drawn body is the Rounded box less the openings, cut by the mesh kernel.
 */

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function rounded(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "frame", name: "Rounded box", kind: "roundedBox", x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 40, height: 20, rotation: 0, color: "#e74c3c",
    boxFrame: true, cornerFillet: 3, topBottomFillet: 2, boxFrameX: 30, boxFrameY: 40, boxFrameZ: 20, ...extra,
  } as WorkplaneShape;
}

function volume(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  let total = 0;
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let index = 0; index < position.count; index += 3) {
    a.fromBufferAttribute(position, index);
    b.fromBufferAttribute(position, index + 1);
    c.fromBufferAttribute(position, index + 2);
    total += a.dot(b.clone().cross(c)) / 6;
  }
  return total;
}

function openEdges(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute("position");
  const key = (index: number) => [position.getX(index), position.getY(index), position.getZ(index)].map((v) => Math.round(v * 1000)).join(",");
  const edges = new Map<string, number>();
  for (let index = 0; index < position.count; index += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const from = key(index + corner);
      const to = key(index + ((corner + 1) % 3));
      const reverse = `${to}|${from}`;
      if ((edges.get(reverse) ?? 0) > 0) edges.set(reverse, edges.get(reverse)! - 1);
      else edges.set(`${from}|${to}`, (edges.get(`${from}|${to}`) ?? 0) + 1);
    }
  }
  return [...edges.values()].filter((count) => count > 0).length;
}

describe("box frame with a rounded top and bottom", () => {
  it("takes a rounded top and bottom, the openings clear of every rounding", () => {
    const shape = rounded();
    expect(shapeTakesBoxFrame(shape)).toBe(true);
    const frame = shapeBoxFrame(shape)!;
    expect(frame.ends).toEqual([2, 2]);
    expect(frame.radii).toEqual([3, 3, 3, 3]);
    // Across: clear of the corners (3 mm) and the ends (2 mm); up: clear of the ends.
    expect([frame.x, frame.y, frame.z]).toEqual([24, 34, 16]);
    expect(boxFrameOpeningRadius(shape, "boxFrameZ")).toBe(2);
    // A top rounded more than the corners sets the bars across too.
    expect(shapeBoxFrame(rounded({ topBottomFillet: 5 }))!.x).toBe(20);
    // Top and bottom on their own.
    expect(shapeBoxFrame(rounded({ topBottomFillet: 1, bottomFillet: 4 }))).toMatchObject({ ends: [1, 4], z: 12 });
    // The exact body gets them.
    expect(cadModifierPrimitiveForAnalyticShape(shape)).toMatchObject({ kind: "box", frame: { ends: [2, 2] } });
  });

  it("rounds the corners of all three openings at once, like the outside or on their own, on a plain box too", () => {
    const shape = rounded();
    expect(shapeBoxFrame(shape)).toMatchObject({ innerRadii: [3, 3, 3, 3], sideRadii: [3, 3] });
    expect(shapeBoxFrame(rounded({ boxFrameInnerOwn: true, boxFrameInnerRadius: 5 }))).toMatchObject({ innerRadii: [5, 5, 5, 5], sideRadii: [5, 5] });
    // Each opening at most half its narrower side: from the front 24 by 16, from the side 34 by 16.
    expect(shapeBoxFrame(rounded({ boxFrameInnerOwn: true, boxFrameInnerRadius: 11 }))).toMatchObject({ innerRadii: [11, 11, 11, 11], sideRadii: [8, 8] });
    const box = { ...shape, kind: "box", cornerFillet: undefined, topBottomFillet: undefined, boxFrameX: 16, boxFrameY: 16, boxFrameZ: 16 } as WorkplaneShape;
    expect(shapeBoxFrame(box)!.sideRadii).toBeUndefined();
    expect(shapeBoxFrame({ ...box, boxFrameInnerOwn: true, boxFrameInnerRadius: 2 })).toMatchObject({ innerRadii: [2, 2, 2, 2], sideRadii: [2, 2] });
    // Without an opening up there is nothing to round from the front or the side.
    expect(shapeBoxFrame({ ...box, boxFrameZ: 0, boxFrameInnerOwn: true, boxFrameInnerRadius: 2 })!.sideRadii).toBeUndefined();
    // A plain box's frame with them is cut by the mesh kernel too, closed.
    const frame = shapeBoxFrame({ ...box, boxFrameInnerOwn: true, boxFrameInnerRadius: 2 })!;
    expect(openEdges(createBoxFrameWithEndsGeometry(30, 20, 40, frame))).toBe(0);
  });

  it("gives each opening its own rounding when asked, starting from the one for all three", () => {
    const own = rounded({ boxFrameInnerOwn: true, boxFrameInnerRadius: 4 });
    // Switched on without values of their own, each keeps the one for all three.
    expect(shapeBoxFrame({ ...own, boxFrameInnerEach: true })).toMatchObject({ innerRadii: [4, 4, 4, 4], sideRadii: [4, 4] });
    // From above 6, from the front 2, from the side 0 (square), each at most half its narrower side.
    const each = shapeBoxFrame({ ...own, boxFrameInnerEach: true, boxFrameInnerTop: 6, boxFrameInnerFront: 2, boxFrameInnerSide: 0 })!;
    expect(each.innerRadii).toEqual([6, 6, 6, 6]);
    expect(each.sideRadii).toEqual([2, 0]);
    expect(shapeBoxFrame({ ...own, boxFrameInnerEach: true, boxFrameInnerFront: 30 })!.sideRadii).toEqual([8, 4]);
    // Only with corners of their own: following the outside, the three are not apart.
    expect(shapeBoxFrame({ ...rounded(), boxFrameInnerEach: true, boxFrameInnerTop: 6 })!.innerRadii).toEqual([3, 3, 3, 3]);
    // Drawn closed, each opening with its own corners.
    expect(openEdges(createBoxFrameWithEndsGeometry(30, 20, 40, each))).toBe(0);
  });

  it("stays solid where the exact body could not follow: an end past half the narrower side, or flat chamfers", () => {
    expect(shapeTakesBoxFrame(rounded({ width: 10, depth: 10, topBottomFillet: 6, height: 30 }))).toBe(false);
    expect(shapeTakesBoxFrame(rounded({ roundedBoxQuality: 1 }))).toBe(false);
  });

  it("draws the Rounded box less the openings, closed, with the opening's corners", () => {
    for (const extra of [{}, { boxFrameZ: 0 }, { boxFrameInnerOwn: true, boxFrameInnerRadius: 5 }, { topBottomFillet: 1, bottomFillet: 3 }] as Partial<WorkplaneShape>[]) {
      const shape = rounded(extra);
      const frame = shapeBoxFrame(shape)!;
      const geometry = createBoxFrameWithEndsGeometry(30, 20, 40, frame);
      expect(openEdges(geometry)).toBe(0);
      const whole = volume(createRoundedBoxGeometry({ width: 30, depth: 40, height: 20, cornerFillet: 3, topBottomFillet: shape.topBottomFillet, bottomFillet: shape.bottomFillet }));
      const { x, y, z } = frame;
      const cut = x * y * 20 + x * z * 40 + y * z * 30 - 2 * x * y * z;
      // The slivers the rounded corners of each opening leave where no other opening takes them: the one from above
      // over the height less the side cuts, the one from the front over the depth less the opening from above, the one
      // from the side over the width less it; where all three meet in a corner a little more stays, outside all three.
      const sliver = (radius: number) => {
        const steps = Math.max(4, Math.ceil(radius * 2));
        return radius > 0 ? radius * radius - ((radius * radius) / 2) * steps * Math.sin(Math.PI / (2 * steps)) : 0;
      };
      const [front, side] = frame.sideRadii ?? [0, 0];
      const slivers = 4 * sliver(frame.innerRadii?.[0] ?? 0) * (20 - z) + 4 * sliver(front) * (40 - y) + 4 * sliver(side) * (30 - x);
      // The bit outside all three rounds at each of the eight inner corners, counted on a fine grid.
      const triple = (radius: number) => {
        if (!(radius > 0)) return 0;
        const n = 60;
        let inside = 0;
        const outside = (a: number, b: number) => a > radius - radius * 1e-9 || b > radius - radius * 1e-9 ? false : (radius - a) ** 2 + (radius - b) ** 2 > radius * radius;
        for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) for (let k = 0; k < n; k += 1) {
          const [u, v, w] = [(i + 0.5) / n * radius, (j + 0.5) / n * radius, (k + 0.5) / n * radius];
          if (outside(u, v) && outside(v, w) && outside(u, w)) inside += 1;
        }
        return (inside / n ** 3) * radius ** 3;
      };
      const all = front > 0 && side > 0 && (frame.innerRadii?.[0] ?? 0) > 0 ? 8 * triple(front) : 0;
      const expected = whole - cut + slivers + all;
      expect(Math.abs(volume(geometry) - expected) / expected).toBeLessThan(0.005);
      if (front > 0) expect(volume(geometry)).toBeGreaterThan(whole - cut + 4 * sliver(frame.innerRadii?.[0] ?? 0) * (20 - z));
    }
  });
});
