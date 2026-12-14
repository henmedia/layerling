import { describe, expect, it } from "vitest";
import { importModelFiles, withFileOriginPivot } from "@/lib/modelImport";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { importedShapeFromStl } from "@/lib/stlImport";
import type { WorkplaneShape } from "@/types/layerling";

/** A three-lobed outline's box, off its middle in the file: from `from` to `to` in the file's own Z-up frame. */
function boxStl(from: number[], to: number[]) {
  const [x0, y0, z0] = from;
  const [x1, y1, z1] = to;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const faces = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7]];
  const facets = faces.map((face) => `facet normal 0 0 0\n outer loop\n${face.map((i) => `  vertex ${v[i].join(" ")}`).join("\n")}\n endloop\nendfacet`).join("\n");
  return `solid part\n${facets}\nendsolid part`;
}

function expectAtOrigin(shape: WorkplaneShape) {
  const pivot = shapePivotWorld(shape)!;
  expect(pivot).not.toBeNull();
  expect(pivot.x).toBeCloseTo(0, 6);
  expect(pivot.y).toBeCloseTo(0, 6);
  expect(pivot.z).toBeCloseTo(0, 6);
}

describe("An imported body kept where its file puts it turns about the file's origin (Discussion #2698)", () => {
  it("puts the pivot of a body off its middle on the file's origin", () => {
    const shape = importedShapeFromStl("lobe.stl", new TextEncoder().encode(boxStl([5, -3, 2], [25, 30, 12])).buffer, { keepPosition: true });
    expect(shape.rotationPivot).toBeUndefined();
    expectAtOrigin(withFileOriginPivot(shape));
  });

  it("keeps a pivot already set, and leaves bodies other than meshes alone", () => {
    const shape = importedShapeFromStl("lobe.stl", new TextEncoder().encode(boxStl([5, -3, 2], [25, 30, 12])).buffer, { keepPosition: true });
    const own = { ...shape, rotationPivot: [0.1, 0.2, 0.3] as [number, number, number] };
    expect(withFileOriginPivot(own).rotationPivot).toEqual([0.1, 0.2, 0.3]);
    const box = { ...shape, kind: "box", importedMesh: undefined } as WorkplaneShape;
    expect(withFileOriginPivot(box).rotationPivot).toBeUndefined();
  });

  it("sets it on import with Keep the position, and not without", async () => {
    const file = () => new File([boxStl([5, -3, 2], [25, 30, 12])], "lobe.stl", { type: "model/stl" });
    const kept = (await importModelFiles([file()], { keepMeshPosition: true }))!;
    expect(kept.shapes).toHaveLength(1);
    expectAtOrigin(kept.shapes[0]);
    const plain = (await importModelFiles([file()], { keepMeshPosition: false }))!;
    expect(plain.shapes[0].rotationPivot).toBeUndefined();
  });

  it("sets it on every body of an OBJ kept in place", async () => {
    const obj = ["v 5 0 0", "v 15 0 0", "v 15 10 0", "v 5 0 8", "f 1 2 3", "f 1 2 4", "f 2 3 4", "f 1 3 4"].join("\n");
    const kept = (await importModelFiles([new File([obj], "lobe.obj")], { keepMeshPosition: true }))!;
    expect(kept.shapes.length).toBeGreaterThan(0);
    kept.shapes.forEach(expectAtOrigin);
  });
});
