import { describe, expect, it } from "vitest";
import { applySurfaceTexture, insideToScreenPositions, makeSurfaceTextureLayout, normalizeSurfaceTexture, surfaceTextureValueAt, type SurfaceTextureLayout } from "@/lib/surfaceTexture";
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];

/**
 * All round on a pyramid that is lower than it is wide (discussion #1543): the view from above weighs more than the view
 * from the side there, and seen from above alone the grooves ran down the front and back but across the left and right.
 */
describe("surface texture all round on leaning faces", () => {
  const layout: SurfaceTextureLayout = { projection: "allRound", period: 3, cell: 3, around: null, angle: 0, center: [0, 0], radius: 10, rMin: 10, rMax: 10 };
  // A square pyramid 20 mm wide and 6 mm high (screen frame, z up): its sides slope about 31 degrees.
  const half = 10, height = 6;
  const len = Math.hypot(height, half);
  const faces = {
    front: { normal: [0, -height / len, half / len], at: (across: number, t: number) => [across * (1 - t), -half * (1 - t), height * t] },
    back: { normal: [0, height / len, half / len], at: (across: number, t: number) => [across * (1 - t), half * (1 - t), height * t] },
    left: { normal: [-height / len, 0, half / len], at: (across: number, t: number) => [-half * (1 - t), across * (1 - t), height * t] },
    right: { normal: [height / len, 0, half / len], at: (across: number, t: number) => [half * (1 - t), across * (1 - t), height * t] },
  };
  const valueOn = (face: keyof typeof faces, s: ReturnType<typeof normalizeSurfaceTexture>, across: number, t: number) => {
    const { normal, at } = faces[face];
    const [x, y, z] = at(across, t);
    return surfaceTextureValueAt(x, y, z, normal[0], normal[1], normal[2], s, layout);
  };

  it("runs the grooves up the slope on all four sides alike", () => {
    const s = { ...normalizeSurfaceTexture({ pattern: "grooves", angle: 0, spacing: 3 }), projection: "allRound" as const };
    for (const face of ["front", "back", "left", "right"] as const) {
      // Up the slope along one groove the value stays; across the side it rises and falls with the grooves.
      for (const across of [1.2, 2.9, 5.5]) {
        const below = valueOn(face, s, across / 0.9, 0.1), above = valueOn(face, s, across / 0.5, 0.5);
        expect(above, `${face} at ${across}`).toBeCloseTo(below, 6);
      }
      const values = Array.from({ length: 31 }, (_, k) => valueOn(face, s, -7.5 + k * 0.5, 0.2));
      expect(Math.max(...values) - Math.min(...values), face).toBeGreaterThan(0.5);
    }
  });

  it("gives knurling the same look on the front as on the side", () => {
    const s = { ...normalizeSurfaceTexture({ pattern: "knurl", angle: 30, spacing: 3 }), projection: "allRound" as const };
    // Front and left are the same side turned a quarter round the axis: the same point on each has the same value.
    for (const [across, t] of [[0.7, 0.1], [3.1, 0.3], [-4.4, 0.25], [6.2, 0.05]]) {
      expect(valueOn("left", s, across, t), `${across}, ${t}`).toBeCloseTo(valueOn("front", s, across, t), 6);
    }
  });

  it("keeps a level top as seen from above", () => {
    const grooves = { ...normalizeSurfaceTexture({ pattern: "grooves", angle: 0, spacing: 3 }), projection: "allRound" as const };
    // On a level top the grooves run along y, as before.
    for (const x of [0.4, 1.3, 2.2]) expect(surfaceTextureValueAt(x, 7, 5, 0, 0, 1, grooves, layout)).toBeCloseTo(surfaceTextureValueAt(x, -3, 5, 0, 0, 1, grooves, layout), 9);
  });
});

/**
 * A wall bent a little round the upright axis (inside frame, y up), as a model railway's (Discussion #1204): its outside
 * at `radius`, `thickness` thick and `height` high, over `degrees` in `segments` narrow faces, the bend's middle at
 * (0, -radius) so the wall's middle stands at z = 0 facing the viewer. Faces wound outward.
 */
