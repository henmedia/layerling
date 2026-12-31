import { beforeAll, describe, expect, vi } from "vitest";
import { itOfPart } from "../unit/partOfTests";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";
import { SHELL_RAIL_KINDS } from "@/lib/shellRailLimits";
import { lidLatchOnBox } from "@/lib/lidGroup";
import { LID_DEFAULTS, LID_LATCH_STYLES, lidForSolid } from "@/lib/lidTool";
import { SHELL_INSERT_RULE } from "@/lib/shellInsert";
import { meshExportFile } from "@/lib/meshExportFile";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { printCheckOpenMeshes } from "@/lib/printCheck";
import { splitShapeFromWorldPositions } from "@/lib/modelSplit";
import { drawerBench, type DrawerBench, type DrawerCase, type BenchBody } from "./drawerBench";

/*
 * A drawer on rails goes into the files as well as into the box (counter-review of PR #2985): one sound mesh however the
 * box is turned, by the same check Check print makes, in the STEP file and in the 3MF. And its front keeps clear of what a
 * lid put onto the box, not only of the box.
 */
vi.mock("@/lib/brepKernel", async () => {
  const brep = await import("brepjs");
  const { OcctKernel } = await import("occt-wasm");
  const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
  let ready: Promise<typeof brep> | null = null;
  let raw: Awaited<ReturnType<typeof OcctKernel.init>> | null = null;
  return {
    occtKernel: () => raw,
    loadBrepWithOcct: () =>
      (ready ??= (async () => {
        const kernel = await OcctKernel.init({ wasm });
        raw = kernel;
        brep.registerKernel("occt-wasm", brep.OcctWasmAdapter.fromKernel(kernel));
        return brep;
      })()),
  };
});

if (typeof globalThis.DOMParser === "undefined") (globalThis as unknown as { DOMParser: unknown }).DOMParser = new JSDOM("").window.DOMParser;

const BOX = { id: "box", name: "Box", kind: "box", color: "#0098c7", x: 0, z: 0, size: 100, width: 100, depth: 70, height: 40, rotation: 0 } as WorkplaneShape;
const it = itOfPart([1, 4, 7]);

