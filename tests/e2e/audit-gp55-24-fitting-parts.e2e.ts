import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import type { WorkplaneShape } from "@/types/layerling";
import { buildGroupedShapeFromSelection, splitShapeByPlane, targetsToManifoldSolid } from "@/lib/editorBooleans";
import { articulateShapes } from "@/lib/flexiJoints";
import { linearRailShape, newCarriageOn } from "@/lib/editorLinearRail";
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

  it("keeps every flexi link whole where a leg of an L stands across the joints, and leaves no splinters of a turned bar", async () => {
    const corner = async (width: number, thick: number, extra: Partial<WorkplaneShape>) => {
      const at = (width - thick) / 2;
      const made = await buildGroupedShapeFromSelection([shape("a", "box", width, thick, 8), shape("b", "box", thick, width, 8, { x: -at, z: at })], 1e6);
      return canonicalizeShape({ ...made.group!, groupOperation: "group", ...extra });
    };
    const cases: [WorkplaneShape, number, number][] = [
      [await corner(90, 25, { mirrorX: true }), 0.1, 10],
      [await corner(90, 40, { mirrorX: true }), 1, 30],
      [await corner(90, 15, { rotation: 200 }), 1, 30],
      [shape("bar", "box", 120, 20, 6, { rotation: 30 }), 1, 10],
    ];
    for (const [body, clearance, swing] of cases) {
      const result = await articulateShapes([body], { bend: "side", clearance, swing });
      expect(result.links!.length).toBeGreaterThan(1);
      const created: ManifoldSolid[] = [];
      try {
        const links = result.links!.map((link) => targetsToManifoldSolid(runtime, [link], created)!);
        for (const link of links) {
          const pieces = link.decompose();
          created.push(...pieces);
          expect(pieces.map((piece) => piece.volume())).toHaveLength(1);
        }
        links.slice(1).forEach((link, index) => expect(link.minGap(links[index], 2)).toBeGreaterThan(clearance - 0.03));
      } finally {
        dispose(created);
      }
    }
  });

  it("keeps the set clearance round the cones of a folding flexi hinge", async () => {
    for (const [height, clearance] of [[6, 0.1], [6, 0.4], [20, 1]]) {
      const result = await articulateShapes([shape("bar", "box", 120, 30, height)], { bend: "fold", clearance, swing: 30 });
      const created: ManifoldSolid[] = [];
      try {
        const links = result.links!.map((link) => targetsToManifoldSolid(runtime, [link], created)!);
        links.slice(1).forEach((link, index) => {
          expect(link.minGap(links[index], 2)).toBeGreaterThan(clearance - 0.02);
          expect(link.minGap(links[index], 2)).toBeLessThan(clearance + 0.02);
        });
      } finally {
        dispose(created);
      }
    }
  });

  it("loses nothing of a carriage on a turned rail when it is grouped and then used once more", async () => {
    for (const rotation of [0, 20, 33]) {
      const rail = canonicalizeShape({ ...linearRailShape({ size: "mgn12", length: 200, clearance: 0 }), rotation });
      const carriage = newCarriageOn(rail, [rail], { type: "h", slotGap: 0.2 })!;
      const created: ManifoldSolid[] = [];
      try {
        const own = targetsToManifoldSolid(runtime, [carriage], created)!;
        const pieces = own.decompose();
        created.push(...pieces);
        expect(pieces).toHaveLength(1);
        const made = await buildGroupedShapeFromSelection([carriage, shape("plate", "box", 5, 5, 5, { x: 100, z: 100 })], 1e6);
        const again = targetsToManifoldSolid(runtime, [canonicalizeShape(made.group!)], created)!;
        expect(Math.abs(again.volume() - own.volume() - 125), `turned by ${rotation}`).toBeLessThan(0.5);
        const bar = targetsToManifoldSolid(runtime, [rail], created)!;
        expect(own.minGap(bar, 2)).toBeGreaterThan(0.19);
      } finally {
        dispose(created);
      }
    }
  });
});
