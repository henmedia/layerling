// The tests of surfaceTextureTufted.part1.test.ts to part3.test.ts, which share them out via partOfTests.ts.
import { describe, expect } from "vitest";
import { itOfPart } from "./partOfTests";
import {
  createSurfaceTextureSession,
  insideToScreenPositions,
  makeSurfaceTextureLayout,
  normalizeSurfaceTexture,
  SURFACE_TEXTURE_LIMITS,
  SURFACE_TEXTURE_PATTERNS,
  surfaceTextureShowsImage,
  surfaceTextureValueAt,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { sanitizeStoredSurfaceTextureDefault } from "@/lib/surfaceTextureDefaultStorage";
import { portableSurfaceTexture } from "@/lib/surfaceTextureMemory";
import { collapseShortEdges, flipSmoother, prepareSurfaceBase, RANK_FIXED, sliceByField, subdivide, surfaceMeshReport } from "@/lib/surfaceTextureMesh";
import { SURFACE_TEXTURE_LABELS, surfaceTextureLayersToMake } from "@/lib/surfaceTextureShape";
import { TUFT_BUTTON_SURFACES, TUFT_BUTTONS, TUFT_SEAMS, TUFT_STYLES, TUFT_SURFACES } from "@/lib/surfaceTextureTufted";
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

/*
 * Tufted upholstery: cushions sewn down along seams, with or without buttons, whose faces can have a surface of their own.
 * Checked through the value the texture lays (0 the surface, 1 its full depth) and through the meshes made.
 */

const it = itOfPart([1, 7, 12]);

type Vec3 = [number, number, number];
type Settings = Partial<SurfaceTextureSettings>;

/** A lathed body's triangles, y up: `profile` its outline as [radius, height] from the bottom middle to the top. */
function lathe(profile: [number, number][], n = 64): number[] {
  const at = ([r, y]: [number, number], k: number): Vec3 => [r * Math.cos((2 * Math.PI * k) / n), y, r * Math.sin((2 * Math.PI * k) / n)];
  const out: number[] = [];
  for (let i = 0; i < profile.length - 1; i += 1) {
    for (let k = 0; k < n; k += 1) {
      const a = at(profile[i], k), b = at(profile[i], (k + 1) % n), c = at(profile[i + 1], (k + 1) % n), d = at(profile[i + 1], k);
      if (profile[i][0] > 0) out.push(...a, ...c, ...b);
      if (profile[i + 1][0] > 0) out.push(...a, ...d, ...c);
    }
  }
  return out;
}

/** An upright prism over a convex outline [x, z], counterclockwise seen from above, or a pyramid with its tip in the middle. */
function prism(outline: [number, number][], h: number, tip = false): number[] {
  const out: number[] = [];
  const n = outline.length;
  const low = (k: number): Vec3 => [outline[k % n][0], 0, -outline[k % n][1]], high = (k: number): Vec3 => (tip ? [0, h, 0] : [outline[k % n][0], h, -outline[k % n][1]]);
  for (let k = 0; k < n; k += 1) {
    out.push(...low(k), ...low(k + 1), ...high(k + 1));
    if (!tip) out.push(...low(k), ...high(k + 1), ...high(k));
    if (k > 0 && k < n - 1) {
      out.push(...low(0), ...low(k + 1), ...low(k));
      if (!tip) out.push(...high(0), ...high(k), ...high(k + 1));
    }
  }
  return out;
}

const ring = (n: number, r: number, turn = 0): [number, number][] => Array.from({ length: n }, (_, k) => [r * Math.cos((2 * Math.PI * k) / n + turn), r * Math.sin((2 * Math.PI * k) / n + turn)]);
const square = (a: number): [number, number][] => [[a, a], [-a, a], [-a, -a], [a, -a]];

const BODIES: Record<string, number[]> = {
  box: prism(square(20), 40),
  cylinder: lathe([[0, 0], [18, 0], [18, 40], [0, 40]]),
  cup: lathe([[0, 0], [18, 0], [18, 36], [15, 36], [15, 3], [0, 3]]),
  ball: lathe(Array.from({ length: 33 }, (_, i): [number, number] => [i === 0 || i === 32 ? 0 : 20 * Math.sin((Math.PI * i) / 32), 20 - 20 * Math.cos((Math.PI * i) / 32)])),
  lampshade: lathe([[26, 0], [14, 36], [12, 36], [24, 0], [26, 0]]),
  octagon: prism(ring(8, 20, Math.PI / 8), 36),
  pyramid: prism(square(22), 40, true),
};

function layoutOf(positions: number[], settings: Settings) {
  const s = normalizeSurfaceTexture({ pattern: "tufted", ...settings });
  return { s, ...createSurfaceTextureSession(positions).apply({ ...s }) };
}

/** The volume of a closed triangle soup or mesh, y up. */
function volume(at: (corner: number) => Vec3, corners: number) {
  let sum = 0;
  for (let c = 0; c < corners; c += 3) {
    const [a, b, d] = [at(c), at(c + 1), at(c + 2)];
    sum += (a[0] * (b[1] * d[2] - b[2] * d[1]) + a[1] * (b[2] * d[0] - b[0] * d[2]) + a[2] * (b[0] * d[1] - b[1] * d[0])) / 6;
  }
  return sum;
}
const soupVolume = (p: ArrayLike<number>) => volume((c) => [p[c * 3], p[c * 3 + 1], p[c * 3 + 2]], p.length / 3);
const meshVolume = ({ vertices: v, indices: I }: { vertices: Float64Array; indices: Uint32Array }) => volume((c) => [v[I[c] * 3], v[I[c] * 3 + 1], v[I[c] * 3 + 2]], I.length);

describe("tufting made on bodies", () => {
  // Build each body lazily on demand so each split part only constructs the bodies its tests inspect (zero duplicates across parts).
  const made = new Map<string, ReturnType<typeof layoutOf>>();
  const madeOf = (name: string) => {
    let result = made.get(name);
    if (!result) {
      result = layoutOf(BODIES[name], {});
      made.set(name, result);
    }
    return result;
  };
  const expectUprightPrint = (name: string) => {
    const { vertices: v, indices: I } = madeOf(name);
    let hanging = 0, all = 0;
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
      const p = [0, 1, 2].map((k) => v[b + k] - v[a + k]), q = [0, 1, 2].map((k) => v[c + k] - v[a + k]);
      const n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
      const area = Math.hypot(...n) / 2;
      all += area;
      // What lies on the bed does not hang.
      if (v[a + 1] + v[b + 1] + v[c + 1] > 0.3 && n[1] / (2 * area || 1) < -Math.sin(Math.PI / 3)) hanging += area;
    }
    expect(hanging / all, name).toBeLessThan(0.01);
  };

  // Part 1 (tests 1..6): box and cylinder shared across closed, bounds/volume, overhang, and button-part checks.
  it.each(["box", "cylinder"] as const)("leaves every body closed: %s", (name) => {
    expect(surfaceMeshReport(madeOf(name).indices), name).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("never goes further out than its depth, nor into the body, and adds to it", () => {
    for (const name of ["box", "cylinder"]) {
      const { vertices: v, indices: I } = madeOf(name);
      const half = name === "box" ? 20 : 18;
      for (const i of new Set(I)) {
        const [x, y, z] = [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]];
        expect(name === "box" ? Math.max(Math.abs(x), Math.abs(z)) : Math.hypot(x, z)).toBeLessThan(half + 2 + 1e-3);
        expect(y).toBeGreaterThan(-1e-3);
        expect(y).toBeLessThan(40 + 1e-3);
      }
      expect(meshVolume(madeOf(name)), name).toBeGreaterThan(soupVolume(BODIES[name]) * 1.05);
    }
  }, 60_000);

  it.each(["box", "cylinder"] as const)("prints on upright walls without supports: hardly any of it hangs over further than 60 degrees (%s)", (name) => {
    expectUprightPrint(name);
  }, 60_000);

  it("makes only the buttons a part: it fills the seats in the cushions exactly, and both are closed", () => {
    for (const name of ["box", "cylinder"] as const) {
      const whole = madeOf(name);
      const apart = layoutOf(BODIES[name], { patternPart: true, tuftButtonPart: true });
      expect(apart.under).toBeTruthy();
      expect(apart.part).toBeTruthy();
      const total = meshVolume(whole), buttons = meshVolume(apart.part!), cushions = meshVolume(apart.under!);
      expect(buttons).toBeGreaterThan(10);
      expect(Math.abs(buttons + cushions - total) / total).toBeLessThan(0.002);
      for (const { indices } of [apart.part!, apart.under!]) expect(surfaceMeshReport(indices)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
    }
  }, 60_000);

  // Part 2 (tests 7..11): octagon, lampshade (closed + overhang) and ball.
  it.each(["octagon", "lampshade"] as const)("leaves every body closed: %s", (name) => {
    expect(surfaceMeshReport(madeOf(name).indices), name).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it.each(["octagon", "lampshade"] as const)("prints on upright walls without supports: hardly any of it hangs over further than 60 degrees (%s)", (name) => {
    expectUprightPrint(name);
  }, 60_000);

  it("leaves every body closed: ball", () => {
    expect(surfaceMeshReport(madeOf("ball").indices), "ball").toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  // Part 3 (tests 12..33): pyramid, cup, cone, plus settings, cushions, mesh helpers and budget checks.
  it("leaves every body closed: pyramid", () => {
    expect(surfaceMeshReport(madeOf("pyramid").indices), "pyramid").toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("leaves a plain frame along a pyramid's slanted edges, where the cushions of two sides would meet", () => {
    const { vertices: v, indices: I } = madeOf("pyramid");
    // Along the edges from the corners to the tip, 40 up: points close to it stay on the pyramid's faces.
    let near = 0;
    for (const i of new Set(I)) {
      const [x, y, z] = [Math.abs(v[i * 3]), v[i * 3 + 1], Math.abs(v[i * 3 + 2])];
      if (y < 2 || y > 36) continue;
      const side = 22 * (1 - y / 40);
      if (Math.abs(x - side) > 0.4 || Math.abs(z - side) > 0.4) continue;
      near += 1;
      expect(Math.max(x, z) - side).toBeLessThan(0.02);
    }
    expect(near).toBeGreaterThan(10);
  }, 60_000);

  it("leaves every body closed: cup", () => {
    expect(surfaceMeshReport(madeOf("cup").indices), "cup").toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("has no buttons where the tufting runs out towards a cone's tip: they were left as empty rings", () => {
    const cone = lathe([[0, 0], [24, 0], [0, 50]]);
    const { part } = layoutOf(cone, { patternPart: true, tuftButtonPart: true });
    const radii = [...new Set(part!.indices)].map((i) => Math.hypot(part!.vertices[i * 3], part!.vertices[i * 3 + 2]));
    expect(Math.max(...radii)).toBeGreaterThan(20);
    // Half the mean width, and half a button on the slope above it.
    expect(Math.min(...radii)).toBeGreaterThan(5);
  }, 60_000);
});

describe("the tufted pattern's settings", () => {
  it("is a pattern of its own with a name for every choice, and starts raised with buttons", () => {
    expect(SURFACE_TEXTURE_PATTERNS).toContain("tufted");
    expect(normalizeSurfaceTexture({ pattern: "tufted" })).toMatchObject({ spacing: 12, depth: 2, direction: "outward", tuftStyle: "diamond", tuftSeam: "crease", tuftButton: "round", tuftSurface: "smooth", tuftButtonSurface: "smooth", tuftButtonPart: false });
    expect(Object.keys(SURFACE_TEXTURE_LABELS.tuftStyle)).toEqual([...TUFT_STYLES]);
    expect(Object.keys(SURFACE_TEXTURE_LABELS.tuftSeam)).toEqual([...TUFT_SEAMS]);
    expect(Object.keys(SURFACE_TEXTURE_LABELS.tuftButton)).toEqual([...TUFT_BUTTONS]);
    expect(Object.keys(SURFACE_TEXTURE_LABELS.tuftSurface)).toEqual([...TUFT_BUTTON_SURFACES]);
  });

  it("keeps every number within its limits and replaces a choice it does not know", () => {
    const keys = Object.keys(SURFACE_TEXTURE_LIMITS).filter((key) => key.startsWith("tuft")) as (keyof typeof SURFACE_TEXTURE_LIMITS)[];
    expect(keys).toHaveLength(12);
    const low = normalizeSurfaceTexture({ pattern: "tufted", ...Object.fromEntries(keys.map((key) => [key, -1e6])) }) as unknown as Record<string, number>;
    const high = normalizeSurfaceTexture({ pattern: "tufted", ...Object.fromEntries(keys.map((key) => [key, 1e6])) }) as unknown as Record<string, number>;
    for (const key of keys) expect([low[key], high[key]], key).toEqual([...SURFACE_TEXTURE_LIMITS[key]]);
    expect(normalizeSurfaceTexture({ pattern: "tufted", tuftStyle: "sofa" as never, tuftButton: "zip" as never })).toMatchObject({ tuftStyle: "diamond", tuftButton: "round" });
  });

  it("offers the same choices and ranges through the MCP tool", () => {
    type Property = { enum?: string[]; description: string };
    const tool = (tools as unknown as { name: string; inputSchema: { properties: Record<string, Property> } }[]).find((entry) => entry.name === "layerling_texture_surface")!;
    const given = tool.inputSchema.properties;
    expect(given.pattern.enum).toContain("tufted");
    const choices: Record<string, readonly string[]> = { tuftStyle: TUFT_STYLES, tuftSeam: TUFT_SEAMS, tuftSurface: TUFT_SURFACES, tuftButton: TUFT_BUTTONS, tuftButtonSurface: TUFT_BUTTON_SURFACES };
    for (const [key, values] of Object.entries(choices)) expect(given[key].enum, key).toEqual([...values]);
    const start = normalizeSurfaceTexture({ pattern: "tufted" }) as unknown as Record<string, unknown>;
    for (const key of Object.keys(start).filter((name) => name.startsWith("tuft"))) {
      expect(given[key]?.description, key).toContain(`Default ${start[key]}.`);
      const limits = (SURFACE_TEXTURE_LIMITS as Record<string, readonly [number, number]>)[key];
      // "0 to 1", or with what the ends mean in between: "0 (straight) to 1".
      if (limits) expect(given[key].description, key).toMatch(new RegExp(`\\b${String(limits[0]).replace(".", "\\.")}( \\([^)]*\\))? to ${limits[1]}\\b`));
    }
  });

  it("keeps one's own image with the settings while it lies on the buttons, and drops it else", () => {
    const imageOwn = { width: 2, height: 2, data: "AP8A/w==" };
    const given: Settings = { pattern: "tufted", image: "own", imageOwn, tuftButtonSurface: "image" };
    expect(surfaceTextureShowsImage(normalizeSurfaceTexture(given))).toBe(true);
    expect(portableSurfaceTexture(given)).toMatchObject({ image: "own", imageOwn });
    expect(sanitizeStoredSurfaceTextureDefault(given)).toMatchObject({ image: "own", imageOwn });
    for (const other of [{ tuftButtonSurface: "leather" }, { tuftButton: "none" }] as Settings[]) {
      expect(portableSurfaceTexture({ ...given, ...other }).imageOwn).toBeNull();
      expect(sanitizeStoredSurfaceTextureDefault({ ...given, ...other })?.imageOwn).toBeNull();
    }
  });

  it("makes only the buttons a part only as long as it is the one layer", () => {
    const first = normalizeSurfaceTexture({ pattern: "tufted", patternPart: true, tuftButtonPart: true });
    expect(surfaceTextureLayersToMake(first, [])[0].tuftButtonPart).toBe(true);
    const more = normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", faces: ["top"] as never });
    expect(surfaceTextureLayersToMake(first, [more])[0].tuftButtonPart).toBe(false);
  });
});

describe("the tufted pattern's cushions", () => {
  const front = (settings: Settings) => {
    const s = normalizeSurfaceTexture({ pattern: "tufted", ...settings });
    const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(BODIES.box)), s);
    return (x: number, z: number) => surfaceTextureValueAt(x, -20, z, 0, -1, 0, s, layout);
  };
  const rows = (settings: Settings, step = 0.02) => {
    const value = front(settings);
    return [7.3, 19.1, 20, 31.6].map((z) => Array.from({ length: Math.floor(30 / step) + 1 }, (_, i) => value(-15 + i * step, z)));
  };

  it("swells from the surface to its full depth, whichever style and seam", () => {
    for (const tuftStyle of TUFT_STYLES) {
      for (const tuftSeam of TUFT_SEAMS) {
        const values = rows({ tuftStyle, tuftSeam }, 0.1).flat();
        expect(Math.min(...values), `${tuftStyle} ${tuftSeam}`).toBeGreaterThanOrEqual(0);
        expect(Math.max(...values), `${tuftStyle} ${tuftSeam}`).toBeLessThanOrEqual(1);
        expect(Math.max(...values), `${tuftStyle} ${tuftSeam}`).toBeGreaterThan(0.8);
        expect(Math.max(...values) - Math.min(...values), `${tuftStyle} ${tuftSeam}`).toBeGreaterThan(0.25);
      }
    }
  });

  it("runs on without a jump where there is no button", () => {
    for (const tuftStyle of TUFT_STYLES) {
      for (const tuftFolds of [0, 1]) {
        for (const row of rows({ tuftStyle, tuftButton: "none", tuftFolds, tuftPuff: 0.5 })) {
          for (let i = 1; i < row.length; i += 1) expect(Math.abs(row[i] - row[i - 1]), `${tuftStyle} ${tuftFolds}`).toBeLessThan(0.2);
        }
      }
    }
  });

  it("covers the cushions and the buttons each with a surface of its own, one leaving the other alone", () => {
    const plain = rows({}, 0.1).flat();
    for (const tuftSurface of TUFT_SURFACES.filter((kind) => kind !== "smooth")) {
      const covered = rows({ tuftSurface }, 0.1).flat();
      expect(covered.filter((value, i) => Math.abs(value - plain[i]) > 0.02).length / plain.length, tuftSurface).toBeGreaterThan(0.1);
    }
    const noButton = rows({ tuftButton: "none" }, 0.1).flat();
    for (const tuftButtonSurface of TUFT_BUTTON_SURFACES.filter((kind) => kind !== "smooth")) {
      const covered = rows({ tuftButtonSurface, tuftButtonSize: 6 }, 0.1).flat(), smooth = rows({ tuftButtonSize: 6 }, 0.1).flat();
      const changed = covered.flatMap((value, i) => (Math.abs(value - smooth[i]) > 1e-6 ? [i] : []));
      expect(changed.length, tuftButtonSurface).toBeGreaterThan(0);
      // Only where a button is.
      expect(changed.every((i) => Math.abs(smooth[i] - noButton[i]) > 1e-9), tuftButtonSurface).toBe(true);
    }
  });

  it("lets a cover run out towards a seam, and lays none on a cord", () => {
    const settings: Settings = { tuftStyle: "square", tuftButton: "none", tuftSeam: "cord", tuftSeamWidth: 2 };
    const plain = front(settings), covered = front({ ...settings, tuftSurface: "leather" });
    const changes = Array.from({ length: 1200 }, (_, i) => -15 + i * 0.025).map((x) => [x, Math.abs(plain(x, 19.1) - covered(x, 19.1))]);
    // The cords lie a cushion apart: where the height is a cord's own, and up to a tenth of a millimetre beside it.
    const cushion = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(BODIES.box)), normalizeSurfaceTexture({ pattern: "tufted", ...settings })).tufts![1];
    const away = (x: number) => Math.abs((((x - cushion.u0) / cushion.W + 0.5) % 1 + 1) % 1 - 0.5) * cushion.W;
    const beside = changes.filter(([x]) => away(x) < 1.1), between = changes.filter(([x]) => away(x) > 2);
    expect(beside.length).toBeGreaterThan(50);
    expect(Math.max(...beside.map(([, change]) => change))).toBeLessThan(0.02);
    expect(Math.max(...between.map(([, change]) => change))).toBeGreaterThan(0.05);
  });

  it("puts a button of staggered squares where an upright seam meets a level one, from above or from below, and nowhere else", () => {
    const settings: Settings = { tuftStyle: "offset", tuftButton: "none" };
    const { u0, v0, W, H } = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(BODIES.box)), normalizeSurfaceTexture({ pattern: "tufted", ...settings })).tufts![1];
    const plain = front(settings), buttoned = front({ ...settings, tuftButton: "flat" });
    const level = v0 + Math.round((20 - v0) / H) * H;
    let met = 0;
    for (let k = -4; k <= 4; k += 1) {
      const x = u0 + (k * W) / 4;
      if (Math.abs(x) > 14) continue;
      // A quarter of a cushion above and below the level seam: is there a crease?
      const creases = [-H / 4, H / 4].filter((up) => plain(x, level + up) < 0.5 * plain(x + W / 8, level + up)).length;
      const button = buttoned(x, level) > 0.3;
      expect(creases, `${k}`).toBe(k % 2 === 0 ? 1 : 0);
      expect(button, `${k}`).toBe(creases === 1);
      if (button) met += 1;
    }
    expect(met).toBeGreaterThan(1);
  });

  it("closes round a body without a seam", () => {
    for (const tuftStyle of TUFT_STYLES) {
      const s = normalizeSurfaceTexture({ pattern: "tufted", tuftStyle, tuftSurface: "leather", tuftFolds: 0.5, projection: "cylinder" });
      const layout = makeSurfaceTextureLayout(prepareSurfaceBase(insideToScreenPositions(BODIES.cylinder)), s);
      const at = (angle: number, z: number) => surfaceTextureValueAt(18 * Math.cos(angle), 18 * Math.sin(angle), z, Math.cos(angle), Math.sin(angle), 0, s, layout);
      for (const zero of [Math.PI, 0, Math.PI / 2, -Math.PI / 2]) {
        for (let z = 4; z < 37; z += 0.7) expect(Math.abs(at(zero - 1e-6, z) - at(zero + 1e-6, z)), `${tuftStyle} ${zero} ${z}`).toBeLessThan(0.02);
      }
    }
  });
});

describe("what tufting needs of the mesh", () => {
  /** A flat square in n x n fields, two triangles each. */
  const sheet = (n: number, height: (x: number, y: number) => number = () => 0) => {
    const vertices: number[] = [], indices: number[] = [];
    for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) vertices.push(i, j, height(i, j));
    for (let j = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = j * (n + 1) + i;
        indices.push(a, a + 1, a + n + 2, a, a + n + 2, a + n + 1);
      }
    }
    return { vertices: Float64Array.from(vertices), indices: Uint32Array.from(indices), parents: Uint32Array.from({ length: indices.length / 3 }, (_, f) => f) };
  };

  it("refines only the triangles marked, the others taking in the points on their edges", () => {
    const mesh = sheet(4);
    const only = Uint8Array.from({ length: mesh.indices.length / 3 }, (_, f) => (f < 2 ? 1 : 0));
    const all = subdivide(mesh, 0.3, 1e5), some = subdivide(mesh, 0.3, 1e5, null, null, null, only);
    expect(some.indices.length).toBeLessThan(all.indices.length / 4);
    expect(some.indices.length).toBeGreaterThan(mesh.indices.length);
    for (let t = 0; t < some.indices.length; t += 3) {
      // Far from the marked field nothing is cut.
      const xs = [0, 1, 2].map((k) => some.vertices[some.indices[t + k] * 3]);
      if (Math.min(...xs) >= 2) expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(1, 9);
    }
  });

  it("lays a cut where a bent field really has its level", () => {
    const mesh = sheet(3);
    const bent = (x: number) => x * x;
    const field = Float64Array.from({ length: mesh.vertices.length / 3 }, (_, i) => bent(mesh.vertices[i * 3]));
    const sliced = new Uint8Array(mesh.indices.length / 3).fill(1);
    const cut = (exact: boolean) => sliceByField(mesh, field, (i, j) => field[j] - field[i], 1e6, [2], sliced, null, false, null,
      exact ? (p, q, share) => bent(mesh.vertices[p * 3] + share * (mesh.vertices[q * 3] - mesh.vertices[p * 3])) : null).vertices;
    const added = (v: Float64Array) => Array.from({ length: v.length / 3 - mesh.vertices.length / 3 }, (_, i) => v[mesh.vertices.length + i * 3]);
    expect(added(cut(true)).length).toBeGreaterThan(3);
    for (const x of added(cut(true))) expect(x).toBeCloseTo(Math.SQRT2, 3);
    expect(Math.abs(added(cut(false))[0] - Math.SQRT2)).toBeGreaterThan(0.05);
  });

  it("pulls a short edge onto its more important point, and never two fixed ones together", () => {
    const mesh = sheet(1);
    const vertices = Float64Array.from([...mesh.vertices]);
    // Point 1 a hair beside point 0.
    vertices[3] = 0.01;
    const kept = (rank: number[]) => new Set(collapseShortEdges(vertices, mesh.indices, 0.05, rank).indices);
    expect(kept([0, 5, 0, 0]).has(1)).toBe(true);
    expect(kept([0, 5, 0, 0]).has(0)).toBe(false);
    expect(kept([5, 0, 0, 0]).has(1)).toBe(false);
    expect(kept([RANK_FIXED, RANK_FIXED, 0, 0]).size).toBe(4);
  });

  it("turns edges along a slope instead of across it, and keeps the surface closed", () => {
    // A ridge along the other diagonal than the fields are cut by.
    const ridge = sheet(6, (x, y) => -Math.abs(x + y - 6));
    const flat = sheet(6);
    const turned = flipSmoother(flat.vertices, ridge.vertices, ridge.indices);
    expect(turned).toHaveLength(ridge.indices.length);
    const crossing = (I: Uint32Array) => {
      let count = 0;
      for (let t = 0; t < I.length; t += 3) {
        // At the sheet's own border an edge has one triangle only, and nothing to turn.
        if ([0, 1, 2].some((k) => [0, 6].includes(ridge.vertices[I[t + k] * 3]) || [0, 6].includes(ridge.vertices[I[t + k] * 3 + 1]))) continue;
        const over = [0, 1, 2].map((k) => Math.sign(ridge.vertices[I[t + k] * 3] + ridge.vertices[I[t + k] * 3 + 1] - 6));
        if (over.includes(1) && over.includes(-1)) count += 1;
      }
      return count;
    };
    expect(crossing(ridge.indices)).toBeGreaterThan(0);
    expect(crossing(turned)).toBe(0);
    expect(surfaceMeshReport(turned).openEdges).toBe(surfaceMeshReport(ridge.indices).openEdges);
  });

  it("turns a splinter away whose points were in one line before they were moved: it faced nowhere then, and anywhere after", () => {
    // a, b, c between them on the line, e over it, d, f and g under it.
    const flat = [0, 0, 0, 2, 0, 0, 1, 0, 0, 1, 2, 0, 1, -2, 0, -2, -2, 0, 4, -2, 0];
    const moved = [...flat];
    moved[8] = 0.002;
    const [a, b, c, e, d, f, g] = [0, 1, 2, 3, 4, 5, 6];
    const turned = flipSmoother(flat, moved, Uint32Array.from([a, b, c, b, a, d, a, c, e, c, b, e, a, f, d, d, g, b]));
    for (let t = 0; t < turned.length; t += 3) {
      const [p, q, r] = [0, 1, 2].map((k) => turned[t + k] * 3);
      const twice = (moved[q] - moved[p]) * (moved[r + 1] - moved[p + 1]) - (moved[q + 1] - moved[p + 1]) * (moved[r] - moved[p]);
      expect(twice).toBeGreaterThan(0.5);
    }
  });
});

describe("tufting beyond the budget", () => {
  it("gives up early on tiny cushions, closed and said to be limited, instead of cutting for minutes", () => {
    const limit = 60000;
    const made = createSurfaceTextureSession(BODIES.box).apply(normalizeSurfaceTexture({ pattern: "tufted", spacing: 0.5, detail: "coarse" }), { maxTriangles: limit });
    expect(made.stats.limited).toBe(true);
    expect(made.stats.triangles).toBeLessThanOrEqual(limit);
    expect(surfaceMeshReport(made.indices)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0 });
  }, 60_000);

  it("says the width the cushions have round a cylinder, not the one asked for", () => {
    const { stats } = createSurfaceTextureSession(BODIES.cylinder).apply(normalizeSurfaceTexture({ pattern: "tufted", spacing: 12, detail: "coarse" }));
    expect(stats.around).toBe(9);
    expect(stats.spacing).toBeCloseTo((2 * Math.PI * 18) / 9, 1);
  });
});
