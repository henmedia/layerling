import { readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cylinderWrappedShapes, separateShapeParts, trianglesToWrap } from "@/components/LayerlingEditor";
import { buildHullShapeFromSelection, buildIntersectionShapeFromSelection, exportBodiesWithLooseHoles } from "@/lib/editorBooleans";
import { clearUnplacedMeshCache, getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { wholeOnThePage } from "@/lib/geometryWorker";
import { setLanguage } from "@/lib/i18n";
import { deformKeepingZones, scaleShapesByPercentKeepingZones } from "@/lib/keepShapeZone";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { forgetManifoldRuntime, forgetStandIns, loadedManifoldRuntime, manifoldFaults, measuredForView, standInsSince } from "@/lib/manifoldHandle";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { storesStandIn } from "@/lib/standInStored";
import { surfaceTextureInput, surfaceTextureMaskOf } from "@/lib/surfaceTextureShape";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold } from "./breakManifold";

/*
 * What a tool on the page stores of a body the kernel broke on (Antigravity, round 9 of the final acceptance): the body as
 * it is, or an error and nothing. Never the one that only stands in for it, without a word.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
vi.setConfig({ testTimeout: 60_000 });

const body = (kind: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === kind)!, { x: 0, z: 0 }), id: `kept-${kind}`, ...fields } as WorkplaneShape);
const box = (id: string, size: number, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size, width: size, depth: size, height: size, rotation: 0, ...fields } as WorkplaneShape);

const BODIES: Array<[string, () => WorkplaneShape]> = [
  ["double pipe clamp", () => body("pipeClamp", { pipeClampParts: "twoHalves", pipeClampDiameter2: 20 })],
  ["braille", () => body("braille")],
  ["caged ladder", () => body("cagedLadder")],
  ["box frame", () => body("roundedBox", { boxFrame: true, topBottomFillet: 2 })],
  ["text in its outline", () => body("text", { text: "ab", textSilhouette: true })],
];
const zone = () => box("zone", 6, { keepShapeZone: true, hole: true, elevation: 1 });

/** What was made, told short: the numbers of every mesh in it. */
function told(value: unknown): string {
  const parts: string[] = [];
  const sum = (numbers: Iterable<number>) => { let all = 0; let count = 0; for (const number of numbers) { all += Math.abs(number); count += 1; } return `${count}:${all.toFixed(1)}`; };
  const walk = (entry: unknown) => {
    if (typeof entry === "number") parts.push(entry.toFixed(2));
    else if (typeof entry === "string" || typeof entry === "boolean") parts.push(String(entry));
    else if (ArrayBuffer.isView(entry)) parts.push(sum(entry as unknown as Iterable<number>));
    else if (Array.isArray(entry)) { if (entry.length > 20 && typeof entry[0] === "number") parts.push(sum(entry)); else if (entry.length > 20 && Array.isArray(entry[0])) parts.push(sum((entry as number[][]).flat())); else entry.forEach(walk); }
    else if (entry && typeof entry === "object") for (const [key, inner] of Object.entries(entry)) if (key !== "id" && !(inner instanceof Map)) walk(inner);
  };
  walk(value);
  return parts.join(" ");
}

const NOW: Array<[string, (shape: WorkplaneShape) => unknown]> = [
  ["wrapped around a cylinder", (shape) => cylinderWrappedShapes([shape], 80, false, false, false, trianglesToWrap([shape]).built)],
  ["wrapped, by a command", (shape) => cylinderWrappedShapes([shape], 80, false)],
  ["separated", (shape) => separateShapeParts(shape)],
  ["deformed around a zone", (shape) => deformKeepingZones({ ...shape, taperTopScale: 0.7 }, [shape, zone()])],
  ["scaled around a zone", (shape) => scaleShapesByPercentKeepingZones([shape], 150, "together", () => 1000, [shape, zone()])],
  ["taken as a mask", (shape) => surfaceTextureMaskOf(shape, "only")],
  ["textured", (shape) => surfaceTextureInput(shape)],
];
const WAITING: Array<[string, (shape: WorkplaneShape) => Promise<unknown>]> = [
  ["intersected", (shape) => wholeOnThePage(() => buildIntersectionShapeFromSelection([shape, box("around", 60)], 1e9))],
  ["in a hull", (shape) => wholeOnThePage(() => buildHullShapeFromSelection([shape, box("beside", 5, { x: 90 })], 1e9))],
  ["written to a file", (shape) => wholeOnThePage(() => exportBodiesWithLooseHoles([shape]))],
];

/** Another brick each time: one that broke two kernels is drawn without. */
let bricks = 0;

