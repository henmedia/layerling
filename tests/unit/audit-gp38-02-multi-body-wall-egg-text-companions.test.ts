import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { companionItems, transformDragItem } from "@/components/workplane/transformPatches";
import {
  builtDraft,
  companionsOfLoneResize,
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeSelectionFromHandle,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredShapesExtent } from "@/components/workplane/ViewportOverlays";
import { eggSize } from "@/lib/eggPlan";
import { rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import type { PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const plane = (xAxis: THREE.Vector3, normal: THREE.Vector3, origin = v(3, 40, -7)): PlacementWorkplane => {
  const n = normal.clone().normalize();
  const x = xAxis.clone().sub(n.clone().multiplyScalar(xAxis.dot(n))).normalize();
  const z = x.clone().cross(n).normalize();
  return { origin, normal: n, xAxis: x, zAxis: z } as unknown as PlacementWorkplane;
};

const PLATE = plane(v(1, 0, 0), v(0, 1, 0), v(0, 0, 0));
const FRONT_WALL = plane(v(1, 0, 0), v(0, 0, 1));
const RIGHT_WALL = plane(v(0, 0, -1), v(1, 0, 0));
const UNDERSIDE = plane(v(1, 0, 0), v(0, -1, 0));
const LEVEL_TURN90 = plane(v(0, 0, 1), v(0, 1, 0));
const SLOPE45 = plane(v(1, 0, 0), v(0, Math.SQRT1_2, Math.SQRT1_2));
const SKEWED = plane(v(1, 0.3, -0.4), v(0.2, 0.8, 0.55));

const make = (kind: WorkplaneShape["kind"], id: string, fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset(kind)!),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...fields,
  } as WorkplaneShape);

function placeOnPlane(shape: WorkplaneShape, wp: PlacementWorkplane, u: number, w: number, alignToWp: boolean, lift = 0): WorkplaneShape {
  const n = v(wp.normal.x, wp.normal.y, wp.normal.z).normalize();
  const x = v(wp.xAxis.x, wp.xAxis.y, wp.xAxis.z).normalize();
  const z = v(wp.zAxis.x, wp.zAxis.y, wp.zAxis.z).normalize();
  const origin = v(wp.origin.x, wp.origin.y, wp.origin.z);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z));
  const turned = canonicalizeShape({ ...shape, ...(alignToWp ? rotationPatchFromQuaternion(q) : {}) } as WorkplaneShape);
  const target = origin.clone().addScaledVector(x, u).addScaledVector(z, w);
  const placed = { ...turned, x: target.x, z: target.z, elevation: target.y };
  const foot = measuredShapesExtent([placed], n, n, n, origin).min.x;
  const shift = -foot + lift;
  return canonicalizeShape({
    ...placed,
    x: placed.x + n.x * shift,
    z: placed.z + n.z * shift,
    elevation: placed.elevation + n.y * shift,
  } as WorkplaneShape);
}

function footOnPlane(shape: WorkplaneShape, wp: PlacementWorkplane): number {
  const n = v(wp.normal.x, wp.normal.y, wp.normal.z).normalize();
  const origin = v(wp.origin.x, wp.origin.y, wp.origin.z);
  return measuredShapesExtent([shape], n, n, n, origin).min.x;
}

