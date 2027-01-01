import { describe, expect, it } from "vitest";
import { DirectedEdgeTable } from "@/lib/edgeTable";
import { meshIsClosed } from "@/lib/meshSeams";
import { paintSmoothLines, smoothPaintBorders, type PaintSmoothOptions, type SmoothMesh } from "@/lib/paintSmooth";

/*
 * Smoothing the borders between painted colours (paintSmooth.ts, Discussion #3232), on meshes made here: a flat plate
 * of small squares painted on whole triangles, whose borders run in steps, and a ball of triangles. What is asked of it:
 * the border becomes smooth, the surface stays as it is, the colours keep their size, corners and edges that are meant
 * stay, three colours stay together, and a closed mesh stays closed.
 */

const RED = "#ff0000";
const GREEN = "#00ff00";
const BLUE = "#0000ff";

function neighboursOf(mesh: SmoothMesh) {
  const count = mesh.faces.length / 3;
  const edges = new DirectedEdgeTable(count * 3);
  const faceAt = new Int32Array(edges.capacity);
  for (let face = 0; face < count; face += 1) for (let corner = 0; corner < 3; corner += 1) faceAt[edges.slot(mesh.faces[face * 3 + corner], mesh.faces[face * 3 + ((corner + 1) % 3)])] = face;
  const out = new Int32Array(count * 3).fill(-1);
  for (let face = 0; face < count; face += 1) for (let corner = 0; corner < 3; corner += 1) {
    const across = edges.find(mesh.faces[face * 3 + ((corner + 1) % 3)], mesh.faces[face * 3 + corner]);
    if (across >= 0) out[face * 3 + corner] = faceAt[across];
  }
  return out;
}

/** A flat plate of n x n squares `cell` mm wide in the plane y = 0, two triangles each, each painted by where its middle lies. */
function plate(n: number, cell: number, paint: (x: number, z: number) => string | null): SmoothMesh {
  const positions: number[] = [];
  const faces: number[] = [];
  const colors: (string | null)[] = [];
  for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) positions.push(i * cell, 0, j * cell);
  const id = (i: number, j: number) => j * (n + 1) + i;
  for (let j = 0; j < n; j += 1) for (let i = 0; i < n; i += 1) {
    for (const [a, b, c] of [[id(i, j), id(i, j + 1), id(i + 1, j)], [id(i + 1, j), id(i, j + 1), id(i + 1, j + 1)]]) {
      faces.push(a, b, c);
      colors.push(paint((positions[a * 3] + positions[b * 3] + positions[c * 3]) / 3, (positions[a * 3 + 2] + positions[b * 3 + 2] + positions[c * 3 + 2]) / 3));
    }
  }
  return { positions, faces, colors };
}

/** A ball of triangles: an icosahedron divided `depth` times, `radius` across its middle. */
function ball(depth: number, radius: number): SmoothMesh {
  const t = (1 + Math.sqrt(5)) / 2;
  const positions = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let level = 0; level < depth; level += 1) {
    const middles = new Map<number, number>();
    const next: number[] = [];
    const middle = (a: number, b: number) => {
      const key = a < b ? a * 16777216 + b : b * 16777216 + a;
      let found = middles.get(key);
      if (found === undefined) {
        found = positions.length / 3;
        positions.push((positions[a * 3] + positions[b * 3]) / 2, (positions[a * 3 + 1] + positions[b * 3 + 1]) / 2, (positions[a * 3 + 2] + positions[b * 3 + 2]) / 2);
        middles.set(key, found);
      }
      return found;
    };
    for (let face = 0; face < faces.length; face += 3) {
      const [a, b, c] = [faces[face], faces[face + 1], faces[face + 2]];
      const [ab, bc, ca] = [middle(a, b), middle(b, c), middle(c, a)];
      next.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    faces = next;
  }
  for (let index = 0; index < positions.length; index += 3) {
    const length = Math.hypot(positions[index], positions[index + 1], positions[index + 2]);
    for (let axis = 0; axis < 3; axis += 1) positions[index + axis] *= radius / length;
  }
  return { positions, faces, colors: new Array(faces.length / 3).fill(null) };
}

