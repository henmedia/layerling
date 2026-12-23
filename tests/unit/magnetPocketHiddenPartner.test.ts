import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, restoreGroupedChildren } from "@/lib/editorBooleans";
import { groupMagnetPartner } from "@/lib/magnetPocketGeometry";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => ({
  id, name: id, kind: "box", color: "#ff0000", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra,
}) as unknown as WorkplaneShape;

// A pocket's hole in the right side of the box, reaching a little out of it.
const pocket = () => part("pocket", { kind: "cylinder", width: 6, depth: 6, size: 6, height: 4, x: 10, elevation: 8, hole: true });
const build = (parts: WorkplaneShape[]) => buildGroupedShapeFromSelection(parts, 200_000);

describe("the magnet pocket's hidden partner (#2218)", () => {
  it("gets its pocket and stays hidden", async () => {
    const result = await groupMagnetPartner(part("mate", { hidden: true }), [pocket()], build);
    const group = canonicalizeShape(result.group!);
    expect(group.hidden).toBe(true);
    // The box with a pocket in it, not the hole alone sticking out of it.
    expect(group.importedMesh?.triangleCount).toBeGreaterThan(12);
    expect(group.width).toBeCloseTo(20, 3);
    expect(restoreGroupedChildren(group).map((child) => child.name).sort()).toEqual(["mate", "pocket"]);
  });

  it("leaves a shown partner shown", async () => {
    const result = await groupMagnetPartner(part("mate"), [pocket()], build);
    expect(result.group?.hidden).not.toBe(true);
    expect(result.group?.importedMesh?.triangleCount).toBeGreaterThan(12);
  });
});
