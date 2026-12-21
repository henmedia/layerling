import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { brailleLayout, brailleNaturalSize, type BrailleFields } from "@/lib/braille";
import { brailleUpdatePatch } from "@/lib/brailleEdit";
import { brickNaturalSize, type BrickFields } from "@/lib/brick";
import { brickUpdatePatch } from "@/lib/brickEdit";
import { makeShapeFromAsset, sceneShape, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeBraille(fields: BrailleFields = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "braille")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brailleNaturalSize(base);
  return canonicalizeShape({
    ...base,
    id: "braille-1",
    x: 0,
    z: 0,
    elevation: 0,
    width: size.width,
    depth: size.depth,
    height: size.height,
    size: Math.max(size.width, size.depth),
    ...extra,
  });
}

function makeBrick(fields: BrickFields = {}, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "brick")!;
  const base = { ...makeShapeFromAsset(asset), ...fields } as WorkplaneShape;
  const size = brickNaturalSize(base);
  return canonicalizeShape({
    ...base,
    id: "brick-1",
    x: 0,
    z: 0,
    elevation: 0,
    width: size.width,
    depth: size.depth,
    height: size.height,
    size: Math.max(size.width, size.depth),
    ...extra,
  });
}

const STUB_MESH = {
  positions: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 0],
  baseWidth: 40,
  baseDepth: 20,
  baseHeight: 4,
  triangleCount: 2,
  sourceFormat: "stl" as const,
};

function applyMcpResize(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): WorkplaneShape {
  const merged = { ...shape, ...patch };
  const width = shapeWidth(merged);
  const depth = shapeDepth(merged);
  return canonicalizeShape({ ...merged, size: Math.max(width, depth) });
}

