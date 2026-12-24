import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { boltSplitFits, splitBoltForShape } from "@/lib/boltSplit";
import { splitShapesByColors } from "@/lib/colorSplitShapes";
import { splitFitPlaneGroups, splitShapeIfCrossed, splitShapesByPlane, splitShapesIntoGrid, withLooseDowelsClear } from "@/lib/editorBooleans";
import { articulateShapes, FLEXI_DEFAULTS, normalizeFlexiOptions } from "@/lib/flexiJoints";
import { setLanguage } from "@/lib/i18n";
import { LID_DEFAULTS, lidForShapes } from "@/lib/lidTool";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { MOLD_DEFAULTS, moldForShapes } from "@/lib/moldTool";
import { normalizePaintStroke } from "@/lib/paint";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { separateMeshParts } from "@/lib/separatedParts";
import { normalizeSplitConnectorOptions, SPLIT_CONNECTOR_DEFAULTS } from "@/lib/splitConnectors";
import { splitFitPlan } from "@/lib/splitFit";
import type { WorkplaneShape } from "@/types/layerling";

/* What a tool makes of a body is called after the body as it is shown, not after the English name it is stored under (GP33-88). */
const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((loaded) => {
    loaded.setup();
    rememberManifoldRuntime(loaded);
    return loaded;
  });
  await kernel.runtime;
});
afterEach(async () => { await setLanguage("en", false); });

const box = (width: number, depth: number, height: number) => makeShapeFromAsset(toolbarShapeAssets.find((asset) => asset.kind === "box")!, { x: 0, z: 0 }, { width, depth, height });
const names = (shapes: readonly WorkplaneShape[]) => shapes.map(displayShapeName);

describe("names of parts made of a box in German", () => {
  it("split with dowels: halves and dowels say Quader, and the dowels are still found to be moved clear", async () => {
    await setLanguage("de", false);
    const shape = box(60, 30, 40);
    const dowels = normalizeSplitConnectorOptions({ ...SPLIT_CONNECTOR_DEFAULTS, kind: "dowels" });
    const result = await splitShapesByPlane([shape], { axis: "y", normal: [0, 1, 0], position: 20 }, () => true, undefined, dowels);
    const parts = (result as unknown as { replacements: Map<string, WorkplaneShape[]> }).replacements.get(shape.id)!;
    expect(parts.length).toBe(3);
    for (const name of names(parts)) expect(name).toMatch(/^Quader \(/);
    // A dowel lying in another body is moved: found by its name.
    const dowel = { ...parts[2], x: parts[0].x, z: parts[0].z };
    const cleared = withLooseDowelsClear(new Map([[shape.id, [parts[0], parts[1], dowel]]]), [shape]);
    expect(cleared.get(shape.id)![2].x).not.toBe(dowel.x);
  });

  it("lid, joints and separated parts", async () => {
    await setLanguage("de", false);
    const lid = await lidForShapes([box(40, 40, 30), { ...box(34, 34, 40), id: "room", hole: true, elevation: 3 }], LID_DEFAULTS);
    expect("lid" in lid && lid.lid ? lid.lid.name : JSON.stringify(lid).slice(0, 200)).toContain("Quader");
    const links = await articulateShapes([box(80, 20, 10)], normalizeFlexiOptions(FLEXI_DEFAULTS));
    expect(links.links ? names(links.links).every((name) => name.includes("Quader")) : links).toBe(true);
    const one = [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 10, 0, 0, 10, 0, 0, 0, 0, 10, 0, 10, 0];
    const positions = [...one, ...one.map((value, index) => (index % 3 === 0 ? value + 30 : value))];
    const mesh = { ...box(40, 10, 10), kind: "mesh", defaultNameOf: { kind: "box" }, importedMesh: { positions, baseWidth: 40, baseDepth: 10, baseHeight: 10, triangleCount: 8, sourceFormat: "json" } } as WorkplaneShape;
    const separated = separateMeshParts(mesh);
    expect(separated.length).toBe(2);
    for (const name of names(separated)) expect(name).toContain("Quader");
  });

  it("cut to fit the plate, split by colour, and a mold", async () => {
    await setLanguage("de", false);
    const long = box(300, 40, 20);
    const plan = splitFitPlan([[-150, 0, -20], [150, 20, 20]], { width: 180, depth: 180, height: 0 }, 5, 0);
    if (plan?.status !== "ready") throw new Error(String(plan?.status));
    const grid = await splitShapesIntoGrid([long], splitFitPlaneGroups(plan.planes, 0), plan.axes, (targets, plane) => splitShapesByPlane(targets, plane, () => true, splitShapeIfCrossed));
    if (grid.status !== "done") throw new Error(grid.status);
    const pieces = names(grid.replacements.get(long.id)!);
    expect(pieces.length).toBe(2);
    for (const name of pieces) expect(name).toMatch(/^Quader \(/);

    const painted = { ...box(20, 20, 20), paint: [normalizePaintStroke({ mode: "fill", color: "#e03131", size: [20, 20, 20], point: [0, 20, 0], normal: [0, 1, 0] })!] } as WorkplaneShape;
    const colours = await splitShapesByColors([painted]);
    expect(names(colours.parts ?? []).map((name) => name.split(" ")[0])).toEqual(["Quader", "Quader"]);

    const mold = await moldForShapes([box(30, 30, 20)], MOLD_DEFAULTS);
    expect(mold.parts, JSON.stringify(mold).slice(0, 200)).not.toBeNull();
    const parts = names(mold.parts!);
    expect(parts.length).toBeGreaterThan(1);
    for (const name of parts) expect(name).toContain("Quader");
  });

  it("a screw split in two", async () => {
    await setLanguage("de", false);
    const screw = [...toolbarShapeAssets, ...libraryShapeAssets].map((asset) => makeShapeFromAsset(asset)).find((shape) => boltSplitFits(shape) && displayShapeName(shape) !== shape.name)!;
    const split = await splitBoltForShape(screw);
    if (!split.parts) throw new Error(split.error);
    for (const name of names(split.parts)) expect(name).toContain(displayShapeName(screw));
  });
});
