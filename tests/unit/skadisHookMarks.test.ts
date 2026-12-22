import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import type * as THREE from "three";
import { shapeGeometrySignature, tapeShapeTopologyKey } from "@/components/workplane/viewportShapeObjects";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { mcpSkadisUpdatePatch } from "@/lib/mcpShapeSettings";
import { meshPartCountOfPositions } from "@/lib/meshPartCount";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";
import { libraryShapeAssets, makeShapeFromAsset, sceneShape } from "@/lib/shapeCatalog";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import {
  createSkadisGeometry,
  MAX_SKADIS_HOOK_MARK_COLUMNS,
  MAX_SKADIS_HOOK_MARK_ROWS,
  normalizeSkadisHookMarks,
  SKADIS_PART_START,
  skadisCadHook,
  skadisDepthForHolder,
  skadisHookBoxes,
  skadisHookCells,
  skadisHookCounts,
  skadisHookFillets,
  skadisHookMarksFor,
  skadisHookMarksSetting,
  skadisHookMarksWith,
  skadisLayout,
  skadisSnapLockPlan,
} from "@/lib/skadisGeometry";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { creatableShapeKinds, lookupSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
// @ts-expect-error - the bridge is plain JavaScript and carries no types.
import { lookupShapeSettings } from "../../scripts/layerling-mcp-shape-settings.mjs";

/*
 * Hooks placed by hand: on the back of a Nordic Hook, Box or Cup each slot the back reaches can be given a hook with its
 * lip, a plain peg or nothing, instead of the part placing them itself (a hook in the top row, pegs below).
 */

function signedVolume(geometry: THREE.BufferGeometry) {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const vertex = (i: number) => (index ? index.getX(i) : i);
  const count = index ? index.count : position.count;
  let volume = 0;
  for (let i = 0; i < count; i += 3) {
    const [a, b, c] = [vertex(i), vertex(i + 1), vertex(i + 2)];
    const ax = position.getX(a), ay = position.getY(a), az = position.getZ(a);
    const bx = position.getX(b), by = position.getY(b), bz = position.getZ(b);
    const cx = position.getX(c), cy = position.getY(c), cz = position.getZ(c);
    volume += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return volume;
}

const binStart = SKADIS_PART_START.bin;
const cupStart = SKADIS_PART_START.cup;
// Two columns and three rows: the bin's start width with room for a second column, tall enough for two rows below.
const bin = { width: 70, height: 120, depth: skadisDepthForHolder(binStart.holder), skadisPart: "bin" as const };
const cup = { width: cupStart.width, height: 120, depth: skadisDepthForHolder(cupStart.holder), skadisPart: "cup" as const };
// A hook plate three columns wide and two rows tall.
const hookPlate = { width: 110, height: 60, depth: 12 };

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

describe("hooks placed by hand: the stored text", () => {
  it("takes rows of H, P and -, drops spaces and reads small letters as capitals", () => {
    expect(normalizeSkadisHookMarks("H-H/P-P")).toBe("H-H/P-P");
    expect(normalizeSkadisHookMarks(" h - h / p-p ")).toBe("H-H/P-P");
    expect(normalizeSkadisHookMarks("HH/PP//")).toBe("HH/PP");
    // An empty row in the middle stays: it is the row the part fills itself.
    expect(normalizeSkadisHookMarks("HH//PP")).toBe("HH//PP");
  });

  it("is no marks when empty or left out, and refuses anything else", () => {
    expect(normalizeSkadisHookMarks(undefined)).toBeUndefined();
    expect(normalizeSkadisHookMarks(null)).toBeUndefined();
    expect(normalizeSkadisHookMarks("")).toBeUndefined();
    expect(normalizeSkadisHookMarks("///")).toBeUndefined();
    expect(normalizeSkadisHookMarks("HXP")).toBeNull();
    expect(normalizeSkadisHookMarks("H,P")).toBeNull();
    expect(normalizeSkadisHookMarks(3)).toBeNull();
    expect(normalizeSkadisHookMarks(true)).toBeNull();
  });

  it("keeps exactly as many rows and columns as allowed, and no more", () => {
    const rows = (count: number) => Array.from({ length: count }, () => "H").join("/");
    expect(normalizeSkadisHookMarks(rows(MAX_SKADIS_HOOK_MARK_ROWS))).toBe(rows(MAX_SKADIS_HOOK_MARK_ROWS));
    expect(normalizeSkadisHookMarks(rows(MAX_SKADIS_HOOK_MARK_ROWS + 1))).toBeNull();
    expect(normalizeSkadisHookMarks("P".repeat(MAX_SKADIS_HOOK_MARK_COLUMNS))).toBe("P".repeat(MAX_SKADIS_HOOK_MARK_COLUMNS));
    expect(normalizeSkadisHookMarks("P".repeat(MAX_SKADIS_HOOK_MARK_COLUMNS + 1))).toBeNull();
  });

  it("is the hook's, bin's and cup's only", () => {
    expect(skadisHookMarksFor({ skadisHookMarks: "P" })).toBe("P");
    expect(skadisHookMarksFor({ skadisPart: "hook", skadisHookMarks: "P" })).toBe("P");
    expect(skadisHookMarksFor({ skadisPart: "bin", skadisHookMarks: "p" })).toBe("P");
    expect(skadisHookMarksFor({ skadisPart: "cup", skadisHookMarks: "P" })).toBe("P");
    expect(skadisHookMarksFor({ skadisPart: "board", skadisHookMarks: "P" })).toBeUndefined();
    expect(skadisHookMarksFor({ skadisPart: "rail", skadisHookMarks: "P" })).toBeUndefined();
    expect(skadisHookMarksFor({ skadisPart: "bin", skadisHookMarks: "nonsense" })).toBeUndefined();
  });

  it("is refused in a request when it is no marks, and given back to the part with an empty text", () => {
    expect(() => skadisHookMarksSetting("HQ", "bin")).toThrow(/skadisHookMarks must be rows of H/);
    expect(() => skadisHookMarksSetting(5, "bin")).toThrow(/skadisHookMarks/);
    expect(skadisHookMarksSetting("", "bin")).toBeUndefined();
    expect(skadisHookMarksSetting("h-/p", "cup")).toBe("H-/P");
    expect(skadisHookMarksSetting("H", undefined)).toBe("H");
    expect(skadisHookMarksSetting("H", "board")).toBeUndefined();
  });
});

describe("hooks placed by hand: the places on the back", () => {
  const layout = skadisLayout(bin.width, bin.height, 0.2);

  it("has two columns and three rows on the test box", () => {
    expect(layout.columns).toHaveLength(2);
    expect(layout.pegRows).toHaveLength(2);
  });

  it("gives each place what the marks say, and the rest what the part places itself", () => {
    const cells = skadisHookCells(layout, false, "-H/P");
    const at = (row: number, column: number) => cells.find((cell) => cell.row === row && cell.column === column)!.mark;
    expect(at(0, 0)).toBe("none");
    expect(at(0, 1)).toBe("hook");
    expect(at(1, 0)).toBe("peg");
    // Not reached by the marks: a peg below the top row, or a hook with hooks in every row.
    expect(at(1, 1)).toBe("peg");
    expect(at(2, 0)).toBe("peg");
    expect(skadisHookCells(layout, true, "-H/P").find((cell) => cell.row === 2 && cell.column === 1)!.mark).toBe("hook");
    // Without marks the part places them as before.
    expect(skadisHookCounts(skadisHookCells(layout))).toEqual({ hooks: 2, pegs: 4, empty: 0 });
    expect(skadisHookCounts(skadisHookCells(layout, true))).toEqual({ hooks: 6, pegs: 0, empty: 0 });
  });

  it("counts the columns from the left as seen from the front", () => {
    const cells = skadisHookCells(layout, false, "H-");
    const left = cells.find((cell) => cell.row === 0 && cell.column === 0)!;
    const right = cells.find((cell) => cell.row === 0 && cell.column === 1)!;
    expect(left.x).toBeLessThan(right.x);
    expect(left.mark).toBe("hook");
    expect(right.mark).toBe("none");
  });

  it("writes every place out as it is, changes the one clicked and keeps marks beyond the part", () => {
    expect(skadisHookMarksWith(layout, false, undefined)).toBe("HH/PP/PP");
    expect(skadisHookMarksWith(layout, true, undefined)).toBe("HH/HH/HH");
    expect(skadisHookMarksWith(layout, false, undefined, { row: 2, column: 1, mark: "none" })).toBe("HH/PP/P-");
    // A fourth row and a third column from when the box was larger stay for when it grows again.
    expect(skadisHookMarksWith(layout, false, "HHP/PPP/PPP/HHH", { row: 0, column: 0, mark: "peg" })).toBe("PHP/PPP/PPP/HHH");
    // A short text is filled out to the part's places.
    expect(skadisHookMarksWith(layout, false, "-", { row: 1, column: 1, mark: "hook" })).toBe("-H/PH/PP");
  });

  it("still takes a click on a part with more places than are kept, and leaves the rest to the part", () => {
    const huge = skadisLayout(1500, 1500, 0.2);
    expect(huge.columns.length).toBeGreaterThan(MAX_SKADIS_HOOK_MARK_COLUMNS);
    expect(huge.pegRows.length + 1).toBeGreaterThan(MAX_SKADIS_HOOK_MARK_ROWS);
    const marks = skadisHookMarksWith(huge, false, undefined, { row: 0, column: 0, mark: "none" })!;
    expect(marks.split("/")).toHaveLength(MAX_SKADIS_HOOK_MARK_ROWS);
    expect(marks.split("/")[0]).toBe(`-${"H".repeat(MAX_SKADIS_HOOK_MARK_COLUMNS - 1)}`);
  });

  it("builds a tab for every hook and peg, a lip only for the hooks, and nothing where the place is empty", () => {
    const plain = skadisHookBoxes(bin.width, bin.height, 0, 0.2);
    const lipBack = Math.min(...plain.map((box) => box.z0));
    const lips = (boxes: typeof plain) => boxes.filter((box) => Math.abs(box.z0 - lipBack) < 1e-9);
    const marked = skadisHookBoxes(bin.width, bin.height, 0, 0.2, 0, false, false, "-H/H-/P-");
    expect(lips(marked)).toHaveLength(2);
    expect(marked.length - lips(marked).length).toBe(3);
    const right = layout.columns[1];
    // The second row's hook is on the left, the right top one is a hook too.
    expect(lips(marked).map((box) => (box.x0 + box.x1) / 2 < 0 ? "left" : "right").sort()).toEqual(["left", "right"]);
    expect(lips(marked).some((box) => Math.abs((box.x0 + box.x1) / 2 - right) < 1e-9 && box.y1 > layout.tabBottom)).toBe(true);
    // All empty: no tab at all.
    expect(skadisHookBoxes(bin.width, bin.height, 0, 0.2, 0, false, false, "--/--/--")).toEqual([]);
    // The same places written out give the same boxes as the part placing them itself.
    expect(skadisHookBoxes(bin.width, bin.height, 0, 0.2, 0, false, false, "HH/PP/PP")).toEqual(plain);
  });

  it("rounds the inner corner only above a tab that is there", () => {
    expect(skadisHookFillets(bin.width, bin.height, 0, 0.2, 1)).toHaveLength(6);
    expect(skadisHookFillets(bin.width, bin.height, 0, 0.2, 1, 0, false, false, "-H/--/P-")).toHaveLength(2);
    expect(skadisHookFillets(bin.width, bin.height, 0, 0.2, 0, 0, false, false, "HH/HH/HH")).toEqual([]);
  });
});

describe("hooks placed by hand: the bodies", () => {
  for (const [name, shape] of [["box", bin], ["cup", cup]] as const) {
    it(`gives the ${name} a lip where a hook is set and takes the tab away where nothing is`, () => {
      const plain = signedVolume(createSkadisGeometry(shape));
      const all = signedVolume(createSkadisGeometry({ ...shape, skadisHookMarks: skadisHookMarksWith(skadisLayout(shape.width, shape.height, undefined), true, undefined) }));
      const every = signedVolume(createSkadisGeometry({ ...shape, skadisHookEveryRow: true }));
      expect(all).toBeCloseTo(every, 3);
      expect(all).toBeGreaterThan(plain + 1);
      const fewer = createSkadisGeometry({ ...shape, skadisHookMarks: "-" });
      expect(signedVolume(fewer)).toBeLessThan(plain - 1);
      expect(meshPartCountOfPositions(fewer.getAttribute("position").array, 0.0005)).toBe(1);
    });
  }

  it("builds a box with rounded tabs and hand-placed hooks as one body", () => {
    const geometry = createSkadisGeometry({ ...bin, skadisRound: 1, skadisFillet: 1, skadisHookMarks: "H-/-H/P-" });
    expect(meshPartCountOfPositions(geometry.getAttribute("position").array, 0.0005)).toBe(1);
    expect(signedVolume(geometry)).toBeLessThan(signedVolume(createSkadisGeometry({ ...bin, skadisRound: 1, skadisFillet: 1 })));
  });

  it("places them on the hook plate too, drawn plain, with a holder and in its exact body", () => {
    const plain = signedVolume(createSkadisGeometry(hookPlate));
    // Hooks in both rows add lips; one hook moved down and two pegs taken away leave less.
    expect(signedVolume(createSkadisGeometry({ ...hookPlate, skadisHookMarks: "HHH/HHH" }))).toBeGreaterThan(plain + 1);
    const marked = createSkadisGeometry({ ...hookPlate, skadisHookMarks: "-H-/HPH" });
    expect(signedVolume(marked)).toBeLessThan(plain - 1);
    expect(meshPartCountOfPositions(marked.getAttribute("position").array, 0.0005)).toBe(1);
    const holder = { ...hookPlate, skadisHookStyle: "shelf" as const, depth: 50 };
    expect(signedVolume(createSkadisGeometry({ ...holder, skadisHookMarks: "HHH/HHH" }))).toBeGreaterThan(signedVolume(createSkadisGeometry(holder)));
    const exact = skadisCadHook({ ...hookPlate, skadisFillet: 1, skadisHookMarks: "-H-/HPH" })!;
    const layout = skadisLayout(hookPlate.width, hookPlate.height, undefined);
    expect(layout.columns).toHaveLength(3);
    expect(layout.pegRows).toHaveLength(1);
    // Three hooks with their lips and one peg.
    expect(exact.hooks).toHaveLength(3 * 2 + 1);
    expect(exact.fillets).toHaveLength(4);
  });

  it("cuts the snap lock's tongue only over a hook in the top row (#2921)", () => {
    const locked = { width: 110, height: 90, depth: 20, skadisSnapLock: true };
    const layout = skadisLayout(locked.width, locked.height, undefined, true);
    expect(layout.columns.length).toBeGreaterThan(1);
    const [first, ...others] = layout.columns;
    const tongues = (skadisHookMarks?: string) => skadisSnapLockPlan({ ...locked, skadisHookMarks })?.tongues.map((tongue) => tongue.x) ?? null;
    // Written out as they are, the places change nothing.
    const asBuilt = skadisHookMarksWith(layout, false, undefined);
    expect(tongues(asBuilt)).toEqual(layout.columns);
    expect(signedVolume(createSkadisGeometry({ ...locked, skadisHookMarks: asBuilt }))).toBeCloseTo(signedVolume(createSkadisGeometry(locked)), 3);
    // A peg or an empty place at the top gets no tongue; a hook further down gets none either.
    expect(tongues("P")).toEqual(others);
    expect(tongues("-")).toEqual(others);
    expect(tongues(`${"P".repeat(layout.columns.length)}/H`)).toBeNull();
    // The hooks stay at the height the lock gives them, in the mesh and in the exact body.
    const marks = "P/H";
    const exact = skadisCadHook({ ...locked, skadisHookMarks: marks })!;
    expect(exact.lock?.tongues.map((tongue) => tongue.x)).toEqual(others);
    expect(exact.hooks.filter((box) => box.y0 === layout.tabBottom && Math.abs((box.x0 + box.x1) / 2 - first) < 1e-6)).toHaveLength(1);
    const drawn = createSkadisGeometry({ ...locked, skadisHookMarks: marks });
    expect(meshPartCountOfPositions(drawn.getAttribute("position").array, 0.0005)).toBe(1);
  });
});

describe("hooks placed by hand: the setting", () => {
  it("is offered to an AI client as a text for the Wall-System parts", () => {
    expect(lookupSettingSchema.skadisHookMarks).toMatchObject({ type: "string" });
    expect(lookupShapeSettings(lookupSettingSchema, creatableShapeKinds, ["skadis"]).kinds.skadis).toContain("skadisHookMarks");
  });

  it("carries the marks to every place that builds or keeps the part", async () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisHookMarks: "h-" }), id: "bin" } as WorkplaneShape;
    const kept = { skadisHookMarks: "H-" };
    expect(shape).toMatchObject(kept);
    const other = { ...shape, skadisHookMarks: "-H" };
    expect(shapeGeometrySignature(shape)).not.toBe(shapeGeometrySignature(other));
    expect(tapeShapeTopologyKey(shape)).not.toBe(tapeShapeTopologyKey(other));
    expect(workplaneShapesEqual(shape, other)).toBe(false);
    expect(sceneShape(shape)).toMatchObject(kept);
    expect(mcpShapeSummary(shape)).toMatchObject({ settings: kept });
    expect(shapeDefaultsFromShape(shape)).toMatchObject(kept);
    expect(normalizeShapeCustomizations({ skadis: { skadisHookMarks: "p-/h" } }, {}).skadis).toMatchObject({ skadisHookMarks: "P-/H" });
    expect(normalizeShapeCustomizations({ skadis: { skadisHookMarks: "nonsense" } }, {}).skadis?.skadisHookMarks).toBeUndefined();
    expect(makeShapeFromAsset(asset, { x: 0, z: 0 }).skadisHookMarks).toBeUndefined();
    // A part that does not hang by hooks takes none from the defaults.
    const board = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;
    expect(makeShapeFromAsset(board, { x: 0, z: 0 }, kept).skadisHookMarks).toBeUndefined();
    const save = (shapes: WorkplaneShape[]) => exportLylProject({ projectId: "marks", projectName: "Marks", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
    expect((await importLylProject(await save([shape]))).shapes[0]).toMatchObject(kept);
    await expect(importLylProject(await save([{ ...shape, skadisHookMarks: "HX" }]))).rejects.toThrow("skadisHookMarks must be rows of H, P or -");
  });

  it("is checked by create_shape and update_object, so a typing error is refused rather than dropped", () => {
    const source = readFileSync(path.resolve(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain('if (shape.kind === "skadis" && params.skadisHookMarks !== undefined) shape = { ...shape, skadisHookMarks: skadisHookMarksSetting(params.skadisHookMarks, shape.skadisPart) };');
    expect(source).toContain('if (target.kind === "skadis" && params.skadisHookMarks !== undefined) patch.skadisHookMarks = skadisHookMarksSetting(params.skadisHookMarks, patch.skadisPart ?? target.skadisPart);');
    // update_object sets the marks before the part-switch clean-up, which keeps marks given in the same call.
    expect(source.indexOf("patch.skadisHookMarks = skadisHookMarksSetting")).toBeLessThan(source.indexOf("Object.assign(patch, mcpSkadisUpdatePatch(target, patch, params))"));
  });

  it("is cleared over MCP when the part changes, unless given in the same call", () => {
    const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBin")!;
    const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }), skadisHookMarks: "H-" } as WorkplaneShape;
    const toCup = mcpSkadisUpdatePatch(shape, { skadisPart: "cup" }, { skadisPart: "cup" });
    expect("skadisHookMarks" in toCup).toBe(true);
    expect(toCup.skadisHookMarks).toBeUndefined();
    const withMarks = mcpSkadisUpdatePatch(shape, { skadisPart: "cup", skadisHookMarks: "-H" }, { skadisPart: "cup", skadisHookMarks: "-H" });
    expect("skadisHookMarks" in withMarks).toBe(false);
    expect("skadisHookMarks" in mcpSkadisUpdatePatch(shape, { x: 3 }, { x: 3 })).toBe(false);
  });

  it("has its texts", () => {
    for (const key of ["prop.skadisHookMarks", "skadis.hookMarksHint", "skadis.layoutHintMarks", "skadis.hookMarksNoHook", "skadis.hookMarkHook", "skadis.hookMarkPeg", "skadis.hookMarkNone", "skadis.hookMarkPlace"] as const) {
      expect(MESSAGES_EN[key].length).toBeGreaterThan(2);
      expect(MESSAGES_DE[key].length).toBeGreaterThan(2);
    }
    expect(MESSAGES_EN["skadis.layoutHintMarks"]).toContain("{hooks}");
    expect(MESSAGES_EN["skadis.layoutHintMarks"]).toContain("{empty}");
  });
});
