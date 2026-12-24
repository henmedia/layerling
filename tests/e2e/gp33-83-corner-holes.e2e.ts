import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { buildExtrudedSketchSolid } from "@/lib/cadSketchExtrude";
import { cadSketchRegions, silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

/*
 * A hole that shares a corner with its outline: the same drawing gave, by the order of its lines, no body, or one with
 * the hole added (4260 instead of 3740 mm3). Built as one wire now, but only where the plain body is broken or wrong.
 */
let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
});

type Corner = { x: number; z: number } & Partial<SketchPoint>;
const HEIGHT = 10;
const square: Corner[] = [{ x: 0, z: 0 }, { x: 40, z: 0 }, { x: 40, z: 10 }, { x: 0, z: 10 }];
const triangle: Corner[] = [{ x: 0, z: 0 }, { x: 12, z: 2 }, { x: 10, z: 6 }];

/** Outlines as a sketch; `shared` makes the first corner of each one point. */
function sketch(outlines: Corner[][], shared: boolean, start = 0): SketchProfile {
  const points: SketchPoint[] = [];
  const segments = outlines.flatMap((corners, outline) => {
    const ids = corners.map((corner, index) => {
      const id = shared && index === 0 ? "corner" : `${outline}-${index}`;
      if (!points.some((point) => point.id === id)) points.push({ ...corner, id });
      return id;
    });
    return ids.map((id, index) => {
      const next = (index + 1) % ids.length;
      return { id: `s${outline}-${index}`, startId: id, endId: ids[next], kind: corners[index].handleOut && corners[next].handleIn ? "bezier" as const : "line" as const };
    });
  });
  return { points, segments: [...segments.slice(start), ...segments.slice(0, start)] };
}

const body = (profile: SketchProfile) => buildExtrudedSketchSolid(cad, cadSketchRegions(profile), HEIGHT);
/** As the sketch worker built every body up to 1.212.0. */
const bodyBefore = (profile: SketchProfile) => {
  const solids = cadSketchRegions(profile).map((region) => {
    let face = cad.makeFace(pathWire(cad, region.outer));
    if (region.holes.length > 0) face = cad.addHolesInFace(face, region.holes.map((hole) => pathWire(cad, hole)));
    return cad.extrude(face, 0, HEIGHT, 0);
  });
  return solids.length === 1 ? solids[0] : cad.makeCompound(solids);
};

