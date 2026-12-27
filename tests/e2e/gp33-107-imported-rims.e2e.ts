import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { JSDOM } from "jsdom";
import manifoldModule from "manifold-3d";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import type { CadModifierEdge, CadModifierMeshPart, CadModifierWorkerRequest, CadModifierWorkerResponse } from "@/lib/cadModifierTypes";
import { matchingEdgeIds } from "@/lib/edgeMatching";
import { meshForShape } from "@/lib/editorMeshCore";
import { exportMeshesToStl } from "@/lib/stlExport";
import { importedShapeFromStl } from "@/lib/stlImport";
import { exportMeshesTo3mf } from "@/lib/threemfExport";
import { importedShapesFrom3mf } from "@/lib/threemfImport";

/*
 * gp33-107: a cylinder exported as 3MF or STL and imported again often could not be rounded at its rim, at any size. Its
 * rim came out as two arcs, each laid through mesh points up to 0.00002 mm off the side, and the kernel's fillet did not
 * get round them. A refused treatment is now tried on the same body with its edges exactly on their surfaces. The body
 * the tool lists stays the one it always was: saved fillets name its edges by number.
 */

// A function, not only a constant: the mocks below are hoisted above it and may run while an import is still loading.
function occtDirectory() {
  return dirname(fileURLToPath(import.meta.resolve("occt-wasm")));
}

vi.mock("@/lib/cadModifierRuntime", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/cadModifierRuntime")>()),
  CAD_MODIFIER_RUNTIME_BASE: pathToFileURL(occtDirectory()).href,
}));
/** Set, the next body looked at counts as one whose faces do not mesh to meet: the group is then built a second time with its holes as facets. */
const meshing = vi.hoisted(() => ({ openOnce: false, looked: 0 }));
vi.mock("@/lib/cadInnerCorners", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/cadInnerCorners")>();
  return {
    ...original,
    openMeshEdges: (...args: Parameters<typeof original.openMeshEdges>) => {
      meshing.looked += 1;
      if (!meshing.openOnce) return original.openMeshEdges(...args);
      meshing.openOnce = false;
      return 9;
    },
  };
});
vi.mock("occt-wasm", async (importOriginal) => {
  const original = await importOriginal<typeof import("occt-wasm")>();
  const init = original.OcctKernel.init.bind(original.OcctKernel);
  original.OcctKernel.init = ((options: object) => init({ ...options, wasm: join(occtDirectory(), "occt-wasm.wasm") })) as typeof original.OcctKernel.init;
  return original;
});

type Self = { postMessage: (message: unknown) => void; onmessage: ((event: { data: CadModifierWorkerRequest }) => Promise<void>) | null };
const replies: CadModifierWorkerResponse[] = [];
const self: Self = { postMessage: (message) => replies.push(message as CadModifierWorkerResponse), onmessage: null };
(globalThis as unknown as { self: Self }).self = self;

let requestId = 0;
async function ask(request: Omit<CadModifierWorkerRequest, "requestId"> & { type: string }) {
  requestId += 1;
  const id = requestId;
  replies.length = 0;
  await self.onmessage!({ data: { ...request, requestId: id } as CadModifierWorkerRequest });
  const reply = replies.find((entry) => (entry as { requestId?: number }).requestId === id);
  if (!reply) throw new Error("no reply");
  if (reply.type === "error") throw new Error(reply.message);
  return reply;
}
async function prepare(parts: CadModifierMeshPart[], exact = false) {
  const ready = await ask({ type: "prepare", parts, sharpAngle: 25, ...(exact ? { exact: true } : {}) });
  if (ready.type !== "ready") throw new Error("not ready");
  return ready;
}
async function treated(kind: "fillet" | "chamfer", edgeIds: number[], amount: number) {
  const preview = await ask({ type: "preview", kind, edgeIds, amount, quality: "standard", chamferAngle: 45 });
  if (preview.type !== "preview") throw new Error("no preview");
  return preview;
}

type Point = [number, number, number];
type Mesh = { vertices: Point[]; faces: Point[] };

