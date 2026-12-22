import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { WorkplaneShape } from "@/types/layerling";
import type { CadModifierProfilePart } from "@/lib/cadModifierTypes";
import { asDesignedRound, cadModifierProfileForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch, profileExtrusionSolid } from "@/lib/cadProfileSolid";
import { cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { meshForShape } from "@/lib/editorMeshCore";
import { offsetSolid, shellSolid } from "@/lib/cadShell";
import { headSection } from "@/lib/headShape";

/*
 * The blank head (Discussion #2744) as an exact body: the turned Bezier section against its display mesh, round and
 * oval, from an egg over a bell to a straight helmet, and what Hollow and the edge tool do to it.
 */

function head(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: "test-head", name: "Head", kind: "head", x: 0, z: 0, elevation: 0, size: 150, width: 150, depth: 190, height: 230, rotation: 0, color: "#d9a066", headCrown: 0.45, headJaw: 0.72, headNeck: 0.62, headTop: 0, ...extra } as WorkplaneShape;
}

/** The volume of the turned section, pi times the integral of r^2 dy along its curves, by Simpson's rule, stretched to the depth. */
function sectionVolume(source: WorkplaneShape) {
  const width = source.width ?? 150;
  const section = headSection(width, source.height, source.headCrown, source.headJaw, source.headNeck, source.headTop, source.headNeckStraight);
  let volume = 0;
  for (const { from, control, to } of section.curves) {
    const at = (s: number) => {
      const r = (1 - s) ** 2 * from.x + 2 * (1 - s) * s * control.x + s * s * to.x;
      const dy = 2 * (1 - s) * (control.z - from.z) + 2 * s * (to.z - control.z);
      return r * r * dy;
    };
    const steps = 2000;
    let sum = at(0) + at(1);
    for (let index = 1; index < steps; index += 1) sum += at(index / steps) * (index % 2 ? 4 : 2);
    volume += (Math.PI * sum) / (3 * steps);
  }
  // The neck's disc closes the bottom and carries no volume; a flat top closes the crown the same way.
  return volume * ((source.depth ?? width) / width);
}

describe("the blank head as an exact body", () => {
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
    return { solid, expected };
  }

  const styles: Array<[string, Partial<WorkplaneShape>]> = [
    ["egg", {}],
    ["bell", { headJaw: 1, headNeck: 1 }],
    ["straight helmet", { headJaw: 0.9, headNeck: 0.85, headTop: 0.7, headCrown: 0.3 }],
    ["narrow neck", { headJaw: 0.4, headNeck: 0.25, headCrown: 0.6 }],
    ["straight neck", { headNeckStraight: true }],
    ["straight neck as wide as the jaw", { headNeck: 0.72, headNeckStraight: true }],
    ["straight neck wider than the jaw", { headNeck: 0.9, headNeckStraight: true }],
    ["straight tube", { headJaw: 1, headNeck: 1, headNeckStraight: true }],
  ];

  it.each(styles)("has the volume of its turned section and matches its display mesh, round and oval (%s)", (label, extra) => {
    const source = head(extra);
    const { solid, expected } = body(source);
    expect(cad.getVolume(solid) / sectionVolume(source), label).toBeCloseTo(1, 3);
    expect(cadProfileSolidMismatch(cad, solid, expected), label).toBeNull();
    const round = head({ ...extra, depth: 150 });
    const roundBody = body(round);
    expect(cadProfileSolidMismatch(cad, roundBody.solid, roundBody.expected), `round ${label}`).toBeNull();
  });

  it("stands from the bottom to its height and is as wide and long as asked", () => {
    const { solid } = body(head());
    const box = cad.getBoundingBox(solid);
    // The kernel's box of a loft through ellipses is a few hundredths of a millimetre loose.
    expect(box.ymin).toBeCloseTo(0, 1);
    expect(box.ymax).toBeCloseTo(230, 1);
    expect(box.xmax - box.xmin).toBeCloseTo(150, 1);
    expect(box.zmax - box.zmin).toBeCloseTo(190, 1);
  });

  it.each(styles)("can be hollowed out, open at the neck (%s)", (label, extra) => {
    const { solid } = body(head(extra));
    let shelled: ShapeHandle | null = null;
    try { shelled = shellSolid(cad, solid, 3, "bottom"); } catch (error) { throw new Error(`${label}: ${(error as Error).message}`); }
    expect(shelled, label).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle), label).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.5);
  });

  it("also hollows as an oval, which is a loft through ellipses", () => {
    const { solid } = body(head());
    const shelled = shellSolid(cad, solid, 3, "bottom");
    expect(shelled).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle)).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.2);
  });

  it("also offsets as an oval, which is a loft through ellipses", () => {
    const { solid } = body(head());
    const inner = offsetSolid(cad, solid, 3, true);
    expect(cad.isValid(inner)).toBe(true);
    expect(cad.getVolume(inner)).toBeLessThan(cad.getVolume(solid));
  });

  it("hollows as a round head too, which is turned", () => {
    const { solid } = body(head({ depth: 150 }));
    const shelled = shellSolid(cad, solid, 3, "bottom");
    expect(shelled).not.toBeNull();
    expect(cad.isValid(shelled as ShapeHandle)).toBe(true);
    expect(cad.getVolume(shelled as ShapeHandle)).toBeLessThan(cad.getVolume(solid) * 0.2);
  });

  it("offsets as a round head too, which is turned", () => {
    const { solid } = body(head({ depth: 150 }));
    const inner = offsetSolid(cad, solid, 3, true);
    expect(cad.isValid(inner)).toBe(true);
    expect(cad.getVolume(inner)).toBeLessThan(cad.getVolume(solid));
  });

  it("is a body for STEP too when drawn with few sides, as a designed round one", () => {
    for (const depth of [150, 190]) {
      const profile = cadModifierProfileForShape(asDesignedRound(head({ depth, sides: 12 })), { designedRound: true });
      expect(profile, `depth ${depth}`).not.toBeNull();
    }
  });
});
