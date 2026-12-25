import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import { coloredGroupAsPaintedBody } from "@/components/workplane/groupColorsAsPaint";
import { buildPartColoredMeshGeometry, PART_COLOR_TRIANGLE_LIMIT } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

vi.mock("@/components/workplane/viewportShapeObjects", async (original) => {
  const module = await original<typeof import("@/components/workplane/viewportShapeObjects")>();
  // A group is large from fewer triangles on here, to be quick.
  return { ...module, PART_COLOR_TRIANGLE_LIMIT: 3000, buildPartColoredMeshGeometry: vi.fn(module.buildPartColoredMeshGeometry) };
});

const CELLS = Math.ceil(Math.sqrt(PART_COLOR_TRIANGLE_LIMIT / 2)) + 1;
const SIZE = 40;

function part(id: string, color: string, x: number): WorkplaneShape {
  return { id, name: id, kind: "box", color, x, z: 0, elevation: 0, size: SIZE / 2, width: SIZE / 2, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false } as WorkplaneShape;
}

/** A cut group in two colours over the limit up to which the view keeps its coloured mesh, a part of it painted. */
function largeGroup(): WorkplaneShape {
  const positions: number[] = [];
  const at = (index: number) => (index / CELLS - 0.5) * SIZE;
  for (let i = 0; i < CELLS; i += 1) for (let j = 0; j < CELLS; j += 1) {
    const [x, X, z, Z] = [at(i), at(i + 1), at(j), at(j + 1)];
    positions.push(x, 5, z, x, 5, Z, X, 5, z, X, 5, z, x, 5, Z, X, 5, Z);
  }
  positions.push(-SIZE / 2, 0, -SIZE / 2, SIZE / 2, 0, -SIZE / 2, -SIZE / 2, 0, SIZE / 2);
  const painted = { ...part("a", "#ff0000", -SIZE / 4), paint: [{ mode: "fill", color: "#00ff00", size: [SIZE / 2, 5, SIZE], point: [0, 2.5, 0], normal: [0, 1, 0], angle: 20 }] } as unknown as WorkplaneShape;
  return {
    id: "g", name: "g", kind: "mesh", color: "#ff0000", x: 0, z: 0, elevation: 0, size: SIZE, width: SIZE, depth: SIZE, height: 5, rotation: 0, locked: false, hidden: false, multicolor: true,
    groupedShapes: [painted, part("b", "#0000ff", SIZE / 4)], groupedBaseWidth: SIZE, groupedBaseDepth: SIZE, groupedBaseHeight: 5,
    importedMesh: { positions, baseWidth: SIZE, baseDepth: SIZE, baseHeight: 5, triangleCount: positions.length / 9, sourceFormat: "json" },
  } as WorkplaneShape;
}

/** Finds the group's colours as a step on it does; what is given back does not hold its mesh. */
function lookOnce(): WeakRef<object> {
  const group = largeGroup();
  const body = coloredGroupAsPaintedBody(group);
  expect(body.groupedShapes).toBeUndefined();
  expect(body.paint?.length).toBeGreaterThan(0);
  // Another step on the same group finds them again, other parts are looked at anew.
  coloredGroupAsPaintedBody({ ...group, name: "again" });
  expect(vi.mocked(buildPartColoredMeshGeometry)).toHaveBeenCalledTimes(1);
  coloredGroupAsPaintedBody({ ...group, groupedShapes: [...group.groupedShapes!] });
  expect(vi.mocked(buildPartColoredMeshGeometry)).toHaveBeenCalledTimes(2);
  vi.mocked(buildPartColoredMeshGeometry).mockClear();
  return new WeakRef(group.importedMesh!);
}

describe("the colours of a large Multicolor group", () => {
  it("are let go with the group", async () => {
    setFlagsFromString("--expose-gc");
    const collect = runInNewContext("gc") as () => void;
    const mesh = lookOnce();
    for (let round = 0; round < 5 && mesh.deref(); round += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      collect();
    }
    expect(mesh.deref() === undefined).toBe(true);
  });
});