/** A profile (distance from the axis, height), outside to the right as it runs up, turned round the upright axis. */
function turned(profile: [number, number][], sides: number, closed = false): Mesh {
  const vertices: Point[] = [], faces: Point[] = [];
  const rows = profile.map(([r, y]) => Array.from({ length: sides }, (_, i) => {
    if (r === 0 && i > 0) return vertices.length - 1;
    const a = (2 * Math.PI * i) / sides;
    vertices.push([r * Math.cos(a), y, r * Math.sin(a)]);
    return vertices.length - 1;
  }));
  for (let k = 0; k < (closed ? rows.length : rows.length - 1); k += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides, a = rows[k], b = rows[(k + 1) % rows.length];
    for (const face of [[a[i], b[i], b[j]], [a[i], b[j], a[j]]] as Point[]) if (new Set(face).size === 3) faces.push(face);
  }
  return { vertices, faces };
}
function moved(mesh: Mesh, shift: Point, degrees: number): Mesh {
  const c = Math.cos((degrees * Math.PI) / 180), s = Math.sin((degrees * Math.PI) / 180);
  return { faces: mesh.faces, vertices: mesh.vertices.map(([x, y, z]) => [x * c + z * s + shift[0], y + shift[1], -x * s + z * c + shift[2]]) };
}
/** Written to a file and read again, as the edge tool gets it. */
function imported(mesh: Mesh, format: "3mf" | "stl"): CadModifierMeshPart {
  const bytes = format === "3mf" ? exportMeshesTo3mf([{ name: "Body", ...mesh }]) : null;
  const shape = bytes
    ? importedShapesFrom3mf("body.3mf", bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer).shapes[0]
    : importedShapeFromStl("body.stl", exportMeshesToStl([mesh]));
  const read = meshForShape(shape);
  return { positions: Float32Array.from(read.vertices.flat()), indices: Uint32Array.from(read.faces.flat()), hole: false };
}

/** The listed edges at the top (or bottom) that are round with this radius. */
function rim(edges: CadModifierEdge[], radius: number, end: "top" | "bottom" = "top") {
  const all = edges.flatMap((edge) => edge.points.filter((_, i) => i % 3 === 1));
  const level = end === "top" ? Math.max(...all) : Math.min(...all);
  return edges.filter(({ points }) => {
    const at = (share: number) => { const i = Math.floor((points.length / 3 - 1) * share) * 3; return [points[i], points[i + 1], points[i + 2]]; };
    const [a, b, c] = [at(0), at(0.33), at(0.67)];
    if ([a, b, c].some((p) => Math.abs(p[1] - level) > 1e-3)) return false;
    const side = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[2] - q[2]);
    const area = Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
    return area > 1e-3 && Math.abs((side(a, b) * side(b, c) * side(c, a)) / (4 * area) - radius) < radius * 0.02;
  }).map((edge) => edge.id);
}
/** Every edge with its number, the faces beside it and its course, as one short text. */
function edgesText(edges: CadModifierEdge[]) {
  const hash = createHash("sha256");
  for (const edge of edges) hash.update(`${edge.id};${edge.faceIds?.join(",")};${edge.selectable};${Array.from(edge.points, (v) => Math.round(v * 1e4) || 0).join(",")}\n`);
  return `${edges.length} edges ${hash.digest("hex").slice(0, 24)}`;
}

let cad: OcctKernel;
let plateWith: (what: "hole" | "boss", sides: number) => Mesh;
beforeAll(async () => {
  vi.stubGlobal("WebAssembly", WebAssembly);
  vi.stubGlobal("DOMParser", new JSDOM("").window.DOMParser);
  await import("@/workers/cadModifier.worker");
  cad = await OcctKernel.init({ wasm: join(occtDirectory(), "occt-wasm.wasm") });
  const wasm = await manifoldModule();
  wasm.setup();
  const { Manifold } = wasm;
  plateWith = (what, sides) => {
    const plate = Manifold.cube([60, 50, 8], true).translate([0, 0, 4]);
    const mesh = (what === "hole" ? plate.subtract(Manifold.cylinder(20, 10, 10, sides).translate([0, 0, -5])) : plate.add(Manifold.cylinder(18, 10, 10, sides))).getMesh();
    const vertices: Point[] = [], faces: Point[] = [];
    for (let i = 0; i < mesh.vertProperties.length; i += mesh.numProp) vertices.push([mesh.vertProperties[i], mesh.vertProperties[i + 2], -mesh.vertProperties[i + 1]]);
    for (let i = 0; i < mesh.triVerts.length; i += 3) faces.push([mesh.triVerts[i], mesh.triVerts[i + 1], mesh.triVerts[i + 2]]);
    return { vertices, faces };
  };
});

