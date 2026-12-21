import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sizedShapesForSelection, withOwnSizeScaled } from "@/lib/alignSize";
import { brickNaturalSize, brickSettings } from "@/lib/brick";
import { brickSettingsPatch, brickUpdatePatch } from "@/lib/brickEdit";
import { groupOpensAsDrawn, restoreGroupedChildren } from "@/lib/editorBooleans";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { pulleyFootprint, pulleyFromSize, pulleySizedPatch } from "@/lib/pulleyGeometry";
import { scaleShapesByPercent, worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, shapeDepth, shapeWidth, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeAsset(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.id === id)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `${id}-1`,
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  } as WorkplaneShape);
}

function unstretched(shape: WorkplaneShape) {
  const own = brickNaturalSize(shape);
  expect(shapeWidth(shape)).toBeCloseTo(own.width, 6);
  expect(shapeDepth(shape)).toBeCloseTo(own.depth, 6);
  expect(shape.height).toBeCloseTo(own.height, 6);
  const s = brickSettings(shape);
  expect(Number.isInteger(s.brickLength) && Number.isInteger(s.brickWidth) && Number.isInteger(s.brickPlates)).toBe(true);
}

describe("Audit gp25-08: bricks in resized groups, scale by percent, Align Size, MCP size, undo/redo, and 1.209.0 compatibility", () => {
  it("snaps bricks inside resized groups when ungrouped, marks resized brick groups closed for groupOpensAsDrawn, and keeps unresized 1.209.0 groups intact", () => {
    const brick = makeAsset("brick", { id: "brick-child" }); // 31.8 x 15.8 x 11.4
    const box = makeAsset("box", { id: "box-child", x: 30, z: 0, width: 10, depth: 10, height: 10, elevation: 0 });
    const baseGroup: WorkplaneShape = canonicalizeShape({
      ...makeAsset("box", { id: "grp" }),
      kind: "mesh",
      x: 10,
      z: 0,
      elevation: 0,
      width: 50.9,
      depth: 15.8,
      height: 11.4,
      size: 50.9,
      groupedBaseWidth: 50.9,
      groupedBaseDepth: 15.8,
      groupedBaseHeight: 11.4,
      groupedShapes: [
        { ...brick, x: -10, z: 0, elevation: 0 },
        { ...box, x: 20, z: 0, elevation: 0 },
      ],
    } as WorkplaneShape);

    // Resized group (1.4x width, 1.3x height): ungrouping must snap the brick to whole studs/plates, never stretching it.
    const resizedGroup: WorkplaneShape = {
      ...baseGroup,
      width: baseGroup.width * 1.4,
      depth: shapeDepth(baseGroup),
      height: baseGroup.height * 1.3,
      size: baseGroup.width * 1.4,
    };
    expect(groupOpensAsDrawn(resizedGroup)).toBe(false);
    const restored = restoreGroupedChildren(resizedGroup);
    const restoredBrick = restored.find((c) => c.kind === "brick")!;
    expect(restoredBrick).toBeDefined();
    unstretched(restoredBrick);
    expect(restoredBrick.brickLength).toBe(6); // 31.8 * 1.4 = 44.52 -> 6 studs (47.8) or 5 (39.8): |44.52-47.8|=3.28 < |44.52-39.8|=4.72
    expect(restoredBrick.brickPlates).toBe(4); // 11.4 * 1.3 = 14.82 -> 4 plates (14.6)

    // Even when a group stretches a brick by ~2x (nearly matching 8 studs box), stud geometry differs so groupOpensAsDrawn is false.
    const doubledGroup: WorkplaneShape = {
      ...baseGroup,
      width: baseGroup.width * (63.8 / 31.8),
      depth: shapeDepth(baseGroup),
      height: baseGroup.height,
      size: baseGroup.width * (63.8 / 31.8),
    };
    expect(groupOpensAsDrawn(doubledGroup)).toBe(false);

    // Unresized saved 1.209.0 group holding a pre-PR-2906 stretched brick keeps its exact stored dimensions.
    const legacyStretched: WorkplaneShape = { ...brick, id: "legacy-brick", width: 45, size: 45, x: 0, z: 0, elevation: 0 };
    const legacyGroup: WorkplaneShape = canonicalizeShape({
      ...makeAsset("box", { id: "legacy-grp" }),
      kind: "mesh",
      x: 0,
      z: 0,
      elevation: 0,
      width: 45,
      depth: 15.8,
      height: 11.4,
      size: 45,
      groupedBaseWidth: 45,
      groupedBaseDepth: 15.8,
      groupedBaseHeight: 11.4,
      groupedShapes: [legacyStretched],
    } as WorkplaneShape);
    const legacyRestored = restoreGroupedChildren(legacyGroup);
    expect(shapeWidth(legacyRestored[0])).toBeCloseTo(45, 6);
    expect(legacyRestored[0].brickLength).toBe(4);
  });

  it("anchors lying, tilted, and Plate 2+ bricks cleanly on the build plate in scaleShapesByPercent", () => {
    const brick = makeAsset("brick"); // 31.8 x 15.8 x 11.4
    // Lying on side (rotationX: 90, resting at y = 0..15.8) scaled 130%: must not sink into the plate.
    const lying = canonicalizeShape({ ...brick, rotationX: 90, elevation: (shapeDepth(brick) - brick.height) / 2 });
    expect(worldBoxOfShapes([lying]).min.y).toBeCloseTo(0, 4);
    const scaledLying = scaleShapesByPercent([lying], 130, "each", () => 1000);
    expect(scaledLying.ok).toBe(true);
    if (!scaledLying.ok) return;
    const afterLying = canonicalizeShape({ ...lying, ...scaledLying.patches[0].patch });
    unstretched(afterLying);
    expect(worldBoxOfShapes([afterLying]).min.y).toBeCloseTo(0, 3);

    // Tilted 45 deg resting on plate scaled 150%: stays on plate y = 0.
    const tiltedRaw = canonicalizeShape({ ...brick, rotationX: 45, elevation: 10 });
    const tilted = canonicalizeShape({ ...tiltedRaw, elevation: (tiltedRaw.elevation ?? 0) - worldBoxOfShapes([tiltedRaw]).min.y });
    expect(worldBoxOfShapes([tilted]).min.y).toBeCloseTo(0, 4);
    const scaledTilted = scaleShapesByPercent([tilted], 150, "each", () => 1000);
    expect(scaledTilted.ok).toBe(true);
    if (!scaledTilted.ok) return;
    const afterTilted = canonicalizeShape({ ...tilted, ...scaledTilted.patches[0].patch });
    unstretched(afterTilted);
    expect(worldBoxOfShapes([afterTilted]).min.y).toBeCloseTo(0, 3);

    // Plate 2+ brick scaled 150%: keeps X on plate 2 and y = 0.
    const plate2 = makeAsset("brick", { x: 280, z: 15, elevation: 0 });
    const scaledP2 = scaleShapesByPercent([plate2], 150, "each", () => 1000);
    expect(scaledP2.ok).toBe(true);
    if (!scaledP2.ok) return;
    const afterP2 = canonicalizeShape({ ...plate2, ...scaledP2.patches[0].patch });
    unstretched(afterP2);
    expect(afterP2.x).toBeCloseTo(280, 3);
    expect(worldBoxOfShapes([afterP2]).min.y).toBeCloseTo(0, 3);
  });

  it("snaps bricks to whole studs in Align Size instead of falling back to uniform stretch", () => {
    const brick = makeAsset("brick"); // 4x2x3: 31.8 x 15.8 x 11.4
    const scaled = withOwnSizeScaled(brick, "width", 50 / shapeWidth(brick));
    unstretched(scaled);
    expect(scaled.brickLength).toBe(6);
    expect(scaled.brickWidth).toBe(2);

    // Anchor box [-25..+25] vs brick [-15.9..+15.9]: target="max" asks 25 - (-15.9) = 40.9 mm -> 5 studs (39.8 mm), minX fixed.
    const anchorBox = makeAsset("box", { id: "anchor", x: 0, z: 30, width: 50, depth: 20, height: 20, elevation: 0 });
    const alignedMax = sizedShapesForSelection([brick, anchorBox], [brick.id, anchorBox.id], [brick, anchorBox], anchorBox.id, "x", "max");
    expect(alignedMax.resized).toBe(1);
    const nextMax = alignedMax.nextShapes.find((s) => s.id === brick.id)!;
    unstretched(nextMax);
    expect(nextMax.brickLength).toBe(5);
    expect(nextMax.brickWidth).toBe(2);
    expect(worldBoxOfShapes([nextMax]).min.x).toBeCloseTo(worldBoxOfShapes([brick]).min.x, 2);

    // target="center" asks the anchor's full 50 mm width -> 6 studs (47.8 mm), centered at x = 0.
    const alignedCenter = sizedShapesForSelection([brick, anchorBox], [brick.id, anchorBox.id], [brick, anchorBox], anchorBox.id, "x", "center");
    expect(alignedCenter.resized).toBe(1);
    const nextCenter = alignedCenter.nextShapes.find((s) => s.id === brick.id)!;
    unstretched(nextCenter);
    expect(nextCenter.brickLength).toBe(6);
    expect(nextCenter.brickWidth).toBe(2);
    expect(nextCenter.x).toBeCloseTo(0, 2);
  });

  it("keeps MCP update_object size proportional for bricks instead of expanding size to a square first", () => {
    const source = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");
    const anchor = source.indexOf('if (patch.size !== undefined && target.kind !== "thread"');
    expect(anchor).toBeGreaterThan(-1);
    const guardLine = source.slice(anchor, source.indexOf("\n", anchor));
    expect(guardLine).toContain('target.kind !== "brick"');

    // Proportional size in brickUpdatePatch turns 4x2 (31.8 x 15.8) with size 48 into 6x3 (47.8 x 23.8).
    const brick = makeAsset("brick");
    const updated = canonicalizeShape({ ...brick, ...brickUpdatePatch(brick, { size: 48 }) });
    unstretched(updated);
    expect(updated.brickLength).toBe(6);
    expect(updated.brickWidth).toBe(3);

    // Inspector brickSettingsPatch matches brickNaturalSize on Plate 2+ and rotated bricks.
    const rotatedP2 = makeAsset("brick", { x: 280, z: -12, rotation: 90, elevation: 0 });
    const fromInspector = canonicalizeShape({ ...rotatedP2, ...brickSettingsPatch(rotatedP2, { brickLength: 6, brickPlates: 5 }) });
    unstretched(fromInspector);
    expect(fromInspector.x).toBeCloseTo(280, 4);
    expect(fromInspector.z).toBeCloseTo(-12, 4);
  });

  it("preserves brick resize across undo/redo history, opens 1.209.0 saved bricks unchanged, and leaves pulleys unchanged", async () => {
    const before = makeAsset("brick");
    const after = canonicalizeShape({ ...before, ...brickUpdatePatch(before, { width: 48, height: 20 }) });
    expect(workplaneShapesEqual(before, after)).toBe(false);
    const step0 = editorHistoryEntry([before], [before.id]);
    const step1 = editorHistoryEntry([after], [after.id]);
    expect(step0.fingerprint).not.toBe(step1.fingerprint);
    expect(step0.shapes[0].brickLength).toBe(4);
    expect(step0.shapes[0].brickPlates).toBe(3);
    expect(step1.shapes[0].brickLength).toBe(6);
    expect(step1.shapes[0].brickPlates).toBe(6);

    // Saved 1.209.0 stretched brick round-trips through .lyl without snapping or shifting.
    const stretched1209: WorkplaneShape = { ...before, width: 45, depth: 25, height: 18, size: 45, x: 12, z: -8, elevation: 3.2 };
    const saved = await exportLylProject({
      projectId: "v1209",
      projectName: "v1209-brick",
      createdAt: 1,
      modifiedAt: 2,
      shapes: [stretched1209],
      history: [editorHistoryEntry([stretched1209], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const reopened = await importLylProject(saved);
    expect(reopened.shapes[0].width).toBeCloseTo(45, 6);
    expect(reopened.shapes[0].depth).toBeCloseTo(25, 6);
    expect(reopened.shapes[0].height).toBeCloseTo(18, 6);
    expect(reopened.shapes[0].brickLength).toBe(4);
    expect(reopened.shapes[0].x).toBeCloseTo(12, 6);
    expect(reopened.shapes[0].z).toBeCloseTo(-8, 6);
    expect(reopened.shapes[0].elevation).toBeCloseTo(3.2, 6);

    // Pulleys resize through pulleySizedPatch identically to before PR #2906.
    const pulley = makeAsset("pulley");
    const pulleyPatch = pulleySizedPatch(pulley, { width: 30, height: 16 });
    const expectedPulley = pulleyFromSize(pulley, { width: 30, height: 16 });
    const expectedBox = pulleyFootprint({ ...pulley, ...expectedPulley });
    expect(pulleyPatch.teeth).toBe(expectedPulley.teeth);
    expect(pulleyPatch.pulleyBeltWidth).toBeCloseTo(expectedPulley.pulleyBeltWidth, 6);
    expect(pulleyPatch.width).toBeCloseTo(expectedBox.width, 6);
    expect(pulleyPatch.height).toBeCloseTo(expectedBox.height, 6);
  });
});
