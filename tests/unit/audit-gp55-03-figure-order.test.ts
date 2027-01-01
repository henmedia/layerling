import manifoldModule from "manifold-3d";
import { expect, it } from "vitest";
import { brickMeasures, brickMovingFigurePlan, brickSettings, type BrickFields } from "@/lib/brick";
import { brickManifold } from "@/lib/brickGeometry";

/*
 * A movable figure saved before the head's hole got its own width keeps the order of its triangles: up to the normal
 * size the same body cuts the arms' holes and the head's, as it always did. A second body of the same form gave the
 * same surface with its triangles in another order.
 */

const planOf = (fields: BrickFields) => {
  const settings = brickSettings(fields);
  return brickMovingFigurePlan(settings, brickMeasures(settings))!;
};

it("keeps the triangle order of a movable figure up to the normal size", async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  const order: Record<string, number> = {};
  for (const brickScale of ["mini", "normal"] as const) {
    const fields: BrickFields = { brickType: "movingFigure", brickPlates: 10, brickScale };
    const plan = planOf(fields);
    expect(plan.headHole).toBe(plan.hole);
    order[brickScale] = orderOf(brickManifold(runtime, fields).getMesh().triVerts);
  }
  // Read off release 1.220.0.
  expect(order).toEqual({ mini: 1709017465, normal: -307320035 });
});

/** A number that changes with the order of the triangles. */
function orderOf(corners: ArrayLike<number>) {
  let sum = 0;
  for (let at = 0; at < corners.length; at += 1) sum = (Math.imul(sum, 31) + corners[at]) | 0;
  return sum;
}
