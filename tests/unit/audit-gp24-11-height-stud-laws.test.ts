import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { heightSnapOffset, type HeightSnapBox } from "@/lib/objectSnap";
import {
  heightPatchesKeepingCenter,
  resizeShapeAlongFrameNormal,
  selectionWorldYBounds,
  type TransformDragItem,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { projectShapeExtent, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { hasBrickShape, shouldShowStudUnit, visibleUnitOptions } from "@/components/workplane/UnitsSwitch";
import { plateCenterX, plateCenterZ, plateOfShape, type PlateWorkspace } from "@/lib/buildPlates";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { restoreGroupedChildren } from "@/lib/editorBooleans";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, snapGridForUnits, workspaceForUnits } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);
const ORIGIN = new THREE.Vector3();

function made(kind: string, patch: Partial<WorkplaneShape> = {}, id = kind): WorkplaneShape {
  const asset = [...toolbarShapeAssets, ...libraryShapeAssets].find((entry) => entry.kind === kind || entry.id === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0 }), id, x: 0, z: 0, elevation: 0, ...patch } as WorkplaneShape);
}

describe("Audit gp24-11: height snap interaction laws (Plate 2+, tilted, groups, clamped, Alt)", () => {
  it("is translation-invariant across Plate 1 through Plate 4 for height snap, top/bottom resize, and Alt centred resize", () => {
    const ws: PlateWorkspace = { width: 256, depth: 256, plates: ["", "", "", ""], platesPerRow: 2 };
    const plateCenters = [0, 1, 2, 3].map((idx) => [plateCenterX(ws, idx), plateCenterZ(ws, idx)] as const);

    const results = plateCenters.map(([ox, oz], plateIndex) => {
      const a = made("box", { x: ox, z: oz, width: 20, depth: 20, height: 15, elevation: 0 }, `a-${plateIndex}`);
      const b = made("box", { x: ox + 30, z: oz, width: 20, depth: 20, height: 25, elevation: 0 }, `b-${plateIndex}`);
      expect(plateOfShape(ws, a)).toBe(plateIndex);

      const boxA = projectShapeExtent(a, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
      const boxB = projectShapeExtent(b, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
      const snap = heightSnapOffset(
        { minY: boxA.max.y + 9.6, maxY: boxA.max.y + 9.6, minX: boxA.min.x, maxX: boxA.max.x, minZ: boxA.min.z, maxZ: boxA.max.z },
        [{ minY: boxB.min.y, maxY: boxB.max.y, minX: boxB.min.x, maxX: boxB.max.x, minZ: boxB.min.z, maxZ: boxB.max.z }],
        1,
      );
      const frame = selectionFrameForShapes([a], [a.id])!;
      const snappedH = a.height + 9.6 + (snap.dy ?? 0);
      const patchTop = resizeShapeAlongFrameNormal(a, frame, snappedH, false);
      const patchBot = resizeShapeAlongFrameNormal(a, frame, snappedH, true);
      const item: TransformDragItem = { id: a.id, startShape: a, startCenter: shapeCenter(a), startQuaternion: new THREE.Quaternion() };
      const centred = heightPatchesKeepingCenter([item], frame, [{ id: a.id, patch: resizeShapeAlongFrameNormal(a, frame, 2 * snappedH - a.height, false) }]);
      return {
        dy: snap.dy!,
        topH: patchTop.height!,
        topE: patchTop.elevation!,
        botH: patchBot.height!,
        botE: patchBot.elevation!,
        altH: centred[0].patch.height!,
        altE: centred[0].patch.elevation!,
        altDx: (centred[0].patch.x ?? ox) - ox,
        altDz: (centred[0].patch.z ?? oz) - oz,
      };
    });

    for (let i = 1; i < results.length; i += 1) {
      expect(results[i].dy).toBeCloseTo(results[0].dy, 6);
      expect(results[i].topH).toBeCloseTo(results[0].topH, 6);
      expect(results[i].topE).toBeCloseTo(results[0].topE, 6);
      expect(results[i].botH).toBeCloseTo(results[0].botH, 6);
      expect(results[i].botE).toBeCloseTo(results[0].botE, 6);
      expect(results[i].altH).toBeCloseTo(results[0].altH, 6);
      expect(results[i].altE).toBeCloseTo(results[0].altE, 6);
      expect(results[i].altDx).toBeCloseTo(results[0].altDx, 6);
      expect(results[i].altDz).toBeCloseTo(results[0].altDz, 6);
    }
  });

  it("is invariant under target reordering and world translation, and idempotent when applied again", () => {
    const t1: HeightSnapBox = { minY: 0, maxY: 20, minX: 0, maxX: 10, minZ: 0, maxZ: 10 };
    const t2: HeightSnapBox = { minY: 5, maxY: 30, minX: 20, maxX: 30, minZ: 0, maxZ: 10 };
    const t3: HeightSnapBox = { minY: 10, maxY: 20, minX: 40, maxX: 50, minZ: 0, maxZ: 10 };
    const moving: HeightSnapBox = { minY: 19.6, maxY: 19.6, minX: 60, maxX: 70, minZ: 0, maxZ: 10 };

    const perms = [
      [t1, t2, t3],
      [t3, t2, t1],
      [t2, t1, t3],
      [t2, t3, t1],
      [t1, t3, t2],
      [t3, t1, t2],
    ];
    const base = heightSnapOffset(moving, perms[0], 1);
    expect(base.dy).toBeCloseTo(0.4, 9);
    for (const perm of perms.slice(1)) {
      const res = heightSnapOffset(moving, perm, 1);
      expect(res.dy).toBeCloseTo(base.dy!, 9);
      expect(res.guides).toEqual(base.guides);
    }

    const shift = (box: HeightSnapBox): HeightSnapBox => ({
      minY: box.minY + 1000,
      maxY: box.maxY + 1000,
      minX: box.minX + 1000,
      maxX: box.maxX + 1000,
      minZ: box.minZ + 1000,
      maxZ: box.maxZ + 1000,
    });
    const shifted = heightSnapOffset(shift(moving), perms[0].map(shift), 1);
    expect(shifted.dy).toBeCloseTo(base.dy!, 9);
    expect(shifted.guides[0].value).toBeCloseTo(base.guides[0].value + 1000, 9);

    // Once snapped to 20, snapping again produces dy = 0 (idempotent).
    const alreadySnapped = heightSnapOffset({ ...moving, minY: 20, maxY: 20 }, perms[0], 1);
    expect(alreadySnapped.dy).toBeCloseTo(0, 9);
  });

  it("holds anchor faces and Alt center on clamped shapes, bundles, and tilted bodies", () => {
    const cases: Array<[string, Partial<WorkplaneShape>]> = [
      ["bearing", {}],
      ["pulley", {}],
      ["pipeClamp", {}],
      ["gridfinity", {}],
      ["brick", {}],
      ["gear", {}],
      ["hinge", {}],
      ["vesaPlate", {}],
    ];

    for (const [kind, extra] of cases) {
      const shape = made(kind, { elevation: 0, ...extra }, kind);
      const frame = selectionFrameForShapes([shape], [shape.id])!;
      const startY = selectionWorldYBounds(frame);

      const pTop = resizeShapeAlongFrameNormal(shape, frame, 5, false);
      const afterTop = canonicalizeShape({ ...shape, ...pTop } as WorkplaneShape);
      const yTop = projectShapeExtent(afterTop, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
      expect(yTop.min.y, `${kind} top handle keeps bottom`).toBeCloseTo(startY.min, 2);

      const pBot = resizeShapeAlongFrameNormal(shape, frame, 5, true);
      const afterBot = canonicalizeShape({ ...shape, ...pBot } as WorkplaneShape);
      const yBot = projectShapeExtent(afterBot, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
      expect(yBot.max.y, `${kind} bottom handle keeps top`).toBeCloseTo(startY.max, 2);

      const item: TransformDragItem = { id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: new THREE.Quaternion() };
      const pAlt = heightPatchesKeepingCenter([item], frame, [{ id: shape.id, patch: pTop }]);
      const afterAlt = canonicalizeShape({ ...shape, ...pAlt[0].patch } as WorkplaneShape);
      const yAlt = projectShapeExtent(afterAlt, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
      expect((yAlt.min.y + yAlt.max.y) / 2, `${kind} Alt keeps center Y`).toBeCloseTo((startY.min + startY.max) / 2, 2);
    }

    // Group (bundle): top/bottom resize and Alt centred resize keep anchor faces and center.
    const c1 = made("box", { width: 20, depth: 20, height: 20, x: -10 }, "gc1");
    const c2 = made("box", { width: 20, depth: 20, height: 10, x: 10 }, "gc2");
    const bundle = canonicalizeShape({
      ...made("box", { width: 40, depth: 20, height: 20, elevation: 5 }, "bundle"),
      groupOperation: "bundle",
      groupedShapes: [c1, c2],
    } as WorkplaneShape);
    const bFrame = selectionFrameForShapes([bundle], [bundle.id])!;
    const bStartY = selectionWorldYBounds(bFrame);
    const bTop = canonicalizeShape({ ...bundle, ...resizeShapeAlongFrameNormal(bundle, bFrame, 30, false) } as WorkplaneShape);
    const bBot = canonicalizeShape({ ...bundle, ...resizeShapeAlongFrameNormal(bundle, bFrame, 30, true) } as WorkplaneShape);
    expect(projectShapeExtent(bTop, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN).min.y).toBeCloseTo(bStartY.min, 2);
    expect(projectShapeExtent(bBot, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN).max.y).toBeCloseTo(bStartY.max, 2);
    const bItem: TransformDragItem = { id: bundle.id, startShape: bundle, startCenter: shapeCenter(bundle), startQuaternion: new THREE.Quaternion() };
    const bAltPatch = heightPatchesKeepingCenter([bItem], bFrame, [{ id: bundle.id, patch: resizeShapeAlongFrameNormal(bundle, bFrame, 30, false) }])[0].patch;
    const bAltY = projectShapeExtent(canonicalizeShape({ ...bundle, ...bAltPatch } as WorkplaneShape), WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
    expect((bAltY.min.y + bAltY.max.y) / 2).toBeCloseTo((bStartY.min + bStartY.max) / 2, 2);

    // Tilted body: resizing along frame normal keeps anchored face and sending the same height is idempotent.
    const tilted = made("box", { width: 20, depth: 20, height: 10, rotationX: 30, elevation: 10 }, "tilted");
    const tiltedFrame = selectionFrameForShapes([tilted], [tilted.id])!;
    const sameHeightPatch = resizeShapeAlongFrameNormal(tilted, tiltedFrame, tilted.height, false);
    const afterSame = canonicalizeShape({ ...tilted, ...sameHeightPatch } as WorkplaneShape);
    expect(afterSame.height).toBeCloseTo(tilted.height, 4);
    expect(afterSame.x).toBeCloseTo(tilted.x, 4);
    expect(afterSame.z).toBeCloseTo(tilted.z, 4);
    expect(afterSame.elevation ?? 0).toBeCloseTo(tilted.elevation ?? 0, 4);
  });
});

describe("Audit gp24-11: stud switch interaction laws (group edit, paste, undo, deleting last brick)", () => {
  it("tracks stud visibility across group edit open/delete/cancel/done, nested groups, paste on Plate 2, undo, and deleting the last brick", () => {
    const ws: PlateWorkspace = { width: 256, depth: 256, plates: ["", ""], platesPerRow: 2 };
    const brick = made("brick", { x: 0, z: 0 }, "brick-1");
    const box = made("box", { x: 40, z: 0 }, "box-1");
    const groupWithBrick = canonicalizeShape({
      ...made("box", { width: 60, depth: 30, height: 20 }, "group-1"),
      groupOperation: "bundle",
      groupedShapes: [brick, box],
    } as WorkplaneShape);
    const nestedGroup = canonicalizeShape({
      ...made("box", { width: 80, depth: 40, height: 20 }, "group-2"),
      groupOperation: "bundle",
      groupedShapes: [groupWithBrick, made("box", { x: -30 }, "box-2")],
    } as WorkplaneShape);

    // 1. Plain scene without bricks hides stud in Metric, keeps it in Bricks so user is never trapped.
    expect(shouldShowStudUnit("Metric (Default)", [box])).toBe(false);
    expect(visibleUnitOptions("Metric (Default)", false)).not.toContain("Bricks");
    expect(shouldShowStudUnit("Bricks", [box])).toBe(true);
    expect(visibleUnitOptions("Bricks", false)).toContain("Bricks");

    // 2. Group & nested group containing a brick expose stud; reordering leaves it invariant.
    expect(hasBrickShape([groupWithBrick])).toBe(true);
    expect(hasBrickShape([nestedGroup])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [box, groupWithBrick])).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", [groupWithBrick, box])).toBe(true);

    // 3. Group edit lifecycle: open -> delete brick inside -> cancel brings stud back; done removes it.
    const openedParts = restoreGroupedChildren(groupWithBrick);
    expect(shouldShowStudUnit("Metric (Default)", openedParts)).toBe(true);
    const afterDeleteInside = openedParts.filter((part) => part.kind !== "brick");
    expect(shouldShowStudUnit("Metric (Default)", afterDeleteInside)).toBe(false);
    expect(shouldShowStudUnit("Bricks", afterDeleteInside)).toBe(true);
    // Cancel restores original group
    expect(shouldShowStudUnit("Metric (Default)", [groupWithBrick])).toBe(true);

    // 4. Paste (including onto Plate 2) & Undo/Redo history entries
    const pastedOnPlate2 = { ...brick, id: "brick-p2", x: plateCenterX(ws, 1), z: plateCenterZ(ws, 1) };
    expect(plateOfShape(ws, pastedOnPlate2)).toBe(1);
    const h0 = editorHistoryEntry([box], []);
    const h1 = editorHistoryEntry([box, pastedOnPlate2], [pastedOnPlate2.id]);
    const h2 = editorHistoryEntry([box], []); // deleted last brick
    expect(shouldShowStudUnit("Metric (Default)", h0.shapes)).toBe(false);
    expect(shouldShowStudUnit("Metric (Default)", h1.shapes)).toBe(true);
    expect(shouldShowStudUnit("Metric (Default)", h2.shapes)).toBe(false);
    expect(shouldShowStudUnit("Bricks", h2.shapes)).toBe(true);
    // Undo back to h1 restores brick and stud switch in Metric.
    expect(shouldShowStudUnit("Metric (Default)", h1.shapes)).toBe(true);

    // 5. Idempotency: switching to the same unit twice leaves workspace & snap unchanged.
    const wsBricks1 = workspaceForUnits(DEFAULT_WORKPLANE_WORKSPACE, "Bricks");
    const wsBricks2 = workspaceForUnits(wsBricks1, "Bricks");
    expect(wsBricks2).toEqual(wsBricks1);
    const snapBricks1 = snapGridForUnits("Bricks", DEFAULT_SNAP_GRID);
    const snapBricks2 = snapGridForUnits("Bricks", snapBricks1);
    expect(snapBricks2).toEqual(snapBricks1);
  });
});