function paintBy(mesh: SmoothMesh, color: (x: number, y: number, z: number) => string | null) {
  const p = mesh.positions;
  for (let face = 0; face < mesh.faces.length / 3; face += 1) {
    const [a, b, c] = [mesh.faces[face * 3] * 3, mesh.faces[face * 3 + 1] * 3, mesh.faces[face * 3 + 2] * 3];
    mesh.colors[face] = color((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3);
  }
  return mesh;
}

function areaOf(mesh: SmoothMesh, which: (color: string | null) => boolean = () => true) {
  let area = 0;
  const p = mesh.positions;
  for (let face = 0; face < mesh.faces.length / 3; face += 1) {
    if (!which(mesh.colors[face])) continue;
    const [a, b, c] = [mesh.faces[face * 3] * 3, mesh.faces[face * 3 + 1] * 3, mesh.faces[face * 3 + 2] * 3];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    area += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  }
  return area;
}

/** The edges between two colours, each once, as their two end points. */
function borderEdges(mesh: SmoothMesh) {
  const neighbours = neighboursOf(mesh);
  const edges: Array<[number[], number[]]> = [];
  for (let face = 0; face < mesh.faces.length / 3; face += 1) for (let corner = 0; corner < 3; corner += 1) {
    const across = neighbours[face * 3 + corner];
    if (across < face || mesh.colors[across] === mesh.colors[face]) continue;
    const a = mesh.faces[face * 3 + corner] * 3;
    const b = mesh.faces[face * 3 + ((corner + 1) % 3)] * 3;
    edges.push([mesh.positions.slice(a, a + 3), mesh.positions.slice(b, b + 3)]);
  }
  return edges;
}

const borderPoints = (mesh: SmoothMesh) => borderEdges(mesh).flat();
const borderLength = (mesh: SmoothMesh) => borderEdges(mesh).reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0);

const smooth = (mesh: SmoothMesh, options: Partial<PaintSmoothOptions> = {}) => smoothPaintBorders(mesh, neighboursOf(mesh), { strength: 2, angle: 45, ...options });

/** A border that runs across the plate in steps: red where x + z is small. Its middle line is x + z = 20.25. */
const stairs = () => plate(40, 0.5, (x, z) => (Math.floor(x / 0.5) + Math.floor(z / 0.5) < 40 ? RED : null));
const offStairs = (mesh: SmoothMesh) => Math.max(...borderPoints(mesh).filter(([x, , z]) => x > 3 && x < 17 && z > 3 && z < 17).map(([x, , z]) => Math.abs(x + z - 20.25) / Math.SQRT2));

