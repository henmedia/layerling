import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { GRATING_PLATFORM_KEYS, GRATING_PLATFORM_MAX_BARS, gratingPlatformLayout, gratingPlatformNaturalSize, gratingPlatformSettings } from "@/lib/gratingPlatform";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import { gratingPlatformTriangles } from "@/lib/gratingPlatformGeometry";
import { gratingPlatformSettingsPatch, gratingPlatformUpdatePatch } from "@/lib/gratingPlatformEdit";
import { meshForShape, transformMesh } from "@/lib/editorMeshCore";
import { closedMeshVolume } from "@/lib/cadProfileExtrusion";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { makeShapeFromAsset, shapeAssetDefaultDimensions, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { shapeSupportsTaper, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { MESSAGES_EN } from "@/lib/messages.en";
import { guideSectionForShape } from "@/lib/guideLinks";
// @ts-expect-error the tool list is a plain .mjs module
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";

// The grating platform of Discussion #2637: a landing or walkway with a bar grating deck and railings, for model industry.

let runtime: Awaited<ReturnType<typeof manifoldModule>>;
beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

const NO_RAILS = { platformRailFront: false, platformRailBack: false, platformRailLeft: false, platformRailRight: false };

function shape(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const natural = gratingPlatformNaturalSize(extra);
  return { id: "platform-1", name: "Grating platform", kind: "gratingPlatform", x: 0, z: 0, elevation: 0, size: natural.width, width: natural.width, depth: natural.depth, height: natural.height, rotation: 0, color: "#8f969c", ...gratingPlatformSettings({}), ...extra } as WorkplaneShape;
}

/** The platform's triangles as the kernel sees them: one body each, with its volume. */
function solidOf(positions: Float32Array) {
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: Uint32Array.from({ length: positions.length / 3 }, (_, i) => i) });
  mesh.merge();
  return runtime.Manifold.ofMesh(mesh);
}

