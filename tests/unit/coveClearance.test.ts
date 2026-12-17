import manifoldModule from "manifold-3d";
import { describe, expect, it } from "vitest";
import { meshOffsetPositions, offersMeshFallback } from "@/lib/meshOffset";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

// Discussion #2799: the CAD kernel cannot grow a cove at its smallest radius, so Cut out with a clearance takes the mesh way.
const cove = (extra: Partial<WorkplaneShape> = {}) =>
  ({ id: "cove", name: "Cove", kind: "cove", color: "#888888", x: 0, z: 0, elevation: 0, size: 38, width: 38, depth: 33, height: 23, rotation: 0, ...extra }) as WorkplaneShape;

describe("a clearance for a body the CAD kernel cannot grow", () => {
  it("is offered to a cove, not to a text or a bundle", () => {
    expect(offersMeshFallback(cove())).toBe(true);
    expect(offersMeshFallback(cove({ kind: "text" }))).toBe(false);
    expect(offersMeshFallback(cove({ groupOperation: "bundle" }))).toBe(false);
    expect(offersMeshFallback(cove({ groupedShapes: [cove(), cove()] }))).toBe(false);
  });

  it("grows the cove of the report as a mesh", async () => {
    const manifold = await manifoldModule();
    manifold.setup();
    rememberManifoldRuntime(manifold);
    const made = await meshOffsetPositions(cove(), 0.2, false, manifold);
    expect("positions" in made).toBe(true);
    if (!("positions" in made)) return;
    const xs = made.positions.filter((_, index) => index % 3 === 0);
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(38.4, 1);
  }, 60_000);
});
