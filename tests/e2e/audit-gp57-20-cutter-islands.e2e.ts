import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { OcctKernel } from "occt-wasm";
import { buildStrokedSketchSolid, hasCrackedOffsetMesh } from "@/lib/cadSketchStroke";
import { cookieCutterProfiles, normalizeCookieCutterOptions } from "@/lib/cookieCutter";
import { silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { strokedSketchProfile } from "@/lib/sketchStroke";
import type { SketchProfile, SketchStroke } from "@/types/layerling";

type Loop = Array<[number, number]>;

const square = (x: number, z: number, side: number): Loop => [[x, z], [x + side, z], [x + side, z + side], [x, z + side]];
const circle = (x: number, z: number, radius: number): Loop => Array.from({ length: 48 }, (_, index) => {
  const angle = (index / 48) * 2 * Math.PI;
  return [x + radius * Math.cos(angle), z + radius * Math.sin(angle)];
});

function rings(...loops: Loop[]): SketchProfile {
  return {
    points: loops.flatMap((loop, ring) => loop.map(([x, z], index) => ({ id: `r${ring}-${index}`, x, z, mode: "corner" as const }))),
    segments: loops.flatMap((loop, ring) => loop.map((_, index) => ({ id: `s${ring}-${index}`, startId: `r${ring}-${index}`, endId: `r${ring}-${(index + 1) % loop.length}`, kind: "line" as const }))),
  };
}

/** Area of the polygon stroke of a profile: what the exact solid has to come to. */
function polygonArea(runtime: ManifoldToplevel, profile: SketchProfile) {
  const stroked = strokedSketchProfile(runtime, profile)!;
  const loops = new Map<string, Loop>();
  const places = new Map(stroked.points.map((point) => [point.id, [point.x, point.z] as [number, number]]));
  stroked.segments.forEach((segment) => {
    const key = segment.id.split("-")[1];
    loops.set(key, [...(loops.get(key) ?? []), places.get(segment.startId)!]);
  });
  const section = new runtime.CrossSection([...loops.values()], "EvenOdd");
  const area = section.area();
  section.delete();
  return area;
}

describe("a cutter round several islands close together, with the real kernels", () => {
  let kernel: OcctKernel;
  let runtime: ManifoldToplevel;

  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  const options = normalizeCookieCutterOptions({ stamp: true, mirror: false });

  for (const shape of ["squares", "circles"] as const) {
    for (const gap of [0.8, 1.2, 2, 4, 5.2, 6]) {
      it(`keeps each opening of two ${shape} ${gap} mm apart free of the other's wall and rim`, () => {
        const source = shape === "squares" ? rings(square(0, 0, 20), square(20 + gap, 0, 20)) : rings(circle(10, 10, 10), circle(30 + gap, 10, 10));
        const profiles = cookieCutterProfiles(source, options);
        for (const [part, height] of [["wall", options.height], ["rim", options.rimHeight]] as const) {
          const outline = silhouetteSketchProfile(profiles[part]);
          const solid = buildStrokedSketchSolid(kernel, outline, profiles[part].stroke!, height)!;
          expect(solid, part).not.toBeNull();
          expect(kernel.isValid(solid), part).toBe(true);
          expect(hasCrackedOffsetMesh(kernel, solid, outline), part).toBe(false);
          const plates = buildStrokedSketchSolid(kernel, outline, { width: options.stampClearance, align: "shrink", join: "miter", cap: "flat" }, height)!;
          expect(kernel.getVolume(kernel.common(solid, plates)) / height, `${part} in the openings, mm²`).toBeLessThan(1e-3);
          // The polygon stroke has its round corners in short straight pieces, hence not to the last digit.
          const area = polygonArea(runtime, outline);
          expect(Math.abs(kernel.getVolume(solid) / height - area) / area, part).toBeLessThan(5e-3);
        }
      });
    }
  }

  it("keeps an island in another's hole free as well, and both walls where there is room", () => {
    const line: SketchStroke = { width: 3, align: "outside", join: "round", cap: "flat" };
    // A frame 5 mm wide round a 20 mm hole, in it a 16 mm square: the gap of 2 mm is narrower than either line.
    const close = { ...rings(square(0, 0, 30), square(5, 5, 20), square(7, 7, 16)), stroke: line };
    const solid = buildStrokedSketchSolid(kernel, close, line, 5)!;
    expect(solid).not.toBeNull();
    expect(kernel.getVolume(solid) / 5).toBeCloseTo(polygonArea(runtime, close), 0);
  });

  it("gives the same solid as before for islands that do not reach each other's opening", () => {
    const profiles = cookieCutterProfiles(rings(square(0, 0, 20), square(60, 0, 20)), options);
    const solid = buildStrokedSketchSolid(kernel, silhouetteSketchProfile(profiles.wall), profiles.wall.stroke!, 15)!;
    expect(kernel.getSubShapes(solid, "solid")).toHaveLength(2);
    expect(kernel.getVolume(solid)).toBeCloseTo(2 * 15 * (4 * 20 * 1.2 + Math.PI * 1.44), 3);
  });
});