describe("the grating platform's measures", () => {
  it("are those of the N-scale example: 12 x 8 mm, 7 main bars at least 0.5 mm apart, 6 cross bars, railings round it", () => {
    const layout = gratingPlatformLayout({});
    expect(layout.inner).toEqual({ x0: -5.2, x1: 5.2, z0: -3.2, z1: 3.2 });
    expect(layout.bars).toHaveLength(7);
    expect(layout.gap).toBeCloseTo((6.4 - 7 * 0.3) / 8, 9);
    expect(layout.gap).toBeGreaterThanOrEqual(0.5);
    expect(layout.crossBars).toHaveLength(6);
    expect(layout.crossPitch).toBeCloseTo(10.4 / 7, 9);
    expect(layout.height).toBeCloseTo(0.8 + 6.9, 9);
    expect(layout.backing).toBeCloseTo(0.5, 9);
    expect(layout.warnings).toEqual([]);
  });

  it("warn of a gap too narrow only where one is: a single cross bar leaves half its width to each side", () => {
    const one = gratingPlatformLayout({ ...NO_RAILS, platformGrating: "open", platformLength: 3.6, platformFrame: 0.8, platformCrossBar: 0.8, platformCrossSpacing: 1.5, platformMinimum: 0.4 });
    expect(one.crossBars).toHaveLength(1);
    expect(one.warnings).not.toContain("narrowGaps");
  });

  it("show every length of the platform in the workspace unit", () => {
    for (const id of ["platformLength", "platformWidth", "platformThickness", "platformFrame", "platformBar", "platformGap", "platformCrossBar", "platformCrossSpacing", "platformReliefDepth", "platformMinimum", "platformRailHeight", "platformRailThickness", "platformPostSpacing", "platformToeHeight", "platformOpeningWidth", "platformOpeningOffset"]) {
      expect(propertyUsesLengthUnit(id)).toBe(true);
    }
    expect(propertyUsesLengthUnit("platformGrating")).toBe(false);
  });

  it("leave an opening on an edge without a railing alone, and cap the bars so the kernel is not asked for thousands of joins", () => {
    const off = gratingPlatformLayout({ ...NO_RAILS, platformWidth: 3, platformOpening: "left", platformOpeningWidth: 4, platformOpeningOffset: 2 });
    expect(off.warnings).not.toContain("openingTooWide");
    const dense = gratingPlatformLayout({ ...NO_RAILS, platformGrating: "open", platformLength: 200, platformWidth: 200, platformBar: 0.1, platformGap: 0.1, platformCrossSpacing: 0.2 });
    expect(dense.bars.length).toBeLessThanOrEqual(GRATING_PLATFORM_MAX_BARS);
    expect(dense.crossBars.length).toBeLessThanOrEqual(GRATING_PLATFORM_MAX_BARS);
    expect(GRATING_PLATFORM_MAX_BARS).toBeLessThanOrEqual(100);
  });

  it("spread the main bars evenly with the frame as the outermost bars, and turn them by 90 degrees", () => {
    const along = gratingPlatformLayout({ ...NO_RAILS });
    // Every gap, the ones at the frame included, is the same.
    const edges = [along.inner!.z0, ...along.bars.flatMap((bar) => [bar.z0, bar.z1]), along.inner!.z1];
    for (let i = 0; i < edges.length; i += 2) expect(edges[i + 1] - edges[i]).toBeCloseTo(along.gap, 9);
    // The bars run along x and reach halfway into the frame.
    expect(along.bars[0].x0).toBeCloseTo(-5.6, 9);
    expect(along.bars[0].x1).toBeCloseTo(5.6, 9);
    const across = gratingPlatformLayout({ ...NO_RAILS, platformBarsAlong: "width" });
    expect(across.bars).toHaveLength(Math.floor((10.4 - 0.5) / 0.8));
    expect(across.bars[0].z1 - across.bars[0].z0).toBeCloseTo(7.2, 9);
    expect(across.crossBars).toHaveLength(Math.ceil(6.4 / 1.5) - 1);
  });

  it("split the railing at the opening, with a post on each side and none in it", () => {
    const layout = gratingPlatformLayout({});
    expect(layout.opening).toEqual({ edge: "left", from: 2, to: 6 });
    const left = layout.runs.filter((run) => run.edge === "left");
    expect(left).toHaveLength(2);
    expect(left[0].box.z1).toBeCloseTo(-2, 9);
    expect(left[1].box.z0).toBeCloseTo(2, 9);
    const posts = left.flatMap((run) => run.posts);
    expect(posts.some((post) => post.z1 > -2 + 1e-9 && post.z0 < 2 - 1e-9)).toBe(false);
    expect(posts.some((post) => Math.abs(post.z1 + 2) < 1e-9)).toBe(true);
    expect(posts.some((post) => Math.abs(post.z0 - 2) < 1e-9)).toBe(true);
    // The long edges have a post at each end and one between, no further apart than the spacing.
    const front = layout.runs.find((run) => run.edge === "front")!;
    expect(front.posts).toHaveLength(3);
    expect(front.posts[1].x0 - front.posts[0].x0).toBeLessThanOrEqual(6);
  });

  it("warn about thin open bars, narrow gaps, a thin railing, a relief too deep, a full frame and an opening too wide", () => {
    expect(gratingPlatformLayout({ platformGrating: "open" }).warnings).toEqual(["thinBars"]);
    expect(gratingPlatformLayout({ platformGrating: "open", platformBar: 0.5, platformCrossBar: 0.5, platformGap: 0.2 }).warnings).toEqual(["narrowGaps"]);
    expect(gratingPlatformLayout({ platformRailThickness: 0.3 }).warnings).toEqual(["thinRail"]);
    // Cross bars alone, no main bar fitting, still warn when they are thin (Gemini round 1).
    expect(gratingPlatformLayout({ platformGrating: "open", platformGap: 10 }).warnings).toEqual(["thinBars"]);
    expect(gratingPlatformLayout({ ...NO_RAILS, platformRailThickness: 0.3 }).warnings).toEqual([]);
    const deep = gratingPlatformLayout({ platformReliefDepth: 1 });
    expect(deep.warnings).toEqual(["reliefTooDeep"]);
    expect(deep.backing).toBeCloseTo(0.4, 9);
    expect(gratingPlatformLayout({ platformFrame: 4 }).warnings).toEqual(["frameFills"]);
    const wide = gratingPlatformLayout({ platformOpeningWidth: 10 });
    expect(wide.warnings).toEqual(["openingTooWide"]);
    expect(wide.opening).toEqual({ edge: "left", from: 0, to: 8 });
    expect(wide.runs.some((run) => run.edge === "left")).toBe(false);
  });

  it("bring every value within its limits", () => {
    const s = gratingPlatformSettings({ platformLength: -3, platformGrating: "mesh" as never, platformOpening: "up" as never, platformRailLeft: "yes" as never, platformGap: Number.NaN });
    expect(s).toMatchObject({ platformLength: 1, platformGrating: "relief", platformOpening: "left", platformRailLeft: true, platformGap: 0.5 });
  });
});

