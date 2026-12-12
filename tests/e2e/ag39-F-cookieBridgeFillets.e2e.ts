import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { COOKIE_CUTTER_DEFAULTS, cookieCutterFillets, cookieCutterProfiles } from "@/lib/cookieCutter";
import type { SketchProfile } from "@/types/layerling";

/** Rectangles [x0, z0, x1, z1], one outline each, as a sketch. */
function rectangles(...boxes: Array<[number, number, number, number]>): SketchProfile {
  const profile: SketchProfile = { points: [], segments: [] };
  boxes.forEach(([x0, z0, x1, z1], ring) => {
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(([x, z], index) => {
      profile.points.push({ id: `r${ring}-${index}`, x, z, mode: "corner" });
      profile.segments.push({ id: `t${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % 4}`, kind: "line" });
    });
  });
  return profile;
}

function volume(mesh: { positions: Float32Array; indices: Uint32Array }) {
  const p = mesh.positions;
  let sum = 0;
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [mesh.indices[i] * 3, mesh.indices[i + 1] * 3, mesh.indices[i + 2] * 3];
    sum += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return Math.abs(sum / 6);
}

// Antigravity round 39, point 14.2: bars that overlap were read by the even-odd rule, so where two lay over each other the
// fillet along the walls found no bridge to stand on.
describe("cookie cutter fillets on overlapping bridges (real Manifold kernel)", () => {
  it("stand on two overlapping bars as on the one bar they cover together", async () => {
    const runtime = await Module();
    runtime.setup();
    const framed = rectangles([-20, -20, 20, 20], [-8, -8, 8, 8]);
    const options = { ...COOKIE_CUTTER_DEFAULTS, mirror: false, fillet: 1 };
    const profiles = cookieCutterProfiles(framed, options);
    const two = cookieCutterFillets(runtime, { ...profiles, bridges: rectangles([6, -1, 22, 1], [6, 0, 22, 2]) }, options)!;
    const one = cookieCutterFillets(runtime, { ...profiles, bridges: rectangles([6, -1, 22, 2]) }, options)!;
    expect(volume(two)).toBeCloseTo(volume(one), 3);
  });
});
