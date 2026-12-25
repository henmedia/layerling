import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { shellSolid, TOO_THICK_MESSAGE } from "@/lib/cadShell";

/*
 * gp33-119: hollowings the kernel calls valid and which were handed on, though the body is wrong: a rounding turned inside
 * out in the wall, a cavity that stayed half filled, splinters where the walls leave no room, a bore that lost its wall.
 */

function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDirectory()).href,
}));
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDirectory(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Profile = [number, number][];
const UP = { point: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 } };

let cad: OcctKernel;
beforeAll(async () => {
  cad = await OcctKernel.init({ wasm: join(occtDirectory(), "occt-wasm.wasm") });
});

const single = (shape: ShapeHandle) => (cad.isSolid(shape) ? shape : cad.getSubShapes(shape, "solid")[0]);
/** A profile (radius, height) turned round the upright axis. */
const turned = (profile: Profile, x = 0, z = 0) => {
  const at = ([r, y]: [number, number]) => ({ x: r, y, z: 0 });
  const wire = cad.makeWire(profile.map((p, i) => cad.makeLineEdge(at(p), at(profile[(i + 1) % profile.length]))));
  return cad.translate(cad.revolve(cad.makeFace(wire), UP, 2 * Math.PI), x, 0, z);
};
const rod = (r: number, from: number, to: number, x = 0, z = 0) => turned([[0, from], [r, from], [r, to], [0, to]], x, z);
/** An upright prism over a polygon of `sides` corners, as a file has a cylinder. */
const coarseRod = (r: number, from: number, to: number, sides: number) => {
  const corners = Array.from({ length: sides }, (_, i) => ({ x: r * Math.cos((2 * Math.PI * i) / sides), y: from, z: r * Math.sin((2 * Math.PI * i) / sides) }));
  const wire = cad.makeWire(corners.map((corner, i) => cad.makeLineEdge(corner, corners[(i + 1) % sides])));
  return cad.extrude(cad.makeFace(wire), 0, to - from, 0);
};
const meshPart = (solid: ShapeHandle): CadModifierMeshPart => {
  const { positions, indices } = cad.meshShape(cad.copy(solid), { linearDeflection: 0.1, angularDeflection: 0.5 });
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices), hole: false };
};

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
let requestId = 0;
/** Asks the editor's own worker, which reads a file's mesh as an exact body. */
async function ask(request: object) {
  const self = globalThis.self as unknown as Self | undefined;
  if (!self?.onmessage) {
    vi.stubGlobal("self", { postMessage: (message: unknown) => replies.push(message as CadModifierWorkerResponse), onmessage: null } satisfies Self);
    await import("@/workers/cadModifier.worker");
  }
  requestId += 1;
  replies.length = 0;
  await (globalThis.self as unknown as Self).onmessage!({ data: { ...request, requestId } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === requestId);
  if (!reply || reply.type === "error") throw new Error(reply?.type === "error" ? reply.message : "no reply");
  return reply;
}
const prepare = async (part: CadModifierMeshPart) => {
  const ready = await ask({ type: "prepare", parts: [part], sharpAngle: 25 });
  if (ready.type !== "ready") throw new Error("not ready");
  return ready.edges;
};
const preview = async (request: object) => {
  const reply = await ask({ type: "preview", edgeIds: [], quality: "standard", chamferAngle: 45, ...request });
  if (reply.type !== "preview") throw new Error("no preview");
  return { brep: reply.brep!, body: single(cad.fromBREP(reply.brep!)) };
};
const hollowed = async (wall: number, shellOpenings: string) => (await preview({ kind: "shell", amount: wall, shellOpenings })).body;

/** Rounds the full circles that lie level at one of the heights. */
const rounded = (solid: ShapeHandle, levels: number[], size: number) => single(cad.fillet(solid, cad.getSubShapes(solid, "edge").filter((edge) => {
  if (cad.curveType(edge) !== "circle") return false;
  const { first, last } = cad.curveParameters(edge);
  const heights = [0, 0.5, 1].map((share) => cad.curvePointAtParam(edge, first + (last - first) * share).y);
  return levels.some((level) => heights.every((y) => Math.abs(y - level) < 1e-3));
}), size));

/** The body as it is drawn: its volume, its area (skin folded over itself is in it more than once) and its open edges. */
function drawn(body: ShapeHandle, fineness = { linearDeflection: 0.01, angularDeflection: 0.1 }) {
  const { positions: p, indices } = cad.meshShape(cad.copy(body), fineness);
  let volume = 0;
  let area = 0;
  const edges = new Map<string, number>();
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => [0, 1, 2].map((axis) => p[indices[i + k] * 3 + axis]));
    const [u, v] = [b, c].map((point) => point.map((value, axis) => value - a[axis]));
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    area += Math.hypot(...n) / 2;
    volume += (n[0] * a[0] + n[1] * a[1] + n[2] * a[2]) / 6;
    const names = [a, b, c].map((point) => point.map((value) => Math.round(value * 1e4) || 0).join());
    if (new Set(names).size === 3) for (const [from, to] of [[0, 1], [1, 2], [2, 0]]) {
      const key = [names[from], names[to]].sort().join(" ");
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  return { volume, area, open: [...edges.values()].filter((uses) => uses % 2 === 1).length };
}

/** Whether the drawn body is the one the kernel's own numbers speak of, and in one piece. */
function expectSound(body: ShapeHandle, loose = 0) {
  expect(cad.isValid(body)).toBe(true);
  const { volume, area, open } = drawn(body);
  expect(open).toBeLessThanOrEqual(loose);
  expect(volume / cad.getVolume(body)).toBeCloseTo(1, 2);
  expect(area / cad.getSurfaceArea(body)).toBeCloseTo(1, 2);
}

describe("gp33-119: a rounding the wall swallows is not turned inside out", () => {
  const bored = () => single(cad.cut(rod(12, 0, 20), rod(3, -1, 21, 4)));

  it.each([
    ["a cylinder with a bore off its middle, open at the bottom", bored, 20, 1.5, "bottom", [2, 2.5, 2.9, 3.1]],
    ["the same, rounded at the bottom and open at the top", bored, 0, 1.5, "top", [2, 3.1]],
  ] as const)("%s", (_, make, level, size, open, walls) => {
    const plain = make();
    const solid = rounded(plain, [level], size);
    const off = cad.getVolume(plain) - cad.getVolume(solid);
    expect(off).toBeGreaterThan(10);
    for (const wall of walls) {
      const body = shellSolid(cad, solid, wall, open);
      // At 2.5 mm the wall of the bore touches the outer one along a line; the drawing may have a few open edges there, as without the rounding.
      expectSound(body, wall === 2.5 ? 12 : 0);
      // The same cavity as without the rounding.
      expect(Math.abs(cad.getVolume(shellSolid(cad, plain, wall, open)) - off - cad.getVolume(body)), `${wall}`).toBeLessThan(0.1);
    }
  });

  it("one drawn with gaps is still taken when the kernel gave one turned inside out before it and nothing else works", () => {
    const solid = rounded(bored(), [20], 1.5);
    const right = shellSolid(cad, solid, 2, "bottom");
    // The kernel turns the rounding inside out first, as it does. Then it gives the right body, coarsely drawn with gaps, and the rounding does not come off.
    let turnedInside = false;
    let gaps = false;
    const kernel = new Proxy(cad, {
      get(real, name) {
        const own = Reflect.get(real, name);
        if (typeof own !== "function") return own;
        return (...given: unknown[]) => {
          if (name === "defeature") throw new Error("not taken off");
          if (name === "shell" && turnedInside) {
            gaps = true;
            return cad.copy(right);
          }
          const got = own.apply(real, given);
          if (name === "shell") turnedInside = true;
          if (name !== "tessellate" || (given[1] as { linearDeflection: number }).linearDeflection < 0.1 || Math.abs(cad.getVolume(given[0] as ShapeHandle) - cad.getVolume(right)) > 1e-6) return got;
          return { ...got, indices: got.indices.slice(0, -60) };
        };
      },
    });
    expect(cad.getVolume(shellSolid(kernel, solid, 2, "bottom"))).toBeCloseTo(cad.getVolume(right), 6);
    expect(gaps).toBe(true);
  });

  it("a sound body goes before one drawn with gaps, also with a face the kernel left as moved", () => {
    const solid = rounded(bored(), [20], 1.5);
    const sound = shellSolid(cad, solid, 2, "bottom");
    const gaps = shellSolid(cad, solid, 1.9, "bottom");
    // The kernel's first body, sound, has a face it left as "that other one, moved", the second is coarsely drawn with gaps.
    let first: ShapeHandle | null = null;
    const moved = new Set<ShapeHandle>();
    const kernel = new Proxy(cad, {
      get(real, name) {
        const own = Reflect.get(real, name);
        if (typeof own !== "function") return own;
        return (...given: unknown[]) => {
          if (name === "defeature") throw new Error("not taken off");
          if (name === "shell") return first === null ? (first = cad.copy(sound)) : cad.copy(gaps);
          if (name === "surfaceType" && moved.has(given[0] as ShapeHandle)) return "offset";
          const got = own.apply(real, given);
          if (name === "getSubShapes" && given[0] === first && given[1] === "face") moved.add(got[0]);
          if (name !== "tessellate" || (given[1] as { linearDeflection: number }).linearDeflection < 0.1 || Math.abs(cad.getVolume(given[0] as ShapeHandle) - cad.getVolume(gaps)) > 1e-6) return got;
          return { ...got, indices: got.indices.slice(0, -60) };
        };
      },
    });
    expect(cad.getVolume(shellSolid(kernel, solid, 2, "bottom"))).toBeCloseTo(cad.getVolume(sound), 6);
    expect(moved.size).toBeGreaterThan(0);
  });

  it("a plate with a boss from a file, open at the bottom", async () => {
    await prepare(meshPart(cad.fuse(cad.translate(cad.makeBox(40, 6, 40), -20, 0, -20), coarseRod(9, 5, 20, 48))));
    const plain = [await hollowed(1.5, "bottom"), await hollowed(2, "bottom")].map((body) => cad.getVolume(body));
    const rim = (await prepare(meshPart(cad.fuse(cad.translate(cad.makeBox(40, 6, 40), -20, 0, -20), coarseRod(9, 5, 20, 48))))).filter((edge) => edge.points.every((value, i) => i % 3 !== 1 || Math.abs(value - 20) < 1e-3));
    const round = await preview({ kind: "fillet", edgeIds: rim.map((edge) => edge.id), amount: 1 });
    await prepare({ brep: round.brep, hole: false } as CadModifierMeshPart);
    for (const [index, wall] of [1.5, 2].entries()) {
      let body: ShapeHandle;
      try {
        body = await hollowed(wall, "bottom");
      } catch (error) {
        expect((error as Error).message).toBe(TOO_THICK_MESSAGE);
        continue;
      }
      expectSound(body);
      expect(cad.getVolume(body)).toBeLessThan(plain[index]);
    }
  });
});

describe("gp33-119: a rounding wider than the wall stays", () => {
  // Its way round a narrow bore bends more than the wall is thick, the rounding itself does not: taken off, the wall was 2.09 mm.
  it.each([2.5, 2.9])("the wide rounded rim of a narrow bore, walls of %s mm", (wall) => {
    const plain = single(cad.cut(rod(12, 0, 20), rod(0.5, -1, 21, 6)));
    const rim = (radius: number, size: number, body: ShapeHandle) => single(cad.fillet(body, cad.getSubShapes(body, "edge").filter((edge) => {
      const box = cad.getBoundingBox(edge, false);
      return box.ymin > 20 - 1e-3 && Math.abs(box.xmax - box.xmin - 2 * radius) < 0.1;
    }), size));
    const solid = rim(0.5, 3.5, rim(12, 1.5, plain));
    expect(cad.getVolume(solid)).toBeLessThan(cad.getVolume(rim(12, 1.5, plain)) - 10);
    let body: ShapeHandle;
    try {
      body = shellSolid(cad, solid, wall, "bottom");
    } catch (error) {
      expect((error as Error).message).toBe(TOO_THICK_MESSAGE);
      return;
    }
    const cavity = cad.cut(solid, body);
    const tori = cad.getSubShapes(solid, "face").filter((face) => cad.surfaceType(face) === "torus");
    expect(tori).toHaveLength(2);
    for (const torus of tori) expect(cad.distanceBetween(cavity, torus)).toBeGreaterThan(wall - 1e-3);
  });
});

describe("gp33-119: the cavity takes away what it should", () => {
  // The kernel called it valid with 18,300 mm3 while it was drawn open along hundreds of edges and with less than nothing in it.
  it("a tube from a coarse file, open at the top", async () => {
    await prepare(meshPart(cad.cut(coarseRod(20, 0, 24, 16), coarseRod(12, -1, 25, 16))));
    const body = await hollowed(3.8, "top");
    expectSound(body);
    // The cavity reaches from the wall at the bottom through the top, and is as wide all the way.
    const slices = [5, 12, 23].map((y) => cad.getVolume(cad.common(body, cad.translate(cad.makeBox(50, 0.5, 50), -25, y, -25))));
    const floor = cad.getVolume(cad.common(body, cad.translate(cad.makeBox(50, 0.5, 50), -25, 1, -25)));
    for (const slice of slices) expect(slice).toBeCloseTo(slices[0], 1);
    expect(floor - slices[0]).toBeGreaterThan(10);
  });
});

describe("gp33-119: no splinters where the walls leave no room", () => {
  const halfPipe = () => single(cad.cut(turned([[10, 0], [15, 0], [15, 20], [10, 20]]), cad.translate(cad.makeBox(40, 30, 20), -20, -5, -20)));

  it("half a pipe whose two walls fill it is refused, and hollowed just before", () => {
    const pipe = halfPipe();
    for (const open of ["none", "top", "bottom", "top-bottom"] as const) {
      expect(() => shellSolid(cad, pipe, 2.5, open), open).toThrow(TOO_THICK_MESSAGE);
      expectSound(shellSolid(cad, pipe, 2.49, open));
    }
  });

  /** A strip between two arcs round one middle, `turns` times half a circle long, each half bent the other way and of `pieces` arcs. */
  const strip = (inner: number, outer: number, turns: number, pieces: number) => {
    const middle = (k: number) => k * (inner + outer);
    const at = (k: number, r: number, angle: number) => ({ x: middle(k) + r * Math.cos(angle), y: 0, z: (k % 2 ? -1 : 1) * r * Math.sin(angle) });
    const side = (first: number, second: number) => Array.from({ length: turns * pieces }, (_, i) => {
      const k = Math.floor(i / pieces);
      const [from, middle, to] = [0, 0.5, 1].map((share) => at(k, k % 2 ? second : first, Math.PI * (1 - ((i % pieces) + share) / pieces)));
      return cad.makeArcEdge(from, middle, to);
    });
    const last = turns - 1;
    const wire = cad.makeWire([...side(inner, outer), cad.makeLineEdge(at(last, inner, 0), at(last, outer, 0)), ...side(outer, inner).reverse(), cad.makeLineEdge(at(0, outer, Math.PI), at(0, inner, Math.PI))]);
    return cad.extrude(cad.makeFace(wire), 0, 20, 0);
  };

  // The straight pieces the kernel is given lie up to 0.01 mm beside the arcs, and so does the cavity.
  it.each([
    [50, 1, 12, [0.001, 0.004, 0.009, 0.02]],
    [50, 2, 12, [0.002, 0.006]],
    [10, 1, 12, [0.004, 0.009, 0.02]],
    [50, 1, 1, [0.0001, 0.004, 0.02]],
  ])("a narrow cavity in a bent strip stays (radius %s, %s halves of %s arcs)", (radius, turns, pieces, gaps) => {
    for (const gap of gaps) {
      const solid = strip(radius, radius + 5 + gap, turns, pieces);
      expect(cad.isValid(solid)).toBe(true);
      const body = shellSolid(cad, solid, 2.5, "top");
      expect(cad.isValid(body)).toBe(true);
      expect(cad.getVolume(body)).toBeLessThan(cad.getVolume(solid));
    }
    expect(() => shellSolid(cad, strip(radius, radius + 5, turns, pieces), 2.5, "top")).toThrow(TOO_THICK_MESSAGE);
    expect(() => shellSolid(cad, strip(radius, radius + 4.99, turns, pieces), 2.5, "top")).toThrow(TOO_THICK_MESSAGE);
  });

  it("the thin pin left in a cylinder stays", () => {
    const pin = shellSolid(cad, rod(10, 0, 20), 9.99, "none");
    expect(cad.isValid(pin)).toBe(true);
    expect(cad.subShapeCount(pin, "shell")).toBe(2);
  });
});

describe("gp33-119: a bore keeps its wall", () => {
  const screwBoss = () => turned([[0, 0], [4, 0], [4, 10], [2.5, 10], [2, 9.5], [2, 3.3], [0, 3.3]]);

  it.each([1.4, 1.9])("a screw boss with walls of %s mm, thicker than what stands round its bore", (wall) => {
    const solid = screwBoss();
    for (const open of ["none", "bottom"] as const) {
      let body: ShapeHandle;
      try {
        body = shellSolid(cad, solid, wall, open);
      } catch (error) {
        expect((error as Error).message).toBe(TOO_THICK_MESSAGE);
        continue;
      }
      expectSound(body);
      // The room beside the bore is all wall there.
      const beside = cad.common(solid, cad.cut(rod(5, 4, 9), rod(1.9, 3, 11)));
      expect(cad.getVolume(cad.cut(beside, body)), open).toBeLessThan(1e-3);
    }
    expectSound(shellSolid(cad, solid, 0.7, "bottom"));
  });

  it("a small pocket in the open top goes with the lid, as before", () => {
    const block = single(cad.cut(cad.makeBox(20, 20, 20), cad.translate(cad.makeBox(2, 2, 2), 9, 18, 9)));
    expect(cad.getVolume(shellSolid(cad, block, 4, "top"))).toBeCloseTo(8000 - 12 * 12 * 16, 3);
  });
});

describe("gp33-119: a hollowed body is drawn without gaps", () => {
  /** A stepped shaft as a file has it, moved in the design; the numbers matter to the last digit. */
  const shaft = (put: (x: number, y: number, z: number) => number[]): CadModifierMeshPart => {
    const points: number[][] = [];
    const indices: number[] = [];
    const rows = ([[0, 0], [20, 0], [20, 10], [12, 10], [12, 24], [0, 24]] as const).map(([r, y]) => Array.from({ length: 48 }, (_, i) => {
      if (r > 0 || i === 0) points.push([Math.fround(r * Math.cos((2 * Math.PI * i) / 48)), y, Math.fround(r * Math.sin((2 * Math.PI * i) / 48))]);
      return points.length - 1;
    }));
    for (let k = 0; k + 1 < rows.length; k += 1) for (let i = 0; i < 48; i += 1) {
      const j = (i + 1) % 48;
      const [a, b] = [rows[k], rows[k + 1]];
      for (const face of [[a[i], b[i], b[j]], [a[i], b[j], a[j]]]) if (new Set(face).size === 3) indices.push(...face);
    }
    return { positions: Float32Array.from(points.flatMap(([x, y, z]) => put(x, y, z))), indices: Uint32Array.from(indices), hole: false };
  };
  const [c, n] = [Math.cos((17 * Math.PI) / 180), Math.sin((17 * Math.PI) / 180)];

  // Its rounding is just as wide as the wall: a face of no width was left where the two meet.
  it.each([
    ["turned and moved", (x: number, y: number, z: number) => [x * c + z * n + 10.37, y, -x * n + z * c - 3.3]],
    ["upside down", (x: number, y: number, z: number) => [-x, 24 - y, z]],
  ] as const)("a stepped shaft from a file, %s", async (_, put) => {
    const rim = (await prepare(shaft(put))).filter((edge) => edge.points.every((value, i) => i % 3 !== 1 || Math.abs(value - 24) < 1e-3));
    const round = await preview({ kind: "fillet", edgeIds: rim.map((edge) => edge.id), amount: 1 });
    await prepare({ brep: round.brep, hole: false } as CadModifierMeshPart);
    const body = await hollowed(1, "top");
    expectSound(body);
    for (const fineness of [{ linearDeflection: 0.1, angularDeflection: 0.5 }, { linearDeflection: 0.05, angularDeflection: 0.2 }]) expect(drawn(body, fineness).open).toBe(0);
  });
});
