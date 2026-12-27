import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  builtDraft,
  resizeAnchorPointForFrame,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredShapesExtent } from "@/components/workplane/ViewportOverlays";
import { rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import type { PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const plane = (xAxis: THREE.Vector3, normal: THREE.Vector3): PlacementWorkplane => {
  const n = normal.clone().normalize();
  const x = xAxis.clone().sub(n.clone().multiplyScalar(xAxis.dot(n))).normalize();
  const z = x.clone().cross(n).normalize();
  return { origin: v(3, 40, -7), normal: n, xAxis: x, zAxis: z } as unknown as PlacementWorkplane;
};

const NON_LEVEL_PLANES: Record<string, PlacementWorkplane> = {
  "front wall": plane(v(1, 0, 0), v(0, 0, 1)),
  "back wall": plane(v(-1, 0, 0), v(0, 0, -1)),
  "right wall": plane(v(0, 0, -1), v(1, 0, 0)),
  "left wall": plane(v(0, 0, 1), v(-1, 0, 0)),
  "front wall turned 90": plane(v(0, 1, 0), v(0, 0, 1)),
  underside: plane(v(1, 0, 0), v(0, -1, 0)),
  slope45: plane(v(1, 0, 0), v(0, Math.SQRT1_2, Math.SQRT1_2)),
  overhang45: plane(v(0, 0, 1), v(-Math.SQRT1_2, -Math.SQRT1_2, 0)),
  "skewed tilt": plane(v(1, 0.3, -0.4), v(0.2, 0.8, 0.55)),
};

const make = (kind: WorkplaneShape["kind"], fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset(kind)!),
    id: "s",
    x: 0,
    z: 0,
    elevation: 0,
    ...fields,
  } as WorkplaneShape);

/** Stands on the plane; `own` is its turn in the plane's own axes. */
function placeOnPlane(shape: WorkplaneShape, wp: PlacementWorkplane, own = new THREE.Quaternion()): WorkplaneShape {
  const n = v(wp.normal.x, wp.normal.y, wp.normal.z).normalize();
  const x = v(wp.xAxis.x, wp.xAxis.y, wp.xAxis.z).normalize();
  const z = v(wp.zAxis.x, wp.zAxis.y, wp.zAxis.z).normalize();
  const origin = v(wp.origin.x, wp.origin.y, wp.origin.z);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, z));
  const turned = canonicalizeShape({ ...shape, ...rotationPatchFromQuaternion(q.multiply(own)) } as WorkplaneShape);
  const target = origin.clone().addScaledVector(x, 10).addScaledVector(z, -5);
  const placed = { ...turned, x: target.x, z: target.z, elevation: target.y };
  const foot = measuredShapesExtent([placed], n, n, n, origin).min.x;
  return canonicalizeShape({
    ...placed,
    x: placed.x - n.x * foot,
    z: placed.z - n.z * foot,
    elevation: placed.elevation - n.y * foot,
  } as WorkplaneShape);
}

function footOnPlane(shape: WorkplaneShape, wp: PlacementWorkplane): number {
  const n = v(wp.normal.x, wp.normal.y, wp.normal.z).normalize();
  const origin = v(wp.origin.x, wp.origin.y, wp.origin.z);
  return measuredShapesExtent([shape], n, n, n, origin).min.x;
}

