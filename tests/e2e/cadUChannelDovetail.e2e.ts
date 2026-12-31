import * as THREE from "three";
import { beforeAll, describe, expect, it } from "vitest";
import { OcctKernel } from "occt-wasm";
import { bentTubeNaturalDimensions, createBentTubeGeometry, normalizedBentTubeFields, type BentTubeShapeFields } from "@/lib/bentTubeGeometry";
import { cadModifierProfileForShape } from "@/lib/cadProfileExtrusion";
import { profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import type { WorkplaneShape } from "@/types/layerling";

const BENT_TUBE_ASSET = toolbarShapeAssets.find((asset) => asset.kind === "bentTube")!;

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init();
}, 120_000);

function meshVolume(geometry: THREE.BufferGeometry): number {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let sum = 0;
  for (let at = 0; at < (index?.count ?? position.count); at += 3) {
    corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(at + k) : at + k));
    sum += corners[0].dot(corners[1].clone().cross(corners[2]));
  }
  return sum / 6;
}

function channel(fields: BentTubeShapeFields): WorkplaneShape {
  const own = normalizedBentTubeFields({ bentTubeProfile: "uChannel", ...fields });
  return { ...makeShapeFromAsset(BENT_TUBE_ASSET), ...own, ...bentTubeNaturalDimensions(own), x: 0, z: 0, elevation: 0 } as WorkplaneShape;
}

const straight = (length: number) => [{ length, bendAngle: 0, bendRadius: 15, roll: 0 }];

describe("the U channel's dovetail ends as an exact CAD body (Discussion #3236)", () => {
  it("is one valid solid with flat faces, as large as the display draws it, for every end, wall and bend", () => {
    const cases: Array<[string, BentTubeShapeFields]> = [
      ["socket", { bentTubeSegments: straight(50), channelDovetail: "start" }],
      ["tail", { bentTubeSegments: straight(50), channelDovetail: "end" }],
      ["both", { bentTubeSegments: straight(50), channelDovetail: "both" }],
      ["both with nothing between them", { bentTubeSegments: straight(27.5), channelDovetail: "both" }],
      ["a tail end that is the whole channel", { bentTubeSegments: straight(9), channelDovetail: "end" }],
      ["a socket end that is the whole channel", { bentTubeSegments: straight(20), channelDovetail: "start" }],
      ["both round a bend", { channelDovetail: "both" }],
      ["a bend out of the plane and a closed gap", { channelDovetail: "both", channelDovetailGap: 0, bentTubeSegments: [{ length: 30, bendAngle: 45, bendRadius: 20, roll: 90 }, { length: 20, bendAngle: -30, bendRadius: 20, roll: 30 }, { length: 25, bendAngle: 0, bendRadius: 20, roll: 0 }] }],
      ["a straight run of two pieces", { channelDovetail: "start", bentTubeSegments: [{ length: 12, bendAngle: 0, bendRadius: 15, roll: 40 }, { length: 12, bendAngle: 90, bendRadius: 15, roll: 0 }] }],
      ["a floor as thick as the joint", { channelDovetail: "both", bentTubeWall: 3, bentTubeSize: 12, bentTubeProfileWidth: 30, bentTubeSegments: straight(40) }],
      ["a thicker one, the widest gap", { channelDovetail: "both", channelDovetailGap: 0.3, bentTubeWall: 4, bentTubeSize: 30, bentTubeProfileWidth: 60, bentTubeSegments: straight(40) }],
      ["the narrowest and lowest", { channelDovetail: "both", bentTubeSize: 4, bentTubeProfileWidth: 14.4, bentTubeSegments: straight(40) }],
    ];
    for (const [label, fields] of cases) {
      const shape = channel(fields);
      const part = cadModifierProfileForShape(shape);
      expect(part, label).not.toBeNull();
      const solid = profileExtrusionSolid(cad, part!);
      expect(cad.isValid(solid), label).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length, label).toBe(1);
      const drawn = meshVolume(createBentTubeGeometry({ ...shape, width: shape.width, depth: shape.depth, height: shape.height }));
      const bends = (fields.bentTubeSegments ?? [{ bendAngle: 90 }]).some((segment) => segment.bendAngle);
      const exact = cad.getVolume(solid);
      // A bend is drawn in steps and exact in the body; without one the two are the same body.
      expect(Math.abs(exact / drawn - 1), `${label}: ${exact} against ${drawn}`).toBeLessThan(bends ? 5e-3 : 1e-6);
      if (!bends) expect(cad.getSubShapes(solid, "face").every((face) => cad.surfaceType(face) === "plane"), label).toBe(true);
      const box = cad.getBoundingBox(solid);
      const sizes = [box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin].sort((a, b) => a - b);
      const wanted = [shape.width, shape.depth, shape.height].sort((a, b) => a - b);
      sizes.forEach((size, axis) => expect(size, label).toBeCloseTo(wanted[axis], bends ? 0 : 3));
    }
  }, 120_000);

  it("clicks together: a tail and a socket of the same size take no room from each other, and comes back from a STEP file whole", () => {
    // Both along x, their channel ends meeting at x = 0: the tail's channel ends there, the socket's starts there.
    const place = (fields: BentTubeShapeFields, toEnd: boolean) => {
      const shape = channel({ bentTubeSegments: straight(50), ...fields });
      const solid = profileExtrusionSolid(cad, cadModifierProfileForShape(shape)!);
      const box = cad.getBoundingBox(solid);
      return cad.translate(solid, (toEnd ? 10 - box.xmax : -box.xmin), 0, 0);
    };
    const tail = place({ channelDovetail: "end" }, true);
    for (const channelDovetailGap of [0, 0.12, 0.3]) {
      const socket = place({ channelDovetail: "start", channelDovetailGap }, false);
      const shared = cad.intersect(tail, socket);
      expect(Math.abs(cad.getVolume(shared)), `gap ${channelDovetailGap}`).toBeLessThan(1e-3);
      // Pulled along by half a millimetre the tail holds, and pushed through from above it lands on the stop.
      for (const [x, y] of [[-0.8, 0], [0, -0.5], [0, 0.6]]) {
        const moved = cad.intersect(cad.translate(tail, x, y, 0), socket);
        expect(cad.getVolume(moved), `gap ${channelDovetailGap}, moved ${x}, ${y}`).toBeGreaterThan(0.05);
      }
    }
    const back = cad.importStep(cad.exportStep(tail));
    expect(cad.isValid(back)).toBe(true);
    expect(cad.getVolume(back)).toBeCloseTo(cad.getVolume(tail), 3);
  }, 120_000);
});

