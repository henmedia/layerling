import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierThreadForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { threadSettings } from "@/lib/threadGeometry";
import { cad, thread, displayMesh, body, triangles, inside } from "./helpers/threadHarness";
import type { Vec3 } from "./helpers/threadHarness";

describe("the thread's exact body (outline heads, collars, wings and knobs)", () => {
  const cases: Array<[string, Partial<WorkplaneShape>]> = [
    // Nut shapes and heads from outlines (#1131).
    ["a square nut", { threadRole: "nut", threadHead: "square" }],
    ["a flange nut", { threadRole: "nut", threadHead: "flange" }],
    ["a wing nut", { threadRole: "nut", threadHead: "wing" }],
    ["a star knob nut, left hand", { threadRole: "nut", threadHead: "knob", threadHand: "left" }],
    ["a screw with a square head", { threadRole: "screw", threadHead: "square" }],
    ["a screw with a flange head", { threadRole: "screw", threadHead: "flange" }],
    ["a screw with a wing head", { threadRole: "screw", threadHead: "wing" }],
    ["a screw with a hammer head", { threadRole: "screw", threadHead: "hammer" }],
    ["a hammer head with a collar", { threadRole: "screw", threadHead: "hammer", threadCollarHeight: 2, height: 26 }],
    ["a screw with a star knob", { threadRole: "screw", threadHead: "knob" }],
    ["a star knob with a hex socket", { threadRole: "screw", threadHead: "knob", threadDrive: "hex" }],
    // A collar between head and thread (#1152): a cylinder on the head, or a round tier on an outline head.
    ["a star knob with a collar, height 30", { threadRole: "screw", threadHead: "knob", threadCollarHeight: 4, threadCollarDiameter: 14, height: 30 }],
    ["a star knob with the widest collar and a hex socket", { threadRole: "screw", threadHead: "knob", threadDrive: "hex", threadCollarHeight: 3, threadCollarDiameter: 40, height: 30 }],
    ["a cylinder head with a collar and a Torx drive", { threadRole: "screw", threadDrive: "torx", threadCollarHeight: 2, height: 26 }],
    ["a hex head with both rims chamfered and a collar", { threadRole: "screw", threadHead: "hex", threadHeadChamfer: 0.4, threadCollarHeight: 1.5, threadCollarDiameter: 8, height: 26 }],
    ["a wing head with a collar", { threadRole: "screw", threadHead: "wing", threadCollarHeight: 2.5, height: 28 }],
    ["a flange head with a collar", { threadRole: "screw", threadHead: "flange", threadCollarHeight: 2, threadCollarDiameter: 11, height: 26 }],
    // A collar on a nut's top face (#1175): a cylinder fused on the body, the thread cut through both.
    ["a hex nut with a collar", { threadRole: "nut", threadCollarHeight: 3, height: 10 }],
    ["a hex nut with both rims chamfered and a collar", { threadRole: "nut", threadHeadChamfer: 0.4, threadCollarHeight: 2, threadCollarDiameter: 11, height: 9 }],
    ["a square nut with a collar", { threadRole: "nut", threadHead: "square", threadCollarHeight: 3, height: 10 }],
    ["a flange nut with a collar", { threadRole: "nut", threadHead: "flange", threadCollarHeight: 3, height: 10 }],
    ["a wing nut with a collar", { threadRole: "nut", threadHead: "wing", threadCollarHeight: 3, height: 10 }],
    ["a star knob nut with a collar, left hand", { threadRole: "nut", threadHead: "knob", threadHand: "left", threadCollarHeight: 4, threadCollarDiameter: 16, height: 11 }],
    // Wings and star knob with measures of their own (Discussion #2498), at the ends of their ranges.
    ["a small wing nut with narrow wings", { threadRole: "nut", threadHead: "wing", threadNutSize: 12.5, threadWingWidth: 2.4 }],
    ["a wing nut with wings as wide as its hub", { threadRole: "nut", threadHead: "wing", threadWingWidth: 10 }],
    ["a wide wing nut with a collar", { threadRole: "nut", threadHead: "wing", threadNutSize: 48, threadWingWidth: 18, threadCollarHeight: 3, height: 10 }],
    ["a small three-point knob nut", { threadRole: "nut", threadHead: "knob", threadNutSize: 12, threadKnobLobes: 3 }],
    ["a twelve-point knob nut with the largest notches", { threadRole: "nut", threadHead: "knob", threadKnobLobes: 12, threadKnobNotch: 100 }],
    ["a five-point knob nut with the smallest notches and a collar", { threadRole: "nut", threadHead: "knob", threadKnobLobes: 5, threadKnobNotch: 0.1, threadCollarHeight: 3, height: 10 }],
    ["a wing head of twice and a bit the thread, wings as wide as its hub", { threadRole: "screw", threadHead: "wing", threadHeadDiameter: 15, threadWingWidth: 12 }],
    ["a small star knob head with a hex socket", { threadRole: "screw", threadHead: "knob", threadHeadDiameter: 12, threadDrive: "hex" }],
    ["an eight-point knob head with a Torx drive and a collar", { threadRole: "screw", threadHead: "knob", threadKnobLobes: 8, threadKnobNotch: 100, threadDrive: "torx", threadCollarHeight: 3, height: 30 }],
    ["a knob nut with the largest notches and a wide chamfer at the bottom only", { threadRole: "nut", threadHead: "knob", threadNutSize: 0.1, threadKnobNotch: 100, threadChamfer: 0, threadChamferBottom: 1.5 }],
    ["a tiny knob screw with deep notches and a collar", { threadRole: "screw", threadHead: "knob", threadDiameter: 1.4, threadPitch: 0.3, threadHeadDiameter: 0.1, threadKnobLobes: 3, threadKnobNotch: 100, threadCollarHeight: 2, height: 12 }],
  ];

  it.each(cases)("matches the drawn %s", (_name, extra) => {
    const shape = thread(extra);
    const solid = body(shape);
    expect(cad.isValid(solid)).toBe(true);
    const mesh = displayMesh(shape);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.01);
    const part = cadModifierThreadForShape(shape)!;
    const settings = threadSettings(shape);
    const depth = settings.pitch * 0.06;
    const tris = triangles(solid, depth * 0.1);
    const onFlank = mesh.local.map((v, i) => i).filter((i) => {
      const [x, y, z] = mesh.local[i];
      const radius = Math.hypot(x, z);
      return radius > part.minor - 1e-6 && radius < part.major + 1e-6 && y > part.shaftBottom + 2 * settings.pitch && y < part.height - 2 * settings.pitch;
    });
    const picks = onFlank.filter((_, k) => k % Math.max(1, Math.floor(onFlank.length / 24)) === 0).slice(0, 24);
    let tested = 0;
    for (const i of picks) {
      const v = mesh.vertices[i];
      const n = mesh.normals[i];
      if (!n.every(Number.isFinite)) continue;
      const inPoint: Vec3 = [v[0] - n[0] * depth, v[1] - n[1] * depth, v[2] - n[2] * depth];
      const outPoint: Vec3 = [v[0] + n[0] * depth, v[1] + n[1] * depth, v[2] + n[2] * depth];
      expect(inside(tris, inPoint)).toBe(true);
      expect(inside(tris, outPoint)).toBe(false);
      tested += 1;
    }
    expect(tested).toBeGreaterThan(8);
  });
});
