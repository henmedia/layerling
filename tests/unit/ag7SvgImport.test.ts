// @vitest-environment jsdom
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { analyzeTriangleSoup, buildSvgExtrusionFromPaths, importedShapeFromSvgWithReport, parseSvgForImport, svgColourGroups, type TriangleSoupAnalysis } from "@/lib/svgImport";

/*
 * The SVG import measures a mesh in flat lists instead of a text per corner and edge, rules ring pairs out by their
 * boxes before it tests edge against edge, and finds the ends of strokes that meet through a grid. What it answers
 * must not have changed: the measure is held here against the way it worked before, the rest against what it must say.
 */

/** analyzeTriangleSoup as it was, with a text per corner and per edge. */
function analyzeWithTexts(positions: readonly number[]): TriangleSoupAnalysis {
  if (positions.length < 9 || positions.length % 9 !== 0) throw new Error("Mesh does not contain complete triangles");
  if (positions.some((value) => !Number.isFinite(value))) throw new Error("Mesh contains non-finite coordinates");
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let index = 0; index < positions.length; index += 3) {
    for (let axis = 0; axis < 3; axis += 1) {
      min[axis] = Math.min(min[axis], positions[index + axis]);
      max[axis] = Math.max(max[axis], positions[index + axis]);
    }
  }
  const width = max[0] - min[0], height = max[1] - min[1], depth = max[2] - min[2];
  const quantization = Math.max(Math.max(width, height, depth) * 1e-7, 1e-9);
  const areaTolerance = quantization * quantization;
  const volumeTolerance = Math.max(width * height * depth * 1e-9, quantization ** 3);
  const vertexIds = new Map<string, number>();
  const parent: number[] = [];
  const find = (value: number): number => {
    let root = value;
    while (parent[root] !== root) root = parent[root];
    return root;
  };
  const union = (a: number, b: number) => {
    const rootA = find(a), rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };
  const idForVertex = (x: number, y: number, z: number) => {
    const key = `${Math.round(x / quantization)},${Math.round(y / quantization)},${Math.round(z / quantization)}`;
    const existing = vertexIds.get(key);
    if (existing !== undefined) return existing;
    const id = vertexIds.size;
    vertexIds.set(key, id);
    parent.push(id);
    return id;
  };
  const edgeKey = (a: number, b: number) => (a < b ? `${a}:${b}` : `${b}:${a}`);
  const edges = new Map<string, number>();
  const triangles: Array<{ vertex: number; signedVolume: number }> = [];
  let surfaceArea = 0, degenerateTriangles = 0;
  for (let index = 0; index < positions.length; index += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.slice(index, index + 9);
    const a = idForVertex(ax, ay, az), b = idForVertex(bx, by, bz), c = idForVertex(cx, cy, cz);
    union(a, b);
    union(b, c);
    const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
    const area = Math.hypot(aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx) / 2;
    if (a === b || b === c || c === a || area <= areaTolerance) degenerateTriangles += 1;
    surfaceArea += area;
    for (const key of [edgeKey(a, b), edgeKey(b, c), edgeKey(c, a)]) edges.set(key, (edges.get(key) ?? 0) + 1);
    triangles.push({ vertex: a, signedVolume: (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6 });
  }
  const volumes = new Map<number, number>();
  for (const triangle of triangles) {
    const root = find(triangle.vertex);
    volumes.set(root, (volumes.get(root) ?? 0) + triangle.signedVolume);
  }
  let boundaryEdges = 0, nonManifoldEdges = 0;
  for (const count of edges.values()) {
    if (count === 1) boundaryEdges += 1;
    else if (count !== 2) nonManifoldEdges += 1;
  }
  return {
    triangleCount: positions.length / 9,
    vertexCount: vertexIds.size,
    surfaceArea,
    volume: [...volumes.values()].reduce((total, value) => total + Math.abs(value), 0),
    degenerateTriangles,
    boundaryEdges,
    nonManifoldEdges,
    width,
    height,
    depth,
    volumeTolerance,
  };
}

function soup(geometry: THREE.BufferGeometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  return Array.from(flat.getAttribute("position").array as Float32Array, Number);
}
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => soup(new THREE.BoxGeometry(w, h, d).translate(x, y, z));

function answer(run: () => TriangleSoupAnalysis) {
  try {
    return run();
  } catch (error) {
    return (error as Error).message;
  }
}

