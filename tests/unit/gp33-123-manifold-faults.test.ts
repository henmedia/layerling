import path from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { thread } from "../e2e/helpers/threadHarness";
import { ADAPTER_DEFAULTS } from "@/lib/adapterOptions";
import { adapterForShapes } from "@/lib/adapterBody";
import { splitBoltForShape } from "@/lib/boltSplit";
import { checkClearance } from "@/lib/clearanceCheck";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { buildGroupedShapeFromSelection, buildHullShapeFromSelection, buildIntersectionShapeFromSelection, exportSolidVolume, groupedShape, splitShapeIfCrossed } from "@/lib/editorBooleans";
import { getManifoldRuntime, meshForShape, setManifoldAssetBase } from "@/lib/editorMeshCore";
import { articulateShapes, FLEXI_DEFAULTS } from "@/lib/flexiJoints";
import { setLanguage, t } from "@/lib/i18n";
import { checkLayers } from "@/lib/layerCheck";
import { LID_DEFAULTS, lidForShapes, lidTopForShapes } from "@/lib/lidTool";
import { forgetManifoldRuntime, manifoldFaults } from "@/lib/manifoldHandle";
import { meshOffsetPositions } from "@/lib/meshOffset";
import { analyseKeptMoldMaster, analyseMoldForShapes, forgetMoldMaster, MOLD_DEFAULTS, moldForShapes } from "@/lib/moldTool";
import { checkPrint } from "@/lib/printCheck";
import { sectionShellPositions } from "@/lib/sectionShell";
import { loadTextFonts } from "@/lib/textFonts";
import { localizedError } from "@/lib/userErrors";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { breakManifold, FIRST_FAULT } from "./breakManifold";

/*
 * Audit gp33-123 (Antigravity 25.12.2026, B1): once Manifold's memory gives out, the instance is dead. Its error was
 * taken for "this mesh is open" or "no such body", and the dead instance stayed for all that came after.
 */

setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
beforeAll(async () => {
  setLanguage("en");
  await loadTextFonts();
});

const part = (id: string, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  id, name: id, kind: "box", color: "#2b6cb0", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...extra,
} as WorkplaneShape);
/** The same as an imported mesh, which no task takes a short cut for. */
const mesh = (id: string, extra: Partial<WorkplaneShape> = {}) => {
  const drawn = part(id, extra);
  const { vertices, faces } = meshForShape({ ...drawn, x: 0, z: 0, elevation: 0 });
  const positions = faces.flatMap((face) => face.flatMap((corner) => vertices[corner]));
  return canonicalizeShape({ ...drawn, kind: "mesh", importedMesh: { positions, baseWidth: drawn.width, baseDepth: drawn.depth, baseHeight: drawn.height, triangleCount: faces.length, sourceFormat: "stl" } } as WorkplaneShape);
};
const OUT_OF_MEMORY = () => t("error.outOfMemory");

/** What a person gets to read of a task: its own failure text, or its error's. */
async function told(run: () => Promise<unknown>) {
  try {
    const result = await run() as { error?: string; failureNotice?: string } | null;
    return result?.error ?? result?.failureNotice ?? "";
  } catch (error) {
    return localizedError((error as Error).message);
  }
}

