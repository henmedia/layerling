import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { newProfileBarFill } from "@/lib/profileBarFill";
import { PROFILE_BAR_TYPES, profileBarInsertPatch, profileBarSlottedPatch, profileBarStartFields, profileBarStartSize, type ProfileBarType } from "@/lib/profileBar";

/*
 * The profile bar (Discussion #3039) as an exact body: one outline pushed straight along its length, so every side is a
 * plane and every root a cylinder. A copy set to hole leaves the clearance all round the bar.
 */

const LENGTH = 60;

function bar(type: ProfileBarType, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const { width, height } = { ...profileBarStartSize({ profileBarType: type }), ...extra };
  return {
    id: `test-${type}`, name: type, kind: "profileBar", x: 0, z: 0, elevation: 0, size: LENGTH, width, depth: LENGTH, height,
    rotation: 0, color: "#ff8800", ...profileBarStartFields(type, width, height), ...extra,
  } as WorkplaneShape;
}

/** Each type at its start size, the larger slotted profiles, and an H beam: an I as wide as it is high with thick flanges. */
const BARS: Array<[ProfileBarType, Partial<WorkplaneShape>]> = [
  ...PROFILE_BAR_TYPES.map((type): [ProfileBarType, Partial<WorkplaneShape>] => [type, {}]),
  ["omega", { height: 15, ...profileBarStartFields("omega", 35, 15) }],
  ["c", { width: 60, height: 25, profileBarWeb: 2, profileBarFlange: 2, profileBarSlot: 8 }],
  ["slotted", { width: 30, height: 30 }],
  ["slotted", { width: 40, height: 40 }],
  ["slotted", profileBarSlottedPatch(20, true)],
  ["insert", profileBarInsertPatch(40, 0.2)],
  ["i", { width: 40, height: 40, profileBarWeb: 5, profileBarFlange: 8, profileBarRadius: 4 }],
];

