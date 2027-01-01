import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import Manifold from "manifold-3d";
import { BoxGeometry } from "three";
import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { cutHoldsByMesh, hasWrittenOutWall, joinHoldsByMesh } from "@/lib/stepMeshProof";
import type { WorkplaneShape } from "@/types/layerling";
import { forgetManifoldRuntime, rememberManifoldRuntime } from "@/lib/manifoldHandle";

/*
 * Audit gp55-42: the cut and the join of a body with a free wall moved by growing it were no longer held against what they
 * should be, as the kernel takes most of a minute for each volume of it. A hole the kernel did not make, a piece it lost or a
 * part it left out went into the STEP file without a word. They are now looked at by their meshes.
 */

type Brep = typeof import("brepjs");
type Solid = Parameters<Brep["cutAll"]>[0];

vi.mock("@/lib/brepKernel", async () => {
  // An object of its own, so that a test can put another cut in.
  const brep = { ...(await import("brepjs")) };
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: OcctKernel | null = null;
  return {
    occtKernel: () => raw,
    dropOcctKernel: () => undefined,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        raw = await OcctKernel.init({ wasm });
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(raw));
        return brep;
      })()),
  };
});

let brep: Brep;
let cad: OcctKernel;
let runtime: Awaited<ReturnType<typeof Manifold>>;
let block: WorkplaneShape;

/** An upright block, 44 x 34 x 30 mm with its back wall a free curve, as growing it by 2 mm left it. */
async function grownBlock(): Promise<WorkplaneShape> {
  const { offsetSolid } = await import("@/lib/cadShell");
  const wall = cad.makeBSplineEdge([-20, 0, 15, -8, 0, 24, 8, 0, 8, 20, 0, 15], [], [0, 1], [4, 4], 3);
  const line = (a: [number, number], b: [number, number]) => cad.makeLineEdge({ x: a[0], y: 0, z: a[1] }, { x: b[0], y: 0, z: b[1] });
  const outline = cad.makeWire([wall, line([20, 15], [20, -15]), line([20, -15], [-20, -15]), line([-20, -15], [-20, 15])]);
  const body = offsetSolid(cad, cad.extrude(cad.makeFace(outline), 0, 30, 0), 2, false, "sharp");
  const box = cad.getBoundingBox(body);
  const [width, depth, height] = [box.xmax - box.xmin, box.zmax - box.zmin, box.ymax - box.ymin];
  const [x, z] = [(box.xmin + box.xmax) / 2, (box.zmin + box.zmax) / 2];
  const { positions, indices } = cad.tessellate(cad.copy(body), { linearDeflection: 0.05, angularDeflection: 0.2 });
  return {
    id: "block", name: "Block", kind: "mesh", color: "#0098c7", x, z, elevation: box.ymin, size: Math.max(width, depth), width, depth, height, rotation: 0,
    cadBrep: cad.toBREP(body),
    cadBrepFrame: { x, z, elevation: box.ymin, width, depth, height },
    importedMesh: { positions: Array.from(positions, (value, at) => value - [x, box.ymin, z][at % 3]), indices: Array.from(indices), baseWidth: width, baseDepth: depth, baseHeight: height, triangleCount: indices.length / 3 },
  } as unknown as WorkplaneShape;
}

const bore = (x = 0): WorkplaneShape => ({ id: `hole${x}`, name: "Hole", kind: "cylinder", color: "#0098c7", x, z: 0, elevation: -10, size: 6, width: 6, depth: 6, height: 60, rotation: 0, hole: true }) as WorkplaneShape;
const post = (): WorkplaneShape => ({ id: "post", name: "Post", kind: "cylinder", color: "#0098c7", x: 0, z: 0, elevation: 25, size: 6, width: 6, depth: 6, height: 20, rotation: 0 }) as WorkplaneShape;
const grouped = (...parts: WorkplaneShape[]) => ({ ...block, id: "group", name: "Group", kind: "group", cadBrep: undefined, cadBrepFrame: undefined, importedMesh: undefined, multicolor: false, groupedShapes: [block, ...parts] }) as WorkplaneShape;

async function exported(...shapes: WorkplaneShape[]) {
  const { exportShapesToStep } = await import("@/lib/stepExport");
  const { blob, skipped } = await exportShapesToStep(shapes);
  const text = await blob.text();
  return {
    skipped: skipped.map(({ name, code }) => ({ name, code })),
    solids: text.match(/MANIFOLD_SOLID_BREP/g)?.length ?? 0,
    faces: text.match(/ADVANCED_FACE/g)?.length ?? 0,
    bores: text.match(/CYLINDRICAL_SURFACE/g)?.length ?? 0,
  };
}

/** The kernel hands back another body for the first cut or join of an export, valid and without a word. */
async function withWrong<T>(name: "cutAll" | "fuseAll", wrong: (real: Brep[typeof name], args: never[]) => unknown, run: () => Promise<T>): Promise<T> {
  const held = brep as unknown as Record<string, unknown>;
  const real = brep[name];
  held[name] = (...args: never[]) => wrong(real, args);
  try {
    return await run();
  } finally {
    held[name] = real;
  }
}

