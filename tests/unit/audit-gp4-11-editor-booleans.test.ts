import { describe, expect, it } from "vitest";
import { splitShapesByPlane } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, x: number, z: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "box",
    color: "#3b82f6",
    x,
    z,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    rotation: 0,
    ...extra,
  };
}

describe("audit gp4-11: editorBooleans stale split check", () => {
  it("returns stale when stillCurrent becomes false during a missed split/stretch result", async () => {
    const box = makeBox("box-1", 40, 0);
    let current = true;
    const outcome = await splitShapesByPlane(
      [box],
      { axis: "x", normal: [1, 0, 0], position: 0 },
      () => current,
      async () => {
        current = false;
        return { missed: true, beyond: true };
      },
      undefined,
      10,
    );
    expect(outcome).toEqual({ status: "stale" });
  });
});
