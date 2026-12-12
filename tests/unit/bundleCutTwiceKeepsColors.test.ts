import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { buildPartColoredMeshGeometry } from "@/components/workplane/viewportShapeObjects";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const RED = "#D41721";
const GREEN = "#16A34A";

function box(id: string, color: string, x: number, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0, ...overrides } as unknown as WorkplaneShape;
}

function colours(group: WorkplaneShape) {
  const geometry = buildPartColoredMeshGeometry(group.importedMesh!, group.groupedShapes!)!;
  const attribute = geometry.getAttribute("color");
  const seen = new Set<string>();
  for (let index = 0; index < attribute.count; index += 1) seen.add([attribute.getX(index), attribute.getY(index), attribute.getZ(index)].map((value) => value.toFixed(2)).join(","));
  return seen;
}

describe("a name tag cut twice keeps its colours in the view (Discussion #2604)", () => {
  it("the second magnet pocket or thread insert leaves the plate and the letters in their colours", async () => {
    const plate = box("plate", RED, 0, { width: 60, depth: 30, size: 60, height: 4 });
    const letters = box("letters", GREEN, 0, { width: 40, depth: 10, size: 40, height: 4, elevation: 4 });
    const tag = { ...groupedShape([plate, letters])!, groupOperation: "bundle", layeredText: true } as WorkplaneShape;
    const first = await buildGroupedShapeFromSelection([tag, box("hole1", RED, 20, { hole: true, width: 6, depth: 6, size: 6, height: 2 })], 250_000);
    expect(colours(first.group!).size).toBe(2);
    const second = await buildGroupedShapeFromSelection([first.group!, box("hole2", RED, -20, { hole: true, width: 6, depth: 6, size: 6, height: 2 })], 250_000);
    expect(second.group).toBeTruthy();
    expect(colours(second.group!).size).toBe(2);
  });
});
