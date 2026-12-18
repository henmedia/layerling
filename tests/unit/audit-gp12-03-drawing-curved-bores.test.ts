import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { exportBodiesWithLooseHoles, unionOverlappingExportMeshes } from "@/lib/editorBooleans";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { drawingBoreRows, generateDrawing } from "@/lib/drawingExport";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

function makeShape(kind: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const found = toolbarShapeAssets.find((a) => a.kind === kind)!;
  return { ...makeShapeFromAsset(found, { x: 0, z: 0 }), ...overrides } as WorkplaneShape;
}

async function drawingFor(shapes: readonly WorkplaneShape[], title: string) {
  const { solids, meshes: cutMeshes, cut } = await exportBodiesWithLooseHoles(shapes);
  const { meshes } = await unionOverlappingExportMeshes(solids, cutMeshes, cut);
  return generateDrawing(meshes, title);
}

describe("Audit gp12-03: drawing bore detection on curved and cross-drilled surfaces", () => {
  beforeAll(() => {
    setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
  });

  it("detects a radial circular bore through a cylinder (pipe)", async () => {
    const pipe = makeShape("cylinder", { width: 30, depth: 30, height: 30 });
    const radialHole = makeShape("cylinder", { width: 6, depth: 6, height: 40, elevation: -5, rotationZ: 90, hole: true });
    const bores = drawingBoreRows(await drawingFor([pipe, radialHole], "Pipe radial bore"));
    expect(bores).toHaveLength(1);
    expect(bores[0]!.view).toBe("Right side");
    expect(bores[0]!.diameter).toBeCloseTo(6, 1);
    expect(bores[0]!.x).toBeCloseTo(15, 1);
    expect(bores[0]!.y).toBeCloseTo(15, 1);
  });

  it("detects a vertical through-bore in a sphere", async () => {
    const sphere = makeShape("sphere", { width: 30, depth: 30, height: 30 });
    const bore = makeShape("cylinder", { width: 8, depth: 8, height: 40, elevation: -5, hole: true });
    const bores = drawingBoreRows(await drawingFor([sphere, bore], "Sphere bore"));
    expect(bores).toHaveLength(1);
    expect(bores[0]!.view).toBe("Top");
    expect(bores[0]!.diameter).toBeCloseTo(8, 1);
  });

  it("detects both bores of a collar with a central bore and a radial set-screw hole", async () => {
    const collar = makeShape("cylinder", { width: 30, depth: 30, height: 20 });
    const mainBore = makeShape("cylinder", { width: 12, depth: 12, height: 26, elevation: -3, hole: true });
    const setScrew = makeShape("cylinder", { width: 4, depth: 4, height: 20, x: 10, elevation: 0, rotationZ: 90, hole: true });
    const bores = drawingBoreRows(await drawingFor([collar, mainBore, setScrew], "Collar cross-bore"));
    const top = bores.find((b) => b.view === "Top");
    const right = bores.find((b) => b.view === "Right side");
    expect(top, "central bore in Top view").toBeTruthy();
    expect(right, "set-screw bore in Right view").toBeTruthy();
    expect(top!.diameter).toBeCloseTo(12, 1);
    expect(right!.diameter).toBeCloseTo(4, 1);
  });

  it("still rejects non-circular openings (oval, hex, keyhole) and keeps plain plate bores unchanged", async () => {
    const oval = drawingBoreRows(await drawingFor([
      makeShape("box", { width: 30, depth: 30, height: 10 }),
      makeShape("cylinder", { width: 10, depth: 10.2, height: 20, elevation: -5, hole: true }),
    ], "Oval"));
    expect(oval).toHaveLength(0);

    const hex = drawingBoreRows(await drawingFor([
      makeShape("box", { width: 30, depth: 30, height: 10 }),
      makeShape("polygon", { width: 10, depth: 10, height: 20, sides: 6, elevation: -5, hole: true } as Partial<WorkplaneShape>),
    ], "Hex"));
    expect(hex).toHaveLength(0);

    const keyhole = drawingBoreRows(await drawingFor([
      makeShape("box", { width: 40, depth: 40, height: 12 }),
      makeShape("keyhole", { hole: true }),
    ], "Keyhole"));
    expect(keyhole).toHaveLength(0);

    // Plain plate bore that the old code already handled must keep exact coordinates and diameter
    const plain = drawingBoreRows(await drawingFor([
      makeShape("box", { width: 50, depth: 30, height: 10 }),
      makeShape("cylinder", { width: 8, depth: 8, height: 20, x: 12, z: 6, elevation: -5, hole: true }),
    ], "Plain plate"));
    expect(plain).toHaveLength(1);
    expect(plain[0]!.diameter).toBeCloseTo(8, 2);
    expect(plain[0]!.x).toBeCloseTo(37, 2);
    expect(plain[0]!.y).toBeCloseTo(9, 2);
  });
});