describe("Audit gp38-02: multi-body wall/slope resize for text offset, grid-snapped eggs, and hidden companions", () => {
  it("keeps text on top of a box there on side-handle Keep proportions, turned on the plate or flat on a wall or slope", () => {
    const cases: Array<[string, PlacementWorkplane, WorkplaneShape, WorkplaneShape]> = [
      [
        "rotated text on plate",
        PLATE,
        make("box", "b", { width: 20, depth: 20, height: 10 }),
        make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4, rotation: 30, x: 40, elevation: 10 }),
      ],
      [
        "aligned text on turned level workplane",
        LEVEL_TURN90,
        placeOnPlane(make("box", "b", { width: 20, depth: 20, height: 10 }), LEVEL_TURN90, 0, 0, true),
        placeOnPlane(make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4 }), LEVEL_TURN90, 40, 0, true, 10),
      ],
      [
        "flat text on front wall",
        FRONT_WALL,
        placeOnPlane(make("box", "b", { width: 20, depth: 20, height: 10 }), FRONT_WALL, 0, 0, true),
        placeOnPlane(make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4 }), FRONT_WALL, 40, 0, true, 10),
      ],
      [
        "flat text on right wall",
        RIGHT_WALL,
        placeOnPlane(make("box", "b", { width: 20, depth: 20, height: 10 }), RIGHT_WALL, 0, 0, true),
        placeOnPlane(make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4 }), RIGHT_WALL, 40, 0, true, 10),
      ],
      [
        "flat text on underside",
        UNDERSIDE,
        placeOnPlane(make("box", "b", { width: 20, depth: 20, height: 10 }), UNDERSIDE, 0, 0, true),
        placeOnPlane(make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4 }), UNDERSIDE, 40, 0, true, 10),
      ],
      [
        "flat text on slope45",
        SLOPE45,
        placeOnPlane(make("box", "b", { width: 20, depth: 20, height: 10 }), SLOPE45, 0, 0, true),
        placeOnPlane(make("text", "t", { text: "Ab", width: 28, depth: 12, height: 4 }), SLOPE45, 40, 0, true, 10),
      ],
    ];

    for (const [label, wp, box, text] of cases) {
      const shapes = [box, text];
      const frame = selectionFrameForShapes(shapes, ["b", "t"], wp)!;
      const signs = resizeSignsForHandle("right");
      const start = v(0, 0, 0);
      const transform = {
        startShape: box,
        items: shapes.map(transformDragItem),
        companions: [],
        selectionFrame: frame,
        handleKey: "right",
        scaleSigns: signs,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
        scaleStartPoint: start,
      } as unknown as TransformDragState;
      const patches = resizeSelectionFromHandle(transform, start.clone().addScaledVector(frame.xAxis, frame.width), "right", false, false, 0, 2000, [], true);
      const afterText = builtDraft(text, patches.find((p) => p.id === "t")!.patch);
      expect(afterText.height, `${label}: text height stays`).toBeCloseTo(4, 3);
      const afterBox = builtDraft(box, patches.find((p) => p.id === "b")!.patch);
      const n = v(wp.normal.x, wp.normal.y, wp.normal.z);
      const boxTop = measuredShapesExtent([afterBox], n, n, n, v(wp.origin.x, wp.origin.y, wp.origin.z)).max.x;
      expect(boxTop, `${label}: box doubled`).toBeCloseTo(20, 2);
      expect(footOnPlane(afterText, wp), `${label}: text stays on the box`).toBeCloseTo(boxTop, 2);

      // Hidden beside the lone visible box the text goes the same way.
      const lone = { ...transform, items: [transformDragItem(box)], companions: [transformDragItem({ ...text, hidden: true })], selectionFrame: selectionFrameForShapes([box], ["b"], wp)! };
      lone.scaleAnchorPoint = resizeAnchorPointForFrame(lone.selectionFrame, signs);
      const boxPatch = resizeShapeFromFrameHandle(lone, start.clone().addScaledVector(lone.selectionFrame.xAxis, lone.selectionFrame.width), "right", false, false, 0, 2000, [], true, wp);
      const afterHidden = builtDraft(text, companionsOfLoneResize(lone, boxPatch, wp, true)[0].patch);
      expect(afterHidden.height, `${label}: hidden text height stays`).toBeCloseTo(4, 3);
      expect(footOnPlane(afterHidden, wp), `${label}: hidden text stays on the box`).toBeCloseTo(20, 2);
    }
  });

  it("keeps a hidden body on the plate beside a visible one standing upside down, dragged freely or in proportion", () => {
    const upsideDown = { rotationX: 180 } as Partial<WorkplaneShape>;
    const slope = placeOnPlane(make("box", "v", { width: 30, depth: 20, height: 12, ...upsideDown }), PLATE, 0, 0, false);
    const hidden = { ...placeOnPlane(make("box", "h", { width: 20, depth: 12, height: 9, rotationX: 30 }), PLATE, 60, 0, false), hidden: true };
    const all = [slope, hidden];
    expect(footOnPlane(hidden, PLATE)).toBeCloseTo(0, 3);
    const frame = selectionFrameForShapes([slope], ["v"], PLATE)!;
    for (const [handleKey, shift, keep, height] of [["right", false, false, 9], ["near-right", false, false, 9], ["near-right", true, false, 18], ["right", false, true, 18]] as const) {
      const signs = resizeSignsForHandle(handleKey);
      const start = v(0, 0, 0);
      const transform = {
        startShape: slope,
        items: [transformDragItem(slope)],
        companions: companionItems(all, ["v", "h"]),
        selectionFrame: frame,
        handleKey,
        scaleSigns: signs,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
        scaleStartPoint: start,
      } as unknown as TransformDragState;
      const to = start.clone().addScaledVector(frame.xAxis, signs.x * frame.width).addScaledVector(frame.zAxis, signs.z * frame.depth);
      const patch = resizeShapeFromFrameHandle(transform, to, handleKey, shift, false, 0, 2000, [], keep, PLATE);
      const along = companionsOfLoneResize(transform, patch, PLATE, shift || keep);
      const label = `${handleKey} shift=${shift} keep=${keep}`;
      expect(footOnPlane(builtDraft(slope, patch), PLATE), `${label}: visible body`).toBeCloseTo(0, 2);
      const after = builtDraft(hidden, along[0].patch);
      if (shift || keep) expect(after.height, `${label}: hidden height`).toBeCloseTo(height, 2);
      expect(footOnPlane(after, PLATE), `${label}: hidden body`).toBeCloseTo(0, 2);
    }
  });

  it("keeps parametric split egg proportions under Shift+corner when snap grid rounds X and Z slightly apart", () => {
    for (const [label, wp, step] of [
      ["plate step=5", PLATE, 5],
      ["front-wall step=5", FRONT_WALL, 5],
      ["slope45 step=5", SLOPE45, 5],
      ["skewed-tilt step=0", SKEWED, 0],
    ] as const) {
      const box = placeOnPlane(make("box", "b", { width: 23, depth: 13, height: 10 }), wp, 0, 0, true);
      const egg = placeOnPlane(make("egg", "e", { eggParts: "screw", eggWidth: 36, eggHeight: 40 }), wp, 70, 5, true);
      const shapes = [box, egg];
      const frame = selectionFrameForShapes(shapes, ["b", "e"], wp)!;
      const signs = resizeSignsForHandle("near-right");
      const start = v(0, 0, 0);
      const transform = {
        startShape: box,
        items: shapes.map(transformDragItem),
        companions: [],
        selectionFrame: frame,
        handleKey: "near-right",
        scaleSigns: signs,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
        scaleStartPoint: start,
      } as unknown as TransformDragState;
      const to = start.clone().addScaledVector(frame.xAxis, frame.width * 0.5).addScaledVector(frame.zAxis, frame.depth * 0.5);
      const patches = resizeSelectionFromHandle(transform, to, "near-right", true, false, step, 2000, [], false);
      const afterEgg = builtDraft(egg, patches.find((p) => p.id === "e")!.patch);
      const beforeOwn = eggSize(egg);
      const afterOwn = eggSize(afterEgg);
      expect(afterOwn.width / beforeOwn.width, `${label}: eggWidth ratio matches eggHeight ratio`).toBeCloseTo(afterOwn.height / beforeOwn.height, 3);
      expect(footOnPlane(afterEgg, wp), `${label}: egg stays on workplane`).toBeCloseTo(0, 2);
    }
  });

  it("keeps hidden text thickness on lone side-handle Keep proportions and keeps hidden text/egg flush on walls and undersides", () => {
    for (const [label, wp] of [
      ["plate", PLATE],
      ["front-wall", FRONT_WALL],
      ["underside", UNDERSIDE],
      ["slope45", SLOPE45],
      ["skewed-tilt", SKEWED],
    ] as const) {
      const vis = placeOnPlane(make("box", "v", { width: 20, depth: 20, height: 10 }), wp, 0, 0, true);
      const hidText = { ...placeOnPlane(make("text", "ht", { text: "Hi", width: 28, depth: 12, height: 4 }), wp, 70, 0, true, 0), hidden: true };
      const hidEgg = { ...placeOnPlane(make("egg", "he", { eggParts: "screw", eggWidth: 36, eggHeight: 40 }), wp, 140, 0, true, 0), hidden: true };
      const all = [vis, hidText, hidEgg];
      const ids = ["v", "ht", "he"];
      const frame = selectionFrameForShapes(all, ids, wp)!;

      // Side handle + Keep proportions: hidden text keeps thickness=4 and stays flush on workplane; hidden egg stays flush and proportional.
      const sideSigns = resizeSignsForHandle("right");
      const start = v(0, 0, 0);
      const sideTransform = {
        startShape: vis,
        items: [transformDragItem(vis)],
        companions: companionItems(all, ids),
        selectionFrame: frame,
        handleKey: "right",
        scaleSigns: sideSigns,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, sideSigns),
        scaleStartPoint: start,
      } as unknown as TransformDragState;
      const visSidePatch = resizeShapeFromFrameHandle(sideTransform, start.clone().addScaledVector(frame.xAxis, frame.width), "right", false, false, 0, 2000, [], true, wp);
      const sideAlong = companionsOfLoneResize(sideTransform, visSidePatch, wp, true);
      const afterHidText = builtDraft(hidText, sideAlong.find((p) => p.id === "ht")!.patch);
      const afterHidEgg = builtDraft(hidEgg, sideAlong.find((p) => p.id === "he")!.patch);

      expect(afterHidText.height, `${label}: hidden text keeps thickness`).toBeCloseTo(4, 3);
      expect(footOnPlane(afterHidText, wp), `${label}: hidden text stays on workplane`).toBeCloseTo(0, 2);
      expect(footOnPlane(afterHidEgg, wp), `${label}: hidden egg stays on workplane (sideKeep)`).toBeCloseTo(0, 2);
      const beforeEggOwn = eggSize(hidEgg);
      const afterEggOwn = eggSize(afterHidEgg);
      expect(afterEggOwn.width / beforeEggOwn.width, `${label}: hidden egg proportional`).toBeCloseTo(afterEggOwn.height / beforeEggOwn.height, 3);

      // Corner + Shift: hidden egg stays flush on workplane (even with non-linear neck height!).
      const cornerSigns = resizeSignsForHandle("near-right");
      const cornerTransform = {
        ...sideTransform,
        handleKey: "near-right",
        scaleSigns: cornerSigns,
        scaleAnchorPoint: resizeAnchorPointForFrame(frame, cornerSigns),
      } as unknown as TransformDragState;
      const visCornerPatch = resizeShapeFromFrameHandle(
        cornerTransform,
        start.clone().addScaledVector(frame.xAxis, frame.width).addScaledVector(frame.zAxis, frame.depth),
        "near-right",
        true,
        false,
        0,
        2000,
        [],
        false,
        wp,
      );
      const cornerAlong = companionsOfLoneResize(cornerTransform, visCornerPatch, wp, true);
      const afterCornerEgg = builtDraft(hidEgg, cornerAlong.find((p) => p.id === "he")!.patch);
      expect(footOnPlane(afterCornerEgg, wp), `${label}: hidden egg stays on workplane (cornerShift)`).toBeCloseTo(0, 2);
      expect(eggSize(afterCornerEgg).width, `${label}: hidden egg width scaled`).toBeCloseTo(72, 1);
      expect(eggSize(afterCornerEgg).height, `${label}: hidden egg height scaled`).toBeCloseTo(80, 1);
    }
  });

  it("keeps split egg flush with the anchored face on wall and slope height-handle Keep proportions (bottom handle and negative flip)", () => {
    for (const [label, wp] of [
      ["front-wall", FRONT_WALL],
      ["slope45", SLOPE45],
    ] as const) {
      const n = v(wp.normal.x, wp.normal.y, wp.normal.z).normalize();
      const origin = v(wp.origin.x, wp.origin.y, wp.origin.z);
      const egg = placeOnPlane(make("egg", "e", { eggParts: "screw", eggWidth: 36, eggHeight: 40 }), wp, 70, 0, true);
      const eggExtent = measuredShapesExtent([egg], n, n, n, origin);
      const box = placeOnPlane(make("box", "b", { width: 20, depth: 20, height: eggExtent.max.x }), wp, 0, 0, true);
      const shapes = [box, egg];
      const frame = selectionFrameForShapes(shapes, ["b", "e"], wp)!;
      const items = shapes.map(transformDragItem);

      // Drag bottom handle (hold top face at frame.height) to double height
      const fromBottom = resizeKeepingProportionsFromHeight(items, frame, frame.height * 2, true, 2000, 2000)!;
      const afterBottomEgg = builtDraft(egg, fromBottom.find((p) => p.id === "e")!.patch);
      const afterBottomTop = measuredShapesExtent([afterBottomEgg], n, n, n, origin).max.x;
      expect(afterBottomTop, `${label}: bottom handle holds top face`).toBeCloseTo(eggExtent.max.x, 2);

      // Drag top handle past the workplane (negative flip) to -frame.height * 2
      const flipped = resizeKeepingProportionsFromHeight(items, frame, -frame.height * 2, false, 2000, 2000)!;
      const afterFlipEgg = builtDraft(egg, flipped.find((p) => p.id === "e")!.patch);
      const afterFlipMax = measuredShapesExtent([afterFlipEgg], n, n, n, origin).max.x;
      expect(afterFlipMax, `${label}: negative flip holds workplane face at 0`).toBeCloseTo(0, 2);
    }
  });
});