describe("smoothing the borders between painted colours", () => {
  it("makes a border that runs in steps a straight line, and leaves the surface and the size of the colours alone", () => {
    const mesh = stairs();
    expect(offStairs(mesh)).toBeGreaterThan(0.17);
    const result = smooth(mesh)!;
    expect(result).not.toBeNull();
    // The steps were a sixth of a millimetre off the middle line; what is left is what the thinning of the line allows.
    expect(offStairs(result.mesh)).toBeLessThan(0.03);
    expect(result.moved).toBeGreaterThan(25);
    // Every corner, old and new, lies in the plate's plane: nothing of the surface moved.
    expect(result.mesh.positions.filter((_, index) => index % 3 === 1).every((y) => y === 0)).toBe(true);
    expect(areaOf(result.mesh)).toBeCloseTo(areaOf(mesh), 9);
    expect(areaOf(result.mesh, (color) => color === RED)).toBeCloseTo(areaOf(mesh, (color) => color === RED), 0);
    // Only the two colours that were there.
    expect(new Set(result.mesh.colors)).toEqual(new Set([RED, null]));
    expect(borderLength(result.mesh)).toBeLessThan(borderLength(mesh) * 0.75);
  });

  it("finds nothing left to do the second time", () => {
    const once = smooth(stairs())!;
    expect(smooth(once.mesh)).toBeNull();
    expect(paintSmoothLines(once.mesh, neighboursOf(once.mesh), { strength: 2, angle: 45 })).toBeNull();
  });

  it("takes fine steps out whatever the strength: a great one leaves none standing between its points", () => {
    // Steps of 0.3 mm along a slanted line some 23.4 mm long; left as they are, the border is 25.1 mm.
    const slanted = () => plate(67, 0.3, (x, z) => (x + 0.6 * z < 15.075 ? RED : null));
    expect(borderLength(slanted())).toBeGreaterThan(25);
    for (const strength of [2, 5, 10, 20, 50]) {
      const result = smooth(slanted(), { strength });
      expect(result, `strength ${strength}`).not.toBeNull();
      expect(borderLength(result!.mesh), `strength ${strength}`).toBeLessThan(23.8);
      // Away from its ends, which stay where they are, the border runs along the line the steps followed.
      const off = Math.max(...borderPoints(result!.mesh).filter(([, , z]) => z > 3 && z < 17).map(([x, , z]) => Math.abs(x + 0.6 * z - 15.075) / Math.hypot(1, 0.6)));
      expect(off, `strength ${strength}`).toBeLessThan(0.15);
      expect(areaOf(result!.mesh, (color) => color === RED) / areaOf(slanted(), (color) => color === RED)).toBeCloseTo(1, 2);
    }
  });

  it("leaves a border on a ball alone once it is smooth: a second pass does not move it again", () => {
    const painted = () => paintBy(ball(5, 20), (x, y, z) => (x * 0.5 + y * 0.8 + z * 0.3 > 6 ? RED : y < -8 && Math.hypot(x - 4, z + 3) < 9 ? BLUE : null));
    for (const strength of [2, 6]) {
      const once = smooth(painted(), { strength })!;
      expect(borderLength(once.mesh)).toBeLessThan(borderLength(painted()) * 0.9);
      const twice = smooth(once.mesh, { strength });
      // Nothing, or a stretch here and there: not the whole border laid anew by every pass.
      expect(twice?.moved ?? 0, `strength ${strength}`).toBeLessThan(once.moved * 0.1);
      const thrice = twice ? smooth(twice.mesh, { strength }) : null;
      expect(thrice?.moved ?? 0, `strength ${strength}`).toBeLessThan(once.moved * 0.05);
    }
  });

  it("does not draw a round patch together: a jagged disc stays a disc of its size", () => {
    const mesh = plate(60, 0.4, (x, z) => (Math.hypot(x - 12, z - 12) < 6 ? RED : null));
    const result = smooth(mesh)!;
    const radii = borderPoints(result.mesh).map(([x, , z]) => Math.hypot(x - 12, z - 12));
    const before = borderPoints(mesh).map(([x, , z]) => Math.hypot(x - 12, z - 12));
    expect(Math.max(...before) - Math.min(...before)).toBeGreaterThan(0.5);
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(0.15);
    expect(Math.min(...radii)).toBeGreaterThan(5.9);
    expect(Math.max(...radii)).toBeLessThan(6.1);
    expect(areaOf(result.mesh, (color) => color === RED) / (Math.PI * 36)).toBeGreaterThan(0.99);
    expect(areaOf(result.mesh, (color) => color === RED) / (Math.PI * 36)).toBeLessThan(1.01);
  });

  it("keeps the corners of a square painted in steps, and rounds them when no corner is to stay", () => {
    // A square 12 mm wide, turned by 30 degrees so all its sides run in steps.
    const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
    const square = () => plate(80, 0.3, (x, z) => {
      const u = (x - 12) * cos + (z - 12) * sin;
      const v = -(x - 12) * sin + (z - 12) * cos;
      return Math.abs(u) < 6 && Math.abs(v) < 6 ? RED : null;
    });
    const reach = (mesh: SmoothMesh) => Math.max(...borderPoints(mesh).map(([x, , z]) => Math.hypot(x - 12, z - 12)));
    const offOutline = (mesh: SmoothMesh) => Math.max(...borderPoints(mesh).map(([x, , z]) => {
      const u = (x - 12) * cos + (z - 12) * sin;
      const v = -(x - 12) * sin + (z - 12) * cos;
      return Math.abs(Math.max(Math.abs(u), Math.abs(v)) - 6);
    }));
    const kept = smooth(square(), { strength: 1.5 })!;
    // The corners lie 6·√2 = 8.49 mm from the middle.
    expect(reach(kept.mesh)).toBeGreaterThan(8.4);
    expect(reach(kept.mesh)).toBeLessThan(8.6);
    expect(offOutline(square())).toBeGreaterThan(0.2);
    expect(offOutline(kept.mesh)).toBeLessThan(0.1);
    const rounded = smooth(square(), { strength: 1.5, angle: 180 })!;
    expect(reach(rounded.mesh)).toBeLessThan(8.35);
  });

  it("measures a step along the smooth line: saw teeth deeper than they are long go all the same", () => {
    // Teeth 1 mm apart and 1.5 mm deep along z = 10: the border runs more than 3 mm for each of them. Measured along
    // itself, a tooth would be longer than the strength and most of it would stay.
    const mesh = plate(100, 0.2, (x, z) => (z < 10 + 1.5 * Math.abs(((x % 1) + 1) % 1 - 0.5) * 2 - 0.75 ? RED : null));
    const off = (points: number[][]) => {
      const inner = points.filter(([x]) => x > 4 && x < 16).map(([, , z]) => z);
      return Math.max(...inner) - Math.min(...inner);
    };
    expect(off(borderPoints(mesh))).toBeGreaterThan(1.2);
    const result = smooth(mesh)!;
    expect(off(borderPoints(result.mesh))).toBeLessThan(0.2);
  });

  it("leaves waves longer than the strength as they are", () => {
    // A wave 16 mm long and 2 mm high either way, on squares fine enough that its own steps are small.
    const wave = (x: number) => 10 + 2 * Math.sin((x / 16) * Math.PI * 2);
    const mesh = plate(100, 0.2, (x, z) => (z < wave(x) ? RED : null));
    const result = smooth(mesh)!;
    const inner = borderPoints(result.mesh).filter(([x]) => x > 3 && x < 17);
    expect(Math.max(...inner.map(([x, , z]) => Math.abs(z - wave(x))))).toBeLessThan(0.15);
    expect(Math.max(...inner.map(([, , z]) => z)) - Math.min(...inner.map(([, , z]) => z))).toBeGreaterThan(3.8);
  });

  it("lets a small spot and a thin line keep their size", () => {
    const spot = plate(100, 0.1, (x, z) => (Math.hypot(x - 5, z - 5) < 1 ? RED : null));
    const spotAfter = smooth(spot)!;
    expect(areaOf(spotAfter.mesh, (color) => color === RED) / areaOf(spot, (color) => color === RED)).toBeGreaterThan(0.93);
    expect(areaOf(spotAfter.mesh, (color) => color === RED) / areaOf(spot, (color) => color === RED)).toBeLessThan(1.07);
    // A line 0.6 mm wide running at a slant, so both its borders are steps.
    const line = plate(100, 0.1, (x, z) => (Math.abs(z - 2 - x * 0.6) / Math.hypot(1, 0.6) < 0.3 ? RED : null));
    const lineAfter = smooth(line)!;
    expect(areaOf(lineAfter.mesh, (color) => color === RED) / areaOf(line, (color) => color === RED)).toBeGreaterThan(0.95);
    expect(areaOf(lineAfter.mesh, (color) => color === RED) / areaOf(line, (color) => color === RED)).toBeLessThan(1.05);
    // Still one line from one side of the plate to the other: no place where it is as good as gone.
    const widths = borderPoints(lineAfter.mesh).filter(([x]) => x > 2 && x < 8).map(([x, , z]) => Math.abs(z - 2 - x * 0.6) / Math.hypot(1, 0.6));
    expect(Math.min(...widths)).toBeGreaterThan(0.2);
    expect(Math.max(...widths)).toBeLessThan(0.4);
  });

  it("keeps the place where three colours meet, with no gap and no face in two colours", () => {
    // Three sectors round the middle of the plate, their borders in steps.
    const mesh = plate(60, 0.4, (x, z) => {
      const angle = Math.atan2(z - 12.1, x - 12.1);
      return angle < -1 ? RED : angle < 1.2 ? GREEN : BLUE;
    });
    const meeting = (given: SmoothMesh) => {
      // Corners with faces of all three colours round them.
      const seen = new Map<number, Set<string | null>>();
      for (let face = 0; face < given.faces.length / 3; face += 1) for (let corner = 0; corner < 3; corner += 1) {
        const id = given.faces[face * 3 + corner];
        if (!seen.has(id)) seen.set(id, new Set());
        seen.get(id)!.add(given.colors[face]);
      }
      return [...seen].filter(([, colors]) => colors.size === 3).map(([id]) => given.positions.slice(id * 3, id * 3 + 3));
    };
    const before = meeting(mesh);
    expect(before.length).toBe(1);
    const result = smooth(mesh)!;
    expect(meeting(result.mesh)).toEqual(before);
    expect(new Set(result.mesh.colors)).toEqual(new Set([RED, GREEN, BLUE]));
    expect(areaOf(result.mesh)).toBeCloseTo(areaOf(mesh), 9);
    for (const color of [RED, GREEN, BLUE]) expect(areaOf(result.mesh, (entry) => entry === color) / areaOf(mesh, (entry) => entry === color)).toBeCloseTo(1, 1);
    expect(borderLength(result.mesh)).toBeLessThan(borderLength(mesh) * 0.9);
  });

  it("leaves a closed mesh closed, on a ball in four colours", () => {
    for (const depth of [4, 5]) {
      const mesh = paintBy(ball(depth, 20), (x, y, z) => {
        const field = Math.sin(x * 0.31 + 1) + Math.cos(y * 0.27 - z * 0.2) + 0.6 * Math.sin(z * 0.45 + x * 0.1);
        return field > 0.9 ? RED : field > 0.1 ? GREEN : field > -0.7 ? null : BLUE;
      });
      expect(meshIsClosed(mesh.faces)).toBe(true);
      const result = smooth(mesh, { strength: 4 })!;
      expect(meshIsClosed(result.mesh.faces)).toBe(true);
      expect(result.mesh.faces.every((corner) => corner >= 0 && corner < result.mesh.positions.length / 3)).toBe(true);
      expect(areaOf(result.mesh)).toBeCloseTo(areaOf(mesh), 6);
      for (const color of [RED, GREEN, BLUE, null]) expect(areaOf(result.mesh, (entry) => entry === color) / areaOf(mesh, (entry) => entry === color)).toBeCloseTo(1, 1);
      expect(borderLength(result.mesh)).toBeLessThan(borderLength(mesh) * 0.9);
      // Every new corner lies on the ball's faces: no further from its middle than the ball's corners, no nearer than its faces.
      const far = Math.max(...Array.from({ length: result.mesh.positions.length / 3 }, (_, id) => Math.hypot(...result.mesh.positions.slice(id * 3, id * 3 + 3))));
      const near = Math.min(...Array.from({ length: result.mesh.positions.length / 3 }, (_, id) => Math.hypot(...result.mesh.positions.slice(id * 3, id * 3 + 3))));
      expect(far).toBeLessThanOrEqual(20 + 1e-9);
      expect(near).toBeGreaterThan(depth === 4 ? 19.8 : 19.94);
    }
  });

  it("leaves no face without area where a line runs past the end of an edge, on a ring in patches", () => {
    const [across, round] = [36, 18];
    const positions: number[] = [];
    const faces: number[] = [];
    for (let u = 0; u < across; u += 1) for (let v = 0; v < round; v += 1) {
      const [phi, theta] = [(u / across) * Math.PI * 2, (v / round) * Math.PI * 2];
      const r = 15 + 5 * Math.cos(theta);
      positions.push(r * Math.cos(phi), 5 * Math.sin(theta), r * Math.sin(phi));
    }
    const id = (u: number, v: number) => (u % across) * round + (v % round);
    for (let u = 0; u < across; u += 1) for (let v = 0; v < round; v += 1) faces.push(id(u, v), id(u, v + 1), id(u + 1, v + 1), id(u, v), id(u + 1, v + 1), id(u + 1, v));
    // The same patches in every run: each face takes the colour of the nearest of a few corners.
    let state = 7;
    const random = () => (state = (state * 48271) % 2147483647) / 2147483647;
    const at = (corner: number) => positions.slice(corner * 3, corner * 3 + 3);
    let smoothed = 0;
    for (let run = 0; run < 120; run += 1) {
      const seeds = Array.from({ length: 3 + Math.floor(random() * 10) }, (_, index) => ({ at: at(Math.floor(random() * (across * round))), color: [null, RED, GREEN, BLUE][index % 4] }));
      const colors = Array.from({ length: faces.length / 3 }, (_, face) => {
        const corners = [0, 1, 2].map((corner) => at(faces[face * 3 + corner]));
        const far = (seed: (typeof seeds)[number]) => Math.hypot(...[0, 1, 2].map((axis) => (corners[0][axis] + corners[1][axis] + corners[2][axis]) / 3 - seed.at[axis]));
        return seeds.reduce((best, seed) => (far(seed) < far(best) ? seed : best)).color;
      });
      const mesh: SmoothMesh = { positions, faces, colors };
      const result = smoothPaintBorders(mesh, neighboursOf(mesh), { strength: 0.1 * 500 ** random(), angle: 5 + random() * 175 });
      if (!result) continue;
      smoothed += 1;
      expect(meshIsClosed(result.mesh.faces)).toBe(true);
      const p = result.mesh.positions;
      const f = result.mesh.faces;
      for (let face = 0; face < f.length; face += 3) {
        const [u, v] = [1, 2].map((corner) => [0, 1, 2].map((axis) => p[f[face + corner] * 3 + axis] - p[f[face] * 3 + axis]));
        const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
        if (!(area > 1e-12)) throw new Error(`run ${run}: a face without area`);
      }
    }
    expect(smoothed).toBeGreaterThan(60);
  });

  it("keeps a border on an edge of the body, and keeps the place where one crosses it", () => {
    // A roof: two flat sides meeting in a ridge along x at z = 10, at a right angle.
    const roof = (paint: (x: number, z: number) => string | null) => {
      const mesh = plate(50, 0.4, paint);
      for (let index = 0; index < mesh.positions.length; index += 3) mesh.positions[index + 1] = -Math.abs(mesh.positions[index + 2] - 10);
      return mesh;
    };
    // One side red up to the ridge: the border is the ridge, and stays.
    expect(smooth(roof((_, z) => (z < 10 ? RED : null)))).toBeNull();
    // A stripe in steps across the ridge: it is smoothed on both sides, and still crosses the ridge where it did.
    const crossing = roof((x, z) => (Math.floor(x / 0.4) + Math.floor(z / 0.4) * 0.5 < 30 ? RED : null));
    const onRidge = (mesh: SmoothMesh) => borderPoints(mesh).filter(([, y]) => Math.abs(y) < 1e-9).map(([x]) => x);
    const result = smooth(crossing)!;
    expect(new Set(onRidge(result.mesh))).toEqual(new Set(onRidge(crossing)));
    expect(borderLength(result.mesh)).toBeLessThan(borderLength(crossing) * 0.9);
    // With no edge sharp enough to stay (the ridge turns by 90 degrees), the border may leave its place on it.
    expect(smooth(roof((_, z) => (z < 10 ? RED : null)), { angle: 180 })).toBeNull();
  });

  it("smooths only where the brush went", () => {
    const mesh = stairs();
    // The brush: 3 mm round a point of the border. The border runs from (20, 0.25) through the middle of the plate to (0.25, 20).
    const result = smooth(mesh, { weight: (x, _, z) => (Math.hypot(x - 14, z - 6.25) < 3 ? 1 : 0) })!;
    const near = borderPoints(result.mesh).filter(([x, , z]) => Math.hypot(x - 14, z - 6.25) < 2);
    const far = borderPoints(result.mesh).filter(([x, , z]) => Math.hypot(x - 6, z - 14.25) < 2);
    expect(Math.max(...near.map(([x, , z]) => Math.abs(x + z - 20.25) / Math.SQRT2))).toBeLessThan(0.05);
    // Away from the brush the steps are the steps they were.
    expect(Math.max(...far.map(([x, , z]) => Math.abs(x + z - 20.25) / Math.SQRT2))).toBeGreaterThan(0.17);
    expect(result.moved).toBeLessThan(10);
    // A brush that touches no border moves nothing.
    expect(smooth(mesh, { weight: () => 0 })).toBeNull();
  });

  it("takes out the corners the mesh no longer needs, and says where each face came from when it leaves them in", () => {
    const mesh = stairs();
    const tidied = smooth(mesh)!;
    const plain = smooth(mesh, { tidy: false })!;
    expect(tidied.mesh.faces.length).toBeLessThan(plain.mesh.faces.length);
    // No more faces than the plate had before: the corners of the old steps went.
    expect(tidied.mesh.faces.length).toBeLessThanOrEqual(mesh.faces.length);
    expect(tidied.source).toBeNull();
    // The same colours on the same surface either way.
    for (const color of [RED, null]) expect(areaOf(tidied.mesh, (entry) => entry === color)).toBeCloseTo(areaOf(plain.mesh, (entry) => entry === color), 9);
    expect(plain.source).toHaveLength(plain.mesh.faces.length / 3);
    // Each face left in lies in the face it came from: its middle inside that square's triangle.
    for (let face = 0; face < plain.mesh.faces.length / 3; face += 1) {
      const from = plain.source![face];
      const middle = (given: SmoothMesh, index: number) => [0, 2].map((axis) => (given.positions[given.faces[index * 3] * 3 + axis] + given.positions[given.faces[index * 3 + 1] * 3 + axis] + given.positions[given.faces[index * 3 + 2] * 3 + axis]) / 3);
      const [x, z] = middle(plain.mesh, face);
      const [fromX, fromZ] = middle(mesh, from);
      expect(Math.hypot(x - fromX, z - fromZ)).toBeLessThan(0.5);
    }
  });

  it("stops at the most faces it may add and says so", () => {
    const mesh = paintBy(ball(5, 20), (x, y) => (Math.sin(x * 0.4) + Math.cos(y * 0.3) > 0.2 ? RED : null));
    const all = smooth(mesh, { strength: 3 })!;
    expect(all.limited).toBe(false);
    const some = smooth(mesh, { strength: 3, maxNewFaces: 200 })!;
    expect(some.limited).toBe(true);
    expect(some.moved).toBeLessThan(all.moved);
    expect(meshIsClosed(some.mesh.faces)).toBe(true);
    expect(areaOf(some.mesh)).toBeCloseTo(areaOf(mesh), 6);
    // Going on from there does the rest.
    const rest = smooth(some.mesh, { strength: 3 });
    expect(rest).not.toBeNull();
    expect(meshIsClosed(rest!.mesh.faces)).toBe(true);
  });

  it("shows before it is laid where the borders would run", () => {
    const mesh = stairs();
    const lines = paintSmoothLines(mesh, neighboursOf(mesh), { strength: 2, angle: 45 })!;
    expect(lines.lines.length % 6).toBe(0);
    expect(lines.lines.length).toBeGreaterThan(0);
    const result = smooth(mesh, { tidy: false })!;
    expect(lines.moved).toBeCloseTo(result.moved, 6);
    // The pieces shown lie on the border that is laid: every end of one is a point of it.
    const laid = borderPoints(result.mesh);
    for (let index = 0; index < lines.lines.length; index += 3) {
      const [x, y, z] = [lines.lines[index], lines.lines[index + 1], lines.lines[index + 2]];
      expect(Math.min(...laid.map((point) => Math.hypot(point[0] - x, point[1] - y, point[2] - z)))).toBeLessThan(1e-3);
    }
  });

  it("takes nothing it cannot work with: no strength, no faces, one colour, an open mesh", () => {
    const mesh = stairs();
    for (const strength of [0, -1, Number.NaN]) expect(smooth(mesh, { strength })).toBeNull();
    expect(smoothPaintBorders({ positions: [], faces: [], colors: [] }, new Int32Array(0), { strength: 2, angle: 45 })).toBeNull();
    expect(smooth(plate(10, 1, () => RED))).toBeNull();
    // The smallest and the largest strength and angle do not throw, whatever they find.
    for (const [strength, angle] of [[0.1, 5], [50, 180], [1e9, 1e9], [0.1, -5]]) expect(() => smooth(stairs(), { strength, angle })).not.toThrow();
    // The plate is open at its rim: the border ends there, and the corners on the rim stay where they are.
    const result = smooth(mesh)!;
    const rim = (given: SmoothMesh) => borderPoints(given).filter(([x, , z]) => x === 0 || z === 0 || x === 20 || z === 20).map((point) => point.join());
    expect(new Set(rim(result.mesh))).toEqual(new Set(rim(mesh)));
  });
});
