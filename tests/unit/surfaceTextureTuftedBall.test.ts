import { describe, expect, it } from "vitest";
import { applySurfaceTexture, createSurfaceTextureSession, normalizeSurfaceTexture, surfaceTextureLiesEvenly } from "@/lib/surfaceTexture";
import { surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { TUFT_BALL_STYLES, TUFT_STYLES } from "@/lib/surfaceTextureTufted";
import { tuftBall, type TuftBall } from "@/lib/surfaceTextureTuftedBall";

/** A body turned round the upright axis from [radius, height] pairs, its points as [x, y, z] with z up. */
function turned(line: [number, number][], around = 72) {
  const out: number[] = [];
  const at = ([r, z]: [number, number], k: number) => [r * Math.cos((2 * Math.PI * (k % around)) / around), r * Math.sin((2 * Math.PI * (k % around)) / around), z];
  for (let i = 0; i + 1 < line.length; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = at(line[i], k), b = at(line[i], k + 1), c = at(line[i + 1], k + 1), d = at(line[i + 1], k);
      if (line[i][0] > 0) out.push(...a, ...b, ...c);
      if (line[i + 1][0] > 0) out.push(...a, ...c, ...d);
    }
  }
  return out;
}
const profile = (steps: number, at: (t: number) => [number, number]) => Array.from({ length: steps + 1 }, (_, i) => at(i / steps));
const R = 30;
const sphere = () => turned(profile(36, (t) => [t === 0 || t === 1 ? 0 : R * Math.sin(Math.PI * t), -R * Math.cos(Math.PI * t)]));
/** An egg, its blunt end down. */
const egg = () => turned(profile(44, (t) => {
  const c = Math.cos(Math.PI * t);
  return [t === 0 || t === 1 ? 0 : 25 * Math.sin(Math.PI * t) * (1 + 0.16 * c), -36 * c];
}));
const paraboloid = () => turned([[0, 0], ...profile(40, (t) => [t === 1 ? 0 : 30 * Math.sqrt(1 - t), 60 * t])]);
const tube = () => turned([[0, 0], [12, 0], [12, 90], [0, 90]]);
/** In the editor's coordinates, y up. */
const onScreen = (soup: number[]) => soup.map((_, k) => (k % 3 === 0 ? soup[k] : k % 3 === 1 ? soup[k + 1] : -soup[k - 1]));

function laid(soup: number[], kind: "cube" | "football", asked: number, more: { low?: number; high?: number; floor?: boolean } = {}) {
  const z = soup.filter((_, k) => k % 3 === 2);
  let bottom = Infinity, top = -Infinity;
  for (const x of z) [bottom, top] = [Math.min(bottom, x), Math.max(top, x)];
  // The floor it stands on is left smooth, as in the editor, where asked for.
  const kept = Uint8Array.from({ length: soup.length / 9 }, (_, t) => (more.floor === false && [2, 5, 8].every((k) => soup[t * 9 + k] < bottom + 1e-6) ? 0 : 1));
  return tuftBall({ triangles: Float64Array.from(soup), kept, bottom, top, widest: (bottom + top) / 2, low: more.low ?? -Infinity, high: more.high ?? Infinity, front: -Math.PI / 2, shortTop: 0, shortBottom: 0 }, kind, asked);
}

/** How wide a cushion really is at a place of the surface, and how much longer than wide (1: not drawn at all). */
function cellAt(ball: TuftBall, p: number[], n: number[]) {
  const l = Math.hypot(n[0], n[1]) || 1;
  const right = l > 1e-3 && Math.hypot(n[0], n[1]) > 1e-3 ? [-n[1] / l, n[0] / l, 0] : [1, 0, 0];
  const up = [n[1] * right[2] - n[2] * right[1], n[2] * right[0] - n[0] * right[2], n[0] * right[1] - n[1] * right[0]];
  ball.aim(p[0], p[1], p[2]);
  const chart = ball.chart();
  const h = 0.01;
  const place = (d: number[]) => {
    ball.aim(p[0] + h * d[0], p[1] + h * d[1], p[2] + h * d[2]);
    return ball.place(chart);
  };
  const o = place([0, 0, 0]), a = place(right), b = place(up);
  const j = [(a[0] - o[0]) / h, (b[0] - o[0]) / h, (a[1] - o[1]) / h, (b[1] - o[1]) / h];
  const det = Math.abs(j[0] * j[3] - j[1] * j[2]);
  const e = (j[0] ** 2 + j[1] ** 2 + j[2] ** 2 + j[3] ** 2) / (2 * det);
  return { size: ball.W / Math.sqrt(det), drawn: e + Math.sqrt(Math.max(0, e * e - 1)) };
}

