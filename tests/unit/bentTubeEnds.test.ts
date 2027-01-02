import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { bentTubeEndPatch, bentTubeEnds, type BentTubeEndKey } from "@/lib/bentTubeEnds";
import { bentTubeNaturalDimensions, type BentTubeShapeFields } from "@/lib/bentTubeGeometry";
import type { WorkplaneShape } from "@/types/layerling";

const CORNER = [{ length: 25, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 25, bendAngle: 0, bendRadius: 15, roll: 0 }];

function tube(fields: BentTubeShapeFields, placed: Partial<WorkplaneShape> = {}, stretch = [1, 1, 1]) {
  const natural = bentTubeNaturalDimensions(fields);
  return {
    ...fields, id: "tube", kind: "bentTube", color: "#fff", x: 12, z: -7, elevation: 3, rotation: 0,
    width: natural.width * stretch[0], height: natural.height * stretch[1], depth: natural.depth * stretch[2], ...placed,
  } as unknown as WorkplaneShape;
}
const at = (shape: WorkplaneShape, key: BentTubeEndKey) => bentTubeEnds(shape).find((end) => end.key === key)!;
const pulled = (shape: WorkplaneShape, key: BentTubeEndKey, length: number) => ({ ...shape, ...bentTubeEndPatch(shape, key, length)!.patch }) as WorkplaneShape;
const near = (a: THREE.Vector3, b: THREE.Vector3) => expect(a.distanceTo(b)).toBeLessThan(1e-6);

const PLACES: Array<[string, Partial<WorkplaneShape>, number[]]> = [
  ["flat", {}, [1, 1, 1]],
  ["turned", { rotation: 130 }, [1, 1, 1]],
  ["tilted", { rotation: 40, rotationX: 25, rotationZ: -70, elevation: 60 }, [1, 1, 1]],
  ["mirrored", { mirrorX: true, mirrorZ: true, mirrorY: true, rotation: 20, rotationX: 90 }, [1, 1, 1]],
  ["stretched", { rotation: 65, rotationZ: 30 }, [1.4, 0.8, 2]],
];

describe("a bent tube's open ends pulled on the workplane (Discussion #2929)", () => {
  const fields: BentTubeShapeFields = { bentTubeProfile: "uChannel", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: CORNER };

  it.each(PLACES)("moves one end along the tube and leaves the rest where it stands: %s", (_name, placed, stretch) => {
    const shape = tube(fields, placed, stretch);
    for (const [key, other] of [["tube-start", "tube-end"], ["tube-end", "tube-start"]] as const) {
      for (const length of [60, 12.5, 0]) {
        const next = pulled(shape, key, length);
        const end = at(shape, key);
        near(at(next, other).point, at(shape, other).point);
        near(at(next, key).point, end.point.clone().addScaledVector(end.way, (length - 25) * end.factor));
        // The bend and the other leg keep their settings.
        expect(next.bentTubeSegments!.map(({ bendAngle, bendRadius }) => [bendAngle, bendRadius])).toEqual([[90, 15], [0, 15]]);
        expect(next.bentTubeSegments!.map((segment) => segment.length)).toEqual(key === "tube-start" ? [length, 25] : [25, length]);
      }
    }
  });

  it("gives an end right after a bend a straight piece of its own", () => {
    const shape = tube({ ...fields, bentTubeSegments: [CORNER[0]] });
    expect(at(shape, "tube-end")).toMatchObject({ length: 0, segment: 1 });
    expect(pulled(shape, "tube-end", 30).bentTubeSegments).toMatchObject([CORNER[0], { length: 30, bendAngle: 0 }]);
    // Pushed inwards nothing is added.
    expect(pulled(shape, "tube-end", -5).bentTubeSegments).toHaveLength(1);
    const full = tube({ ...fields, bentTubeProfile: "round", bentTubeSegments: Array.from({ length: 12 }, () => ({ length: 5, bendAngle: 10, bendRadius: 40, roll: 0 })) });
    expect(bentTubeEnds(full).map((end) => end.key)).toEqual(["tube-start"]);
  });

  it("keeps the straight run a dovetail end needs, and some length of a tube that is one straight piece", () => {
    const joined = tube({ ...fields, channelDovetail: "both" });
    const start = at(joined, "tube-start");
    expect(start.min).toBeGreaterThan(15);
    expect(bentTubeEndPatch(joined, "tube-start", 0)!.length).toBe(start.min);
    expect(pulled(joined, "tube-start", 0).channelDovetail).toBe("both");
    const straight = tube({ ...fields, bentTubeSegments: [{ length: 40, bendAngle: 0, bendRadius: 15, roll: 0 }] });
    expect(bentTubeEndPatch(straight, "tube-end", -10)!.length).toBe(1);
  });

  it("pulls the side branch of a T piece too", () => {
    for (const [, placed, stretch] of PLACES) {
      const shape = tube({ ...fields, bentTubeSegments: [{ length: 60, bendAngle: 0, bendRadius: 15, roll: 0 }], channelBranch: "tail", channelBranchLength: 30 }, placed, stretch);
      const branch = at(shape, "tube-branch");
      const next = pulled(shape, "tube-branch", 48);
      expect(next.channelBranchLength).toBe(48);
      near(at(next, "tube-branch").point, branch.point.clone().addScaledVector(branch.way, 18 * branch.factor));
      near(at(next, "tube-start").point, at(shape, "tube-start").point);
      near(at(next, "tube-end").point, at(shape, "tube-end").point);
      expect(bentTubeEndPatch(shape, "tube-branch", 1)!.length).toBe(20);
      expect(bentTubeEndPatch(shape, "tube-end", 1)!.length).toBe(40);
    }
  });

  it("is not there on a lid that follows its channel, nor on another body", () => {
    expect(bentTubeEnds({ ...tube(fields), bentTubeLid: { of: "channel", play: 0.2 } } as WorkplaneShape)).toEqual([]);
    expect(bentTubeEnds({ ...tube(fields), bentTubeLid: { play: 0.2 } } as WorkplaneShape)).toHaveLength(2);
    expect(bentTubeEnds({ ...tube(fields), kind: "box" } as WorkplaneShape)).toEqual([]);
  });
});