describe("the grating platform's body", () => {
  it("is one closed body that fills its box, in both gratings, both bar directions and every railing", () => {
    const cases: Partial<WorkplaneShape>[] = [];
    for (const platformGrating of ["relief", "open"] as const) {
      for (const platformBarsAlong of ["length", "width"] as const) {
        cases.push({ platformGrating, platformBarsAlong }, { platformGrating, platformBarsAlong, ...NO_RAILS });
        for (const platformOpening of ["none", "front", "back", "right"] as const) cases.push({ platformGrating, platformBarsAlong, platformOpening, platformOpeningOffset: 0 });
      }
      cases.push({ platformGrating, platformRailFront: false, platformMidrail: false, platformToePlate: false });
      cases.push({ platformGrating, platformFrame: 4 }, { platformGrating, platformGap: 20 }, { platformGrating, platformCrossSpacing: 50 });
      cases.push({ platformGrating, platformLength: 40, platformWidth: 3, platformPostSpacing: 0.5, platformOpening: "front", platformOpeningWidth: 0.2 });
      // Rails thicker than the railing is high or the deck is wide, and cross bars wider than the field stay in the box (Gemini round 1).
      cases.push({ platformGrating, platformRailHeight: 0.5, platformRailThickness: 2 }, { platformGrating, platformRailHeight: 1, platformRailThickness: 1.5 });
      cases.push({ platformGrating, platformWidth: 1, platformRailThickness: 2 }, { platformGrating, platformLength: 3, platformFrame: 0.5, platformCrossSpacing: 1, platformCrossBar: 5 });
    }
    for (const extra of cases) {
      const source = shape(extra);
      const solid = solidOf(gratingPlatformTriangles(source));
      expect(solid.status()).toBe("NoError");
      expect(solid.decompose()).toHaveLength(1);
      const box = solid.boundingBox();
      expect(box.min[1]).toBeCloseTo(0, 5);
      expect(box.max[1]).toBeCloseTo(source.height, 4);
      expect(box.min[0]).toBeCloseTo(-source.width! / 2, 4);
      expect(box.max[0]).toBeCloseTo(source.width! / 2, 4);
      expect(box.min[2]).toBeCloseTo(-source.depth! / 2, 4);
      expect(box.max[2]).toBeCloseTo(source.depth! / 2, 4);
    }
  });

  it("is open between the bars as an open grating and closed underneath as a relief, with the same top", () => {
    const open = solidOf(gratingPlatformTriangles(shape({ ...NO_RAILS, platformGrating: "open" })));
    const relief = solidOf(gratingPlatformTriangles(shape({ ...NO_RAILS })));
    // One hole in each field between two main bars and two cross bars: 8 x 7.
    expect(open.genus()).toBe(8 * 7);
    expect(relief.genus()).toBe(0);
    // The relief is the open grating's top 0.3 mm on a 0.5 mm backing under the whole deck.
    expect(relief.volume()).toBeCloseTo(12 * 8 * 0.5 + (open.volume() * 0.3) / 0.8, 4);
    expect(relief.boundingBox().max[1]).toBeCloseTo(open.boundingBox().max[1], 6);
  });

  it("is the mesh the editor's tools take, with a volume", () => {
    const mesh = meshForShape(shape());
    expect(closedMeshVolume(mesh.vertices, mesh.faces)).toBeGreaterThan(40);
  });

  it("is stretched by a box drawn larger than its settings give", () => {
    const box = solidOf(gratingPlatformTriangles({ ...shape(), width: 24 })).boundingBox();
    expect(box.max[0] - box.min[0]).toBeCloseTo(24, 4);
  });
});

