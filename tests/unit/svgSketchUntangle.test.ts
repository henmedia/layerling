// @vitest-environment jsdom
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { sketchProfileFromSvg, untangledSketchProfile } from "@/lib/svgSketch";
import type { SketchProfile } from "@/types/layerling";

/** The outlines of a sketch as point loops, in the order its segments run. */
function loopsOf(profile: SketchProfile) {
  const byId = new Map(profile.points.map((point) => [point.id, point]));
  const next = new Map(profile.segments.map((segment) => [segment.startId, segment.endId]));
  const seen = new Set<string>();
  const loops: Array<Array<{ x: number; z: number }>> = [];
  for (const segment of profile.segments) {
    if (seen.has(segment.startId)) continue;
    const loop: Array<{ x: number; z: number }> = [];
    for (let id: string | undefined = segment.startId; id && !seen.has(id); id = next.get(id)) {
      seen.add(id);
      loop.push(byId.get(id)!);
    }
    loops.push(loop);
  }
  return loops;
}

function signedArea(loop: Array<{ x: number; z: number }>) {
  return loop.reduce((sum, point, index) => {
    const following = loop[(index + 1) % loop.length];
    return sum + (point.x * following.z - following.x * point.z) / 2;
  }, 0);
}

/** Whether two segments cross in their insides (a shared end point does not count). */
function cross(a: { x: number; z: number }, b: { x: number; z: number }, c: { x: number; z: number }, d: { x: number; z: number }) {
  const side = (o: { x: number; z: number }, p: { x: number; z: number }, q: { x: number; z: number }) => (p.x - o.x) * (q.z - o.z) - (p.z - o.z) * (q.x - o.x);
  return side(c, d, a) * side(c, d, b) < -1e-12 && side(a, b, c) * side(a, b, d) < -1e-12;
}

function crossings(loops: Array<Array<{ x: number; z: number }>>) {
  const edges = loops.flatMap((loop) => loop.map((point, index) => [point, loop[(index + 1) % loop.length]] as const));
  let count = 0;
  for (let i = 0; i < edges.length; i += 1) {
    for (let j = i + 1; j < edges.length; j += 1) if (cross(edges[i][0], edges[i][1], edges[j][0], edges[j][1])) count += 1;
  }
  return count;
}

describe("outlines that cross one another, as a traced picture brings (Discussion #2210)", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  // A square with a hole that runs out across its right edge: the kernel refuses such a sketch.
  const tangled = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><path fill-rule="evenodd" d="M0 0L20 0L20 20L0 20Z M15 5L25 5L25 10L15 10Z"/></svg>`;

  it("comes back as outlines that do not cross, filled even-odd as the drawing says", () => {
    const profile = sketchProfileFromSvg(tangled)!;
    expect(crossings(loopsOf(profile))).toBeGreaterThan(0);
    const { profile: untangled, area } = untangledSketchProfile(runtime, profile)!;
    expect(area).toBeCloseTo(400, 6);
    const loops = loopsOf(untangled);
    expect(crossings(loops)).toBe(0);
    // Even-odd: the square less the part of the hole inside it, plus the part of the hole outside it.
    expect(Math.abs(loops.reduce((sum, loop) => sum + signedArea(loop), 0))).toBeCloseTo(400, 6);
    expect(untangled.segments.every((segment) => segment.kind === "line")).toBe(true);
  });

  it("leaves a sketch with curves alone, which would come back as lines", () => {
    const curved = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><path d="M0 0L20 0C24 8 24 12 20 20L0 20Z M15 5L25 5L25 10L15 10Z"/></svg>`;
    expect(untangledSketchProfile(runtime, sketchProfileFromSvg(curved)!)).toBeNull();
  });
});