const tray = () => part("tray", { kind: "cylinder", sides: 24, size: 30, width: 30, depth: 30, height: 20 });
const pair = () => [mesh("a"), mesh("b", { x: 12 })];
const tasks: Array<[string, () => Promise<unknown>]> = [
  ["print check", () => checkPrint(pair())],
  ["layer check", () => checkLayers(pair())],
  ["clearance check", () => checkClearance([mesh("a"), mesh("b", { x: 20.2 })])],
  ["clearance check of overlapping parts", () => checkClearance(pair())],
  ["group with a hole", () => buildGroupedShapeFromSelection([mesh("a"), part("hole", { kind: "cylinder", sides: 24, size: 8, width: 8, depth: 8, height: 30, hole: true })], 1e6)],
  ["group of imported bodies", () => buildGroupedShapeFromSelection(pair(), 1e6)],
  ["group of a bundle with a hole", () => buildGroupedShapeFromSelection([{ ...groupedShape([part("a"), part("h", { hole: true, width: 5, depth: 5 })])!, groupOperation: "bundle", importedMesh: undefined } as WorkplaneShape, mesh("b", { x: 12 })], 1e6)],
  ["intersection", () => buildIntersectionShapeFromSelection(pair(), 1e6)],
  ["hull", () => buildHullShapeFromSelection(pair(), 1e6)],
  ["split", () => splitShapeIfCrossed(mesh("a"), { axis: "x", normal: [1, 0, 0], position: 0 } as never)],
  ["stretch", () => splitShapeIfCrossed(mesh("a"), { axis: "x", normal: [1, 0, 0], position: 0 } as never, undefined, 5)],
  ["weight estimate", () => exportSolidVolume(pair())],
  ["lid", () => lidForShapes([tray()], LID_DEFAULTS)],
  ["mold", () => moldForShapes([mesh("a")], MOLD_DEFAULTS)],
  ["mold check", () => analyseMoldForShapes([mesh("a")], MOLD_DEFAULTS)],
  ["mold check of a kept master", () => analyseKeptMoldMaster(7, [mesh("a")], MOLD_DEFAULTS)],
  ["flexi joints", () => articulateShapes([mesh("a", { width: 80 })], FLEXI_DEFAULTS)],
  ["adapter", () => adapterForShapes([mesh("a"), mesh("b", { elevation: 40 })], ADAPTER_DEFAULTS)],
  ["bolt split", () => splitBoltForShape(thread({ threadRole: "screw", threadDiameter: 10, threadPitch: 1.5, height: 20 } as Partial<WorkplaneShape>), {})],
  ["split by colour", () => splitShapesByColors([mesh("a"), mesh("b", { x: 12, color: "#ff0000" })])],
  ["offset", () => meshOffsetPositions(mesh("a"), 1, false)],
  ["hollowing by levels", () => sectionShellPositions(mesh("a"), 2, ["top"] as never)],
];

describe("a task the kernel breaks in", () => {
  it.each(tasks)("%s says that the memory ran out, and lets the kernel go", async (_name, run) => {
    // Early, in the middle and late: at every call would take minutes.
    const counted = breakManifold(await getManifoldRuntime(), Number.POSITIVE_INFINITY);
    await run();
    expect(counted.calls).toBeGreaterThan(0);
    for (const at of new Set([1, 2, 3, Math.ceil(counted.calls / 2), counted.calls - 1, counted.calls].filter((call) => call > 0))) {
      forgetManifoldRuntime();
      const runtime = await getManifoldRuntime();
      const before = manifoldFaults();
      const state = breakManifold(runtime, at);
      const text = await told(run);
      expect(state.broken, `call ${at}`).toBe(true);
      expect(manifoldFaults(), `call ${at} of ${counted.calls}`).toBe(before + 1);
      expect(text, `call ${at} of ${counted.calls}`).toContain(OUT_OF_MEMORY());
    }
  }, 60_000);

  it("a lid's neck that cannot be measured is none, and the kernel goes all the same", async () => {
    const before = manifoldFaults();
    breakManifold(await getManifoldRuntime(), 4);
    expect(await lidTopForShapes([tray()])).toBeNull();
    expect(manifoldFaults()).toBe(before + 1);
    expect(await lidTopForShapes([tray()])).not.toBeNull();
  });

  it("a kept mold master of a dead kernel is forgotten", async () => {
    const runtime = await getManifoldRuntime();
    expect(await analyseKeptMoldMaster(1, [mesh("a")], MOLD_DEFAULTS)).toHaveProperty("analysis");
    breakManifold(runtime, 1);
    expect(() => runtime.Manifold.cube(1)).toThrow(FIRST_FAULT);
    expect(() => forgetMoldMaster()).not.toThrow();
    expect(await analyseKeptMoldMaster(1, undefined, MOLD_DEFAULTS)).toEqual({ missing: true });
  });

  it("an open mesh is still an open mesh", async () => {
    const before = manifoldFaults();
    const open = mesh("open");
    open.importedMesh = { ...open.importedMesh!, positions: open.importedMesh!.positions.slice(0, 27), triangleCount: 3 };
    const result = await checkLayers([open, mesh("b", { x: 40 })]);
    expect(result.findings.filter(({ kind }) => kind === "openMesh").map(({ partIds }) => partIds)).toEqual([["open"]]);
    expect(manifoldFaults()).toBe(before);
  });
});

describe("the kernel's own words for it", () => {
  it.each([
    ["table index is out of bounds", true], ["Aborted(). Build with -sASSERTIONS for more info.", true], ["Aborted(OOM). Build with -sASSERTIONS for more info.", true],
    ["Aborted(both async and sync fetching of the wasm failed)", false], ["The operation was aborted.", false],
  ])("%s", (message, memory) => {
    expect(localizedError(message) === OUT_OF_MEMORY()).toBe(memory);
  });
});
