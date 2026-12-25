import { describe, expect, it } from "vitest";
import { hollowAskOf, KernelRefusals } from "@/lib/meshHollow";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { CANNOT_HOLLOW_MESSAGE, TOO_THICK_MESSAGE } from "@/lib/shellLimits";
import type { WorkplaneShape } from "@/types/layerling";

const TIMED_OUT = "Timed out waiting for the CAD worker; the worker was restarted";

/** A tetrahedron: a mesh of few faces, which is hollowed level by level where the kernel gives up. */
function mesh(): WorkplaneShape {
  const [a, b, c, d] = [[0, 0, 0], [30, 0, 0], [0, 0, 30], [0, 30, 0]];
  const box = { ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!), hole: false } as WorkplaneShape;
  return splitShapeFromWorldPositions(box, [a, b, c, a, d, b, a, c, d, b, d, c].flat(), "mesh", "Mesh")!;
}

describe("a hollowing the kernel did not finish in time (gp33-124, A5)", () => {
  const timedOut = (walls: readonly number[], body = mesh(), refusals = new KernelRefusals()) => {
    walls.forEach((wall) => refusals.add(body, wall, "top", hollowAskOf(wall, "top", "round", {}), { message: TIMED_OUT, byLevels: true }));
    return { body, refusals };
  };

  it("stands for walls as thick or thicker, and a thinner one is asked of the kernel once more", () => {
    const { body, refusals } = timedOut([3]);
    expect([3, 3.1, 9].map((wall) => refusals.has(body, wall, "top"))).toEqual([true, true, true]);
    expect([0.4, 1, 2.9].map((wall) => refusals.has(body, wall, "top"))).toEqual([false, false, false]);
    expect(refusals.has(body, 3, "bottom")).toBe(false);
  });

  it("stands for every wall once a second one ran out of time: a slider does not wait a minute or more at each step", () => {
    const { body, refusals } = timedOut([3, 2]);
    expect([0.4, 1.9, 2, 2.5, 3, 9].every((wall) => refusals.has(body, wall, "top"))).toBe(true);
    // Other sides are another question.
    expect(refusals.has(body, 1, "none")).toBe(false);
    // Remembered twice for one wall, it is still one.
    const again = timedOut([3, 3]);
    expect(again.refusals.has(again.body, 1, "top")).toBe(false);
  });

  it("does not refuse what only the kernel builds into the box, but a floor of its own goes level by level at once", () => {
    const { body, refusals } = timedOut([3, 2]);
    const beyond = (extras: Parameters<typeof hollowAskOf>[3]) => refusals.find(body, 3, "top", hollowAskOf(3, "top", "round", extras));
    for (const extras of [{ stack: 3 }, { grid: { cells: 2 } }, { dividers: { x: 1, z: 0 } }, { shelf: { width: 5, height: 10 } }, { floor: 1, shelf: { width: 5, height: 10 } }]) expect(beyond(extras), JSON.stringify(extras)).toBeNull();
    // Each step of the floor's slider would wait for the time to run out again.
    expect(beyond({ floor: 1 })?.message).toBe(TIMED_OUT);
    expect(beyond({ floor: 2 })?.message).toBe(TIMED_OUT);
  });

  it("leaves what the kernel really refused as it was", () => {
    const body = mesh();
    const refusals = new KernelRefusals();
    refusals.add(body, 3, "top", {}, { message: CANNOT_HOLLOW_MESSAGE, byLevels: true });
    expect(refusals.has(body, 0.4, "top")).toBe(true);
    expect(refusals.has(body, 3, "top", hollowAskOf(3, "top", "round", { stack: 3 }))).toBe(true);
    refusals.add(body, 3, "none", {}, { message: TOO_THICK_MESSAGE, byLevels: true });
    expect([1, 3, 5].map((wall) => refusals.has(body, wall, "none"))).toEqual([false, true, true]);
    // Two of them are no timeouts.
    refusals.add(body, 2, "none", {}, { message: TOO_THICK_MESSAGE, byLevels: true });
    expect(refusals.has(body, 1, "none")).toBe(false);
    // Called off while the mesh was at it: that wall alone.
    refusals.add(body, 3, "bottom", {}, { message: TIMED_OUT });
    expect([1, 3, 5].map((wall) => refusals.has(body, wall, "bottom"))).toEqual([false, true, false]);
  });
});