describe("a U channel with a side branch, a T piece, as an exact CAD body", () => {
  const solidOf = (fields: BentTubeShapeFields) => {
    const shape = channel({ bentTubeSegments: straight(60), bentTubeQuality: 96, ...fields });
    const part = cadModifierProfileForShape(shape);
    expect(part).not.toBeNull();
    return { shape, solid: profileExtrusionSolid(cad, part!) };
  };

  it("is one valid solid with true round corners, as large as the display draws it, for every opening and as a lid", () => {
    const cases: Array<[string, BentTubeShapeFields]> = [
      ["plain", { channelBranch: "plain" }],
      ["a tail on the branch, both ends joined", { channelBranch: "tail", channelDovetail: "both" }],
      ["a socket on the branch alone", { channelBranch: "socket", channelDovetailGap: 0.3 }],
      ["the least length", { channelBranch: "tail", channelDovetail: "both", channelBranchLength: 0, bentTubeSegments: straight(40) }],
      ["long arms in two pieces", { channelBranch: "socket", channelDovetail: "end", channelBranchLength: 120, bentTubeSegments: [...straight(80), ...straight(70)] }],
      ["the narrowest and lowest", { channelBranch: "tail", channelDovetail: "both", bentTubeSize: 4, bentTubeProfileWidth: 14.4 }],
      ["a thick one", { channelBranch: "socket", channelDovetail: "both", bentTubeWall: 6, bentTubeSize: 30, bentTubeProfileWidth: 60, bentTubeSegments: straight(120), channelBranchLength: 70 }],
      ["its lid", { channelBranch: "plain", bentTubeLid: { of: "channel", play: 0.2 } }],
      ["the lid of a thick one", { channelBranch: "plain", bentTubeWall: 6, bentTubeSize: 30, bentTubeProfileWidth: 60, bentTubeSegments: straight(120), channelBranchLength: 70, bentTubeLid: { of: "channel", play: 0.5 } }],
    ];
    for (const [label, fields] of cases) {
      const lid = fields.bentTubeLid;
      const own = { ...normalizedBentTubeFields({ bentTubeProfile: "uChannel", bentTubeSegments: straight(60), bentTubeQuality: 96, ...fields }), ...(lid ? { bentTubeLid: lid } : {}) };
      const shape = { ...makeShapeFromAsset(BENT_TUBE_ASSET), ...own, ...bentTubeNaturalDimensions(own), x: 0, z: 0, elevation: 0 } as WorkplaneShape;
      const solid = profileExtrusionSolid(cad, cadModifierProfileForShape(shape)!);
      expect(cad.isValid(solid), label).toBe(true);
      expect(cad.getSubShapes(solid, "solid").length, label).toBe(1);
      const drawn = meshVolume(createBentTubeGeometry(shape));
      const exact = cad.getVolume(solid);
      expect(Math.abs(exact / drawn - 1), `${label}: ${exact} against ${drawn}`).toBeLessThan(5e-4);
      const kinds = new Set(cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face)));
      expect([...kinds].sort(), label).toEqual(["cone", "cylinder", "plane"]);
      const box = cad.getBoundingBox(solid);
      const sizes = [box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin].sort((a, b) => a - b);
      [shape.width, shape.depth, shape.height].sort((a, b) => a - b).forEach((size, axis) => expect(sizes[axis], label).toBeCloseTo(size, 2));
      const back = cad.importStep(cad.exportStep(solid));
      expect(cad.isValid(back), label).toBe(true);
      expect(cad.getVolume(back), label).toBeCloseTo(exact, 2);
    }
  }, 240_000);

  it("clicks onto a straight channel at both ends", () => {
    const tee = solidOf({ channelBranch: "tail", channelDovetail: "both" }).solid;
    const at = cad.getBoundingBox(tee);
    for (const [channelDovetail, end] of [["end", "start"], ["start", "end"]] as const) {
      const piece = solidOf({ channelDovetail }).solid;
      const box = cad.getBoundingBox(piece);
      const x = end === "start" ? at.xmin + 10 - box.xmax : at.xmax - 10 - box.xmin;
      // The closed side of the T, the one away from the branch, runs on from the channel's: one of the two sides lines up.
      const options = [at.zmax - box.zmax, at.zmin - box.zmin].map((z) => cad.translate(piece, x, 0, z));
      const shared = options.map((moved) => cad.getVolume(cad.intersect(tee, moved)));
      const fitting = shared.findIndex((volume) => Math.abs(volume) < 1e-3);
      expect(fitting, `${end}: ${shared}`).toBeGreaterThanOrEqual(0);
      const pulled = cad.translate(options[fitting], end === "start" ? -0.8 : 0.8, 0, 0);
      expect(cad.getVolume(cad.intersect(tee, pulled)), end).toBeGreaterThan(0.05);
    }
  }, 120_000);
});
