import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { frameQuarterTurned, frameSizeFields } from "@/lib/frameDirections";
import { linkedFieldsForHandle, linkedFieldsForMeasure } from "@/lib/linkedInspectorFields";
import { measureRuns, orientedMeasures } from "@/lib/orientedMeasures";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/lib/workplaneShapes";

// On a turned body the handles stand along its own sides while the panel names its fields by the direction they run in,
// so a handle has to frame the field that holds the measure it changes (Discussion #3013).
const plate = horizontalPlacementWorkplane();

/** Turned by the first angle about the upright after the other two, as with the handles. */
function turned(kind: "box" | "cylinder", about: number, tipX = 0, tipZ = 0): WorkplaneShape {
  const radians = THREE.MathUtils.degToRad;
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), radians(about))
    .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(radians(tipX), 0, radians(tipZ))));
  const euler = new THREE.Euler().setFromQuaternion(turn, "XYZ");
  const size = kind === "box" ? { width: 20, depth: 6, height: 7 } : { width: 20, depth: 20, height: 33 };
  return {
    id: "body", name: "Body", kind, color: "#d11", x: 0, z: 0, elevation: 0, size: 20, ...size,
    rotationX: THREE.MathUtils.radToDeg(euler.x), rotation: THREE.MathUtils.radToDeg(euler.y), rotationZ: THREE.MathUtils.radToDeg(euler.z),
  } as WorkplaneShape;
}

/** The value in the field the panel frames for this direction, found as the panel marks its rows (data-runs). */
function framedValue(shape: WorkplaneShape, field: string) {
  const oriented = orientedMeasures(shape);
  const rows: Array<[string, number]> = shape.kind === "cylinder"
    ? [["diameter", shape.width!], ["height", shape.height!]]
    : [["length", shape.depth!], ["width", shape.width!], ["height", shape.height!]];
  return rows.filter(([id]) => (measureRuns(id, oriented) as string[]).includes(field)).map(([, value]) => value);
}

describe("a handle frames the field it changes (Discussion #3013)", () => {
  const turns = [0, 30, 90, 137, 180, 270, -90];
  const tips = [[0, 0], [90, 0], [-90, 0], [0, 90], [0, -90], [180, 0], [25, 0], [0, 40]];

  for (const kind of ["box", "cylinder"] as const) {
    it(`however a ${kind} is turned`, () => {
      for (const about of turns) for (const [tipX, tipZ] of tips) {
        const shape = turned(kind, about, tipX, tipZ);
        const frame = selectionFrameForShapes([shape], ["body"], plate)!;
        const sizes = frameSizeFields(frame);
        const where = `${kind} ${about}/${tipX}/${tipZ}`;
        for (const [key, handleKind, measure] of [["left-mid", "scale", "width"], ["near-mid", "scale", "depth"], ["top-height", "height", "height"]] as const) {
          const fields = linkedFieldsForHandle(handleKind, key, handleKind === "height" ? "height-top axis-z" : "edge dark axis-x", sizes);
          expect(fields, where).toHaveLength(1);
          const values = framedValue(shape, fields[0]);
          expect(values, `${where} ${key}`).toHaveLength(1);
          expect(values[0], `${where} ${key}`).toBeCloseTo(frame[measure], 3);
          expect(linkedFieldsForMeasure(measure, sizes), where).toEqual(fields);
        }
        expect(new Set(linkedFieldsForHandle("scale", "near-left", "corner", sizes)), where).toEqual(new Set([sizes.width, sizes.depth]));
      }
    });
  }

  it("frames Length for the 20 mm side of a box turned by 90°, as reported", () => {
    const sizes = frameSizeFields(selectionFrameForShapes([turned("box", 90)], ["body"], plate)!);
    expect(linkedFieldsForHandle("scale", "right-mid", "edge dark axis-y", sizes)).toEqual(["length"]);
    expect(linkedFieldsForHandle("scale", "far-mid", "edge dark axis-x", sizes)).toEqual(["width"]);
  });

  it("keeps the plain fields for several bodies, whose box runs along the plate", () => {
    const shapes = [turned("box", 90), { ...turned("box", 90), id: "other", x: 40 }];
    const frame = selectionFrameForShapes(shapes, ["body", "other"], plate)!;
    expect(frameSizeFields(frame)).toEqual({ width: "width", depth: "length", height: "height" });
    expect(frameQuarterTurned(frame, plate)).toBe(false);
  });

  it("swaps the colours only on a box that stands turned by 90° on the workplane", () => {
    const quarter = (shape: WorkplaneShape, workplane: PlacementWorkplane = plate) => frameQuarterTurned(selectionFrameForShapes([shape], ["body"], workplane)!, workplane);
    expect([0, 90, 180, 270, 30, 88].map((about) => quarter(turned("box", about)))).toEqual([false, true, false, true, false, false]);
    // Lying on its side it gets a box along the plate; tilted, no direction fits.
    expect(quarter(turned("box", 90, 90))).toBe(false);
    expect(quarter(turned("box", 90, 25))).toBe(false);
  });
});