describe("a cut or join of a body with a moved free wall that went wrong", () => {
  beforeAll(async () => {
    const { loadBrepWithOcct, occtKernel } = await import("@/lib/brepKernel");
    brep = (await loadBrepWithOcct()) as unknown as Brep;
    cad = occtKernel()!;
    runtime = await Manifold();
    runtime.setup();
    rememberManifoldRuntime(runtime);
    block = await grownBlock();
  });
  afterEach(() => vi.restoreAllMocks());

  describe("by its meshes", () => {
    const proof = () => ({ until: Infinity, left: Infinity });
    const upright = (radius: number, x: number, from: number, height: number) => cad.translate(cad.transform(cad.makeCylinder(radius, height), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]), x, from, 0);
    const cut = (body: ShapeHandle, ...tools: ShapeHandle[]) => cad.cutAll(cad.copy(body), tools.map((tool) => cad.copy(tool)));
    let body: ShapeHandle;
    beforeAll(() => {
      // As the export writes it out (withoutStepOffsetGeometry).
      body = cad.generalTransform(cad.fromBREP(block.cadBrep!), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
      // However busy the computer is: the clock stands still.
      vi.spyOn(performance, "now").mockReturnValue(0);
    });

    it("knows such a body", () => {
      expect(hasWrittenOutWall(cad, [body])).toBe(true);
      expect(hasWrittenOutWall(cad, [cad.makeBox(1, 2, 3)])).toBe(false);
    });

    it("tells a right cut from one without its hole, with half of it, or with a piece of the body gone", () => {
      vi.spyOn(performance, "now").mockReturnValue(0);
      const [wide, thin] = [upright(3, 0, -10, 60), upright(0.4, 10, -10, 60)];
      const holds = (made: ShapeHandle, ...holes: ShapeHandle[]) => cutHoldsByMesh(cad, body, holes, made, proof());
      expect(holds(cut(body, wide), wide)).toBe(true);
      expect(holds(cut(body, wide, thin), wide, thin)).toBe(true);
      // Half a millimetre into the free wall, all the way along.
      const grazing = cad.translate(wide, 0, 0, 20);
      expect(holds(cut(body, grazing), grazing)).toBe(true);
      expect(holds(cad.copy(body), wide)).toBe(false);
      expect(holds(cut(body, wide), wide, thin)).toBe(false);
      expect(holds(cut(body, upright(3, 0, -10, 25)), wide)).toBe(false);
      expect(holds(cut(body, wide, cad.translate(cad.makeBox(7.4, 7.4, 7.4), 8, -3, -4)), wide)).toBe(false);
      // Nothing left at all.
      expect(holds(cut(body, cad.translate(cad.makeBox(200, 200, 200), -100, -100, -100)), wide)).toBe(false);
    });

    it("tells a join that left a body out", () => {
      vi.spyOn(performance, "now").mockReturnValue(0);
      const stud = upright(3, 0, 25, 20);
      const joined = cad.fuseAll([cad.copy(body), cad.copy(stud)]);
      expect(joinHoldsByMesh(cad, [body, stud], joined, proof())).toBe(true);
      expect(joinHoldsByMesh(cad, [body, stud], body, proof())).toBe(false);
      expect(joinHoldsByMesh(cad, [body, stud], stud, proof())).toBe(false);
    });

    it("says nothing without time or without Manifold", () => {
      const wide = upright(3, 0, -10, 60);
      const now = vi.spyOn(performance, "now").mockReturnValue(0);
      expect(cutHoldsByMesh(cad, body, [wide], cad.copy(body), { until: -1, left: Infinity })).toBeNull();
      expect(cutHoldsByMesh(cad, body, [wide], cad.copy(body), { until: Infinity, left: -1 })).toBeNull();
      let clock = 0;
      now.mockImplementation(() => (clock += 1500));
      const spent = { until: Infinity, left: 10_000 };
      expect(cutHoldsByMesh(cad, body, [wide], cad.copy(body), spent)).toBeNull();
      expect(spent.left).toBeLessThan(10_000);
      now.mockReturnValue(0);
      forgetManifoldRuntime();
      try {
        expect(cutHoldsByMesh(cad, body, [wide], cad.copy(body), proof())).toBeNull();
      } finally {
        rememberManifoldRuntime(runtime);
      }
    });
  });

  describe("in the STEP export", () => {
    const uncut = (_real: unknown, [body]: Solid[]) => brep.clone(body as never);
    // However busy the computer is, each look has the time it needs.
    const calm = () => vi.spyOn(performance, "now").mockReturnValue(0);

    it("makes a hole the kernel missed", async () => {
      calm();
      const { skipped, solids, bores } = await withWrong("cutAll", uncut as never, () => exported(grouped(bore())));
      expect({ skipped, solids, bores }).toEqual({ skipped: [], solids: 1, bores: 1 });
    });

    it("says so where no other way makes the hole either", async () => {
      calm();
      vi.spyOn(cad, "booleanOp").mockImplementation(() => { throw new Error("does not cut"); });
      vi.spyOn(cad, "cut").mockImplementation((body) => cad.copy(body));
      const { skipped, solids, bores } = await withWrong("cutAll", uncut as never, () => exported(grouped(bore())));
      expect({ skipped, solids, bores }).toEqual({ skipped: [{ name: "Block", code: "holeCut" }], solids: 1, bores: 0 });
    });

    it("joins a part the kernel left out, or keeps it as a body of its own", async () => {
      calm();
      const first = (_real: unknown, [bodies]: Solid[][]) => brep.clone(bodies[0] as never);
      const joined = await withWrong("fuseAll", first as never, () => exported(grouped(post())));
      expect({ solids: joined.solids, bores: joined.bores }).toEqual({ solids: 1, bores: 1 });
      // The six of the block, and the wall and the top of the post.
      expect(joined.faces).toBe(8);
      vi.spyOn(cad, "booleanOp").mockImplementation(() => { throw new Error("does not join"); });
      vi.spyOn(cad, "fuse").mockImplementation((body) => cad.copy(body));
      const apart = await withWrong("fuseAll", first as never, () => exported(grouped(post())));
      expect({ solids: apart.solids, bores: apart.bores }).toEqual({ solids: 2, bores: 1 });
    });

    it("joins with play at once where the plain fuse loses the part without a word (GP55-47)", async () => {
      calm();
      const first = (_real: unknown, [bodies]: Solid[][]) => brep.clone(bodies[0] as never);
      vi.spyOn(cad, "fuse").mockImplementation((body) => cad.copy(body));
      const { solids, bores } = await withWrong("fuseAll", first as never, () => exported(grouped(post())));
      expect({ solids, bores }).toEqual({ solids: 1, bores: 1 });
    });

    const meshHole = () => {
      const positions = Array.from(new BoxGeometry(60, 10, 10).toNonIndexed().translate(0, 5, 0).attributes.position.array);
      return {
        id: "mesh-hole", name: "Mesh hole", kind: "mesh", color: "#0098c7", x: 0, z: 0, elevation: 10, size: 60, width: 60, depth: 10, height: 10, rotation: 0, hole: true,
        importedMesh: { positions, baseWidth: 60, baseDepth: 10, baseHeight: 10, triangleCount: positions.length / 9 },
      } as unknown as WorkplaneShape;
    };

    it("keeps the file where a hole made from a mesh fails at two such bodies (GP55-47)", async () => {
      calm();
      const hole = meshHole();
      // Only from the first cut on: the hole itself is built with the same calls.
      const fails = () => {
        vi.spyOn(cad, "booleanOp").mockImplementation(() => { throw new Error("does not cut"); });
        vi.spyOn(cad, "cut").mockImplementation(() => { throw new Error("does not cut"); });
        return { ok: false, error: new Error("does not cut") };
      };
      const { skipped, solids } = await withWrong("cutAll", fails as never, () => exported({ ...block, id: "left", name: "Left", x: -24 }, { ...block, id: "right", name: "Right", x: 24 }, hole));
      expect(solids).toBe(2);
      expect(skipped.map(({ name }) => name)).toContain("Mesh hole");
    });

    it("still looks at the second body where the hole made from a mesh failed at the first only (GP55-47)", async () => {
      calm();
      const [realBool, realCut] = [cad.booleanOp.bind(cad), cad.cut.bind(cad)];
      let call = 0;
      const first = (_real: unknown, [body]: Solid[]) => {
        call += 1;
        // The second body comes back uncut without a word.
        if (call > 1) return brep.clone(body as never);
        vi.spyOn(cad, "booleanOp").mockImplementation((...args) => { if (call === 1) throw new Error("does not cut"); return realBool(...args); });
        vi.spyOn(cad, "cut").mockImplementation((...args) => { if (call === 1) throw new Error("does not cut"); return realCut(...args); });
        return { ok: false, error: new Error("does not cut") };
      };
      const { skipped, solids, faces } = await withWrong("cutAll", first as never, () => exported({ ...block, id: "left", name: "Left", x: -24 }, { ...block, id: "right", name: "Right", x: 24 }, meshHole()));
      expect(solids).toBe(2);
      expect(skipped.map(({ name }) => name)).toEqual(["Mesh hole"]);
      // Six of a block each; the hole adds its own to the second.
      expect(faces).toBeGreaterThan(12);
    });

    it("leaves a right cut as it is", async () => {
      calm();
      const booleanOp = vi.spyOn(cad, "booleanOp");
      const { skipped, solids, bores } = await exported(grouped(bore()));
      expect({ skipped, solids, bores }).toEqual({ skipped: [], solids: 1, bores: 1 });
      expect(booleanOp).not.toHaveBeenCalled();
    });
  });
});