const CYLINDER: [number, number][] = [[0, 0], [20, 0], [20, 24], [0, 24]];

/** What a rounding or bevel of a rim takes off (or, round a hole, off the plate): the corner's area turned round the axis. */
function rimVolume(kind: "fillet" | "chamfer", radius: number, size: number, outside: boolean) {
  const side = outside ? -1 : 1;
  const triangle = Math.PI * 2 * (radius + (side * size) / 3) * (size * size) / 2;
  if (kind === "chamfer") return triangle;
  const square = Math.PI * 2 * (radius + (side * size) / 2) * size * size;
  const quarter = (Math.PI * size * size) / 4;
  return square - Math.PI * 2 * (radius + side * (size - (4 * size) / (3 * Math.PI))) * quarter;
}

describe("gp33-107: the round rims of an imported body", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["a cylinder of 48 sides from a 3MF", () => imported(turned(CYLINDER, 48), "3mf"), 20, Math.PI * 400 * 24, true],
    ["a cylinder of 128 sides, turned", () => imported(moved(turned(CYLINDER, 128), [0, 0, 0], 17), "3mf"), 20, Math.PI * 400 * 24, true],
    ["a cylinder of 128 sides from an STL", () => imported(turned(CYLINDER, 128), "stl"), 20, Math.PI * 400 * 24, true],
    ["a cylinder whose top is divided by a painted circle", () => imported(turned([[0, 0], [20, 0], [20, 24], [8, 24], [0, 24]], 48), "3mf"), 20, Math.PI * 400 * 24, true],
    ["a tube, its outer rim", () => imported(turned([[12, 0], [20, 0], [20, 24], [12, 24]], 64, true), "3mf"), 20, Math.PI * (400 - 144) * 24, true],
    ["a tube, its inner rim", () => imported(turned([[12, 0], [20, 0], [20, 24], [12, 24]], 64, true), "3mf"), 12, Math.PI * (400 - 144) * 24, false],
    ["a round hole of 48 sides in a plate", () => imported(plateWith("hole", 48), "3mf"), 10, 60 * 50 * 8 - Math.PI * 100 * 8, false],
    ["a boss of 24 sides on a plate", () => imported(plateWith("boss", 24), "stl"), 10, 60 * 50 * 8 + Math.PI * 100 * 10, true],
    ["a boss of 16 sides on a plate", () => imported(plateWith("boss", 16), "3mf"), 10, 60 * 50 * 8 + Math.PI * 100 * 10, true],
  ] as const)("rounds and bevels %s", async (_, make, radius, volume, outside) => {
    const ready = await prepare([make()]);
    const ids = rim(ready.edges, radius);
    // Two arcs, as it always was: the numbers of saved fillets count them.
    expect(ids).toHaveLength(2);
    for (const kind of ["fillet", "chamfer"] as const) for (const picked of [ids, [ids[1]]]) {
      const preview = await treated(kind, picked, 3);
      const body = cad.fromBREP(preview.brep);
      expect(cad.isValid(body)).toBe(true);
      expect(Math.abs(cad.getVolume(body) - (volume - rimVolume(kind, radius, 3, outside)))).toBeLessThan(volume * 2e-5);
    }
  });

  it("rounds both ends of a cylinder, and the rim of one with a hole cut into it", async () => {
    const part = imported(turned(CYLINDER, 64), "3mf");
    const both = await prepare([part]);
    const preview = await treated("fillet", [...rim(both.edges, 20), ...rim(both.edges, 20, "bottom")], 3);
    expect(cad.getVolume(cad.fromBREP(preview.brep))).toBeCloseTo(Math.PI * 400 * 24 - 2 * rimVolume("fillet", 20, 3, true), 0);

    // An import stands at (10, -10).
    const bored = await prepare([part, { primitive: { kind: "cylinder", radius: 5, width: 10, depth: 10, height: 60, transform: [1, 0, 0, 10, 0, 1, 0, 0, 0, 0, 1, -10] }, hole: true }]);
    const bore = await treated("chamfer", rim(bored.edges, 20), 2);
    expect(cad.getVolume(cad.fromBREP(bore.brep))).toBeCloseTo(Math.PI * (400 - 25) * 24 - rimVolume("chamfer", 20, 2, true), 0);
  });

  it("finds the largest size that fits on such a rim", async () => {
    const ready = await prepare([imported(turned(CYLINDER, 48), "3mf")]);
    const found = await ask({ type: "largest", kind: "fillet", edgeIds: rim(ready.edges, 20), amount: 60, chamferAngle: 45 });
    if (found.type !== "largest") throw new Error("no answer");
    expect(found.amount).toBeGreaterThan(15);
    // The held body is the listed one again.
    await treated("fillet", rim(ready.edges, 20), 3);
  });

  it("lists the edges it always listed, before and after a treatment on the exact edges", async () => {
    const parts = {
      cylinder: imported(turned(CYLINDER, 48), "3mf"),
      coarse: imported(turned(CYLINDER, 16), "3mf"),
      tube: imported(turned([[12, 0], [20, 0], [20, 24], [12, 24]], 64, true), "stl"),
      hole: imported(plateWith("hole", 48), "3mf"),
    };
    const listed: Record<string, string> = {};
    for (const [name, part] of Object.entries(parts)) {
      const ready = await prepare([part]);
      listed[name] = edgesText(ready.edges);
      await treated("fillet", rim(ready.edges, name === "hole" ? 10 : 20), 1);
      expect(edgesText((await prepare([part])).edges)).toBe(listed[name]);
    }
    // Taken from the code before the change.
    expect(listed).toEqual({
      cylinder: "5 edges e3c4d6f9f5c4962ed7bff652",
      coarse: "5 edges 95956395aae22d72c730e445",
      tube: "10 edges fa46841a88002a4e5d5c36aa",
      hole: "17 edges e6ec076c42f95bacd51a15fc",
    });
  });

  it.each([16, 48])("makes a cylinder of %i sides exact with whole circles for rims, that round", async (sides) => {
    await prepare([imported(turned(CYLINDER, sides), "3mf")], true);
    const made = await ask({ type: "preview", kind: "exact", edgeIds: [], amount: 1, quality: "standard", chamferAngle: 45 });
    if (made.type !== "preview") throw new Error("no preview");
    const body = cad.fromBREP(made.brep);
    const areas = cad.getSubShapes(body, "face").filter((face: ShapeHandle) => cad.surfaceType(face) === "plane").map((face) => cad.getSurfaceArea(face));
    expect(areas).toHaveLength(2);
    for (const area of areas) expect(area).toBeCloseTo(Math.PI * 400, 2);
    const ready = await prepare([{ brep: made.brep, hole: false }]);
    expect(ready.edges).toHaveLength(3);
    const preview = await treated("fillet", rim(ready.edges, 20), 3);
    expect(cad.getVolume(cad.fromBREP(preview.brep))).toBeCloseTo(Math.PI * 400 * 24 - rimVolume("fillet", 20, 3, true), 0);
  });

  it.each([
    ["boss", 48, "top"],
    ["hole", 48, "top"],
    ["hole", 16, "bottom"],
  ] as const)("a later rounding keeps the whole rim of a %s of %i sides when the body changes between one circle and two arcs", async (what, sides, end) => {
    const part = imported(plateWith(what, sides), "3mf");
    const arcs = (await prepare([part])).edges;
    await prepare([part], true);
    const made = await ask({ type: "preview", kind: "exact", edgeIds: [], amount: 1, quality: "standard", chamferAngle: 45 });
    if (made.type !== "preview") throw new Error("no preview");
    const circles = (await prepare([{ brep: made.brep, hole: false }])).edges;
    const all = (edges: CadModifierEdge[]) => edges.map(({ id }) => id);
    const [two, one] = [rim(arcs, 10, end), rim(circles, 10, end)];
    expect([two.length, one.length]).toEqual([2, 1]);
    for (const along of [true, false]) {
      expect(matchingEdgeIds(circles, one, arcs, all(arcs), along)?.sort()).toEqual([...two].sort());
      expect(matchingEdgeIds(arcs, two, circles, all(circles), along)).toEqual(one);
    }
  });

  describe("when the kernel crashes over the exact edges", () => {
    const crash = () => new WebAssembly.RuntimeError("memory access out of bounds");
    /** The next `times` fillets over one whole circle crash: only the body with exact edges has one. */
    const crashOnCircles = (times: number) => {
      const fillet = OcctKernel.prototype.fillet;
      let left = times;
      return vi.spyOn(OcctKernel.prototype, "fillet").mockImplementation(function (this: OcctKernel, ...args) {
        const { first, last } = this.curveParameters(args[1][0]);
        if (left > 0 && args[1].length === 1 && last - first > 6.28) {
          left -= 1;
          throw crash();
        }
        return fillet.apply(this, args);
      });
    };

    it("goes on looking for the largest size on the same body", async () => {
      const ready = await prepare([imported(turned(CYLINDER, 48), "3mf")]);
      const picked = rim(ready.edges, 20);
      const largest = async () => {
        const found = await ask({ type: "largest", kind: "fillet", edgeIds: picked, amount: 30, chamferAngle: 45 });
        return found.type === "largest" ? found.amount : null;
      };
      const wanted = await largest();
      expect(wanted).toBeGreaterThan(15);
      const spy = crashOnCircles(1);
      const found = await largest();
      spy.mockRestore();
      expect(found).not.toBeNull();
      // The size that crashed counts as one that does not fit.
      expect(found).toBeGreaterThan(10);
      expect(found).toBeLessThanOrEqual(wanted!);
      await treated("fillet", picked, 3);
    });

    it("refuses as the listed body did, and the tool stays ready", async () => {
      const ready = await prepare([imported(turned(CYLINDER, 48), "3mf")]);
      const picked = rim(ready.edges, 20);
      const spy = crashOnCircles(1);
      await expect(treated("fillet", picked, 3)).rejects.toThrow("cannot be filleted together");
      spy.mockRestore();
      await treated("fillet", picked, 3);
    });
  });

  it("does not build a body a second time that took long to build, also when it was kept from before", async () => {
    // A size of its own: no other test has it kept.
    const part = imported(turned([[0, 0], [20, 0], [20, 25], [0, 25]], 48), "3mf");
    const now = performance.now.bind(performance);
    let late = 0;
    const clock = vi.spyOn(performance, "now").mockImplementation(() => now() + late);
    const unify = OcctKernel.prototype.unifySameDomain;
    const slow = vi.spyOn(OcctKernel.prototype, "unifySameDomain").mockImplementation(function (this: OcctKernel, ...args) {
      late += 6_000;
      return unify.apply(this, args);
    });
    try {
      await prepare([part]);
      expect(late).toBeGreaterThan(0);
      slow.mockRestore();
      const again = await prepare([part]);
      await expect(treated("fillet", rim(again.edges, 20), 3)).rejects.toThrow("cannot be filleted together");
    } finally {
      slow.mockRestore();
      clock.mockRestore();
    }
  });

  describe("where the kernel takes long to refuse a chamfer", () => {
    const whole = (cad: OcctKernel, edge: ShapeHandle) => {
      const { first, last } = cad.curveParameters(edge);
      return last - first > 6.28;
    };
    /**
     * A clock that only moves on by what each refusal is said to have taken: the load of the computer has no part in it.
     * With `circlesToo` whole circles, which only the body with exact edges has, are refused as well.
     */
    const refusalsTaking = (ms: number, circlesToo = false) => {
      let now = 1_000;
      vi.spyOn(performance, "now").mockImplementation(() => now);
      const refused = { arcs: 0, circles: 0 };
      const chamfer = OcctKernel.prototype.chamfer;
      vi.spyOn(OcctKernel.prototype, "chamfer").mockImplementation(function (this: OcctKernel, ...args) {
        const circle = whole(this, args[1][0]);
        try {
          if (circle && circlesToo) throw new Error("chamfer: operation failed");
          return chamfer.apply(this, args);
        } catch (error) {
          now += ms;
          refused[circle ? "circles" : "arcs"] += 1;
          throw error;
        }
      });
      return refused;
    };
    // Turned, each its own way: no other test has the body with exact edges kept.
    const boss = (degrees: number) => imported(moved(plateWith("boss", 16), [0, 0, 0], degrees), "3mf");

    it("still takes half the rim of a boss of 16 sides on the exact edges", async () => {
      const ready = await prepare([boss(20)]);
      // A second and a quarter each on an idle computer.
      const refused = refusalsTaking(4_500);
      const preview = await treated("chamfer", [rim(ready.edges, 10)[1]], 3);
      expect(refused).toEqual({ arcs: 4, circles: 0 });
      const volume = 60 * 50 * 8 + Math.PI * 100 * 10;
      expect(Math.abs(cad.getVolume(cad.fromBREP(preview.brep)) - (volume - rimVolume("chamfer", 10, 3, true)))).toBeLessThan(volume * 2e-5);
    });

    it("asks the exact edges only once then, so the answer comes before the page gives up", async () => {
      const ready = await prepare([boss(40)]);
      const refused = refusalsTaking(4_500, true);
      const asked = performance.now();
      await expect(treated("chamfer", [rim(ready.edges, 10)[1]], 3)).rejects.toThrow("cannot be chamfered together");
      expect(refused).toEqual({ arcs: 4, circles: 1 });
      expect(performance.now() - asked).toBeLessThanOrEqual(25_000);
    });

    it("leaves it at the refusal where that took most of the time the page waits", async () => {
      const ready = await prepare([boss(60)]);
      const refused = refusalsTaking(6_000);
      const sewn = vi.spyOn(OcctKernel.prototype, "sewAndSolidify");
      await expect(treated("chamfer", [rim(ready.edges, 10)[1]], 3)).rejects.toThrow("cannot be chamfered together");
      expect(refused).toEqual({ arcs: 4, circles: 0 });
      expect(sewn).not.toHaveBeenCalled();
    });
  });

  it("lets go of the points it looks the picked edges up with at once (gp33-124)", async () => {
    const ready = await prepare([imported(moved(turned(CYLINDER, 64), [0, 0, 0], 64), "3mf")]);
    const made = vi.spyOn(OcctKernel.prototype, "makeVertex");
    const release = vi.spyOn(OcctKernel.prototype, "release");
    try {
      await treated("fillet", rim(ready.edges, 20).slice(0, 2), 3);
      const points = made.mock.results.map((result) => result.value);
      expect(points.length).toBeGreaterThan(0);
      const letGo = new Set(release.mock.calls.map(([handle]) => handle));
      expect(points.filter((point) => !letGo.has(point))).toEqual([]);
    } finally {
      made.mockRestore();
      release.mockRestore();
    }
  });

  it("counts the time of the try that is taken, not of both, where a group is built twice", async () => {
    const part = imported(turned([[0, 0], [20, 0], [20, 26], [0, 26]], 48), "3mf");
    const bore = { ...imported(moved(turned([[0, 0], [5, 0], [5, 40], [0, 40]], 48), [0, 0, 0], 0), "3mf"), hole: true };
    // Through the body, not level with its ends.
    bore.positions = bore.positions!.map((value, index) => (index % 3 === 1 ? value - 5 : value));
    const now = performance.now.bind(performance);
    let late = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now() + late);
    const sew = OcctKernel.prototype.sewAndSolidify;
    // The first solid built is the cylinder's: 3 s, which leaves room for a second build, twice that does not.
    vi.spyOn(OcctKernel.prototype, "sewAndSolidify").mockImplementation(function (this: OcctKernel, ...args) {
      if (late === 0) late = 3_000;
      return sew.apply(this, args);
    });
    for (let round = 0; round < 2; round += 1) {
      meshing.openOnce = true;
      meshing.looked = 0;
      const ready = await prepare([part, bore]);
      expect(late).toBe(3_000);
      expect(meshing.looked).toBeGreaterThan(1);
      const preview = await treated("fillet", rim(ready.edges, 20), 3);
      expect(cad.getVolume(cad.fromBREP(preview.brep))).toBeCloseTo(Math.PI * (400 - 25) * 26 - rimVolume("fillet", 20, 3, true), -1);
    }
  });
});
