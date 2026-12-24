import { describe, expect, it } from "vitest";
import { cadSketchRegions } from "@/lib/sketchCadProfile";
import { regionsWithHolesInCorners } from "@/lib/sketchCornerHoles";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * Several holes in one corner go into the outline's wire in the order they lie round it. One whose curve leaves along the
 * outline's own edge came first or last, as the last digit of its handle fell.
 */
describe("holes in one corner of an outline (gp33-83)", () => {
  it.each([[0], [-1e-12], [1e-12], [-1e-10]])("a curve along the outline's edge comes first, its handle %s mm beside it", (beside) => {
    const points: SketchPoint[] = [];
    const segments: SketchProfile["segments"] = [];
    const ring = (name: string, corners: Array<[number, number]>) => corners.forEach(([x, z], index) => {
      points.push({ id: `${name}${index}`, x, z });
      segments.push({ id: `${name}-${index}`, startId: `${name}${index}`, endId: `${name}${(index + 1) % corners.length}`, kind: "line" });
    });
    ring("outline", [[0, 0], [40, 0], [40, 20], [0, 20]]);
    ring("c", [[0, 0], [20, 4], [20, 1]]);
    ring("b", [[0, 0], [14, 10], [14, 7]]);
    ring("a", [[0, 0], [4, 12], [6, 10]]);
    segments.find(({ id }) => id === "a-0")!.kind = "bezier";
    Object.assign(points.find(({ id }) => id === "a0")!, { handleOut: { x: beside, z: 6 } });
    Object.assign(points.find(({ id }) => id === "a1")!, { handleIn: { x: 3, z: 10 } });
    const wire = regionsWithHolesInCorners(cadSketchRegions({ points, segments }))![0].outer.steps.map(({ segment }) => segment.id[0]);
    expect(wire.filter((name, index) => name !== wire[index - 1] && name !== "o")).toEqual(["a", "b", "c"]);
  });
});
