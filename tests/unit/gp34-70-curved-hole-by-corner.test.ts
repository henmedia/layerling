import { describe, expect, it } from "vitest";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import type { SketchProfile } from "@/types/layerling";

describe("gp34-70: a curved hole close round a corner of its outline", () => {
  it.each([0.5, 0.53125, 0.40625])("stays a hole, though a straight step of its curve cuts across the corner (%s)", (t) => {
    // The hole's lower side is one curve, about half a circle of 60 mm, over the tip of a V-cleft of 60 degrees that comes up to 0.1 mm below it.
    const handle = 80;
    const u = 1 - t;
    const on = { x: 60 * (-(u ** 3) - 3 * u * u * t + 3 * u * t * t + t ** 3), z: 3 * u * t * handle };
    const way = { x: 360 * u * t, z: 3 * handle * (1 - 2 * t) };
    const long = Math.hypot(way.x, way.z);
    const tip = { x: on.x + (0.1 * way.z) / long, z: on.z - (0.1 * way.x) / long };
    const wide = (tip.z + 30) * Math.tan(Math.PI / 6);
    const corners = [[-100, -30], [tip.x - wide, -30], [tip.x, tip.z], [tip.x + wide, -30], [100, -30], [100, 120], [-100, 120]];
    const profile: SketchProfile = {
      points: [
        ...corners.map(([x, z], index) => ({ id: `o${index}`, x, z })),
        { id: "a", x: -60, z: 0, handleOut: { x: -60, z: handle } }, { id: "b", x: 60, z: 0, handleIn: { x: 60, z: handle } },
        { id: "c", x: 80, z: 100 }, { id: "d", x: -80, z: 100 },
      ],
      segments: [
        ...corners.map((_, index) => ({ id: `s${index}`, startId: `o${index}`, endId: `o${(index + 1) % corners.length}`, kind: "line" as const })),
        { id: "ab", startId: "a", endId: "b", kind: "bezier" },
        { id: "bc", startId: "b", endId: "c", kind: "line" }, { id: "cd", startId: "c", endId: "d", kind: "line" }, { id: "da", startId: "d", endId: "a", kind: "line" },
      ],
    };
    expect(cadSketchRegions(profile).map((region) => region.holes.length)).toEqual([1]);
  });
});