/** The page as it is after a fault: `missing`, the fresh kernel on its way; else one that breaks at its next call. */
async function after(state: "missing" | "breaks" | "breaks after it was shown", shape: WorkplaneShape) {
  clearUnplacedMeshCache();
  forgetManifoldRuntime();
  breakManifold(await getManifoldRuntime(), 1);
  measuredForView(() => meshForShape(body("brick", { id: "broke-it", height: 20 + (bricks += 1) })));
  if (state === "missing") return;
  await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
  breakManifold(loadedManifoldRuntime()!, 1);
  if (state === "breaks") return;
  measuredForView(() => meshForShape(shape));
}

describe("what is stored of a body the kernel broke on", () => {
  beforeAll(async () => {
    setLanguage("en");
    await loadTextFonts();
  });
  beforeEach(() => {
    clearUnplacedMeshCache();
    forgetManifoldRuntime();
    vi.stubGlobal("window", { location: { href: "http://localhost/" }, dispatchEvent: () => true });
  });
  afterAll(() => vi.unstubAllGlobals());

  const outcome = async (make: () => unknown) => {
    try {
      return told(await make());
    } catch (error) {
      expect(isKernelMemoryFault(error), String(error)).toBe(true);
      return "refused";
    }
  };

  it.each(BODIES)("%s: whole, or refused", async (_name, make) => {
    const refused = new Set<string>();
    // What the body does not take at all says so with any kernel: a clamp has no taper.
    const taken = new Set<string>();
    for (const [tool, run] of [...NOW, ...WAITING]) {
      const shape = make();
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      const whole = await outcome(() => run(shape));
      expect(whole, tool).not.toBe("refused");
      if (whole && !whole.startsWith("false")) taken.add(tool);
      for (const state of ["missing", "breaks", "breaks after it was shown"] as const) {
        const faults = manifoldFaults();
        await after(state, shape);
        expect(manifoldFaults()).toBeGreaterThan(faults);
        const got = await outcome(() => run(shape));
        if (got === "refused") refused.add(tool);
        else expect(got, `${tool}, kernel ${state}`).toBe(whole);
      }
      // Once a kernel lives again it is made as ever.
      clearUnplacedMeshCache();
      forgetManifoldRuntime();
      await getManifoldRuntime();
      expect(await outcome(() => run(shape)), `${tool}, afterwards`).toBe(whole);
    }
    const now = NOW.map(([tool]) => tool).filter((tool) => taken.has(tool));
    expect(now.length).toBeGreaterThan(3);
    expect(now.filter((tool) => !refused.has(tool))).toEqual([]);
  });

  it("a building part is not taken apart into pieces that were never joined", async () => {
    const part = body("archPart", { archPartPose: "mount" } as Partial<WorkplaneShape>);
    await getManifoldRuntime();
    const whole = told(separateShapeParts(part));
    expect(separateShapeParts(part).length).toBeGreaterThan(1);
    for (const state of ["missing", "breaks", "breaks after it was shown"] as const) {
      await after(state, part);
      const got = await outcome(() => separateShapeParts(part));
      expect(["refused", whole], state).toContain(got);
    }
    await vi.waitFor(() => expect(loadedManifoldRuntime()).not.toBeNull());
    expect(told(separateShapeParts(part))).toBe(whole);
  });

  it("a face picked before the body was changed under a busy tool is picked again once it is not busy", () => {
    const editor = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(editor).toContain("}, [shapes, holePatternTool?.busy, faceTool?.busy, supportRibTool?.busy]);");
  });

  it("a step that keeps the mesh of a stand-in is told from one that has nothing to do with it", async () => {
    const ladder = body("cagedLadder");
    const other = box("other", 10);
    const mesh = (id: string) => ({ ...box(id, 10), kind: "mesh", importedMesh: { positions: [0, 0, 0], baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount: 1, sourceFormat: "json" } }) as WorkplaneShape;
    await after("missing", ladder);
    forgetStandIns();
    meshForShape(ladder);
    const standIns = standInsSince();
    expect([...standIns]).toEqual([ladder.id]);
    const before = [ladder, other];
    expect(storesStandIn(before, [mesh(ladder.id), other], standIns), "in its place").toBe(true);
    expect(storesStandIn(before, [other, mesh("piece")], standIns), "as another").toBe(true);
    expect(storesStandIn(before, [other, { ...box("group", 10), groupedShapes: [mesh("within")] } as WorkplaneShape], standIns), "in a group").toBe(true);
    expect(storesStandIn(before, [{ ...ladder, x: 5 }, other], standIns), "moved").toBe(false);
    expect(storesStandIn(before, [other], standIns), "deleted").toBe(false);
    expect(storesStandIn(before, [ladder, mesh(other.id)], standIns), "another body's mesh").toBe(false);
    const group = { ...box("whole", 10), groupedShapes: [ladder] } as WorkplaneShape;
    expect(storesStandIn([group], [mesh("whole")], standIns), "a part of a group").toBe(true);
    forgetStandIns();
    expect(storesStandIn(before, [mesh(ladder.id), other], standInsSince())).toBe(false);
  });
});
