import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane, placementPatchForNewShape, restingPatchWithOwnTurn } from "@/lib/placementWorkplane";
import { libraryAssetCustomization, libraryAssetTurnX, libraryShapeAssets, makeShapeFromAsset, roofAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS, searchShapeLibrary, shapeLibrarySections } from "@/lib/shapeLibrarySections";
import type { WorkplaneShape } from "@/types/layerling";

/** The six corners of the roof's triangle prism on the plate: the corner at local +Z, the flat side at -Z. */
function roofCorners(shape: WorkplaneShape) {
  const turn = quaternionForShape(shape);
  const middle = new THREE.Vector3(shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z);
  const [w, h, d] = [(shape.width ?? shape.size) / 2, shape.height / 2, (shape.depth ?? shape.size) / 2];
  return [[0, d], [-w, -d], [w, -d]].flatMap(([x, z]) => [-h, h].map((y) => new THREE.Vector3(x, y, z).applyQuaternion(turn).add(middle)));
}
function roofBox(shape: WorkplaneShape) {
  const box = new THREE.Box3().setFromPoints(roofCorners(shape));
  const round = (value: number) => Number(value.toFixed(6)) + 0;
  return { min: box.min.toArray().map(round), max: box.max.toArray().map(round) };
}
const roofCornerUp = (shape: WorkplaneShape) => new THREE.Vector3(0, 0, 1).applyQuaternion(quaternionForShape(shape));
const roofRidge = (shape: WorkplaneShape) => new THREE.Vector3(0, 1, 0).applyQuaternion(quaternionForShape(shape));