/** Every number the very same, -0 and NaN included. */
function expectSameMeasure(positions: readonly number[]) {
  const was = answer(() => analyzeWithTexts(positions)), is = answer(() => analyzeTriangleSoup(positions));
  if (typeof was === "string" || typeof is === "string") {
    expect(is).toBe(was);
    return;
  }
  for (const key of Object.keys(was) as Array<keyof TriangleSoupAnalysis>) expect(Object.is(is[key], was[key]), `${key}: ${is[key]} against ${was[key]}`).toBe(true);
}

describe("the measure of a triangle soup in flat lists", () => {
  it("counts a box, two boxes, and boxes that share a face or an edge as before", () => {
    expect(analyzeTriangleSoup(box(10, 20, 30))).toMatchObject({ triangleCount: 12, vertexCount: 8, boundaryEdges: 0, nonManifoldEdges: 0, degenerateTriangles: 0, width: 10, height: 20, depth: 30 });
    expect(analyzeTriangleSoup(box(10, 20, 30)).volume).toBeCloseTo(6000, 6);
    // Two boxes on one edge: that edge has four triangles.
    expect(analyzeTriangleSoup([...box(10, 10, 10), ...box(10, 10, 10, 10, 10, 0)])).toMatchObject({ vertexCount: 14, boundaryEdges: 0, nonManifoldEdges: 1 });
    // A box with one side missing: four open edges.
    expect(analyzeTriangleSoup(box(10, 20, 30).slice(0, -18))).toMatchObject({ triangleCount: 10, boundaryEdges: 4, nonManifoldEdges: 0 });
    for (const positions of [
      box(10, 20, 30),
      [...box(10, 20, 30), ...box(5, 5, 5, 40, 0, 0)],
      [...box(10, 20, 30), ...box(10, 20, 30)],
      [...box(10, 10, 10), ...box(10, 10, 10, 10, 0, 0)],
      [...box(10, 10, 10), ...box(10, 10, 10, 10, 10, 0)],
      box(10, 20, 30).slice(0, -18),
      soup(new THREE.SphereGeometry(5, 24, 16)),
      soup(new THREE.TorusKnotGeometry(10, 3, 48, 8)),
    ]) expectSameMeasure(positions);
  });

  it("treats -0, a single point, huge, tiny and far-away meshes as before", () => {
    for (const positions of [
      [0, -0, 0, -0, 0, 0, 0, 0, -0],
      [1, 1, 1, 1, 1, 1, 1, 1, 1],
      box(10, 20, 30, 5, 10, 15).map((value) => (value === 0 ? -0 : value)),
      [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0],
      box(1e300, 1e300, 1e300),
      [-1.7e308, 0, 0, 1.7e308, 0, 0, 0, 1.7e308, 0, 0, 0, 0, 1, 0, 0, 0, 1, 0],
      box(1e-12, 1e-12, 1e-12),
      box(1, 1, 1, 1e9, -1e9, 1e9),
    ]) expectSameMeasure(positions);
  });

  it("refuses incomplete and non-finite meshes with the same words", () => {
    expect(() => analyzeTriangleSoup([])).toThrow("Mesh does not contain complete triangles");
    expect(() => analyzeTriangleSoup([0, 0, 0, 1, 0, 0, 0, 1, 0, 5])).toThrow("Mesh does not contain complete triangles");
    expect(() => analyzeTriangleSoup([0, 0, 0, 1, 0, 0, 0, NaN, 0])).toThrow("Mesh contains non-finite coordinates");
    expect(() => analyzeTriangleSoup([0, 0, 0, 1, 0, 0, 0, Infinity, 0])).toThrow("Mesh contains non-finite coordinates");
  });

  it("gives the same numbers for random meshes: several bodies, open, doubled and squeezed triangles, any order", () => {
    let state = 7;
    const rand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    for (let round = 0; round < 120; round += 1) {
      let positions: number[] = [];
      const scale = [1, 1e-4, 1e5][round % 3];
      for (let body = 1 + Math.floor(rand() * 3); body > 0; body -= 1) {
        const geometry = rand() < 0.5 ? new THREE.BoxGeometry(10, 10, 10, 1 + Math.floor(rand() * 3), 1, 1) : rand() < 0.6 ? new THREE.SphereGeometry(3 + rand() * 4, 6 + Math.floor(rand() * 6), 4 + Math.floor(rand() * 5)) : new THREE.CylinderGeometry(3, 5, 10, 5 + Math.floor(rand() * 8), 1, rand() < 0.5);
        positions.push(...soup(geometry.translate(Math.floor(rand() * 4) * 10, Math.floor(rand() * 3) * 10, 0).scale(scale, scale, scale)));
      }
      const fate = rand();
      if (fate < 0.2) positions = positions.slice(0, positions.length - 9 * (1 + Math.floor(rand() * 3)));
      else if (fate < 0.4) {
        const at = Math.floor(rand() * (positions.length / 9)) * 9;
        const copy = positions.slice(at, at + 9);
        if (rand() < 0.5) copy.splice(6, 3, copy[3], copy[4], copy[5]);
        positions.push(...copy);
      } else if (fate < 0.55) positions = positions.map((value) => value + (rand() - 0.5) * scale * 1e-7);
      else if (fate < 0.7) {
        const triangles: number[][] = [];
        for (let at = 0; at < positions.length; at += 9) triangles.push(positions.slice(at, at + 9));
        for (let i = triangles.length - 1; i > 0; i -= 1) {
          const j = Math.floor(rand() * (i + 1));
          [triangles[i], triangles[j]] = [triangles[j], triangles[i]];
        }
        positions = triangles.flat();
      }
      expectSameMeasure(positions);
    }
  });
});