describe("holes that share a corner with their outline (gp33-83)", () => {
  it.each([
    ["two points in one place", false, triangle],
    ["one point", true, triangle],
    ["one point, the hole drawn the other way", true, [triangle[0], triangle[2], triangle[1]]],
  ] as const)("%s: cut out in every order of the lines", (_name, shared, hole) => {
    for (let start = 0; start < 7; start += 1) {
      const solid = body(sketch([square, [...hole]], shared, start));
      expect(cad.isValid(solid), `from line ${start}`).toBe(true);
      expect(cad.getVolume(solid), `from line ${start}`).toBeCloseTo(3740, 3);
    }
  });

  it("a hole with a curve, and one of its own beside it", () => {
    const curved: Corner[] = [{ x: 0, z: 0 }, { x: 12, z: 2, handleOut: { x: 16, z: 4 } }, { x: 10, z: 8, handleIn: { x: 14, z: 8 } }];
    const free: Corner[] = [{ x: 25, z: 3 }, { x: 30, z: 3 }, { x: 30, z: 7 }, { x: 25, z: 7 }];
    const hole = cad.getVolume(body(sketch([curved], false)));
    for (const turned of [false, true]) {
      const way = turned ? [curved[0], { ...curved[2], handleIn: undefined, handleOut: curved[2].handleIn }, { ...curved[1], handleOut: undefined, handleIn: curved[1].handleOut }] : curved;
      const solid = body(sketch([square, way, free], false));
      expect(cad.isValid(solid)).toBe(true);
      expect(cad.getVolume(solid)).toBeCloseTo(4000 - hole - 200, 2);
    }
  });

  it("a body that was sound is the same body, edge for edge", () => {
    const free: Corner[] = [{ x: 5, z: 3 }, { x: 12, z: 3 }, { x: 12, z: 7 }];
    const beside: Corner[] = [{ x: 0, z: 0 }, { x: -20, z: 0 }, { x: -20, z: -10 }];
    const before = [
      sketch([square], false), sketch([square, free], false), sketch([square, beside], true), sketch([square, beside], false),
      // The hole goes round the other way and the walk begins on the outline: sound in 1.212.0 too.
      sketch([square, [triangle[0], triangle[2], triangle[1]]], true, 1),
    ];
    for (const profile of before) {
      expect(cad.isValid(bodyBefore(profile))).toBe(true);
      expect(cad.toBREP(body(profile))).toBe(cad.toBREP(bodyBefore(profile)));
    }
  });

  it("two holes in two corners, and one of them beside a hole of its own", () => {
    // The second hole's corner is the outline's too: (40, 10) in both ways of drawing it.
    const second: Corner[] = [{ x: 40, z: 10 }, { x: 32, z: 8 }, { x: 34, z: 4 }];
    const cut = 260 + cad.getVolume(body(sketch([second], false)));
    const outlines = sketch([square, triangle, second], false);
    for (const shared of [false, true]) {
      const joined = (id: string) => (!shared ? id : id === "1-0" ? "0-0" : id === "2-0" ? "0-2" : id);
      const segments = outlines.segments.map((segment) => ({ ...segment, startId: joined(segment.startId), endId: joined(segment.endId) }));
      for (let start = 0; start < segments.length; start += 1) {
        const solid = body({ points: outlines.points, segments: [...segments.slice(start), ...segments.slice(0, start)] });
        expect(cad.isValid(solid), `shared ${shared}, from line ${start}`).toBe(true);
        expect(cad.getVolume(solid), `shared ${shared}, from line ${start}`).toBeCloseTo(4000 - cut, 3);
      }
    }
  });

  it("without holes (Silhouette) the outline is whole in every order of the lines", () => {
    for (const hole of [triangle, [triangle[0], triangle[2], triangle[1]]]) {
      for (let start = 0; start < 7; start += 1) {
        const solid = body(silhouetteSketchProfile({ ...sketch([square, hole], true, start), silhouette: true }));
        expect(cad.getVolume(solid), `from line ${start}`).toBeCloseTo(4000, 3);
      }
    }
    // Two parts that touch in a corner are no hole of each other.
    const beside: Corner[] = [{ x: 0, z: 0 }, { x: -20, z: 0 }, { x: -20, z: -10 }];
    expect(cad.getVolume(body(silhouetteSketchProfile({ ...sketch([square, beside], true), silhouette: true })))).toBeCloseTo(5000, 3);
  });

  it("where one way fails in the kernel the other is still built, and a broken kernel is reported", () => {
    const failing = (failures: number, message: string) => {
      let left = failures;
      return new Proxy(cad, { get: (target, name) => {
        if (name === "makeFace") return (...args: Parameters<OcctKernel["makeFace"]>) => {
          if ((left -= 1) >= 0) throw new Error(message);
          return target.makeFace(...args);
        };
        const value = Reflect.get(target, name, target);
        return typeof value === "function" ? value.bind(target) : value;
      } }) as OcctKernel;
    };
    // The hole added in 1.212.0: the corner way comes first, the plain one after it.
    const added = cadSketchRegions(sketch([square, triangle], true, 1));
    expect(cad.getVolume(buildExtrudedSketchSolid(failing(1, "makeFace failed"), added, HEIGHT))).toBeCloseTo(4260, 3);
    const apart = cadSketchRegions(sketch([square, triangle], false));
    expect(cad.getVolume(buildExtrudedSketchSolid(failing(1, "makeFace failed"), apart, HEIGHT))).toBeCloseTo(3740, 3);
    expect(() => buildExtrudedSketchSolid(failing(9, "makeFace failed"), apart, HEIGHT)).toThrow("makeFace failed");
    expect(() => buildExtrudedSketchSolid(failing(1, "makeFace: unreachable"), added, HEIGHT)).toThrow("unreachable");
  });
});