describe("Audit gp38-02: single-body proportional handle resize on walls, underside, and slopes", () => {
  const SHAPES: Record<string, () => WorkplaneShape> = {
    box: () => make("box", { width: 20, depth: 14, height: 10 }),
    corrugatedSheet: () => make("corrugatedSheet", { width: 60, depth: 40, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 7.5 }),
    profileBar: () => make("profileBar", { width: 24, depth: 50, height: 20, profileBarType: "c", profileBarWeb: 3, profileBarFlange: 2.5, profileBarSlot: 6, profileBarRadius: 1.5 }),
    shapedOpen: () => make("shapedCylinder", { width: 60, depth: 60, height: 30, shapedTop: 12, shapedWall: 8 }),
  };

  it("keeps the anchor corner and workplane foot fixed for Shift+corner, Side+Keep proportions, and Shift+Alt+corner", () => {
    for (const [planeName, wp] of Object.entries(NON_LEVEL_PLANES)) {
      for (const [shapeName, mk] of Object.entries(SHAPES)) {
        const shape = placeOnPlane(mk(), wp);
        const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
        const expected = (() => {
          const r = scaleShapesByPercent([shape], 200, "each", () => 10000);
          if (!r.ok) throw new Error(r.reason);
          return canonicalizeShape({ ...shape, ...r.patches[0].patch } as WorkplaneShape);
        })();

        // Shift+corner (near-right and far-left), without and with Alt
        for (const [handleKey, alt] of [["near-right", false], ["far-left", false], ["near-right", true]] as const) {
          const signs = resizeSignsForHandle(handleKey);
          const start = v(0, 0, 0);
          const transform = {
            startShape: shape,
            selectionFrame: frame,
            handleKey,
            scaleSigns: signs,
            scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
            scaleStartPoint: start,
          } as unknown as TransformDragState;
          const mult = alt ? 0.5 : 1;
          const to = start.clone().addScaledVector(frame.xAxis, signs.x * frame.width * mult).addScaledVector(frame.zAxis, signs.z * frame.depth * mult);
          const after = builtDraft(shape, resizeShapeFromFrameHandle(transform, to, handleKey, true, alt, 0, 2000, [], false, wp));
          const afterFrame = selectionFrameForShapes([after], [after.id], wp)!;

          expect(shapeWidth(after), `${shapeName} on ${planeName} ${handleKey} alt=${alt} width`).toBeCloseTo(shapeWidth(expected), 1);
          expect(shapeDepth(after), `${shapeName} on ${planeName} ${handleKey} alt=${alt} depth`).toBeCloseTo(shapeDepth(expected), 1);
          expect(after.height, `${shapeName} on ${planeName} ${handleKey} alt=${alt} height`).toBeCloseTo(expected.height, 1);
          if (alt) {
            expect(afterFrame.center.distanceTo(frame.center), `${shapeName} on ${planeName} alt center`).toBeLessThan(0.02);
          } else {
            expect(footOnPlane(after, wp), `${shapeName} on ${planeName} ${handleKey} foot`).toBeCloseTo(0, 2);
            expect(resizeAnchorPointForFrame(afterFrame, signs).distanceTo(resizeAnchorPointForFrame(frame, signs)), `${shapeName} on ${planeName} ${handleKey} anchor`).toBeLessThan(0.02);
          }
        }

        // Side handle + Keep proportions
        {
          const signs = resizeSignsForHandle("right");
          const start = v(0, 0, 0);
          const transform = {
            startShape: shape,
            selectionFrame: frame,
            handleKey: "right",
            scaleSigns: signs,
            scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
            scaleStartPoint: start,
          } as unknown as TransformDragState;
          const to = start.clone().addScaledVector(frame.xAxis, frame.width);
          const after = builtDraft(shape, resizeShapeFromFrameHandle(transform, to, "right", false, false, 0, 2000, [], true, wp));
          const afterFrame = selectionFrameForShapes([after], [after.id], wp)!;

          expect(footOnPlane(after, wp), `${shapeName} on ${planeName} sideKeep foot`).toBeCloseTo(0, 2);
          expect(resizeAnchorPointForFrame(afterFrame, signs).distanceTo(resizeAnchorPointForFrame(frame, signs)), `${shapeName} on ${planeName} sideKeep anchor`).toBeLessThan(0.02);
        }
      }
    }
  });

  it("keeps a body standing upside down on its workplane where it stands, on the plate as on walls and slopes", () => {
    const turns = {
      "about X": new THREE.Quaternion().setFromAxisAngle(v(1, 0, 0), Math.PI),
      "about Z": new THREE.Quaternion().setFromAxisAngle(v(0, 0, 1), Math.PI),
    };
    const planes = { plate: plane(v(1, 0, 0), v(0, 1, 0)), ...NON_LEVEL_PLANES };
    for (const [planeName, wp] of Object.entries(planes)) {
      for (const [turnName, own] of Object.entries(turns)) {
        for (const shapeName of ["box", "corrugatedSheet"]) {
          const shape = placeOnPlane(SHAPES[shapeName](), wp, own);
          const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
          for (const [handleKey, keep] of [["near-right", false], ["far-left", false], ["right", true]] as const) {
            const signs = resizeSignsForHandle(handleKey);
            const start = v(0, 0, 0);
            const transform = {
              startShape: shape,
              selectionFrame: frame,
              handleKey,
              scaleSigns: signs,
              scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
              scaleStartPoint: start,
            } as unknown as TransformDragState;
            const to = start.clone().addScaledVector(frame.xAxis, signs.x * frame.width).addScaledVector(frame.zAxis, signs.z * frame.depth);
            const after = builtDraft(shape, resizeShapeFromFrameHandle(transform, to, handleKey, !keep, false, 0, 2000, [], keep, wp));
            const label = `${shapeName} turned ${turnName} on ${planeName}, ${handleKey}`;
            expect(after.height, `${label}: height`).toBeCloseTo(shape.height * 2, 2);
            expect(footOnPlane(after, wp), `${label}: foot`).toBeCloseTo(0, 2);
          }
        }
      }
    }
  });

  it("grows an unturned body on the underside of a part away from it", () => {
    const wp = NON_LEVEL_PLANES.underside;
    const shape = canonicalizeShape({ ...SHAPES.box(), x: 3, z: -7, elevation: 30 } as WorkplaneShape);
    expect(footOnPlane(shape, wp)).toBeCloseTo(0, 6);
    const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
    const signs = resizeSignsForHandle("near-right");
    const start = v(0, 0, 0);
    const transform = {
      startShape: shape,
      selectionFrame: frame,
      handleKey: "near-right",
      scaleSigns: signs,
      scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      scaleStartPoint: start,
    } as unknown as TransformDragState;
    const to = start.clone().addScaledVector(frame.xAxis, frame.width).addScaledVector(frame.zAxis, frame.depth);
    const after = builtDraft(shape, resizeShapeFromFrameHandle(transform, to, "near-right", true, false, 0, 2000, [], false, wp));
    expect(after.height).toBeCloseTo(20, 3);
    expect(footOnPlane(after, wp)).toBeCloseTo(0, 3);
  });

  it("control: upright body on the flat plate keeps its bottom and Alt center unchanged", () => {
    const plate = plane(v(1, 0, 0), v(0, 1, 0));
    const shape = placeOnPlane(make("corrugatedSheet", { width: 60, depth: 40, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 7.5 }), plate);
    const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
    const signs = resizeSignsForHandle("near-right");
    const start = v(0, 0, 0);
    const transform = {
      startShape: shape,
      selectionFrame: frame,
      handleKey: "near-right",
      scaleSigns: signs,
      scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      scaleStartPoint: start,
    } as unknown as TransformDragState;
    const plain = builtDraft(shape, resizeShapeFromFrameHandle(transform, start.clone().addScaledVector(frame.xAxis, frame.width).addScaledVector(frame.zAxis, frame.depth), "near-right", true, false, 0, 2000));
    expect(footOnPlane(plain, plate)).toBeCloseTo(0, 3);
    expect(plain.corrugatedPitch).toBeCloseTo(15, 3);
    const centred = builtDraft(shape, resizeShapeFromFrameHandle(transform, start.clone().addScaledVector(frame.xAxis, frame.width * 0.5).addScaledVector(frame.zAxis, frame.depth * 0.5), "near-right", true, true, 0, 2000));
    const centredFrame = selectionFrameForShapes([centred], [centred.id], plate)!;
    expect(centredFrame.center.distanceTo(frame.center)).toBeLessThan(0.01);
  });
});
