import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { CAGED_LADDER_DEFAULTS, CAGED_LADDER_KEYS, cagedLadderLayout, cagedLadderNaturalSize, cagedLadderSettings } from "@/lib/cagedLadder";
import { cagedLadderTriangles } from "@/lib/cagedLadderGeometry";
import { cagedLadderSettingsPatch, cagedLadderUpdatePatch } from "@/lib/cagedLadderEdit";
import { meshForShape, transformMesh } from "@/lib/editorMeshCore";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import { guideSectionForShape } from "@/lib/guideLinks";
// @ts-expect-error the tool list is a plain .mjs module
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

// The caged ladder of Discussion #2571: a fixed ladder with a safety cage for model silos and tanks.

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = cagedLadderNaturalSize(extra);
  return { id: "ladder-1", name: "Caged ladder", kind: "cagedLadder", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: 45, rotation: 0, color: "#9aa3ab", ...cagedLadderSettings({}), ...extra } as WorkplaneShape;
}

/** The ladder's triangles as the kernel sees them: one body each, with its volume. */
function solidOf(positions: Float32Array) {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

describe("the caged ladder's measures", () => {
  it("are those of the N-scale test case: 14 rungs, 3.5 mm clear, hoops at 15, 24, 33 and 42 mm", () => {
    const layout = cagedLadderLayout(45, { ladderWidth: 4.8, ladderRail: 0.65, ladderRung: 0.65, ladderRungSpacing: 3, ladderFirstRung: 3, ladderCageStart: 15, ladderCageEnd: 42, ladderHoopSpacing: 9 });
    expect(layout.rungs).toHaveLength(14);
    expect(layout.rungs[0]).toBeCloseTo(3, 9);
    expect(layout.rungs[13]).toBeCloseTo(42, 9);
    expect(layout.clearWidth).toBeCloseTo(3.5, 9);
    expect(layout.cage!.hoops.map((y) => Math.round(y * 1e6) / 1e6)).toEqual([15, 24, 33, 42]);
    expect(layout.warnings).toEqual([]);
  });

  it("add two rungs when the ladder is raised to 51 mm", () => {
    expect(cagedLadderLayout(51, {}).rungs).toHaveLength(16);
  });

  it("leave out a rung that would pass the top, and space hoops evenly with one at each end", () => {
    // A rung at 45 would reach 45.325 mm on a 45 mm ladder.
    expect(cagedLadderLayout(45, { ladderFirstRung: 3 }).rungs.at(-1)).toBeCloseTo(42, 9);
    const hoops = cagedLadderLayout(45, { ladderCageStart: 10, ladderCageEnd: 40, ladderHoopSpacing: 8 }).cage!.hoops;
    // 30 mm in steps of at most 8 mm: four steps of 7.5 mm.
    expect(hoops).toHaveLength(5);
    expect(hoops[1] - hoops[0]).toBeCloseTo(7.5, 9);
    expect(hoops.at(-1)).toBeCloseTo(40, 9);
  });

  it("spread the brackets from the lowest to the highest", () => {
    const layout = cagedLadderLayout(45, { ladderBrackets: 3, ladderBracketBottom: 5, ladderBracketTop: 5 });
    expect(layout.brackets).toEqual([5, 22.5, 40]);
    expect(cagedLadderLayout(45, { ladderBrackets: 0 }).brackets).toEqual([]);
    expect(cagedLadderLayout(45, { ladderBracketSetback: 0 }).brackets).toEqual([]);
  });

  it("warn about what does not fit", () => {
    expect(cagedLadderLayout(45, { ladderWidth: 1, ladderRail: 0.5 }).warnings).toContain("noClearWidth");
    expect(cagedLadderLayout(45, { ladderFirstRung: 60 }).warnings).toContain("noRungs");
    expect(cagedLadderLayout(45, { ladderRung: 3, ladderRungSpacing: 3 }).warnings).toContain("rungsTouch");
    expect(cagedLadderLayout(45, { ladderCageStart: 50 }).warnings).toContain("cageOutside");
    expect(cagedLadderLayout(30, {}).warnings).toContain("cageClipped");
    expect(cagedLadderLayout(45, { ladderCageWidth: 3 }).warnings).toContain("cageNarrow");
    expect(cagedLadderLayout(45, { ladderBrackets: 3, ladderBracketBottom: 30, ladderBracketTop: 30 }).warnings).toContain("bracketsNoRoom");
    expect(cagedLadderLayout(45, { ladderBarThickness: 0.3 }).warnings).toContain("thin");
    // A thin bar does not count when the cage has no bars.
    expect(cagedLadderLayout(45, { ladderBarThickness: 0.3, ladderCageBars: 0 }).warnings).not.toContain("thin");
  });

  it("bring every value within its limits", () => {
    const settings = cagedLadderSettings({ ladderBrackets: 4.6, ladderCageBars: -2, ladderRail: Number.NaN, ladderCage: "yes" as unknown as boolean });
    expect(settings.ladderBrackets).toBe(5);
    expect(settings.ladderCageBars).toBe(0);
    expect(settings.ladderRail).toBe(CAGED_LADDER_DEFAULTS.ladderRail);
    expect(settings.ladderCage).toBe(true);
  });

  it("give the box: as wide as the wider of ladder and cage, from the wall to the cage's front", () => {
    expect(cagedLadderNaturalSize({})).toEqual({ width: 8, depth: 1.5 + 0.65 + 7 + 0.5 });
    expect(cagedLadderNaturalSize({ ladderCage: false })).toEqual({ width: 4.8, depth: 1.5 + 0.65 });
  });
});

describe("the caged ladder's body", () => {
  it("is one closed body that fills its box", () => {
    for (const extra of [{}, { ladderCage: false }, { ladderCageBars: 0 }, { ladderCageDepth: 1, ladderCageWidth: 12 }, { ladderBrackets: 1 }] as Partial<WorkplaneShape>[]) {
      const source = shape(extra);
      const solid = solidOf(cagedLadderTriangles(source));
      expect(solid.status()).toBe("NoError");
      expect(solid.decompose()).toHaveLength(1);
      const box = solid.boundingBox();
      expect(box.min[1]).toBeCloseTo(0, 5);
      expect(box.max[1]).toBeCloseTo(45, 5);
      expect(box.max[0] - box.min[0]).toBeLessThanOrEqual(source.width! + 1e-4);
      expect(box.max[2]).toBeCloseTo(source.depth! / 2, 4);
      expect(box.min[2]).toBeCloseTo(-source.depth! / 2, 4);
    }
  });

  it("is the mesh the editor's tools take, with a volume", () => {
    const mesh = meshForShape(shape());
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeGreaterThan(50);
  });

  it("is stretched by a box drawn wider than its settings give", () => {
    const solid = solidOf(cagedLadderTriangles({ ...shape(), width: 16 }));
    const box = solid.boundingBox();
    expect(box.max[0] - box.min[0]).toBeCloseTo(16, 4);
  });
});

describe("the caged ladder in the editor", () => {
  it("has a tile among the building parts and starts as the N-scale silo ladder", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "cagedLadder")!;
    expect(asset).toMatchObject({ kind: "cagedLadder" });
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "architecture")!.shapes).toContain("cagedLadder");
    expect(shapeAssetDefaultDimensions("cagedLadder")).toEqual({ width: 8, depth: 9.65, height: 45 });
    const created = makeShapeFromAsset(asset);
    expect(created).toMatchObject({ kind: "cagedLadder", height: 45, ladderWidth: 4.8, ladderCage: true, ladderCageBars: 5 });
    expect(MESSAGES_EN["shape.cagedLadder"]).toBe("Caged ladder");
    expect(guideSectionForShape(created)).toBe("cagedLadder");
  });

  it("keeps the ladder's foot at the wall where it was when a setting makes the box deeper", () => {
    const before = { ...shape(), x: 10, z: 5, rotation: 90 } as WorkplaneShape;
    const patch = cagedLadderSettingsPatch(before, { ladderCageDepth: 12 });
    const after = { ...before, ...patch } as WorkplaneShape;
    expect(after.depth).toBeCloseTo(9.65 + 5, 9);
    const foot = (s: WorkplaneShape) => transformMesh({ name: "p", vertices: [[0, 0, -s.depth! / 2]], faces: [] }, s).vertices[0];
    foot(after).forEach((value, i) => expect(value).toBeCloseTo(foot(before)[i], 6));
  });

  it("keeps a footprint asked for through MCP together with a setting as it is asked, and fits the box to a setting alone", () => {
    const before = { ...shape(), x: 10, z: 5, rotation: 90 } as WorkplaneShape;
    // A width and a setting: the depth and the size are not fitted over the width asked for, and the place stays.
    expect(cagedLadderUpdatePatch(before, { width: 30, ladderCageDepth: 12 })).toEqual({ width: 30, ladderCageDepth: 12 });
    expect(cagedLadderUpdatePatch(before, { size: 30, width: 30, depth: 30, ladderCageDepth: 12 })).toEqual({ size: 30, width: 30, depth: 30, ladderCageDepth: 12 });
    // A setting alone, or with the height (the box's own): the footprint and the place follow it, as in the panel.
    expect(cagedLadderUpdatePatch(before, { ladderCageDepth: 12 })).toEqual(cagedLadderSettingsPatch(before, { ladderCageDepth: 12 }));
    expect(cagedLadderUpdatePatch(before, { ladderCageDepth: 12, height: 60 })).toEqual({ ...cagedLadderSettingsPatch(before, { ladderCageDepth: 12 }), height: 60 });
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape(), shape())).toBe(true);
    expect(workplaneShapesEqual(shape(), shape({ ladderHoopSpacing: 8 }))).toBe(false);
    for (const key of CAGED_LADDER_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["cagedLadder"]);
    }
    // MCP's settings go through the shape customisations: each value within its limits.
    expect(normalizeShapeCustomizations({ cagedLadder: { ladderCageBars: 99, ladderCage: false, ladderRail: 0.8 } }).cagedLadder).toMatchObject({ ladderCageBars: 30, ladderCage: false, ladderRail: 0.8 });
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Ladder", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ ladderCageBars: 7, ladderCage: false, ladderFirstRung: 2.5 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "cagedLadder", ladderCageBars: 7, ladderCage: false, ladderFirstRung: 2.5 });
    await expect(pack([shape({ ladderRail: -1 })]).then(importLylProject)).rejects.toThrow(/ladderRail/);
    await expect(pack([shape({ ladderCage: 1 as unknown as boolean })]).then(importLylProject)).rejects.toThrow(/ladderCage/);
  });
});
