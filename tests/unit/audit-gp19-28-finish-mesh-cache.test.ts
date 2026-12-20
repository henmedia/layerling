import { describe, expect, it } from "vitest";
import { meshForShape, sameShapeApartFromPlacement } from "@/lib/editorMeshCore";
import { normalizePaintTool } from "@/lib/paint";
import { clearPaintedMeshCache, paintedBodyMesh, paintStrokeAt } from "@/lib/paintMesh";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp19-28: finish is display-only and hits unplacedMeshCache & paintedMeshCache", () => {
  it("treats shapes differing only in finish as having the same unplaced mesh and painted cache entry", () => {
    clearPaintedMeshCache();
    const box: WorkplaneShape = {
      id: "b1",
      name: "Box",
      kind: "box",
      color: "#3b82f6",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 20,
      rotation: 0,
      elevation: 0,
    };
    const metalBox: WorkplaneShape = { ...box, finish: "metal" };
    const woodBox: WorkplaneShape = { ...box, finish: "wood" };

    expect(sameShapeApartFromPlacement(box, metalBox)).toBe(true);
    expect(sameShapeApartFromPlacement(metalBox, woodBox)).toBe(true);

    const baseMesh = meshForShape(box);
    const metalMesh = meshForShape(metalBox);
    expect(metalMesh.vertices).toEqual(baseMesh.vertices);
    expect(metalMesh.faces).toEqual(baseMesh.faces);

    const fill = paintStrokeAt(box, { x: 0, y: 20, z: 0 }, { x: 0, y: 1, z: 0 }, normalizePaintTool({ mode: "fill", color: "#ff0000" }))!;
    const painted: WorkplaneShape = { ...box, paint: [fill] };
    const paintedMetal: WorkplaneShape = { ...painted, finish: "metal" };
    const cached1 = paintedBodyMesh(painted);
    const cached2 = paintedBodyMesh(paintedMetal);
    expect(cached1).not.toBeNull();
    expect(cached2).toBe(cached1);
  });
});