function bentWall(radius: number, thickness: number, height: number, degrees: number, segments: number): number[] {
  const out: number[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const a0 = (-degrees / 2) * (Math.PI / 180), da = (degrees * (Math.PI / 180)) / segments;
  const at = (r: number, k: number, y: number): Vec3 => [r * Math.sin(a0 + k * da), y, r * Math.cos(a0 + k * da) - radius];
  const inner = radius - thickness;
  for (let k = 0; k < segments; k += 1) {
    tri(at(radius, k, 0), at(radius, k + 1, 0), at(radius, k + 1, height));
    tri(at(radius, k, 0), at(radius, k + 1, height), at(radius, k, height));
    tri(at(inner, k, 0), at(inner, k + 1, height), at(inner, k + 1, 0));
    tri(at(inner, k, 0), at(inner, k, height), at(inner, k + 1, height));
    tri(at(radius, k, height), at(radius, k + 1, height), at(inner, k + 1, height));
    tri(at(radius, k, height), at(inner, k + 1, height), at(inner, k, height));
    tri(at(radius, k, 0), at(inner, k + 1, 0), at(radius, k + 1, 0));
    tri(at(radius, k, 0), at(inner, k, 0), at(inner, k + 1, 0));
  }
  tri(at(radius, 0, 0), at(radius, 0, height), at(inner, 0, height));
  tri(at(radius, 0, 0), at(inner, 0, height), at(inner, 0, 0));
  tri(at(radius, segments, 0), at(inner, segments, height), at(radius, segments, height));
  tri(at(radius, segments, 0), at(inner, segments, 0), at(inner, segments, height));
  return out;
}

/**
 * How well the outside of a textured bent wall follows the pattern on its faces leaning `from` to `to` degrees off the
 * front: at points on a grid over those faces, the share where the surface lies as deep as the pattern's value there
 * says (within 0.05 mm, in or out as the pattern goes), counting only points on a brick's or tile's face or in the middle of a joint (value 0 or 1).
 */
function followsPattern(settings: Record<string, unknown>, from: number, to: number) {
  const [radius, height, degrees, segments] = [150, 60, 60, 48];
  const positions = bentWall(radius, 5, height, degrees, segments);
  const s = normalizeSurfaceTexture({ projection: "allRound", ...settings });
  const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(positions)), s);
  const result = applySurfaceTexture(positions, s);
  expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
  // The outside's triangles unrolled: (angle, height) and the radius at each corner.
  const v = result.vertices, I = result.indices;
  // Sorted into cells 1 degree round and 2 mm high, so a point looks at a few of them only.
  const cells = new Map<number, { a: number[]; y: number[]; r: number[] }[]>();
  const cellOf = (a: number, y: number) => Math.floor((a * 180) / Math.PI + 90) * 1000 + Math.floor(y / 2);
  for (let t = 0; t < I.length; t += 3) {
    const p = [0, 1, 2].map((k) => [v[I[t + k] * 3], v[I[t + k] * 3 + 1], v[I[t + k] * 3 + 2] + radius]);
    const r = p.map(([x, , z]) => Math.hypot(x, z));
    if (r.some((value) => value < radius - 2)) continue;
    const f = { a: p.map(([x, , z]) => Math.atan2(x, z)), y: p.map(([, y]) => y), r };
    const [a0, a1, y0, y1] = [Math.min(...f.a), Math.max(...f.a), Math.min(...f.y), Math.max(...f.y)];
    for (let ca = Math.floor((a0 * 180) / Math.PI + 90); ca <= Math.floor((a1 * 180) / Math.PI + 90); ca += 1) {
      for (let cy = Math.floor(y0 / 2); cy <= Math.floor(y1 / 2); cy += 1) {
        const key = ca * 1000 + cy;
        const list = cells.get(key);
        if (list) list.push(f);
        else cells.set(key, [f]);
      }
    }
  }
  const surfaceAt = (a: number, y: number) => {
    for (const f of cells.get(cellOf(a, y)) ?? []) {
      const d = (f.y[1] - f.y[2]) * (f.a[0] - f.a[2]) + (f.a[2] - f.a[1]) * (f.y[0] - f.y[2]);
      if (Math.abs(d) < 1e-15) continue;
      const l1 = ((f.y[1] - f.y[2]) * (a - f.a[2]) + (f.a[2] - f.a[1]) * (y - f.y[2])) / d;
      const l2 = ((f.y[2] - f.y[0]) * (a - f.a[2]) + (f.a[0] - f.a[2]) * (y - f.y[2])) / d;
      if (l1 < -1e-9 || l2 < -1e-9 || l1 + l2 > 1 + 1e-9) continue;
      return l1 * f.r[0] + l2 * f.r[1] + (1 - l1 - l2) * f.r[2];
    }
    return NaN;
  };
  const da = (degrees * Math.PI) / 180 / segments;
  let counted = 0, right = 0;
  for (let k = 0; k < segments; k += 1) {
    // The face's middle and normal (inside frame); it leans as far as its middle turns from the front.
    const middle = -degrees / 2 + (k + 0.5) * (degrees / segments);
    if (Math.abs(middle) < from || Math.abs(middle) > to) continue;
    for (let i = 1; i < 8; i += 1) {
      const angle = (-degrees / 2) * (Math.PI / 180) + (k + i / 8) * da;
      // On the flat face (a chord), not on the circle: its distance from the bend's middle along the face's normal.
      const m = (middle * Math.PI) / 180;
      const onFace = (radius * Math.cos(da / 2)) / Math.cos(angle - m);
      for (let y = 6; y <= height - 6; y += 0.37) {
        const [x, z] = [onFace * Math.sin(angle), onFace * Math.cos(angle) - radius];
        // Screen frame (z up): (x, -z, y), the normal likewise.
        const value = surfaceTextureValueAt(x, -z, y, Math.sin(m), -Math.cos(m), 0, s, layout);
        if (value > 1e-9 && value < 1 - 1e-9) continue;
        const surface = surfaceAt(angle, y);
        if (!Number.isFinite(surface)) continue;
        counted += 1;
        const depth = onFace - surface;
        // Cut in (bricks) the surface lies deeper by the value, standing out (squares) higher.
        if (Math.abs(depth - (s.direction === "outward" ? -1 : 1) * value * s.depth) < 0.05) right += 1;
      }
    }
  }
  return { counted, share: right / counted };
}

