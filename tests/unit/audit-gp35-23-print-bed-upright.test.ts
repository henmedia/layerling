import { describe, expect, it } from "vitest";
import { plateOverhangs, shapesOntoOwnPlates } from "@/lib/buildPlates";
import { meshForShape } from "@/lib/editorMeshCore";
import { bedOverhangs } from "@/lib/printBed";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function make(kind: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind)!;
  const base = makeShapeFromAsset(asset, { x: 0, z: 0 });
  return { ...base, id: `${kind}-test`, name: `${kind}-test`, ...overrides } as WorkplaneShape;
}

/** Shifts a shape so its true mesh bounding box is centred at (0, z=0) and returns its exact mesh width/depth/height. */
function centeredOnOwnMesh(shape: WorkplaneShape) {
  const { vertices } = meshForShape(shape);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const [x, y, z] of vertices) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const dx = -(minX + maxX) / 2;
  const dz = -(minZ + maxZ) / 2;
  const centered = { ...shape, x: shape.x + dx, z: shape.z + dz };
  return {
    shape: centered,
    width: maxX - minX,
    depth: maxZ - minZ,
    height: maxY - minY,
  };
}

describe("Audit gp35-23: upright bodies that do not fill their box do not falsely trigger plate overhang warnings", () => {
  const cases: Array<[string, WorkplaneShape]> = [
    ["sector 60°", make("sector", { width: 40, depth: 40, height: 10, sectorAngle: 60 })],
    ["partial cylinder 90°", make("cylinder", { width: 40, depth: 40, height: 10, cylinderAngle: 90 })],
    ["partial torus ring 90°", make("torus", { width: 40, depth: 40, height: 10, torusRingAngle: 90 })],
    ["cut-tube torus 90°", make("torus", { width: 40, depth: 40, height: 10, torusAngle: 90 })],
    ["cut-tube torus 180°", make("torus", { width: 40, depth: 40, height: 10, torusAngle: 180 })],
    ["5-point star", make("star", { width: 40, depth: 40, height: 10, starPoints: 5 })],
    ["crescent", make("crescent", { width: 40, depth: 40, height: 10 })],
    ["gear", make("gear", { width: 40, depth: 40, height: 10 })],
  ];

  for (const [label, raw] of cases) {
    it(`does not warn when upright ${label} fits on a plate of its own mesh size + 0.02 mm`, () => {
      const { shape, width, depth, height } = centeredOnOwnMesh(raw);
      expect(bedOverhangs([shape], width + 0.02, depth + 0.02, height + 0.02)).toEqual([]);
      expect(plateOverhangs([shape], { width: width + 0.02, depth: depth + 0.02 }, { width: width + 0.02, depth: depth + 0.02, height: height + 0.02 })).toEqual([]);
      // Actually overhanging by 2 mm still warns!
      expect(bedOverhangs([{ ...shape, x: shape.x + 2 }], width + 0.02, depth + 0.02, height + 0.02)).toHaveLength(1);
    });
  }

  it("measures lowestPrinted tightly for an upside-down cut-tube torus so a neighbour is not falsely flagged too tall", () => {
    const cutTorus = make("torus", { id: "torus-up", width: 40, depth: 40, height: 20, torusAngle: 180, rotationX: 180, elevation: 0 });
    const { vertices } = meshForShape(cutTorus);
    const minY = Math.min(...vertices.map(([, y]) => y));
    // Upside-down half torus: its mesh starts ~10 mm up (above elevation 0).
    expect(minY).toBeGreaterThan(5);
    const tower = make("box", { id: "tower", x: 50, width: 10, depth: 10, height: 100, elevation: minY });
    // Total printed height from lowestPrinted (minY) to tower top (minY + 100) is 100 mm -> fits a 100.1 mm tall printer.
    expect(bedOverhangs([cutTorus, tower], 200, 200, 100.1)).toEqual([]);
  });

  it("keeps shapesOntoOwnPlates layout unchanged (box-based for upright bodies)", () => {
    // A 60° sector of box 40x40 has mesh smaller than 30x30, so a 30x30 bed must still reject it in shapesOntoOwnPlates.
    const sector = make("sector", { id: "sec", width: 40, depth: 40, height: 10, sectorAngle: 60 });
    expect(shapesOntoOwnPlates({ width: 200, depth: 200 }, [sector], ["sec"], { width: 30, depth: 30 })).toBeNull();
  });
});
