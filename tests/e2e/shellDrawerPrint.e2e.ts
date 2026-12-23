import { beforeAll, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { JSDOM } from "jsdom";
import type { ShellSide, WorkplaneShape } from "@/types/layerling";
import { SHELL_RAIL_KINDS } from "@/lib/shellRailLimits";
import { LID_DEFAULTS, lidForSolid } from "@/lib/lidTool";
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
  const turnedBox = (degrees: number, kind: (typeof SHELL_RAIL_KINDS)[number]): DrawerCase => ({
    original: bench.turned(bench.block(100, 40, 70), degrees),
    openings: ["top", "front"] as ShellSide[],
    edges: "sharp",
    rails: { kind, size: 4, angle: degrees },
    way: [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)],
  });

  it("is one closed mesh in a box turned by any angle", () => {
    for (const kind of SHELL_RAIL_KINDS) for (const degrees of [0, 15, 30, 35, 45, -20]) {
      const made = bench.fitted(turnedBox(degrees, kind));
      expect(made.overlap).toBeLessThan(0.05);
      expect(printCheckOpenMeshes([asShape(made.drawer)]).map(({ openEdges, nonManifoldEdges }) => ({ openEdges, nonManifoldEdges })), `${kind} at ${degrees}`).toEqual([]);
    }
  });

  it("has its whole plate, 0.8 mm thick, on every floor it stands on", () => {
    const up = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1] as const;
    for (const wall of [1.2, 1.6, 2, 2.35, 3]) for (const height of [40, 33.3, 27.1]) for (const more of [{ rails: { kind: "under", size: 4 } }, { rails: { kind: "sides", size: 4 } }, { drawer: { front: "flat" } }, { drawer: { knob: "bow" } }] as const) {
      const made = bench.fitted({ original: bench.block(100, height, 70), openings: ["top", "front"], wall, edges: "sharp", ...more } as DrawerCase);
      const standing = made.drawer.transform(up);
      const foot = standing.boundingBox().min[2];
      const area = (z: number) => standing.slice(foot + z).area();
      expect(area(0.76), `${wall} ${height} ${JSON.stringify(more)}`).toBeGreaterThan(area(0.1) * 0.99);
      expect(area(0.76)).toBeGreaterThan(4000);
      expect(area(1)).toBeLessThan(1500);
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

  it("stays whole and goes in below the latches a lid put onto the box, its front as well", () => {
    const original = bench.rounded(bench.block(100, 40, 70), 6, (edge) => Math.abs(edge.ymin - 40) < 0.01);
    for (const latches of [1, 2]) for (const kind of SHELL_RAIL_KINDS) for (const front of [undefined, "flat", "bevel"] as const) {
      const given: DrawerCase = { original, openings: ["top", "front"], rails: { kind, size: 4 }, drawer: { ...(front ? { front } : {}) } };
      const { body } = bench.boxFor(given);
      const lid = lidForSolid(bench.kernel, body, { ...LID_DEFAULTS, type: "plug", hinge: true, latches });
      if ("error" in lid) throw new Error(lid.error.code);
      const hardware = bench.kernel.Manifold.union([lid.hinge!.knuckles, lid.latch!.body]);
      const what = `${latches} latches, ${kind}, front ${front}`;
      const made = bench.fitted({ ...given, drawer: { ...given.drawer, also: body.add(hardware) } });
      expect(made.overlap, `${what}: the box in the way`).toBeLessThan(0.05);
      expect(bench.inTheWay(made.drawer, hardware, [0, 1]), `${what}: a latch in the way`).toBeLessThan(0.05);
      // The whole drawer, held on both sides, not what is left of it beside the latch.
      const bounds = made.drawer.boundingBox();
      expect(bounds.max[0] - bounds.min[0], what).toBeGreaterThan(85);
      expect(made.kept, `${what}: held between its rails`).toBeGreaterThan(1);
      expect(made.sound, what).toBe(true);
      expect(bounds.max[1], what).toBeLessThan(lid.latch!.body.boundingBox().min[1] + 6);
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
