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

describe("the walls of a second cut inside an enclosing colour (Discussion #2604, round 2)", () => {
  it("a void inside the red plate, under the green rim, has red walls in the view", async () => {
    const plate = box("plate", RED, 0, { width: 20, depth: 20, size: 20, height: 10 });
    // A green frame round the plate: the box of the green faces holds the whole plate.
    const frame = [
      box("left", GREEN, -12, { width: 4, depth: 28, size: 28, height: 10 }), box("right", GREEN, 12, { width: 4, depth: 28, size: 28, height: 10 }),
      box("front", GREEN, 0, { width: 28, depth: 4, size: 28, height: 10, z: 12 }), box("back", GREEN, 0, { width: 28, depth: 4, size: 28, height: 10, z: -12 }),
    ];
    const tag = { ...groupedShape([plate, ...frame])!, groupOperation: "bundle", layeredText: true } as WorkplaneShape;
    const first = await buildGroupedShapeFromSelection([tag, box("h1", RED, -5, { hole: true, width: 4, depth: 4, size: 4, height: 6 })], 250_000);
    const second = await buildGroupedShapeFromSelection([first.group!, box("h2", RED, 5, { hole: true, width: 4, depth: 4, size: 4, height: 4, elevation: 2 })], 250_000);
    const geometry = buildPartColoredMeshGeometry(second.group!.importedMesh!, second.group!.groupedShapes!)!;
    const colorAttribute = geometry.getAttribute("color");
    const positions = geometry.getAttribute("position");
    let red = 0;
    let green = 0;
    for (let index = 0; index < positions.count; index += 3) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      const inWall = x > 2.5 && x < 7.5 && y > 1.5 && y < 6.5;
      if (!inWall) continue;
      if (colorAttribute.getX(index) > 0.5) red += 1; else green += 1;
    }
    expect(red).toBeGreaterThan(0);
    expect(green).toBe(0);
  });
});

describe("a coloured cut group inside a bundle, cut again (Discussion #2604, round 3)", () => {
  it("keeps the red walls of a void in the plate", async () => {
    const plate = box("plate", RED, 0, { width: 20, depth: 20, size: 20, height: 10 });
    const frame = [
      box("left", GREEN, -12, { width: 4, depth: 28, size: 28, height: 10 }), box("right", GREEN, 12, { width: 4, depth: 28, size: 28, height: 10 }),
      box("front", GREEN, 0, { width: 28, depth: 4, size: 28, height: 10, z: 12 }), box("back", GREEN, 0, { width: 28, depth: 4, size: 28, height: 10, z: -12 }),
    ];
    const tag = { ...groupedShape([plate, ...frame])!, groupOperation: "bundle", layeredText: true } as WorkplaneShape;
    const first = await buildGroupedShapeFromSelection([tag, box("h1", RED, -5, { hole: true, width: 4, depth: 4, size: 4, height: 6 })], 250_000);
    const outer = { ...groupedShape([first.group!, box("extra", GREEN, 40, { width: 10, depth: 10, size: 10, height: 10 })])!, groupOperation: "bundle" } as WorkplaneShape;
    const second = await buildGroupedShapeFromSelection([outer, box("h2", RED, 5, { hole: true, width: 4, depth: 4, size: 4, height: 4, elevation: 2 })], 250_000);
    const geometry = buildPartColoredMeshGeometry(second.group!.importedMesh!, second.group!.groupedShapes!)!;
    const colorAttribute = geometry.getAttribute("color");
    const positions = geometry.getAttribute("position");
    let red = 0;
    let green = 0;
    // The mesh is centred on its group: the void, at x = 5 in the tag, lies at 5 minus the group's x.
    const voidX = 5 - second.group!.x;
    for (let index = 0; index < positions.count; index += 1) {
      const x = positions.getX(index);
      const y = positions.getY(index);
      if (Math.abs(x - voidX) > 2.6 || y < 1.5 || y > 6.5) continue;
      if (colorAttribute.getX(index) > 0.5) red += 1; else green += 1;
    }
    expect(green).toBe(0);
    expect(red).toBeGreaterThan(0);
  });
});