describe("a drawer on rails as a printed part (PR #2985)", () => {
  let bench: DrawerBench;
  beforeAll(async () => {
    bench = await drawerBench();
  });

  /** The drawer as the design keeps it: a mesh of its own. */
  function asShape(drawer: BenchBody): WorkplaneShape {
    const mesh = drawer.getMesh();
    const positions = Array.from(mesh.triVerts).flatMap((corner) => Array.from(mesh.vertProperties.slice(corner * mesh.numProp, corner * mesh.numProp + 3)));
    return splitShapeFromWorldPositions(BOX, positions, "drawer", "Drawer")!;
  }
  const blockByHeight = new Map<number, ReturnType<DrawerBench["block"]>>();
  const blockOf = (height: number) => {
    let shape = blockByHeight.get(height);
    if (!shape) {
      shape = bench.block(100, height, 70);
      blockByHeight.set(height, shape);
    }
    return shape;
  };
  const turnedByDegrees = new Map<number, ReturnType<DrawerBench["turned"]>>();
  const turnedBox = (degrees: number, kind: (typeof SHELL_RAIL_KINDS)[number]): DrawerCase => {
    let original = turnedByDegrees.get(degrees);
    if (!original) {
      original = bench.turned(blockOf(40), degrees);
      turnedByDegrees.set(degrees, original);
    }
    return {
      original,
      openings: ["top", "front"] as ShellSide[],
      edges: "sharp",
      rails: { kind, size: 4, angle: degrees },
      way: [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)],
    };
  };

  it("is one closed mesh in a box turned by any angle", () => {
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [0, 15, 30, 35, 45, -20]) {
      const made = bench.fitted(turnedBox(degrees, kind));
      expect(made.overlap).toBeLessThan(0.05);
      expect(printCheckOpenMeshes([asShape(made.drawer)]).map(({ openEdges, nonManifoldEdges }) => ({ openEdges, nonManifoldEdges })), `${kind} at ${degrees}`).toEqual([]);
    }
  });

  it.each([["today's rule", SHELL_INSERT_RULE], ["no rule, as in a design saved up to 1.212.0", undefined]])("has its whole plate, 0.8 mm thick, on every floor it stands on: by %s", (_by, rule) => {
    const up = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] as const;
    for (const wall of [1.2, 1.6, 2, 2.35, 3]) for (const height of [40, 33.3, 27.1]) {
      const original = blockOf(height);
      for (const more of [{ rails: { kind: "under", size: 4 } }, { rails: { kind: "sides", size: 4 } }, { drawer: { front: "flat" } }, { drawer: { knob: "bow" } }] as const) {
        const made = bench.fitted({ original, openings: ["top", "front"], wall, edges: "sharp", ...more, drawer: { ...("drawer" in more ? more.drawer : {}), rule } } as DrawerCase);
        const standing = made.drawer.transform(up);
        const foot = standing.boundingBox().min[2];
        const area = (z: number) => standing.slice(foot + z).area();
        expect(area(0.76), `${wall} ${height} ${JSON.stringify(more)}`).toBeGreaterThan(area(0.1) * 0.99);
        expect(area(0.76)).toBeGreaterThan(4000);
        expect(area(1)).toBeLessThan(1500);
      }
    }
  });

  it("goes into the STEP file and into the 3MF", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [0, 15, 45]) {
      const shape = asShape(bench.fitted(turnedBox(degrees, kind)).drawer);
      const step = await exportShapesToStep([shape]).catch((error: Error) => ({ exportedCount: 0, skipped: error.message }));
      expect({ exported: step.exportedCount, skipped: step.skipped }, `${kind} at ${degrees}`).toEqual({ exported: 1, skipped: [] });
      const file = await meshExportFile([shape], "3mf", "Drawer");
      expect(file.failed).toBe(0);
      const read = importedShapesFrom3mf("Drawer.3mf", file.bytes.buffer.slice(file.bytes.byteOffset, file.bytes.byteOffset + file.bytes.byteLength) as ArrayBuffer).shapes;
      expect(read).toHaveLength(1);
      expect(printCheckOpenMeshes(read), `${kind} at ${degrees}, 3MF`).toEqual([]);
    }
  });

  it("goes into the STEP file with every front and handle, turned by any angle", async () => {
    const { exportShapesToStep } = await import("@/lib/stepExport");
    const cases = [["sides", "flat", undefined, 15], ["sides", "bevel", undefined, 30], ["sides", "frame", undefined, 45], ["sides", undefined, undefined, 7], ["sides", "bevel", "bow", 45], ["under", "flat", undefined, -20], ["under", "flat", "notch", 15]] as const;
    for (const [kind, front, knob, degrees] of cases) {
      const given = turnedBox(degrees, kind);
      const made = bench.fitted({ ...given, drawer: { ...given.drawer, ...(front ? { front } : {}), ...(knob ? { knob } : {}) } });
      const what = `${kind}, front ${front}, handle ${knob}, at ${degrees}`;
      expect(made.overlap, what).toBeLessThan(0.05);
      const step = await exportShapesToStep([asShape(made.drawer)]).catch((error: Error) => ({ exportedCount: 0, skipped: error.message }));
      expect({ exported: step.exportedCount, skipped: step.skipped }, what).toEqual({ exported: 1, skipped: [] });
    }
  });

  it("has a front of full thickness however low it is", () => {
    const original = bench.block(100, 40, 70);
    for (const under of [6.2, 7, 8, 12]) {
      // What a lid put before the box's face.
      const hardware = bench.kernel.Manifold.cube([60, 8, 6]).translate([-30, under, 35]);
      const made = (front: "flat" | "bevel" | "frame") => bench.fitted({ original, openings: ["top", "front"], drawer: { front, hardware } }).drawer;
      const flat = made("flat").boundingBox();
      expect(flat.max[1], `below ${under}`).toBeLessThan(under);
      for (const front of ["bevel", "frame"] as const) {
        const drawer = made(front);
        expect(drawer.boundingBox().max[2], `${front} below ${under}`).toBeCloseTo(flat.max[2], 3);
        // In the middle of the front, half way up: 2 mm of it less a field at most.
        const low = flat.min[1];
        const probe = bench.kernel.Manifold.cube([1, 0.2, 10]).translate([20, low + (flat.max[1] - low) / 2 - 0.1, flat.max[2] - 1.99]);
        expect(drawer.intersect(probe).volume(), `${front} below ${under}`).toBeGreaterThan(front === "frame" ? 0.15 : 0.19);
      }
    }
  });

  it("goes in below every kind of latch and below a hinge at the front, or is refused", () => {
    const boxes = [
      { original: bench.rounded(bench.block(100, 40, 70), 6, (edge) => Math.abs(edge.ymin - 40) < 0.01), openings: ["top", "front"], type: "plug" },
      { original: bench.rounded(bench.block(100, 40, 70), 8, (edge) => Math.abs(edge.ymin - 40) < 0.01), openings: ["top", "front"], type: "plug" },
      { original: bench.block(100, 40, 70), openings: ["front"], type: "flat" },
    ] as const;
    const latches = [...LID_LATCH_STYLES.map((latchStyle) => ({ latchStyle, latches: latchStyle === "slider" ? 1 : 2 })), { hingeSide: "front" as const }];
    let fitted = 0;
    const floorOf = (drawer: BenchBody) => { const up = drawer.transform([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1]); return up.slice(up.boundingBox().min[2] + 0.4).area(); };
    for (const { original, openings, type } of boxes) {
      const base: DrawerCase = { original, openings: [...openings], rails: { kind: "under", size: 4 } };
      const { body } = bench.boxFor(base);
      const bareFloors = new Map<string, number>();
      for (const front of [undefined, "flat"] as const) {
        bareFloors.set(front ?? "", floorOf(bench.fitted({ ...base, drawer: front ? { front } : {} }).drawer));
      }
      for (const more of latches) {
        const lid = lidForSolid(bench.kernel, body, { ...LID_DEFAULTS, type, hinge: true, ...more });
        if ("error" in lid) throw new Error(`${JSON.stringify(more)}: ${lid.error.code}`);
        // The parts that are printed on the box as well.
        const loose = "latchStyle" in more && lidLatchOnBox(more.latchStyle) ? [lid.latch!.clips!] : [];
        const hardware = bench.kernel.Manifold.union([lid.hinge!.knuckles, ...(lid.latch ? [lid.latch.body] : []), ...loose]);
        for (const front of [undefined, "flat"] as const) {
          const given: DrawerCase = { ...base, drawer: front ? { front } : {} };
          const what = `${type}, ${JSON.stringify(more)}, front ${front}`;
          const made = bench.fitted({ ...given, drawer: { ...given.drawer, also: body, hardware } });
          fitted += 1;
          expect(made.overlap, `${what}: the box in the way`).toBeLessThan(0.05);
          expect(bench.inTheWay(made.drawer, hardware, [0, 1]), `${what}: hardware in the way`).toBeLessThan(0.05);
          expect(floorOf(made.drawer) / bareFloors.get(front ?? "")!, `${what}: a cleft`).toBeGreaterThan(0.97);
          expect(made.sound, what).toBe(true);
        }
      }
    }
    expect(fitted).toBe(48);
    // Nothing useful is left below it: refused with a reason.
    const low = bench.block(100, 20, 70);
    const wall = bench.kernel.Manifold.cube([40, 16, 6]).translate([-20, 3, 35]);
    const given: DrawerCase = { original: low, openings: ["front"], rails: { kind: "under", size: 4 } };
    expect(() => bench.fitted({ ...given, drawer: { also: bench.boxFor(given).body, hardware: wall } })).toThrow(/lipped|tooSmall|railNoRoom/);
  });

  it("stays whole and goes in below the latches a lid put onto the box, its front as well", () => {
    const original = bench.rounded(bench.block(100, 40, 70), 6, (edge) => Math.abs(edge.ymin - 40) < 0.01);
    for (const kind of SHELL_RAIL_KINDS) {
      const base: DrawerCase = { original, openings: ["top", "front"], rails: { kind, size: 4 } };
      const { body } = bench.boxFor(base);
      for (const latches of [1, 2]) {
        const lid = lidForSolid(bench.kernel, body, { ...LID_DEFAULTS, type: "plug", hinge: true, latches });
        if ("error" in lid) throw new Error(lid.error.code);
        const hardware = bench.kernel.Manifold.union([lid.hinge!.knuckles, lid.latch!.body]);
        const withHardware = body.add(hardware);
        const latchMinY = lid.latch!.body.boundingBox().min[1];
        for (const front of [undefined, "flat", "bevel"] as const) {
          const what = `${latches} latches, ${kind}, front ${front}`;
          const made = bench.fitted({ ...base, drawer: { ...(front ? { front } : {}), also: withHardware } });
          expect(made.overlap, `${what}: the box in the way`).toBeLessThan(0.05);
          expect(bench.inTheWay(made.drawer, hardware, [0, 1]), `${what}: a latch in the way`).toBeLessThan(0.05);
          // The whole drawer, held on both sides, not what is left of it beside the latch.
          const bounds = made.drawer.boundingBox();
          expect(bounds.max[0] - bounds.min[0], what).toBeGreaterThan(85);
          expect(made.kept, `${what}: held between its rails`).toBeGreaterThan(1);
          expect(made.sound, what).toBe(true);
          expect(bounds.max[1], what).toBeLessThan(latchMinY + 6);
        }
      }
    }
  });

  it("has a block behind its front that keeps clear of what stands beside its way out", () => {
    const original = bench.block(100, 40, 70);
    const { body } = bench.boxFor({ original, openings: ["top", "front"] });
    // Low in the mouth's corner, before the box's face: the drawer is narrower there, and the block as well.
    const post = bench.kernel.Manifold.cube([12, 8, 6]).translate([34, 6, 31]);
    const made = bench.fitted({ original, openings: ["top", "front"], drawer: { front: "flat", also: body.add(post) } });
    expect(bench.inTheWay(made.drawer, post, [0, 1])).toBeLessThan(0.05);
    expect(made.sound).toBe(true);
  });
});
