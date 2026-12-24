// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { CubicBezierCurve, QuadraticBezierCurve } from "three";
import { Font } from "three/examples/jsm/loaders/FontLoader.js";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { sketchProfileFromDxf } from "@/lib/dxfImport";
import { cadSketchRegions, finelySampledPath, orderedCadSketchPaths, sampledPath, silhouetteSketchProfile } from "@/lib/sketchCadProfile";
import { nestOutlines, polygonInside, type NestedRecord } from "@/lib/sketchContainment";
import { closedPathRegions, orderedPaths } from "@/lib/sketchPaths";
import { assertSketchReadAsBuilt } from "@/lib/sketchReadAsBuilt";
import { sketchImportFromSvg, sketchProfileFromSvg } from "@/lib/svgSketch";
import type { SketchPoint, SketchProfile, SketchSegment, WorkplaneShape } from "@/types/layerling";

/*
 * A bar drawn across the opening of a U has all its corners in the arms and counted as a hole of the U. It is an outline
 * pushed over another, as one that reaches past the arms: two bodies, no hole.
 */
type Corner = readonly [number, number];
type Outline = { x: number; z: number; handleIn?: { x: number; z: number }; handleOut?: { x: number; z: number } }[];
const flat = (corners: readonly Corner[]): Outline => corners.map(([x, z]) => ({ x, z }));
const box = (x0: number, z0: number, x1: number, z1: number) => flat([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
const circle = (x: number, z: number, r: number): Outline => {
  const k = r * 0.5522847498;
  return [0, 1, 2, 3].map((quarter) => {
    const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quarter];
    return { x: x + r * c, z: z + r * s, handleIn: { x: x + r * c + k * s, z: z + r * s - k * c }, handleOut: { x: x + r * c - k * s, z: z + r * s + k * c } };
  });
};
/** Outlines as a sketch, corners in one place as one point where `welded`. */
function sketch(outlines: readonly Outline[], welded = false, start = 0): SketchProfile {
  const points: SketchPoint[] = [];
  const segments: SketchSegment[] = outlines.flatMap((outline, index) => {
    const ids = outline.map((corner, at) => {
      const there = welded ? points.find((point) => point.x === corner.x && point.z === corner.z) : undefined;
      if (!there) points.push({ id: `${index}-${at}`, ...corner });
      return there?.id ?? `${index}-${at}`;
    });
    return ids.map((id, at) => {
      const next = (at + 1) % ids.length;
      return { id: `s${index}-${at}`, startId: id, endId: ids[next], kind: outline[at].handleOut && outline[next].handleIn ? "bezier" as const : "line" as const };
    });
  });
  return { points, segments: [...segments.slice(start), ...segments.slice(0, start)] };
}
const board = (profile: SketchProfile) => closedPathRegions(orderedPaths(profile)).map((region) => region.holes.length);
const body = (profile: SketchProfile) => cadSketchRegions(profile).map((region) => region.holes.length);

const u = flat([[0, 0], [40, 0], [40, 30], [30, 30], [30, 10], [10, 10], [10, 30], [0, 30]]);
const svg = (content: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 30" width="40mm" height="30mm">${content}</svg>`;
const U_PATH = "M0 0H40V30H30V10H10V30H0Z";

describe("a bar across a U in the sketch (gp33-92)", () => {
  it.each<[string, Outline]>([
    ["across the arms", box(2, 20, 38, 25)],
    ["drawn the other way round", [...box(2, 20, 38, 25)].reverse()],
    ["filling the opening", box(2, 10, 38, 30)],
    ["reaching into the arms by a hair", box(9.5, 20, 30.5, 21)],
    ["with round ends", [{ x: 5, z: 20 }, { x: 35, z: 20, handleOut: { x: 38, z: 20 } }, { x: 35, z: 25, handleIn: { x: 38, z: 25 } }, { x: 5, z: 25, handleOut: { x: 2, z: 25 } }].map((corner, index) => (index === 0 ? { ...corner, handleIn: { x: 2, z: 20 } } : corner))],
  ])("%s: two bodies without a hole, as one past the arms, on the board and in the body", (_name, bar) => {
    const past = sketch([u, box(-2, 20, 42, 25)]);
    for (const profile of [sketch([u, bar]), sketch([bar, u])]) {
      expect(body(profile)).toEqual([0, 0]);
      expect(board(profile)).toEqual(body(past));
      expect(silhouetteSketchProfile(profile).segments).toHaveLength(profile.segments.length);
    }
  });

  it("across a slot in a round disc", () => {
    const slotted = flat([...Array.from({ length: 60 }, (_, index) => {
      const angle = 0.1 + (index / 59) * (2 * Math.PI - 0.2);
      return [30 * Math.cos(angle), 30 * Math.sin(angle)] as const;
    }), [5, -3], [5, 3]]);
    expect(body(sketch([slotted, box(15, -8, 20, 8)]))).toEqual([0, 0]);
  });

  it("with a corner that is a point of the U too, from every line on", () => {
    for (const bar of [box(10, 10, 35, 15), box(10, 25, 35, 30)]) {
      for (let start = 0; start < 12; start += 1) {
        const profile = sketch([u, bar], true, start);
        expect(body(profile), `from line ${start}`).toEqual([0, 0]);
        expect(board(profile), `from line ${start}`).toEqual([0, 0]);
      }
    }
  });

  it("beside true holes: a hole in the U and one in the bar over the opening stay holes", () => {
    const profile = sketch([u, box(2, 20, 38, 25), box(2, 2, 38, 8), circle(20, 22.5, 1.5)]);
    expect(body(profile)).toEqual([1, 1]);
    expect(board(profile)).toEqual([1, 1]);
  });
});

describe("true holes stay holes (gp33-92)", () => {
  it.each<[string, Outline[], number[]]>([
    ["in the foot and in an arm", [u, box(2, 2, 38, 8), box(3, 15, 7, 25)], [2]],
    ["touching the rim", [u, box(0, 2, 5, 8)], [1]],
    ["along the rim of the opening", [u, box(5, 5, 35, 10)], [1]],
    ["a triangle with its tip on the rim", [u, flat([[20, 10], [25, 5], [15, 5]])], [1]],
    ["a circle touching the opening", [u, circle(20, 5, 5)], [1]],
    ["an island in a hole", [box(0, 0, 60, 60), box(10, 10, 50, 50), box(20, 20, 40, 40)], [1, 0]],
  ])("%s", (_name, outlines, holes) => {
    expect(body(sketch(outlines))).toEqual(holes);
    expect(board(sketch(outlines))).toEqual(holes);
  });

  it("sharing a corner with the outline", () => {
    const corner = sketch([u, flat([[0, 0], [12, 2], [10, 6]])]);
    expect(body(corner)).toEqual([1]);
  });

  it("a circle 0.03 mm before the tip of a cleft, at 60 angles and up to 300 mm", () => {
    for (const size of [1, 10]) {
      for (let turn = 0; turn < 60; turn += 1) {
        const angle = (Math.PI * 2 * turn) / 60;
        const on = (x: number, z: number): Corner => [x * Math.cos(angle) - z * Math.sin(angle), x * Math.sin(angle) + z * Math.cos(angle)];
        const far = 100 * size;
        const cleft = flat([on(far, -30 * size), on(30 * size + 0.03, 0), on(far, 30 * size), on(far, far), on(-far, far), on(-far, -far), on(far, -far)]);
        const profile = sketch([cleft, circle(0, 0, 30 * size)]);
        expect(body(profile), `${size} ${turn}`).toEqual([1]);
        expect(board(profile), `${size} ${turn}`).toEqual([1]);
      }
    }
  });

  it("600 holes in a plate are as fast as before", () => {
    const holes = Array.from({ length: 600 }, (_, index) => circle((index % 30) * 10 + 10, Math.floor(index / 30) * 10 + 10, 3));
    const profile = sketch([box(0, 0, 320, 220), ...holes]);
    const started = performance.now();
    expect(body(profile)).toEqual([600]);
    expect(silhouetteSketchProfile(profile).segments).toHaveLength(4);
    expect(performance.now() - started).toBeLessThan(5000);
  });
});

/** As the outlines were nested up to 1.213.0, by their corners alone. */
function nestedByCorners<T>(records: ReadonlyArray<NestedRecord<T>>) {
  const sorted = [...records].sort((a, b) => b.area - a.area);
  const contains = (outer: number, inner: number) => sorted[outer].area > sorted[inner].area && polygonInside(sorted[inner].polygon, sorted[outer].polygon);
  const depths = sorted.map((_, index) => sorted.filter((__, other) => other !== index && contains(other, index)).length);
  const regions: Array<{ outer: T; holes: T[] }> = [];
  sorted.forEach((record, index) => {
    if (depths[index] % 2 === 0) {
      regions.push({ outer: record.item, holes: [] });
      return;
    }
    let parent: number | null = null;
    sorted.forEach((_, other) => {
      if (other === index || depths[other] % 2 !== 0 || depths[other] >= depths[index] || !contains(other, index)) return;
      if (parent === null || sorted[other].area < sorted[parent].area) parent = other;
    });
    if (parent !== null) regions.find((region) => region.outer === sorted[parent!].item)?.holes.push(record.item);
  });
  return regions;
}

/** The outlines of a letter as a sketch, curves as curves. */
function letterOutlines(font: Font, letter: string, size: number): { outlines: Outline[]; counters: number } {
  const shapes = font.generateShapes(letter, size);
  const outlines = shapes.flatMap((shape) => [shape, ...shape.holes]).map((path) => {
    const curves = path.curves.filter((curve) => curve.getPoint(0).distanceTo(curve.getPoint(1)) > 1e-6);
    // Straight sides get handles on themselves, so that a curve beside one stays a curve.
    const cubic = curves.map((curve) => {
      const [from, to] = [curve.getPoint(0), curve.getPoint(1)];
      if (curve instanceof CubicBezierCurve) return [from, curve.v1, curve.v2, to];
      const middle = curve instanceof QuadraticBezierCurve ? curve.v1 : from.clone().lerp(to, 0.5);
      return [from, from.clone().lerp(middle, 2 / 3), to.clone().lerp(middle, 2 / 3), to];
    });
    const at = (point: { x: number; y: number }) => ({ x: point.x, z: point.y });
    return cubic.map(([from, out], index) => ({ ...at(from), handleOut: at(out), handleIn: at(cubic.at(index - 1)![2]) }));
  });
  return { outlines, counters: shapes.reduce((sum, shape) => sum + shape.holes.length, 0) };
}

describe("letters with counters (gp33-92)", () => {
  const files = readdirSync("apps/web/src/fonts/three", { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".typeface.json"));

  it("every counter stays a hole, in every font, small and large", () => {
    let counters = 0;
    for (const file of files) {
      const font = new Font(JSON.parse(readFileSync(`apps/web/src/fonts/three/${file}`, "utf8")));
      for (const letter of "ABDQRaeg08@&%") {
        for (const size of [4, 200]) {
          const letterShape = letterOutlines(font, letter, size);
          const profile = sketch(letterShape.outlines);
          expect(body(profile).reduce((sum, holes) => sum + holes, 0), `${file} ${letter} ${size}`).toBe(letterShape.counters);
          expect(board(profile), `${file} ${letter} ${size}`).toEqual(body(profile));
          counters += letterShape.counters;
        }
      }
    }
    expect(counters).toBeGreaterThan(files.length * 20);
  }, 60_000);
});

describe("against the reading of 1.213.0 (gp33-92)", () => {
  let runtime: ManifoldToplevel;
  beforeAll(async () => {
    runtime = await manifoldModule();
    runtime.setup();
  });

  it("random outlines: another answer only where an outline truly reaches out of the other", () => {
    let seed = 92;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // Round a middle with corners at random reach: bays, clefts and spikes; every third one with curves.
    const outline = (x: number, z: number, reach: number, round: boolean): Outline => {
      const count = 3 + Math.floor(random() * 9);
      const corners = Array.from({ length: count }, (_, index) => {
        const angle = ((index + random() * 0.8) / count) * 2 * Math.PI;
        const far = reach * (0.25 + 0.75 * random());
        return { x: x + far * Math.cos(angle), z: z + far * Math.sin(angle) };
      });
      if (!round) return corners;
      return corners.map((corner, index) => {
        const [last, next] = [corners.at(index - 1)!, corners[(index + 1) % count]];
        const [dx, dz] = [(next.x - last.x) / 8, (next.z - last.z) / 8];
        return { ...corner, handleIn: { x: corner.x - dx, z: corner.z - dz }, handleOut: { x: corner.x + dx, z: corner.z + dz } };
      });
    };
    /** A bar at any angle: it comes to lie across a bay far more often. */
    const bar = (x: number, z: number, length: number, width: number): Outline => {
      const angle = random() * Math.PI;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([along, across]) => ({ x: x + (along * length * c - across * width * s) / 2, z: z + (along * length * s + across * width * c) / 2 }));
    };
    let nested = 0, changed = 0;
    for (let round = 0; round < 4000; round += 1) {
      const [x, z] = [(random() - 0.5) * 50, (random() - 0.5) * 50];
      const [big, small] = [outline(0, 0, 50, round % 3 === 0), round % 2 === 0 ? bar(x, z, 10 + random() * 40, 1 + random() * 4) : outline(x, z, 2 + random() * 25, round % 3 === 0)];
      const paths = orderedCadSketchPaths(sketch([big, small]));
      const records = paths.map((path) => {
        const polygon = sampledPath(path);
        const area = Math.abs(polygon.reduce((sum, point, index) => sum + point.x * polygon[(index + 1) % polygon.length].z - polygon[(index + 1) % polygon.length].x * point.z, 0)) / 2;
        return { item: path.id, polygon, area, fine: () => finelySampledPath(path) };
      });
      const [before, now] = [nestedByCorners(records), nestOutlines(records)];
      if (before.length === 1) nested += 1;
      if (JSON.stringify(before) === JSON.stringify(now)) {
        if (before.length !== 1) continue;
      } else changed += 1;
      const [outer, inner] = [...records].sort((a, b) => b.area - a.area).map((record) => new runtime.CrossSection([record.fine().map(({ x, z }) => [x, z] as [number, number])], "EvenOdd"));
      const left = inner.subtract(outer);
      const share = left.area() / inner.area();
      [outer, inner, left].forEach((section) => section.delete());
      if (now.length === 1) expect(share, `${round}`).toBeLessThan(0.03);
      else expect(share, `${round}`).toBeGreaterThan(0.015);
    }
    expect(nested).toBeGreaterThan(500);
    expect(changed).toBeGreaterThan(10);
    expect(nested - changed).toBeGreaterThan(300);
  }, 60_000);
});

describe("a bar across a U from a file (gp33-92)", () => {
  it.each([
    ["two paths", `<path d="${U_PATH}"/><path d="M2 20H38V25H2Z"/>`],
    ["one path", `<path d="${U_PATH} M2 20H38V25H2Z"/>`],
    ["a rect", `<path d="${U_PATH}"/><rect x="2" y="20" width="36" height="5"/>`],
  ])("SVG, %s: two bodies in both imports", (_name, content) => {
    expect(body(sketchProfileFromSvg(svg(content))!)).toEqual([0, 0]);
    const drawn = { ...sketchImportFromSvg(svg(content)) } as SketchProfile;
    expect(body(drawn)).toEqual([0, 0]);
    expect(board(drawn)).toEqual([0, 0]);
  });

  it("DXF: the bar is a part of its own, and a hole with an island goes into the sketch of its solid", () => {
    const polyline = (corners: readonly Corner[]) => ["0", "LWPOLYLINE", "8", "0", "90", `${corners.length}`, "70", "1", ...corners.flatMap(([x, y]) => ["10", `${x}`, "20", `${y}`])];
    const square = (x0: number, y0: number, x1: number, y1: number): Corner[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const { parts } = sketchProfileFromDxf(["0", "SECTION", "2", "ENTITIES",
      ...[u.map(({ x, z }) => [x, z] as const), square(2, 20, 38, 25), square(2, 2, 38, 8), square(10, 4, 20, 6)].flatMap(polyline), "0", "ENDSEC", "0", "EOF"].join("\n"));
    expect(parts.holes).toHaveLength(0);
    expect(parts.solids.map((solid) => body(solid))).toEqual([[1], [0], [0]]);
  });
});

describe("the editor (gp33-92)", () => {
  const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8");

  it("asks before it builds a resized sketch body anew by itself, extruded or turned", () => {
    expect(editor).toMatch(/void assertSketchReadAsBuilt\(stale\)\s*\.then\(\(\) => cadShapeFromSketchProfile\(stretched/);
    expect(editor).toMatch(/void assertSketchReadAsBuilt\(stale\)\s*\.then\(getManifoldRuntime\)/);
  });

  it("lets open lines built as a stroke through when they are resized", async () => {
    const points = [[0, 0], [20, 0], [20, 15]].map(([x, z], index) => ({ id: `p${index}`, x, z }));
    const segments = [0, 1].map((index) => ({ id: `s${index}`, startId: `p${index}`, endId: `p${index + 1}` }));
    const sketchProfile = { points, segments, stroke: { width: 2, align: "center", join: "miter", cap: "flat" } } as unknown as SketchProfile;
    expect(() => cadSketchRegions(sketchProfile)).toThrow();
    for (const sketchOperation of ["extrude", "revolve"] as const) {
      await expect(assertSketchReadAsBuilt({ sketchProfile, sketchOperation } as WorkplaneShape)).resolves.toBeUndefined();
    }
  });

  it("holds an SVG's sketch body to the mesh with their overlap taken off", () => {
    expect(editor).toContain("svgBarOverlap(await getManifoldRuntime(), cleaned ?? profile)");
    expect(editor).toContain("svgSketchMatchesMesh(built, mesh, area, overlap)");
  });
});
