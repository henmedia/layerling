import { describe, expect, it } from "vitest";
import { iconLayersOf } from "@/lib/iconTag";
import type { WorkplaneShape } from "@/types/layerling";

function makeIconLayer(
  id: string,
  elevation: number,
  height: number,
  grow: number,
  opts: { mirrorY?: boolean; rotationX?: number; back?: boolean; flush?: boolean } = {},
): WorkplaneShape {
  return {
    id,
    kind: "sketch",
    name: "Star 1",
    x: 10,
    z: -5,
    elevation,
    width: 30 + 2 * grow,
    height,
    depth: 30 + 2 * grow,
    rotation: 0,
    rotationX: opts.rotationX ?? 0,
    rotationZ: 0,
    ...(opts.mirrorY ? { mirrorY: true } : {}),
    color: grow > 0 ? "#ffffff" : "#d41721",
    sketchProfile: {
      points: [
        { id: "a", x: 0, z: 0 },
        { id: "b", x: 30, z: 0 },
        { id: "c", x: 15, z: 30 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line" },
        { id: "s2", startId: "b", endId: "c", kind: "line" },
        { id: "s3", startId: "c", endId: "a", kind: "line" },
      ],
      ...(grow > 0 ? { stroke: { width: grow, align: "grow" as const, join: "round" as const, cap: "flat" as const } } : {}),
      ...(opts.back ? { back: { text: "HI", depth: 0.6, size: 6, font: "sans" as const } } : {}),
      ...(opts.flush ? { flush: { depth: 0.8, pocket: { points: [], segments: [] } } } : {}),
    },
  } as WorkplaneShape;
}

describe("iconLayersOf on vertically mirrored icon tags", () => {
  it("orders layers top-down along mirrored up axis and preserves width, grow, flush, and back text", () => {
    // Vertically mirrored tag: top icon (h=1, grow=0) sits at y=0..1, bottom plate (h=3, grow=4) sits at y=1..4.
    const topIcon = makeIconLayer("icon-top", 0, 1, 0, { mirrorY: true });
    const bottomPlate = makeIconLayer("plate-bot", 1, 3, 4, { mirrorY: true, back: true, flush: true });
    const stack = iconLayersOf([bottomPlate, topIcon])!;

    expect(stack).not.toBeNull();
    expect(stack.ids).toEqual(["icon-top", "plate-bot"]);
    expect(stack.width).toBe(30);
    expect(stack.layers.map((layer) => layer.grow)).toEqual([0, 4]);
    expect(stack.layers.map((layer) => layer.color)).toEqual(["#d41721", "#ffffff"]);
    expect(stack.back?.text).toBe("HI");
    expect(stack.flush).toEqual({ depth: 0.8 });
    expect(stack.place.elevation).toBe(4);
  });

  it("keeps upright and 180-degree rotated stacks identical", () => {
    const upright = iconLayersOf([
      makeIconLayer("plate-bot", 0, 3, 4, { back: true }),
      makeIconLayer("icon-top", 3, 1, 0),
    ])!;
    expect(upright.ids).toEqual(["icon-top", "plate-bot"]);
    expect(upright.width).toBe(30);
    expect(upright.layers.map((l) => l.grow)).toEqual([0, 4]);
    expect(upright.place.elevation).toBe(0);

    const flipped = iconLayersOf([
      makeIconLayer("plate-bot", 1, 3, 4, { rotationX: 180, back: true }),
      makeIconLayer("icon-top", 0, 1, 0, { rotationX: 180 }),
    ])!;
    expect(flipped.ids).toEqual(["icon-top", "plate-bot"]);
    expect(flipped.width).toBe(30);
    expect(flipped.layers.map((l) => l.grow)).toEqual([0, 4]);
    expect(flipped.place.elevation).toBe(4);
  });
});