describe("the profile bar as an exact body", () => {
  let cad: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    cad = await OcctKernel.init({ wasm });
  });

  function body(source: WorkplaneShape) {
    const profile = cadModifierProfileForShape(source);
    expect(profile).not.toBeNull();
    const mesh = meshForShape(source);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    const part = { ...(profile as CadModifierProfilePart), expected };
    const local = profileExtrusionSolid(cad, part);
    const transform = part.transform;
    const solid = !transform ? local : cadTransformRequiresGeneralTransform(transform) ? cad.generalTransform(local, transform) : cad.transform(local, transform);
    expect(cad.isSolid(solid)).toBe(true);
    expect(cad.isValid(solid)).toBe(true);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    return { solid, expected };
  }

  const count = (solid: ShapeHandle, kind: string) => cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === kind).length;

  // Flat faces with the two ends, and round ones: the inner roots, on the slotted one its four corners and the bore.
  const FACES: Record<ProfileBarType, [number, number]> = { i: [14, 4], t: [10, 2], u: [10, 2], c: [14, 4], z: [10, 2], l: [8, 1], omega: [14, 4], slotted: [0, 0], insert: [10, 0] };

  it("builds each section from planes and cylinders, also turned and mirrored", () => {
    for (const [type, size] of BARS) {
      for (const extra of [{}, { rotation: 35, rotationX: 20, mirrorX: true, elevation: 4 }]) {
        const { solid, expected } = body(bar(type, { ...size, ...extra }));
        const planes = count(solid, "plane");
        const cylinders = count(solid, "cylinder");
        expect(planes + cylinders, type).toBe(cad.getSubShapes(solid, "face").length);
        if (type === "slotted") expect(cylinders).toBeGreaterThanOrEqual(5);
        else expect([planes, cylinders], type).toEqual(FACES[type]);
        expect(Math.abs(cad.getVolume(solid) / expected.volume - 1), type).toBeLessThan(0.003);
      }
    }
  });

  it("draws a hole where its exact body stands: the clearance below as well as above, also mirrored and turned", () => {
    // Set down on the plate, the display mesh had no room below the bar and twice as much above it.
    for (const [type, size] of BARS) {
      for (const extra of [{}, { mirrorY: true }, { rotation: 30, elevation: 7 }, { rotationX: 90 }]) {
        const { solid, expected } = body(bar(type, { ...size, ...extra, hole: true, profileBarClearance: 0.5 }));
        const { positions } = cad.tessellate(cad.copy(solid), { linearDeflection: 0.005, angularDeflection: 0.3 });
        const low = [Infinity, Infinity, Infinity];
        const high = [-Infinity, -Infinity, -Infinity];
        positions.forEach((value, index) => {
          low[index % 3] = Math.min(low[index % 3], value);
          high[index % 3] = Math.max(high[index % 3], value);
        });
        [...low, ...high].forEach((value, index) => expect(Math.abs(value - expected.bounds[index]), `${type} ${JSON.stringify(extra)}`).toBeLessThan(1e-3));
      }
      const mesh = meshForShape(bar(type, { ...size, hole: true, profileBarClearance: 0.5 })).vertices.map((vertex) => vertex[1]);
      const { height } = bar(type, size);
      expect([Math.min(...mesh), Math.max(...mesh)].map((value) => Number(value.toFixed(4)))).toEqual([-0.5, height + 0.5]);
    }
  });

  it("leaves the clearance all round a bar that lies in the slot of its copy", () => {
    const clearance = 0.3;
    for (const [type, size] of BARS) {
      const { width, height } = bar(type, size);
      const inside = body(bar(type, { ...size, profileBarClearance: clearance })).solid;
      const hole = body(bar(type, { ...size, hole: true, profileBarClearance: clearance })).solid;
      const block = cad.translate(cad.makeBox(width + 20, height + 20, LENGTH - 10), -width / 2 - 10, -10, -LENGTH / 2 + 5);
      const cut = cad.cut(block, hole);
      expect(cad.isValid(cut), type).toBe(true);
      // Bar and block do not touch, and nowhere is there less room than the clearance.
      expect(cad.distanceBetween(cut, inside), type).toBeCloseTo(clearance, 3);
    }
  });

  it("holds the insert in every slot of the slotted profile, the clearance all round and flush outside", () => {
    for (const [size, double] of [[20, false], [30, false], [40, false], [20, true]] as const) {
      const profile = bar("slotted", profileBarSlottedPatch(size, double));
      const slotted = body(profile).solid;
      const clearance = 0.25;
      const insert = bar("insert", { ...profileBarInsertPatch(size, clearance), profileBarClearance: clearance });
      const seated = cad.translate(body(insert).solid, 0, profile.height - insert.height, 0);
      expect(cad.distanceBetween(slotted, seated), `${size} ${double}`).toBeCloseTo(clearance, 3);
      expect(Math.abs(cad.getVolume(cad.cut(slotted, seated)) - cad.getVolume(slotted))).toBeLessThan(1e-3);
      expect(cad.getBoundingBox(seated).ymax).toBeCloseTo(cad.getBoundingBox(slotted).ymax, 4);
    }
  });

  it("has a solid filler that keeps its play to the slot on every side", () => {
    for (const [size, double] of [[20, false], [30, false], [40, false], [20, true]] as const) {
      const profile = bar("slotted", profileBarSlottedPatch(size, double));
      const slotted = body(profile).solid;
      const filler = { ...newProfileBarFill(profile, 0.2, "Filler")!, x: 0, z: 0 };
      const seated = cad.translate(body(filler).solid, 0, profile.height - filler.height, 0);
      expect(cad.distanceBetween(slotted, seated), `${size} ${double}`).toBeCloseTo(0.2, 3);
      expect(cad.getBoundingBox(seated).ymax).toBeCloseTo(cad.getBoundingBox(slotted).ymax, 4);
    }
  });

  it("has a strip that sits in the slot without touching it and is held by the lips when it is lifted", () => {
    for (const [size, double] of [[20, false], [30, false], [40, false], [20, true]] as const) {
      const profile = bar("slotted", profileBarSlottedPatch(size, double));
      const slotted = body(profile).solid;
      const strip = newProfileBarFill(profile, 0.2, "Strip", [], "snap")!;
      // Turned over, its cover flush with the outside.
      const seated = body({ ...strip, x: 0, z: 0, rotationZ: 180, elevation: profile.height - strip.height }).solid;
      expect(cad.getBoundingBox(seated).ymax, `${size} ${double}`).toBeCloseTo(cad.getBoundingBox(slotted).ymax, 4);
      expect(cad.distanceBetween(slotted, seated), `${size} ${double}`).toBeGreaterThan(0.045);
      const lifted = cad.translate(seated, 0, 0.5, 0);
      expect(cad.getVolume(slotted) - cad.getVolume(cad.cut(slotted, lifted)), `${size} ${double}`).toBeGreaterThan(1);
    }
  });

  it("takes a fillet and a chamfer on the edges of both ends", () => {
    for (const [type, size] of BARS) {
      const { solid } = body(bar(type, size));
      const front = cad.getSubShapes(solid, "edge").filter((edge) => {
        const box = cad.getBoundingBox(edge);
        return box.zmin > LENGTH / 2 - 1e-3;
      });
      expect(front.length, type).toBeGreaterThan(5);
      for (const treated of [cad.fillet(solid, front, 0.3), cad.chamfer(solid, front, 0.3)]) {
        expect(cad.isValid(treated), type).toBe(true);
        expect(cad.getVolume(treated), type).toBeLessThan(cad.getVolume(solid));
      }
    }
  });
});