describe("wall patterns on faces leaning off an axis, all round (Discussion #1204)", () => {
  it("cuts bricks along their joints on a slightly bent wall, as on a straight one", () => {
    const { counted, share } = followsPattern({ pattern: "bricks" }, 5, 27);
    expect(counted).toBeGreaterThan(2000);
    expect(share).toBeGreaterThan(0.97);
  }, 60_000);

  it("takes a gable roof's side of 35 degrees as seen from above alone, and cuts it along the joints (Discussion #2683)", () => {
    // Screen frame, z up: a roof side rising 35 degrees towards +x. Up to 30 degrees only, the view from the side
    // showed through faintly, and the joints came out in teeth.
    // The other wall patterns alike, up to 40 degrees.
    const layout: SurfaceTextureLayout = { projection: "allRound", period: 6, cell: 6, around: null, angle: 0, center: [0, 0], radius: 10, rMin: 10, rMax: 10 };
    for (const pattern of ["bricks", "squares", "triangles", "timber", "stones"]) {
      const s = { ...normalizeSurfaceTexture({ pattern, brickHeight: 2, brickJoint: 0.4 }), projection: "allRound" as const };
      for (const degrees of [35, 39]) {
        const lean = (degrees * Math.PI) / 180;
        const [nx, nz] = [-Math.sin(lean), Math.cos(lean)];
        for (let k = 0; k < 40; k += 1) {
          const [x, y] = [-14 + k * 0.7, -9 + ((k * 7) % 19)];
          const z = 5 + x * Math.tan(lean);
          expect(surfaceTextureValueAt(x, y, z, nx, 0, nz, s, layout), `${pattern} ${degrees}: ${x}, ${y}`).toBeCloseTo(surfaceTextureValueAt(x, y, z, 0, 0, 1, s, layout), 9);
        }
      }
    }
    // Past the limit the views blend, and they hand over without a step: on a bent body (a ball's normal turning from
    // the top towards the side) the value changes little from one tenth of a degree to the next.
    const bricks = { ...normalizeSurfaceTexture({ pattern: "bricks", brickHeight: 2, brickJoint: 0.4 }), projection: "allRound" as const };
    for (const [x, y, z] of Array.from({ length: 30 }, (_, k) => [-7 + k * 0.53, ((k * 5) % 11) * 0.61 - 3, ((k * 3) % 7) * 0.47 + 0.2])) {
      let last = NaN;
      for (let tenth = 380; tenth <= 470; tenth += 1) {
        const lean = (tenth / 10) * (Math.PI / 180);
        const value = surfaceTextureValueAt(x, y, z, -Math.sin(lean), 0, Math.cos(lean), bricks, layout);
        if (!Number.isNaN(last)) expect(Math.abs(value - last), `${tenth / 10} degrees`).toBeLessThan(0.08);
        last = value;
      }
    }
    // A wedge 40 mm along and 28 across rising 20 mm (inside frame, y up), like the church's roof: the bricks on the
    // slope follow the pattern as a straight face's do.
    const wedge = (run: number, rise: number, length: number) => {
      const out: number[] = [];
      const p = (x: number, y: number, z: number): Vec3 => [x, y, z];
      const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...d);
      const [a0, a1, b0, b1, c0, c1] = [p(0, 0, 0), p(0, 0, -length), p(run, 0, 0), p(run, 0, -length), p(0, rise, 0), p(0, rise, -length)];
      quad(a0, a1, b1, b0);
      quad(b0, b1, c1, c0);
      quad(a0, c0, c1, a1);
      out.push(...a0, ...b0, ...c0, ...a1, ...c1, ...b1);
      return out;
    };
    const result = applySurfaceTexture(wedge(28, 20, 40), { pattern: "bricks", brickHeight: 2, brickJoint: 0.4, depth: 0.6, detail: "coarse" });
    expect(surfaceMeshReport(result.indices, result.vertices.length / 3)).toEqual({ shells: 1, openEdges: 0, nonManifoldEdges: 0 });
    // Cut along the joints, the slope needs few triangles; refined, with the teeth, it took five times as many.
    expect(result.indices.length / 3).toBeLessThan(8_000);
  }, 60_000);

  it("does the same for squares", () => {
    const { counted, share } = followsPattern({ pattern: "squares" }, 5, 27);
    expect(counted).toBeGreaterThan(2000);
    expect(share).toBeGreaterThan(0.97);
  }, 60_000);
});
