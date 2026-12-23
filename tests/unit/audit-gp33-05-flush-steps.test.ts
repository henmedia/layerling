// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createShapeObject } from "@/components/workplane/viewportShapeObjects";
import { flushDepthRanks, partDepthRanks } from "@/lib/flushOrder";
import type { WorkplaneShape } from "@/types/layerling";

/* The depth steps of flush bodies (Discussion #2406) where the steps run out and start over. */

function box(id: string, size: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, size, width: size, depth: size, height: size, rotation: 0, ...extra } as WorkplaneShape;
}

/** The depth units every surface of a body is drawn with. */
function units(shape: WorkplaneShape, rank: number | undefined) {
  const found: number[] = [];
  createShapeObject(shape, false, () => undefined, true, undefined, rank).traverse((child) => {
    if (child instanceof THREE.Mesh && child.userData.shapeSurface) found.push((child.material as THREE.MeshStandardMaterial).polygonOffsetUnits);
  });
  return found;
}

describe("the depth steps when they start over (audit gp33-05)", () => {
  it.each([2, 3])("keep a body off every step the %i parts of a bundle are drawn with", (count) => {
    // A row in which each body reaches into the next: the bundle comes to the last step, its parts start over.
    const parts = Array.from({ length: count }, (_, index) => box(`part${index}`, 16));
    const bundle = box("bundle", 16, { x: 31, kind: "group", groupOperation: "bundle", groupedShapes: parts } as Partial<WorkplaneShape>);
    const big = box("big", 40, { x: 57 });
    const ranks = flushDepthRanks([box("a", 10), box("b", 12, { x: 8 }), box("c", 14, { x: 18 }), bundle, big], new Set(), 4);
    const ofBundle = units(bundle, ranks.get("bundle"));
    expect(new Set(ofBundle).size).toBe(count);
    expect(ofBundle).not.toContain(units(big, ranks.get("big"))[0]);
  });

  it("are worked out anew for another number of steps", () => {
    const bundle = box("bundle", 16, { kind: "group", groupOperation: "bundle", groupedShapes: [box("a", 10), box("b", 12), box("c", 14)] } as Partial<WorkplaneShape>);
    expect([...partDepthRanks(bundle, 2).values()]).toEqual([0, 1, 1]);
    expect([...partDepthRanks(bundle, 4).values()]).toEqual([0, 1, 2]);
    // More steps than a number has bits.
    const row = Array.from({ length: 70 }, (_, index) => box(`r${index}`, 10 + index, {}));
    expect([...flushDepthRanks(row, new Set(), 64).values()].slice(0, 64)).toEqual(Array.from({ length: 64 }, (_, index) => index));
  });
});
