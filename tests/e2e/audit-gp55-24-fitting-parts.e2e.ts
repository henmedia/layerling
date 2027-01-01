import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection, splitShapeByPlane, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { ManifoldSolid } from "@/lib/manifoldSplit";
import { normalizeSplitConnectorOptions } from "@/lib/splitConnectors";
import { canonicalizeShape } from "@/lib/workplaneShapes";

/* Parts that go together, measured on the bodies the tools hand out (real Manifold kernel). */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<ManifoldToplevel> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

let runtime: ManifoldToplevel;

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  runtime = await kernel.runtime;
});

const shape = (id: string, kind: string, width: number, depth: number, height: number, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind, color: "#d41721", x: 0, z: 0, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, ...extra,
} as WorkplaneShape);

const dispose = (values: { delete?: () => void }[]) => new Set(values).forEach((value) => value.delete?.());

describe("parts that fit together (Audit gp55-24)", () => {
  it("keeps the play at a dovetail's closed end where the tongue runs on over an L's inside corner", async () => {
    const made = await buildGroupedShapeFromSelection([shape("a", "box", 50, 20, 50), shape("b", "box", 20, 50, 50, { x: -15, z: 15 })], 1e6);
    const corner = canonicalizeShape({ ...made.group!, groupOperation: "group" });
    for (const dovetailStopEnd of ["plus", "minus"] as const) {
      const options = normalizeSplitConnectorOptions({ kind: "dovetail", clearance: 0.2, dovetailStop: 3, dovetailStopEnd });
      const { parts } = await splitShapeByPlane(corner, { axis: "y", normal: [0, 1, 0], position: 26 }, options);
      const created: ManifoldSolid[] = [];
      try {
        const [above, below] = parts!.map((part) => targetsToManifoldSolid(runtime, [part], created)!);
        // Of both halves what lies a little over the cut face, where the two meet.
        const band = runtime.Manifold.cube([200, 2, 200], true).translate([0, 28, 0]);
        created.push(band);
        const [groove, tongue] = [above, below].map((solid) => solid.intersect(band));
        created.push(groove, tongue);
        expect(tongue.volume()).toBeGreaterThan(100);
        expect(groove.minGap(tongue, 1)).toBeGreaterThan(0.17);
        expect(groove.minGap(tongue, 1)).toBeLessThan(0.23);
      } finally {
        dispose(created);
      }
    }
  });
});