describe("the roof tile (#1931)", () => {
  it("stands in the basic shapes before the round roof", () => {
    const ids = libraryShapeAssets.map((asset) => asset.id);
    expect(ids.indexOf("roof")).toBeGreaterThan(-1);
    expect(ids.indexOf("roof")).toBe(ids.indexOf("round-roof") - 1);
    const basic = SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "basic")!.shapes;
    expect(basic.indexOf("roof")).toBe(basic.indexOf("round-roof") - 1);
  });

  it("is a three-sided polygon whatever the saved polygon defaults say", () => {
    const shape = makeShapeFromAsset(roofAsset, undefined, libraryAssetCustomization(roofAsset, { sides: 8, polygonFlat: true }));
    expect(shape.kind).toBe("polygon");
    expect(shape.sides).toBe(3);
    expect(shape.polygonFlat).toBeFalsy();
    expect(shape.polygonRoof).toBe(true);
    // Tinkercad's Roof: as high as it is wide.
    expect([shape.width, shape.depth, shape.height]).toEqual([20, 20, 20]);
  });

  it("is set down lying on one flat side with its foot on the plate; other shapes stand as before", () => {
    const shape = makeShapeFromAsset(roofAsset, undefined, libraryAssetCustomization(roofAsset));
    const workplane = horizontalPlacementWorkplane(0);
    const placed = placementPatchForNewShape(shape, workplane, workplane.origin, false, libraryAssetTurnX(roofAsset));
    expect(Math.abs(placed.rotationX ?? 0)).toBe(90);
    // The middle is half the depth above the plate, which the turned triangle stands on; elevation counts from
    // the middle less half the shape's own height.
    expect(placed.elevation + shape.height / 2).toBeCloseTo(shape.depth / 2, 6);
    const polygon = toolbarShapeAssets.find((asset) => asset.id === "polygon")!;
    expect(libraryAssetTurnX(polygon)).toBe(0);
    const box = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "box")!);
    expect(placementPatchForNewShape(box, workplane)).toEqual(placementPatchForNewShape(box, workplane, workplane.origin, false, 0));
  });

  it("is found by the words people type for it", () => {
    const sections = shapeLibrarySections(libraryShapeAssets);
    for (const word of ["roof", "Dach", "triangle", "Dreieck"]) {
      const found = searchShapeLibrary(sections, word, (shape) => shape.name).flatMap((section) => section.shapes.map((shape) => shape.id));
      expect(found, word).toContain("roof");
    }
  });

  it("keeps its three sides and its mark, also through a saved design; a plain polygon has no mark", async () => {
    const roof = { ...makeShapeFromAsset(roofAsset, undefined, libraryAssetCustomization(roofAsset)), id: "roof" };
    expect(canonicalizeShape({ ...roof, sides: 5, polygonFlat: true })).toMatchObject({ sides: 3, polygonRoof: true });
    expect(canonicalizeShape({ ...roof, polygonFlat: true }).polygonFlat).toBeUndefined();
    const polygon = makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.id === "polygon")!);
    expect(polygon.polygonRoof).toBeUndefined();
    expect(canonicalizeShape({ ...polygon, kind: "box", polygonRoof: true }).polygonRoof).toBeUndefined();
    const file = await exportLylProject({
      projectId: "roof", projectName: "Roof", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [roof], history: [editorHistoryEntry([roof], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = (await importLylProject(file)).shapes.find((entry) => entry.id === "roof");
    expect(restored).toMatchObject({ kind: "polygon", sides: 3, polygonRoof: true });
  });

  describe("asked for through MCP with a height or a turn of the caller's own", () => {
    const turnX = libraryAssetTurnX(roofAsset);
    const made = () => ({
      ...makeShapeFromAsset(roofAsset, { x: 5, z: -7, elevation: 20 }, { ...libraryAssetCustomization(roofAsset), width: 20, depth: 10, height: 30 }),
      rotation: 0, rotationX: 0, rotationZ: 0,
    });

    it("stood on its triangle before: the height and the turn went onto the upright polygon", () => {
      // What create_shape made of { kind: "roof", elevation: 20, rotation: 90 }: 30 mm high, the ridge upright.
      const stood = { ...made(), rotation: 90 };
      expect(roofBox(stood)).toEqual({ min: [0, 20, -17], max: [10, 50, 3] });
      expect(Math.abs(roofRidge(stood).y)).toBeCloseTo(1, 9);
    });

    it("lies on its flat side with its underside at the height asked for, turned about the upright", () => {
      const shape = made();
      const laid = canonicalizeShape({ ...shape, ...restingPatchWithOwnTurn(shape, { x: 5, z: -7 }, 20, turnX, 90, 0) });
      // 10 mm high (its depth), the 30 mm ridge along X after the quarter turn, the 20 mm width along Z, middle on 5 / -7.
      expect(roofBox(laid)).toEqual({ min: [-10, 20, -17], max: [20, 30, 3] });
      expect(roofCornerUp(laid).y).toBeCloseTo(1, 9);
      expect([laid.x, laid.z]).toEqual([5, -7]);
    });

    it("turns about the plate's upright, not about the lying shape's own axis", () => {
      const shape = made();
      const rest = { ...shape, ...restingPatchWithOwnTurn(shape, { x: 0, z: 0 }, 0, turnX) };
      for (const yaw of [30, -45, 135]) {
        const turned = { ...shape, ...restingPatchWithOwnTurn(shape, { x: 0, z: 0 }, 0, turnX, yaw) };
        const expected = roofRidge(rest).applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(yaw));
        expect(roofRidge(turned).distanceTo(expected), String(yaw)).toBeLessThan(1e-6);
        expect(roofCornerUp(turned).y, String(yaw)).toBeCloseTo(1, 6);
        expect(roofBox(turned).min[1], String(yaw)).toBe(0);
      }
    });

    it("is the library's own placement when the height and the turn given are 0", () => {
      const shape = made();
      const plate = horizontalPlacementWorkplane(0);
      expect(restingPatchWithOwnTurn(shape, { x: 5, z: -7 }, 0, turnX, 0, 0))
        .toEqual(placementPatchForNewShape(shape, plate, { x: 5, y: 0, z: -7 }, false, turnX));
    });

    it("rolls about the plate's Z axis with rotationZ alone: half a turn puts the corner down, the middle stays", () => {
      const shape = made();
      const rolled = canonicalizeShape({ ...shape, ...restingPatchWithOwnTurn(shape, { x: 5, z: -7 }, 20, turnX, 0, 180) });
      expect(roofCornerUp(rolled).y).toBeCloseTo(-1, 9);
      expect(roofBox(rolled)).toEqual({ min: [-5, 20, -22], max: [15, 30, 8] });
    });

    it("gives a shape without a rest turn its angles back as given", () => {
      const patch = restingPatchWithOwnTurn({ height: 30, depth: 10 }, { x: 1, z: 2 }, 4, 0, 30, 15);
      expect(patch).toEqual({ x: 1, z: 2, elevation: 4, rotation: 30, rotationX: 0, rotationZ: 15 });
    });

    it("is what create_shape takes for a roof unless rotationX is given", () => {
      const editor = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/LayerlingEditor.tsx", import.meta.url)), "utf8");
      const handler = editor.slice(editor.indexOf('if (command.action === "create_shape") {'), editor.indexOf('if (command.action === "import_mesh") {'));
      expect(handler).toContain("} else if (roof && params.rotationX === undefined) {");
      expect(handler).toContain("restingPatchWithOwnTurn(shape, { x, z }, elevation, libraryAssetTurnX(roofAsset), mcpNumber(params.rotation, 0), mcpNumber(params.rotationZ, 0))");
    });
  });

  it("offers no side count and no saving as polygon defaults in its panel", () => {
    const inspector = readFileSync(fileURLToPath(new URL("../../apps/web/src/components/workplane/ShapeInspector.tsx", import.meta.url)), "utf8");
    const roofBranch = inspector.slice(inspector.indexOf("if (shape.polygonRoof) {"), inspector.indexOf("const nutPocketProperty"));
    expect(roofBranch).not.toContain('id: "sides"');
    expect(roofBranch).not.toContain('id: "polygonFlat"');
    expect(inspector).toContain("onShapeDefaultsChange && propertyDefaults && !shape.polygonRoof && !shape.washer ?");
  });
});
