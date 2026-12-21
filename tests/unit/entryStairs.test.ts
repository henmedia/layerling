import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { ENTRY_STAIRS_KEYS, entryStairsLayout, entryStairsNaturalSize, entryStairsSettings } from "@/lib/entryStairs";
import { entryStairsTriangles } from "@/lib/entryStairsGeometry";
import { entryStairsSettingsPatch, entryStairsUpdatePatch } from "@/lib/entryStairsEdit";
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

// The entry stairs of Discussion #2602: a short flight with a landing in front of a raised door of a model building.

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = entryStairsNaturalSize(extra);
  return { id: "stairs-1", name: "Entry stairs", kind: "entryStairs", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: natural.height, rotation: 0, color: "#a9a49b", ...entryStairsSettings({}), ...extra } as WorkplaneShape;
}

/** The stairs' triangles as the kernel sees them: one body each, with its volume. */
function solidOf(positions: Float32Array) {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

describe("the entry stairs' measures", () => {
  it("are those of the N-scale example: three risers of 1.2 mm, two treads, 6.6 mm from the wall", () => {
    const layout = entryStairsLayout({ stairsRise: 3.6, stairsRisers: 3, stairsWidth: 6.5, stairsTread: 1.3, stairsLanding: 4, stairsRailing: "none" });
    expect(layout.riser).toBeCloseTo(1.2, 9);
    expect(layout.treads.map((tread) => Math.round(tread.top * 1e6) / 1e6)).toEqual([1.2, 2.4]);
    expect(layout.treads[0].front).toBeCloseTo(6.6, 9);
    expect(layout.projection).toBeCloseTo(6.6, 9);
    expect(layout.totalWidth).toBeCloseTo(6.5, 9);
    expect(layout.height).toBeCloseTo(3.6, 9);
    expect(layout.warnings).toEqual([]);
  });

  it("keep the landing at the threshold when the risers change: four risers make lower steps and a longer flight", () => {
    const layout = entryStairsLayout({ stairsRisers: 4, stairsRailing: "none" });
    expect(layout.riser).toBeCloseTo(0.9, 9);
    expect(layout.treads).toHaveLength(3);
    expect(layout.treads.at(-1)!.top + layout.riser).toBeCloseTo(3.6, 9);
    expect(layout.projection).toBeCloseTo(4 + 3 * 1.3, 9);
  });

  it("put the handrails outside the clear width, on the side asked for, with a post at every tread", () => {
    const both = entryStairsLayout({ stairsRailing: "both", stairsRailThickness: 0.4 });
    expect(both.totalWidth).toBeCloseTo(7.3, 9);
    expect(both.railSides).toHaveLength(2);
    // Two treads, the landing's edge and the wall.
    expect(both.posts).toHaveLength(4);
    expect(both.height).toBeCloseTo(3.6 + 5.6, 9);
    const left = entryStairsLayout({ stairsRailing: "left" });
    expect(left.railSides).toHaveLength(1);
    expect(left.railSides[0]).toBeLessThan(0);
    expect(entryStairsLayout({ stairsRailing: "right" }).railSides[0]).toBeGreaterThan(0);
    // Open wood: the stringers widen the stairs, and a post as thin as a stringer stands on it.
    expect(entryStairsLayout({ stairsStyle: "wood", stairsStringer: 0.5, stairsRailing: "none" }).totalWidth).toBeCloseTo(7.5, 9);
    expect(entryStairsLayout({ stairsStyle: "wood", stairsStringer: 0.5, stairsRailing: "both" }).totalWidth).toBeCloseTo(7.5, 9);
  });

  it("warn about planks thicker than a step and parts thinner than a nozzle line", () => {
    expect(entryStairsLayout({ stairsStyle: "wood", stairsPlank: 1.5 }).warnings).toContain("plankThick");
    expect(entryStairsLayout({ stairsStyle: "wood", stairsStringer: 0.2 }).warnings).toContain("thin");
    expect(entryStairsLayout({ stairsRailing: "none", stairsRailThickness: 0.2 }).warnings).toEqual([]);
  });

  it("bring every value within its limits", () => {
    const s = entryStairsSettings({ stairsRisers: 2.6, stairsWidth: -3, stairsStyle: "marble" as never, stairsRailing: "up" as never, stairsLanding: Number.NaN });
    expect(s).toMatchObject({ stairsRisers: 3, stairsWidth: 0.5, stairsStyle: "concrete", stairsRailing: "both", stairsLanding: 4 });
  });
});

describe("the entry stairs' body", () => {
  it("is one closed body that fills its box, in both styles and with every railing", () => {
    const cases: Partial<WorkplaneShape>[] = [];
    for (const stairsStyle of ["concrete", "wood"] as const) {
      for (const stairsRailing of ["none", "left", "right", "both"] as const) cases.push({ stairsStyle, stairsRailing });
      cases.push({ stairsStyle, stairsRisers: 1 }, { stairsStyle, stairsRisers: 7, stairsRise: 9 });
      // Stairs shallower than their posts: the posts and rails stay within the box (Gemini round 2).
      // Rails thicker than the room under them stay above the foot (Antigravity round 1).
      cases.push({ stairsStyle, stairsRise: 1, stairsRailHeight: 0.5, stairsRailThickness: 5 }, { stairsStyle, stairsRise: 0.2, stairsRisers: 3, stairsRailHeight: 0.5, stairsRailThickness: 20 });
      cases.push({ stairsStyle, stairsRisers: 1, stairsLanding: 0.3 }, { stairsStyle, stairsRisers: 2, stairsTread: 0.1, stairsLanding: 0.2 }, { stairsStyle, stairsRisers: 3, stairsTread: 0.3, stairsLanding: 0.5, stairsRailThickness: 1 });
    }
    for (const extra of cases) {
      const source = shape(extra);
      const solid = solidOf(entryStairsTriangles(source));
      expect(solid.status()).toBe("NoError");
      expect(solid.decompose()).toHaveLength(1);
      expect(solid.volume()).toBeGreaterThan(0);
      const box = solid.boundingBox();
      expect(box.min[1]).toBeCloseTo(0, 5);
      expect(box.max[1]).toBeCloseTo(source.height, 4);
      expect(box.max[0] - box.min[0]).toBeCloseTo(source.width!, 4);
      expect(box.max[0] + box.min[0]).toBeCloseTo(0, 4);
      expect(box.max[2]).toBeCloseTo(source.depth! / 2, 4);
      expect(box.min[2]).toBeCloseTo(-source.depth! / 2, 4);
    }
  });

  it("is solid concrete under the landing and open between the wooden treads", () => {
    const concrete = solidOf(entryStairsTriangles(shape({ stairsRailing: "none" })));
    const wood = solidOf(entryStairsTriangles(shape({ stairsRailing: "none", stairsStyle: "wood" })));
    // Concrete: the landing 6.5 x 4 x 3.6 and the steps 6.5 x 1.3 x (2.4 + 1.2).
    expect(concrete.volume()).toBeCloseTo(6.5 * 4 * 3.6 + 6.5 * 1.3 * 3.6, 3);
    expect(wood.volume()).toBeLessThan(concrete.volume() / 2);
  });

  it("is the mesh the editor's tools take, with a volume", () => {
    const mesh = meshForShape(shape());
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeGreaterThan(100);
  });

  it("is stretched by a box drawn wider than its settings give", () => {
    const box = solidOf(entryStairsTriangles({ ...shape(), width: 16 })).boundingBox();
    expect(box.max[0] - box.min[0]).toBeCloseTo(16, 4);
  });
});

describe("the entry stairs in the editor", () => {
  it("have a tile among the building parts and start as the N-scale stairs of the discussion", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "entryStairs")!;
    expect(asset).toMatchObject({ kind: "entryStairs" });
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "architecture")!.shapes).toContain("entryStairs");
    const size = shapeAssetDefaultDimensions("entryStairs");
    expect(size.width).toBeCloseTo(7.3, 9);
    expect(size.depth).toBeCloseTo(6.6, 9);
    expect(size.height).toBeCloseTo(9.2, 9);
    const created = makeShapeFromAsset(asset);
    expect(created).toMatchObject({ kind: "entryStairs", stairsRise: 3.6, stairsRisers: 3, stairsWidth: 6.5, stairsStyle: "concrete", stairsRailing: "both" });
    expect(created.depth).toBeCloseTo(6.6, 9);
    expect(MESSAGES_EN["shape.entryStairs"]).toBe("Entry stairs");
    expect(guideSectionForShape(created)).toBe("entryStairs");
  });

  it("keep the stairs' foot at the wall where it was when more risers make them deeper", () => {
    const before = { ...shape(), x: 10, z: 5, rotation: 90 } as WorkplaneShape;
    const patch = entryStairsSettingsPatch(before, { stairsRisers: 5 });
    const after = { ...before, ...patch } as WorkplaneShape;
    expect(after.depth).toBeCloseTo(6.6 + 2 * 1.3, 9);
    expect(after.height).toBeCloseTo(before.height, 9);
    const foot = (s: WorkplaneShape) => transformMesh({ name: "p", vertices: [[0, 0, -s.depth! / 2]], faces: [] }, s).vertices[0];
    foot(after).forEach((value, i) => expect(value).toBeCloseTo(foot(before)[i], 6));
  });

  it("keep a size asked for through MCP together with a setting as it is asked, and fit the box to a setting alone", () => {
    const before = { ...shape(), x: 10, z: 5, rotation: 90 } as WorkplaneShape;
    // A height and a setting: the setting is taken, the width, depth, size and place stay as they were.
    expect(entryStairsUpdatePatch(before, { height: 9, stairsRisers: 5 })).toEqual({ height: 9, stairsRisers: 5 });
    // A width and a setting: the depth and the size are not fitted over the width asked for.
    expect(entryStairsUpdatePatch(before, { width: 50, stairsRisers: 5 })).toEqual({ width: 50, stairsRisers: 5 });
    // A setting alone: the box and the place follow it, as in the panel; a place asked for is kept.
    expect(entryStairsUpdatePatch(before, { stairsRisers: 5 })).toEqual(entryStairsSettingsPatch(before, { stairsRisers: 5 }));
    expect(entryStairsUpdatePatch(before, { stairsRisers: 5, x: 3 })).toMatchObject({ ...entryStairsSettingsPatch(before, { stairsRisers: 5 }), x: 3 });
  });

  it("are told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape(), shape())).toBe(true);
    expect(workplaneShapesEqual(shape(), shape({ stairsRailing: "left" }))).toBe(false);
    for (const key of ENTRY_STAIRS_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["entryStairs"]);
    }
    expect(normalizeShapeCustomizations({ entryStairs: { stairsRisers: 99, stairsStyle: "wood", stairsRailing: "sideways", stairsTread: 2 } } as never).entryStairs).toMatchObject({ stairsRisers: 60, stairsStyle: "wood", stairsTread: 2 });
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Stairs", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ stairsRisers: 5, stairsStyle: "wood", stairsRailing: "right", stairsPlank: 0.6 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "entryStairs", stairsRisers: 5, stairsStyle: "wood", stairsRailing: "right", stairsPlank: 0.6 });
    await expect(pack([shape({ stairsTread: -1 })]).then(importLylProject)).rejects.toThrow(/stairsTread/);
    await expect(pack([shape({ stairsStyle: "marble" as never })]).then(importLylProject)).rejects.toThrow(/stairsStyle/);
  });
});
