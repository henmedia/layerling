import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { cadModifierThreadForShape, cadProfileExpectation } from "@/lib/cadProfileExtrusion";
import { cadProfileSolidMismatch } from "@/lib/cadProfileSolid";
import { threadSettings } from "@/lib/threadGeometry";
import { cad, thread, displayMesh, body, triangles, inside } from "./helpers/threadHarness";
import type { Vec3 } from "./helpers/threadHarness";
import { checkThreadMatch, THREAD_MATCH_TITLE, type ThreadMatchCase } from "./helpers/threadMatchCases";

describe("threadStartAngle exact CAD body vs display mesh", () => {
  const cases: Array<[string, Partial<WorkplaneShape>]> = [
    ["rod at 45 deg", { threadRole: "rod", threadDiameter: 12, threadPitch: 2, height: 14, threadStartAngle: 45 }],
    ["rod at 137.5 deg", { threadRole: "rod", threadDiameter: 12, threadPitch: 2, height: 14, threadStartAngle: 137.5 }],
    ["screw at 90 deg", { threadRole: "screw", threadHead: "hex", threadDiameter: 12, threadPitch: 2, height: 22, threadStartAngle: 90 }],
    ["nut at 215 deg", { threadRole: "nut", threadHead: "hex", threadDiameter: 12, threadPitch: 2, height: 10, threadStartAngle: 215 }],
    ["bore at 270 deg", { threadRole: "bore", hole: true, threadDiameter: 12, threadPitch: 2, height: 12, threadStartAngle: 270 }],
    ["left-hand rod at 120 deg", { threadRole: "rod", threadHand: "left", threadDiameter: 12, threadPitch: 2, height: 14, threadStartAngle: 120 }],
    ["4-start trapezoidal rod at 33 deg", { threadRole: "rod", threadProfile: "trapezoidal", threadDiameter: 12, threadPitch: 2, threadStarts: 4, height: 16, threadStartAngle: 33 }],
    ["tapered rod at 75 deg", { threadRole: "rod", threadTaper: true, threadDiameter: 14, threadPitch: 2, height: 14, threadStartAngle: 75 }],
  ];

  it.each(cases)("matches the drawn %s", (_name, extra) => {
    const shape = thread(extra);
    const settings = threadSettings(shape);
    const solid = body(shape);
    expect(cad.isValid(solid)).toBe(true);
    const mesh = displayMesh(shape);
    const expected = cadProfileExpectation(mesh.vertices, mesh.faces);
    expect(cadProfileSolidMismatch(cad, solid, expected)).toBeNull();
    expect(Math.abs(cad.getVolume(solid) - expected.volume) / expected.volume).toBeLessThan(0.015);

    const part = cadModifierThreadForShape(shape)!;
    const depth = settings.pitch * 0.06;
    const tris = triangles(solid, depth * 0.1);
    const onFlank = mesh.local.map((_v, i) => i).filter((i) => {
      const [x, y, z] = mesh.local[i];
      const radius = Math.hypot(x, z);
      return radius > part.minor - 1e-6 && radius < part.major + 1e-6 && y > part.shaftBottom + 1.5 * settings.pitch && y < part.height - 1.5 * settings.pitch;
    });
    const picks = onFlank.filter((_, k) => k % Math.max(1, Math.floor(onFlank.length / 20)) === 0).slice(0, 20);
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
    expect(tested).toBeGreaterThan(6);
  });
});

describe("planThreadMatch verified with OCCT boolean intersections", () => {
  const matchCases: ThreadMatchCase[] = [
    { name: "V right-hand 0.4 clearance", profile: "v", clearance: 0.4 },
    { name: "V with axial clearance", profile: "v", clearance: 0.2, axialClearance: 0.2 },
    { name: "Whitworth 0.4 clearance", profile: "whitworth", clearance: 0.4 },
    { name: "Trapezoidal 0.4 clearance", profile: "trapezoidal", clearance: 0.4 },
    { name: "Custom 0.4 clearance", profile: "custom", clearance: 0.4 },
    { name: "Left-hand V 0.4 clearance", profile: "v", clearance: 0.4, hand: "left" },
    { name: "2-start trapezoidal", profile: "trapezoidal", clearance: 0.4, starts: 2 },
    { name: "4-start trapezoidal", profile: "trapezoidal", clearance: 0.4, starts: 4 },
    { name: "Upside-down nut on upright screw", profile: "v", clearance: 0.4, upsideDown: true },
    { name: "Lying screw and nut (rotated 90 deg)", profile: "v", clearance: 0.4, lying: true },
  ];

  it.each(matchCases)(THREAD_MATCH_TITLE, checkThreadMatch);
});