describe("the grating platform in the editor", () => {
  it("has a tile among the building parts and starts as the N-scale landing of the discussion", () => {
    const asset = toolbarShapeAssets.find((entry) => entry.id === "gratingPlatform")!;
    expect(asset).toMatchObject({ kind: "gratingPlatform" });
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "architecture")!.shapes).toContain("gratingPlatform");
    const size = shapeAssetDefaultDimensions("gratingPlatform");
    expect(size).toEqual({ width: 12, depth: 8, height: 7.7 });
    const created = makeShapeFromAsset(asset);
    expect(created).toMatchObject({ kind: "gratingPlatform", platformLength: 12, platformWidth: 8, platformFrame: 0.8, platformGrating: "relief", platformOpening: "left", platformOpeningWidth: 4 });
    expect(MESSAGES_EN["shape.gratingPlatform"]).toBe("Grating platform");
    expect(guideSectionForShape(created)).toBe("gratingPlatform");
    // Taper and twist would bend its millimetre bars and posts, as on the ladder and the stairs (Gemini round 1).
    expect(shapeSupportsTaper("gratingPlatform")).toBe(false);
  });

  it("keeps the middle of the deck's underside in place when a setting changes its box, also turned", () => {
    const before = { ...shape(), x: 10, z: 5, elevation: 3, rotation: 90 } as WorkplaneShape;
    const patch = gratingPlatformSettingsPatch(before, { platformLength: 20, ...NO_RAILS });
    const after = { ...before, ...patch } as WorkplaneShape;
    expect(after.width).toBeCloseTo(20, 9);
    expect(after.height).toBeCloseTo(0.8, 9);
    const foot = (s: WorkplaneShape) => transformMesh({ name: "p", vertices: [[0, 0, 0]], faces: [] }, s).vertices[0];
    foot(after).forEach((value, i) => expect(value).toBeCloseTo(foot(before)[i], 6));
  });

  it("keeps a size asked for through MCP together with a setting as it is asked, and fits the box to a setting alone", () => {
    const before = { ...shape(), x: 10, z: 5, elevation: 3, rotation: 90 } as WorkplaneShape;
    // A height and a setting: the setting is taken, the width, depth, size and place stay as they were.
    expect(gratingPlatformUpdatePatch(before, { height: 4, platformLength: 20 })).toEqual({ height: 4, platformLength: 20 });
    // A depth and a setting: the width and the size are not fitted over the depth asked for.
    expect(gratingPlatformUpdatePatch(before, { depth: 30, platformLength: 20 })).toEqual({ depth: 30, platformLength: 20 });
    // A setting alone: the box and the place follow it, as in the panel; a place asked for is kept.
    expect(gratingPlatformUpdatePatch(before, { platformLength: 20 })).toEqual(gratingPlatformSettingsPatch(before, { platformLength: 20 }));
    expect(gratingPlatformUpdatePatch(before, { platformLength: 20, elevation: 7 })).toMatchObject({ ...gratingPlatformSettingsPatch(before, { platformLength: 20 }), elevation: 7 });
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(shape(), shape())).toBe(true);
    expect(workplaneShapesEqual(shape(), shape({ platformRailBack: false }))).toBe(false);
    expect(workplaneShapesEqual(shape(), shape({ platformBarsAlong: "width" }))).toBe(false);
    for (const key of GRATING_PLATFORM_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["gratingPlatform"]);
    }
    expect(normalizeShapeCustomizations({ gratingPlatform: { platformLength: 999, platformGrating: "open", platformOpening: "sideways", platformMidrail: false, platformToePlate: "no" } } as never).gratingPlatform).toMatchObject({ platformLength: 500, platformGrating: "open", platformMidrail: false });
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Platform", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([shape({ platformGrating: "open", platformBarsAlong: "width", platformRailFront: false, platformOpening: "back", platformGap: 0.7 })]));
    expect(restored.shapes[0]).toMatchObject({ kind: "gratingPlatform", platformGrating: "open", platformBarsAlong: "width", platformRailFront: false, platformOpening: "back", platformGap: 0.7 });
    await expect(pack([shape({ platformGap: -1 })]).then(importLylProject)).rejects.toThrow(/platformGap/);
    await expect(pack([shape({ platformGrating: "mesh" as never })]).then(importLylProject)).rejects.toThrow(/platformGrating/);
    await expect(pack([shape({ platformMidrail: "yes" as never })]).then(importLylProject)).rejects.toThrow(/platformMidrail/);
  });
});
