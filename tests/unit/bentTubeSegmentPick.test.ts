import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bentTubeNaturalDimensions, bentTubeSegmentAt, createBentTubeSegmentGeometry, type BentTubeShapeFields } from "@/lib/bentTubeGeometry";
import { bentTubeSegmentUnder } from "@/components/workplane/viewportShapeObjects";
import type { WorkplaneShape } from "@/types/layerling";

const PATH = [
  { length: 40, bendAngle: 90, bendRadius: 30, roll: 0 },
  { length: 30, bendAngle: -60, bendRadius: 25, roll: 0 },
  { length: 20, bendAngle: 0, bendRadius: 25, roll: 0 },
  { length: 25, bendAngle: 45, bendRadius: 30, roll: 90 },
];

/** Spots on the sleeve that lights up a segment, without those on its seams to the next ones. */
function spotsOn(shape: BentTubeShapeFields & { width: number; depth: number; height: number }, index: number) {
  const position = createBentTubeSegmentGeometry(shape, index, 0)!.getAttribute("position");
  const triangles = createBentTubeSegmentGeometry(shape, index, 0)!.getIndex()!;
  const spots: THREE.Vector3[] = [];
  for (let at = 0; at < triangles.count; at += 3) {
    const middle = new THREE.Vector3();
    for (let corner = 0; corner < 3; corner += 1) middle.add(new THREE.Vector3().fromBufferAttribute(position, triangles.getX(at + corner)));
    spots.push(middle.divideScalar(3));
  }
  return spots;
}

describe("a bent tube's segment clicked on the tube itself (Discussion #2929)", () => {
  const profiles: BentTubeShapeFields[] = [
    { bentTubeProfile: "round", bentTubeSize: 12 },
    { bentTubeProfile: "rect", bentTubeSize: 10, bentTubeProfileWidth: 24 },
    { bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5 },
  ];

  it("is the one the spot lies on, also on a stretched tube", () => {
    for (const profile of profiles) {
      const fields = { ...profile, bentTubeSegments: PATH };
      const natural = bentTubeNaturalDimensions(fields);
      for (const stretch of [1, 1.7]) {
        const shape = { ...fields, ...natural, width: natural.width * stretch };
        PATH.forEach((_segment, index) => {
          for (const spot of spotsOn(shape, index)) expect(bentTubeSegmentAt(shape, [spot.x, spot.y, spot.z])).toBe(index);
        });
      }
    }
  });

  it("is found on a tube that is turned, tilted and mirrored in the scene", () => {
    const fields = { ...profiles[2], bentTubeSegments: PATH };
    const shape = {
      ...fields, ...bentTubeNaturalDimensions(fields), id: "tube", kind: "bentTube", color: "#fff",
      x: 40, z: -25, elevation: 12, rotation: 35, rotationX: 20, rotationZ: -50, mirrorX: true, mirrorY: true,
    } as unknown as WorkplaneShape;
    const turn = new THREE.Euler(...[20, 35, -50].map(THREE.MathUtils.degToRad) as [number, number, number]);
    PATH.forEach((_segment, index) => {
      for (const spot of spotsOn(shape as never, index)) {
        const seen = new THREE.Vector3(-spot.x, -(spot.y - shape.height / 2), spot.z).applyEuler(turn).add(new THREE.Vector3(40, 12 + shape.height / 2, -25));
        expect(bentTubeSegmentUnder(shape, seen)).toBe(index);
      }
    });
  });

  it("passes over a segment without length and bend, and counts what stands out past an end to that end", () => {
    const fields = { ...profiles[0], bentTubeSegments: [{ length: 30, bendAngle: 0 }, { length: 0, bendAngle: 0 }, { length: 30, bendAngle: 0 }] } as BentTubeShapeFields;
    const shape = { ...fields, ...bentTubeNaturalDimensions(fields) };
    expect([-45, -29, -1, 1, 29, 45].map((x) => bentTubeSegmentAt(shape, [x, 6, 0]))).toEqual([0, 0, 0, 2, 2, 2]);
  });
});