function cells(soup: number[], ball: TuftBall) {
  const out: { size: number; drawn: number; z: number }[] = [];
  for (let t = 0; t < soup.length; t += 9 * 5) {
    const p = [0, 1, 2].map((k) => (soup[t + k] + soup[t + 3 + k] + soup[t + 6 + k]) / 3);
    const u = [0, 1, 2].map((k) => soup[t + 3 + k] - soup[t + k]), w = [0, 1, 2].map((k) => soup[t + 6 + k] - soup[t + k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n);
    out.push({ ...cellAt(ball, p, n.map((x) => x / l)), z: p[2] });
  }
  return out;
}

describe("tufting laid evenly on a body like a ball", () => {
  it("has cushions of one size on a ball, as large at its top as round its middle and hardly drawn", () => {
    for (const [kind, most, drawn] of [["cube", 1.25, 1.75], ["football", 1.06, 1.3]] as const) {
      const ball = laid(sphere(), kind, 12)!;
      const all = cells(sphere(), ball);
      const sizes = all.map((c) => c.size);
      expect(Math.max(...sizes) / Math.min(...sizes), kind).toBeLessThan(most);
      expect(Math.max(...all.map((c) => c.drawn)), kind).toBeLessThan(drawn);
      expect(Math.abs(ball.W - 12), kind).toBeLessThan(2);
    }
  });

  it("keeps an egg's cushions close to one size and as wide as long up to both ends", () => {
    for (const [kind, drawn] of [["cube", 1.9], ["football", 1.5]] as const) {
      const ball = laid(egg(), kind, 9)!;
      const all = cells(egg(), ball);
      const near = (from: number, to: number) => {
        const some = all.filter((c) => c.z >= from && c.z < to).map((c) => c.size);
        return some.reduce((sum, size) => sum + size, 0) / some.length;
      };
      // Round the axis the cushions at the tips were a fifth as wide as round the middle.
      for (const end of [near(-36, -30), near(30, 36)]) expect(end / near(-8, 8), kind).toBeGreaterThan(0.62);
      for (const end of [near(-36, -30), near(30, 36)]) expect(end / near(-8, 8), kind).toBeLessThan(1.6);
      expect(Math.max(...all.map((c) => c.drawn)), kind).toBeLessThan(drawn);
    }
  });

  it("ends at a height band, its cushions of the size asked for on what is left", () => {
    for (const kind of ["cube", "football"] as const) {
      const ball = laid(sphere(), kind, 12, { low: -12, high: 18 })!;
      const within = (z: number) => {
        ball.aim(Math.sqrt(R * R - z * z), 0, z);
        return ball.within();
      };
      expect(within(3), kind).toBeGreaterThan(5);
      for (const [inside, outside] of [[17, 19], [-11, -13]]) {
        expect(within(inside), kind).toBeGreaterThan(0);
        expect(within(outside), kind).toBeLessThan(0);
      }
    }
  });

  it("ends before a flat rim, and a hollow body's floor does not count as its top", () => {
    // An egg cut open and hollow: outside up to its rim, the rim, and down inside to its floor.
    const out = (t: number): [number, number] => [28 * Math.sin(0.5 + 2 * t), 40 * Math.cos(0.5) - 40 * Math.cos(0.5 + 2 * t)];
    const [edge, top] = out(1);
    const open = (floor: boolean) => turned([...(floor ? [[0, 0] as [number, number]] : []), ...profile(40, out), [edge - 3, top], ...profile(40, (t) => [out(1 - t)[0] - 3, Math.max(3, out(1 - t)[1])] as [number, number]), [0, 3]]);
    const ball = laid(open(true), "cube", 12)!;
    ball.aim(edge - 1.5, 0, top);
    expect(ball.within()).toBeLessThan(0.01);
    const [r, z] = out(0.9);
    ball.aim(r, 0, z);
    expect(ball.within()).toBeGreaterThan(1);
  });

  it("is not laid on a cup or a vase: round the axis their cushions are more alike", () => {
    const shell = (line: (t: number) => [number, number]) => turned([[0, 0], ...profile(40, line), ...profile(40, (t) => [line(1 - t)[0] - 2.5, Math.max(2.5, line(1 - t)[1])] as [number, number]), [0, 2.5]]);
    for (const kind of ["cube", "football"] as const) {
      expect(laid(shell((t) => [30, 60 * t]), kind, 12, { floor: false }), kind).toBeNull();
      expect(laid(shell((t) => [26 + 6 * Math.sin(Math.PI * 1.25 * t + 0.2), 95 * t]), kind, 12, { floor: false }), kind).toBeNull();
    }
  });

  it("runs on from chart to chart: a place on the edge of two lies as far from the same lines and the same button in both", () => {
    for (const kind of ["cube", "football"] as const) {
      const ball = laid(sphere(), kind, 12)!;
      const H = kind === "cube" ? ball.W : (ball.W * Math.sqrt(3)) / 2;
      const whole = (x: number) => Math.abs(x - Math.round(x));
      let seen = 0;
      for (let k = 0; k < 4000; k += 1) {
        const a = k * 2.399963, z = 1 - (2 * (k + 0.5)) / 4000, r = Math.sqrt(1 - z * z);
        const p = [R * r * Math.cos(a), R * r * Math.sin(a), R * z];
        ball.aim(p[0], p[1], p[2]);
        const plane = ball.planes.findIndex((_, i) => Math.abs(ball.beside(i)) < 0.8);
        if (plane < 0) continue;
        // Onto the plane and a hair to either side of it.
        const n = ball.planes[plane], away = p[0] * n[0] + p[1] * n[1] + p[2] * n[2];
        const sides = [1e-6, -1e-6].map((d) => {
          ball.aim(p[0] + (d - away) * n[0], p[1] + (d - away) * n[1], p[2] + (d - away) * n[2]);
          const chart = ball.chart();
          const [u, v] = ball.place(chart);
          const half = kind === "cube" ? (ball.W * ball.count) / 2 : 0;
          const x = (u + half) / ball.W, y = (v + half) / H;
          const lines = kind === "cube" ? [whole(x), whole(y)] : [whole(y), whole(x + y / 2), whole(x - y / 2)];
          return { chart, lines: lines.sort((c, d) => c - d) };
        });
        if (sides[0].chart === sides[1].chart) continue;
        seen += 1;
        for (let i = 0; i < sides[0].lines.length; i += 1) expect(sides[0].lines[i]).toBeCloseTo(sides[1].lines[i], 4);
      }
      expect(seen, kind).toBeGreaterThan(50);
    }
  });

  it("is not for a body that is not like a ball", () => {
    expect(laid(tube(), "cube", 8)).toBeNull();
    const box: number[] = [];
    const face = (o: number[], a: number[], b: number[]) => {
      const q = (i: number, j: number) => [0, 1, 2].map((k) => o[k] + i * a[k] + j * b[k]);
      box.push(...q(0, 0), ...q(1, 0), ...q(1, 1), ...q(0, 0), ...q(1, 1), ...q(0, 1));
    };
    face([-20, -20, 0], [0, 40, 0], [40, 0, 0]);
    face([-20, -20, 40], [40, 0, 0], [0, 40, 0]);
    face([-20, -20, 0], [40, 0, 0], [0, 0, 40]);
    face([20, 20, 0], [-40, 0, 0], [0, 0, 40]);
    face([20, -20, 0], [0, 40, 0], [0, 0, 40]);
    face([-20, 20, 0], [0, -40, 0], [0, 0, 40]);
    expect(laid(box, "cube", 8)).toBeNull();
  });
});

describe("tufting a ball, an egg or a dome", () => {
  const tufted = (rest: object) => ({ pattern: "tufted", detail: "coarse", spacing: 14, topFree: 0, ...rest });

  it("lies evenly only in the styles that look no way; the others are laid as the body asks", () => {
    for (const tuftStyle of TUFT_STYLES) {
      const s = normalizeSurfaceTexture({ pattern: "tufted", tuftStyle, projection: "even" });
      expect(s.projection, tuftStyle).toBe(TUFT_BALL_STYLES.includes(tuftStyle) ? "even" : "auto");
      expect(surfaceTextureLiesEvenly(s), tuftStyle).toBe(TUFT_BALL_STYLES.includes(tuftStyle));
    }
  });

  it("comes out closed in every style that lies evenly, all the way up", () => {
    for (const tuftStyle of TUFT_BALL_STYLES) {
      for (const direction of ["outward", "inward"]) {
        const made = applySurfaceTexture(onScreen(egg()), tufted({ tuftStyle, direction, projection: "even" }), {});
        const report = surfaceMeshReport(made.indices, made.vertices.length / 3, false);
        expect([report.openEdges, report.nonManifoldEdges], `${tuftStyle} ${direction}`).toEqual([0, 0]);
        expect(made.stats.projection).toBe("even");
      }
    }
  }, 120_000);

  it("is laid evenly by itself on a ball, and round the axis where a cushion's height or bent seams are asked for", () => {
    const session = createSurfaceTextureSession(onScreen(sphere()));
    const way = (rest: object) => session.apply(tufted(rest), { preview: true }).stats.projection;
    expect(way({})).toBe("even");
    expect(way({ tuftHeight: 20 })).toBe("cylinder");
    expect(way({ tuftCurve: 0.5 })).toBe("cylinder");
    expect(way({ tuftStyle: "channels" })).toBe("cylinder");
  }, 60_000);

  it("is laid as the body asks where it is asked for evenly on one that is not like a ball", () => {
    expect(applySurfaceTexture(onScreen(tube()), tufted({ projection: "even" }), { preview: true }).stats.projection).toBe("cylinder");
  }, 60_000);

  it("leaves no hole on a gentle edge of the body: only an edge that really bends sharply stays smooth", () => {
    const made = applySurfaceTexture(onScreen(paraboloid()), tufted({ projection: "even", tuftButton: "none", keepEdges: true }), {});
    // Round the tip, over the first ring of the body's points (4.74 mm out), the cushions stand out everywhere but at a seam.
    let low = 0, all = 0;
    for (let i = 0; i < made.vertices.length; i += 3) {
      const out = Math.hypot(made.vertices[i], made.vertices[i + 2]);
      if (Math.abs(out - 4.74) > 0.25 || made.vertices[i + 1] < 50) continue;
      all += 1;
      if (made.vertices[i + 1] - 60 * (1 - (out / 30) ** 2) < 0.05) low += 1;
    }
    expect(all).toBeGreaterThan(10);
    expect(low).toBe(0);
  }, 60_000);
});