describe("Audit gp27-05: MCP resize of baked/imported/grouped Braille and bricks", () => {
  it("scales baked/imported/grouped Braille in brailleUpdatePatch instead of snapping to natural size", () => {
    const req = { width: 80, depth: 35, height: 6 };
    const imported = makeBraille(
      { brailleText: "Hi", braillePlateWidth: 40, braillePlateDepth: 20, braillePlateThickness: 2 },
      { id: "braille-imported", width: 40, depth: 20, height: 4, size: 40, importedMesh: STUB_MESH },
    );
    const exactDotsOnly = makeBraille(
      { brailleText: "Hi", braillePlate: false },
      { id: "braille-exact", width: 20, depth: 10, height: 4, size: 20, cadBrep: "stub-brep" },
    );
    const grouped = makeBraille(
      { brailleText: "Hi" },
      {
        id: "braille-grouped",
        width: 30,
        depth: 18,
        height: 3,
        size: 30,
        groupedShapes: [sceneShape({ id: "part-1", name: "Part", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 30, depth: 18, height: 3 })],
      },
    );

    for (const shape of [imported, exactDotsOnly, grouped]) {
      const patch = brailleUpdatePatch(shape, req);
      expect(patch).toEqual(req);
      expect("braillePlateWidth" in patch).toBe(false);
      expect("braillePlateDepth" in patch).toBe(false);
      expect("braillePlateThickness" in patch).toBe(false);
      const after = applyMcpResize(shape, patch);
      expect(shapeWidth(after)).toBe(80);
      expect(shapeDepth(after)).toBe(35);
      expect(after.height).toBe(6);
      expect(after.size).toBe(80);
      // Idempotency: sending the same values again changes nothing.
      const again = applyMcpResize(after, brailleUpdatePatch(after, req));
      expect(shapeWidth(again)).toBe(80);
      expect(shapeDepth(again)).toBe(35);
      expect(again.height).toBe(6);

      // Shrinking below dot-grid minimum also scales freely instead of clamping/snapping.
      const smallReq = { width: 10, depth: 5, height: 0.2 };
      const smallAfter = applyMcpResize(shape, brailleUpdatePatch(shape, smallReq));
      expect(shapeWidth(smallAfter)).toBe(10);
      expect(shapeDepth(smallAfter)).toBe(5);
      expect(smallAfter.height).toBe(0.2);
    }

    // Non-braille kind passes through unchanged like brailleSizedPatch.
    const box = sceneShape({ id: "box-1", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 });
    expect(brailleUpdatePatch(box, req)).toEqual(req);
  });

  it("scales baked/imported/grouped bricks in brickUpdatePatch instead of snapping to whole studs/plates", () => {
    const req = { width: 55, depth: 25, height: 15 };
    const imported = makeBrick({}, { id: "brick-imported", width: 31.8, depth: 15.8, height: 11.4, size: 31.8, importedMesh: STUB_MESH });
    const exact = makeBrick({}, { id: "brick-exact", width: 31.8, depth: 15.8, height: 11.4, size: 31.8, cadBrep: "stub-brep" });
    const grouped = makeBrick(
      {},
      {
        id: "brick-grouped",
        width: 31.8,
        depth: 15.8,
        height: 11.4,
        size: 31.8,
        groupedShapes: [sceneShape({ id: "part-1", name: "Part", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 31.8, depth: 15.8, height: 11.4 })],
      },
    );

    for (const shape of [imported, exact, grouped]) {
      const patch = brickUpdatePatch(shape, req);
      expect(patch).toEqual(req);
      expect("brickLength" in patch).toBe(false);
      expect("brickWidth" in patch).toBe(false);
      expect("brickPlates" in patch).toBe(false);
      const after = applyMcpResize(shape, patch);
      expect(shapeWidth(after)).toBe(55);
      expect(shapeDepth(after)).toBe(25);
      expect(after.height).toBe(15);
      expect(after.size).toBe(55);
      // Idempotency: sending the same values again changes nothing.
      const again = applyMcpResize(after, brickUpdatePatch(after, req));
      expect(shapeWidth(again)).toBe(55);
      expect(shapeDepth(again)).toBe(25);
      expect(again.height).toBe(15);
    }

    // Non-brick kind passes through unchanged like brickSizedPatch.
    const box = sceneShape({ id: "box-1", name: "Box", kind: "box", color: "#888888", x: 0, z: 0, elevation: 0, width: 20, depth: 20, height: 20 });
    expect(brickUpdatePatch(box, req)).toEqual(req);
  });

  it("guards brickUpdatePatch, brailleUpdatePatch and generic size expansion in LayerlingEditor update_object", () => {
    const src = readFileSync(resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");

    // 1. Generic size->width/depth expansion treats baked brick/braille like any mesh while keeping parametric brick/braille proportional.
    const sizeAnchor = src.indexOf('if (patch.size !== undefined && target.kind !== "thread"');
    expect(sizeAnchor).toBeGreaterThan(-1);
    const sizeLineEnd = src.indexOf("\n", sizeAnchor);
    const sizeLine = src.slice(sizeAnchor, sizeLineEnd);
    expect(sizeLine).toContain('target.kind !== "brick"');
    expect(sizeLine).toContain('target.kind !== "braille"');
    expect(sizeLine).toContain("targetBaked");
    const bakedDecl = src.lastIndexOf("const targetBaked", sizeAnchor);
    expect(bakedDecl).toBeGreaterThan(-1);
    const bakedLine = src.slice(bakedDecl, src.indexOf("\n", bakedDecl));
    expect(bakedLine).toContain("target.importedMesh");
    expect(bakedLine).toContain("target.cadBrep");
    expect(bakedLine).toContain("target.groupedShapes?.length");

    // 2. brickUpdatePatch call is guarded against baked/imported/grouped targets.
    const brickAnchor = src.indexOf('if (target.kind === "brick"');
    expect(brickAnchor).toBeGreaterThan(-1);
    const brickCall = src.indexOf("brickUpdatePatch(target, patch)", brickAnchor);
    expect(brickCall).toBeGreaterThan(brickAnchor);
    const brickHeader = src.slice(brickAnchor, src.indexOf("\n", brickAnchor));
    expect(brickHeader).toContain("!target.importedMesh && !target.cadBrep && !target.groupedShapes?.length");

    // 3. brailleUpdatePatch call is guarded against baked/imported/grouped targets.
    const brailleAnchor = src.indexOf('if (target.kind === "braille"');
    expect(brailleAnchor).toBeGreaterThan(-1);
    const brailleCall = src.indexOf("brailleUpdatePatch(target, patch)", brailleAnchor);
    expect(brailleCall).toBeGreaterThan(brailleAnchor);
    const brailleHeader = src.slice(brailleAnchor, src.indexOf("\n", brailleAnchor));
    expect(brailleHeader).toContain("!target.importedMesh && !target.cadBrep && !target.groupedShapes?.length");
  });

  it("keeps parametric Braille and brick MCP updates identical to main", () => {
    // Parametric Braille: width/depth/height/size map to independent plate fields and clamp to dot grid.
    const rect = makeBraille({ brailleText: "Hi", braillePlateWidth: 60, braillePlateDepth: 30, braillePlateThickness: 2 });
    const prop = brailleUpdatePatch(rect, { size: 120 });
    expect(prop.braillePlateWidth).toBeCloseTo(120, 4);
    expect(prop.braillePlateDepth).toBeCloseTo(60, 4);
    expect(prop.width).toBeCloseTo(120, 4);
    expect(prop.depth).toBeCloseTo(60, 4);

    const clamped = brailleUpdatePatch(rect, { width: 5, height: 0.1 });
    expect(clamped.width).toBeCloseTo(brailleLayout(rect).gridWidth, 4);
    expect(clamped.braillePlateThickness).toBeCloseTo(0.4, 4);

    const dotsOnly = makeBraille({ brailleText: "Hi", braillePlate: false });
    const dotsAttempt = brailleUpdatePatch(dotsOnly, { width: 100, height: 10 });
    const dotsOwn = brailleNaturalSize(dotsOnly);
    expect(dotsAttempt.width).toBeCloseTo(dotsOwn.width, 4);
    expect(dotsAttempt.height).toBeCloseTo(dotsOwn.height, 4);

    // Parametric brick: width/depth/height/size snap to whole studs and plates.
    const brick = makeBrick({ brickLength: 4, brickWidth: 2, brickPlates: 3 });
    const brickProp = brickUpdatePatch(brick, { size: 48 });
    expect(brickProp.brickLength).toBe(6);
    expect(brickProp.brickWidth).toBe(3);
    expect(brickProp.width).toBeCloseTo(brickNaturalSize({ brickLength: 6, brickWidth: 3, brickPlates: 3 }).width, 4);

    const brickSized = brickUpdatePatch(brick, { width: 48, height: 20 });
    expect(brickSized.brickLength).toBe(6);
    expect(brickSized.brickPlates).toBe(6);
  });
});