function filled(...rings: Array<Array<[number, number]>>) {
  const path = new THREE.ShapePath();
  for (const ring of rings) {
    path.moveTo(ring[0][0], ring[0][1]);
    ring.slice(1).forEach(([x, y]) => path.lineTo(x, y));
    path.currentPath!.autoClose = true;
  }
  (path as THREE.ShapePath & { userData: unknown }).userData = { style: { fill: "#000", fillOpacity: 1, opacity: 1, strokeOpacity: 1, strokeWidth: 1, visibility: "visible" } };
  return path;
}
const square = (x: number, y: number, size: number): Array<[number, number]> => [[x, y], [x + size, y], [x + size, y + size], [x, y + size]];
const built = (...paths: THREE.ShapePath[]) => buildSvgExtrusionFromPaths(paths);
const DEPTH = 4;

describe("which outline is a hole of which", () => {
  it("makes holes in islands in holes, each ring under the smallest ring around it", () => {
    // 100 - 80 + 60 - 40 + 20 squared, each given as a path of its own and out of order.
    const nested = built(filled(square(40, 40, 20)), filled(square(0, 0, 100)), filled(square(20, 20, 60)), filled(square(10, 10, 80)), filled(square(30, 30, 40)));
    expect(nested.skippedShapes).toBe(0);
    expect(nested.analysis.volume).toBeCloseTo((10000 - 6400 + 3600 - 1600 + 400) * DEPTH, 3);
  });

  it("keeps a ring that touches or crosses the one around it as a body of its own", () => {
    // A square lying on the big one's edge from inside is no hole of it: both are extruded.
    const touching = built(filled(square(0, 0, 100)), filled(square(0, 10, 50)));
    expect(touching.analysis.volume).toBeCloseTo((10000 + 2500) * DEPTH, 3);
    const crossing = built(filled(square(0, 0, 100)), filled(square(50, 50, 100)));
    expect(crossing.analysis.volume).toBeCloseTo((10000 + 10000) * DEPTH, 3);
    // The small square lies in a ring that crosses the big one: its parent is that ring, not the big one.
    const inCrossing = built(filled(square(0, 0, 200)), filled(square(150, 150, 100)), filled(square(160, 160, 10)));
    expect(inCrossing.analysis.volume).toBeCloseTo((40000 + 10000 - 100) * DEPTH, 3);
  });

  it("takes the same outline twice, and outlines of the same area, as before", () => {
    // Twice the same square: neither is the other's hole. The small pair inside are both holes of the second one,
    // which cannot be built with the same hole twice and is left out; the first is a plain block.
    const twice = built(filled(square(0, 0, 100)), filled(square(0, 0, 100)), filled(square(10, 10, 20)), filled(square(10, 10, 20)));
    expect(twice.skippedShapes).toBe(1);
    expect(twice.analysis.triangleCount).toBe(12);
    expect(twice.analysis.volume).toBeCloseTo(10000 * DEPTH, 3);
    const apart = built(filled(square(0, 0, 10)), filled(square(20, 0, 10)), filled(square(2, 2, 3)), filled(square(22, 2, 3)));
    expect(apart.analysis.volume).toBeCloseTo((100 - 9) * 2 * DEPTH, 3);
  });

  it("finds the holes of a plate far from zero and of a very large one", () => {
    const far = built(filled(square(1e6, 1e6, 100)), filled(square(1e6 + 10, 1e6 + 10, 20)), filled(square(1e6 + 50, 1e6 + 50, 20)));
    expect(far.analysis.volume / DEPTH).toBeCloseTo(10000 - 800, 0);
    const large = built(filled(square(0, 0, 1e7)), filled(square(1e6, 1e6, 2e6)), filled(square(5e6, 5e6, 6e6)));
    expect(large.analysis.volume / DEPTH / 1e12).toBeCloseTo(100 - 4 + 36, 6);
  });

  it("gives a perforated plate every hole", () => {
    let holes = "";
    for (let i = 0; i < 144; i += 1) holes += `<circle fill="#fff" cx="${15 + (i % 12) * 20}" cy="${15 + Math.floor(i / 12) * 20}" r="6"/>`;
    const plate = importedShapeFromSvgWithReport("plate.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 250"><rect fill="#333" width="250" height="250"/>${holes}</svg>`);
    expect(plate.skippedShapes).toBe(0);
    const positions = plate.shape.importedMesh!.positions as number[];
    const measure = analyzeTriangleSoup(positions);
    expect(measure).toMatchObject({ boundaryEdges: 0, nonManifoldEdges: 0 });
    // 250 squared less 144 holes of radius 6, each a little under its circle as a polygon.
    expect(measure.volume / DEPTH).toBeGreaterThan(62500 - 144 * Math.PI * 36);
    expect(measure.volume / DEPTH).toBeLessThan(62500 - 144 * Math.PI * 36 * 0.99);
  });
});

describe("strokes that close an outline together", () => {
  const stroked = (d: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><path fill="none" stroke="#000" stroke-width="1" d="${d}"/></svg>`;

  it("joins strokes whose ends meet, whichever way round they run, among many that meet nothing", () => {
    // A square of four strokes, two of them drawn backwards, among 300 hatch lines.
    let d = "M0,0 L50,0 M50,50 L50,0 M50,50 L0,50 M0,0 L0,50";
    for (let i = 0; i < 300; i += 1) d += ` M${60 + (i % 50) * 3},${Math.floor(i / 50) * 3} l2,1`;
    const report = importedShapeFromSvgWithReport("strokes.svg", stroked(d));
    expect(report.shape.width).toBeCloseTo(50, 6);
    expect(report.shape.depth).toBeCloseTo(50, 6);
    expect(report.shape.importedMesh!.triangleCount).toBe(12);
  });

  it("follows no end where three meet, and none that is a little too far away", () => {
    // Three strokes from one point: a guess, so nothing closes.
    expect(() => importedShapeFromSvgWithReport("fork.svg", stroked("M0,0 L50,0 M50,0 L25,40 M25,40 L0,0 M0,0 L-20,-20"))).toThrow("only open strokes");
    // Ends a millionth of the drawing's size apart still meet (the outline keeps both, so it has four corners); ten times that do not.
    expect(importedShapeFromSvgWithReport("near.svg", stroked("M0,0 L100,0 M100,0.00005 L50,80 M50,80 L0,0")).shape.importedMesh!.triangleCount).toBe(12);
    expect(() => importedShapeFromSvgWithReport("gap.svg", stroked("M0,0 L100,0 M100,0.0005 L50,80 M50,80 L0,0"))).toThrow("only open strokes");
  });
});

describe("the paths of a drawing by colour", () => {
  it("keeps the colours in the order they first come and the paths of each in theirs", () => {
    const paths = parseSvgForImport(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60">
      <rect fill="#ff0000" x="0" width="5" height="5"/><rect fill="#0000ff" x="10" width="6" height="6"/><rect fill="red" x="20" width="7" height="7"/>
      <rect fill="#00ff00" x="30" width="8" height="8"/><rect fill="#00f" x="40" width="9" height="9"/><rect fill="#f00" x="50" width="10" height="10"/></svg>`).paths;
    const groups = svgColourGroups(paths);
    expect(groups.map((group) => group.colour)).toEqual(["#ff0000", "#0000ff", "#00ff00"]);
    const widths = groups.map((group) => group.paths.map((path) => {
      const xs = path.subPaths[0].getPoints().map((point) => point.x);
      return Math.round(Math.max(...xs) - Math.min(...xs));
    }));
    expect(widths).toEqual([[5, 7, 10], [6, 9], [8]]);
  });
});
