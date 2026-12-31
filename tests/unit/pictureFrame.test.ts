import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { pictureFrameEdgeFunction, pictureFrameMesh, signedVolume } from "@/lib/pictureFrame/frameGeometry";
import {
  PICTURE_FRAME_DEFAULTS,
  PICTURE_FRAME_EDGES,
  PICTURE_FRAME_OUTLINES,
  PICTURE_FRAME_PROFILES,
  normalizePictureFrameSettings,
  pictureFrameDims,
  pictureFrameSettingsEqual,
} from "@/lib/pictureFrame/frameSettings";
import { pictureFrameNaturalSize, pictureFrameTriangles } from "@/lib/pictureFrameShape";
import { mcpPictureFrameSettings, pictureFrameSettingsPatch, pictureFrameSwapPatch } from "@/lib/pictureFrameEdit";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { creatableShapeKinds, shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
import type { WorkplaneShape } from "@/types/layerling";

// The work itself takes a few seconds, and longer beside other tests.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

/** The frame's mesh as a Manifold body: the kernel refuses anything that is not closed and free of self-crossing edges. */
function frameSolid(settings: Parameters<typeof pictureFrameMesh>[0]) {
  const { positions, indices } = pictureFrameMesh(settings);
  const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices });
  mesh.merge();
  return new runtime.Manifold(mesh);
}

function frameShape(): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame");
  if (!asset) throw new Error("no picture frame in the library");
  return canonicalizeShape(makeShapeFromAsset(asset) as WorkplaneShape);
}

describe("picture frame settings", () => {
  it("brings every value within its limits and drops what it does not know", () => {
    const settings = normalizePictureFrameSettings({ artWidth: -5, artHeight: 99999, outline: "triangle" as never, profile: "ogee", overlap: Number.NaN, mat: "yes" as never });
    expect(settings.artWidth).toBe(30);
    expect(settings.artHeight).toBe(1500);
    expect(settings.outline).toBe("rect");
    expect(settings.overlap).toBe(PICTURE_FRAME_DEFAULTS.overlap);
    expect(settings.mat).toBe(false);
    expect(pictureFrameSettingsEqual({}, PICTURE_FRAME_DEFAULTS)).toBe(true);
    expect(pictureFrameSettingsEqual({ edge: "waves" }, PICTURE_FRAME_DEFAULTS)).toBe(false);
  });

  it("takes null, empty text, booleans and lists for no number: the default stands (Antigravity, #2451)", () => {
    const settings = normalizePictureFrameSettings({ artWidth: null, profileWidth: "", edgeBreak: true, artHeight: [] as never, overlap: false as never });
    expect(settings.artWidth).toBe(PICTURE_FRAME_DEFAULTS.artWidth);
    expect(settings.profileWidth).toBe(PICTURE_FRAME_DEFAULTS.profileWidth);
    expect(settings.edgeBreak).toBe(PICTURE_FRAME_DEFAULTS.edgeBreak);
    expect(settings.artHeight).toBe(PICTURE_FRAME_DEFAULTS.artHeight);
    expect(settings.overlap).toBe(PICTURE_FRAME_DEFAULTS.overlap);
    expect(normalizePictureFrameSettings({ artWidth: "150" as never }).artWidth).toBe(150);
  });

  it("is told back by the scene reading with all its settings, taken again as they are (Antigravity, #2451)", () => {
    const shape = { ...frameShape(), pictureFrame: { artWidth: 210, artHeight: 297, edge: "waves" as const } } as WorkplaneShape;
    const text = mcpShapeSummary(shape).settings?.pictureFrame;
    expect(typeof text).toBe("string");
    expect(normalizePictureFrameSettings(JSON.parse(String(text)))).toEqual(normalizePictureFrameSettings(shape.pictureFrame));
  });

  it("keeps a patterned edge of a huge frame below a few hundred thousand triangles (Antigravity, #2451)", () => {
    const mesh = pictureFrameMesh({ artWidth: 1500, artHeight: 1500, mat: true, matBorder: 150, edge: "waves", edgePitch: 6 });
    expect(mesh.indices.length / 3).toBeLessThan(900000);
  });

  it("makes the rabbet deep enough for clips, backing, picture, mat and glass", () => {
    const plain = pictureFrameDims({});
    // 2.6 room for the clips + 2 backing + 0.3 photo + 1 acrylic + 0.3 air.
    expect(plain.rabbet).toBeCloseTo(6.2, 6);
    expect(plain.sightWidth).toBe(130 - 2 * 4);
    expect(plain.rabbetWidth).toBeCloseTo(130 + 2 * 0.5, 6);
    const matted = pictureFrameDims({ mat: true, matBorder: 30, matThickness: 1.2, glass: "glass3" });
    expect(matted.rabbet).toBeCloseTo(6.2 + 1.2 + 2, 6);
    // The mat's window lies 2 mm over the photo; its border shows round it, so the opening grows by twice the border.
    expect(matted.windowWidth).toBe(126);
    expect(matted.sightWidth).toBe(186);
  });

  it("raises a moulding too low for its rabbet and widens one too narrow for a wall behind it", () => {
    const dims = pictureFrameDims({ profileHeight: 5, profileWidth: 10, overlap: 15, glass: "glass3", backerThickness: 5 });
    expect(dims.heightRaised).toBe(true);
    expect(dims.height).toBeGreaterThan(dims.minFace);
    expect(dims.faceWidened).toBe(true);
    expect(dims.faceWidth).toBeCloseTo(15.5 + 6, 6);
  });
});

describe("picture frame body", () => {
  it("is one closed solid for every outline, profile and outer edge", () => {
    for (const outline of PICTURE_FRAME_OUTLINES) {
      for (const profile of PICTURE_FRAME_PROFILES) {
        const solid = frameSolid({ outline, profile });
        expect(solid.status(), `${outline} ${profile}`).toBe("NoError");
        expect(solid.genus(), `${outline} ${profile}`).toBe(1);
        expect(solid.volume()).toBeGreaterThan(0);
        solid.delete();
      }
    }
    for (const edge of PICTURE_FRAME_EDGES) {
      for (const outline of PICTURE_FRAME_OUTLINES) {
        const solid = frameSolid({ edge, outline, mat: true, edgeAmplitude: 4, edgePitch: 12 });
        expect(solid.status(), `${edge} ${outline}`).toBe("NoError");
        expect(solid.genus(), `${edge} ${outline}`).toBe(1);
        solid.delete();
      }
    }
  });

  it("faces its triangles outwards and has the size its measures give", () => {
    const { positions, indices, dims } = pictureFrameMesh({});
    expect(signedVolume(positions, indices)).toBeGreaterThan(0);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < positions.length; i += 3) {
      minX = Math.min(minX, positions[i]); maxX = Math.max(maxX, positions[i]);
      minY = Math.min(minY, positions[i + 1]); maxY = Math.max(maxY, positions[i + 1]);
      minZ = Math.min(minZ, positions[i + 2]); maxZ = Math.max(maxZ, positions[i + 2]);
    }
    expect(maxX - minX).toBeCloseTo(dims.outerWidth, 3);
    expect(maxY - minY).toBeCloseTo(dims.outerHeight, 3);
    expect(minZ).toBeCloseTo(0, 6);
    // The ogee's top lies at its outer edge, where the broken edge takes a little off.
    expect(maxZ).toBeLessThanOrEqual(dims.height + 1e-6);
    expect(maxZ).toBeGreaterThan(dims.height - 1);
  });

  it("leaves the rabbet open behind the lip: a plate of the glass's size fits from the back, one of the opening's does not fall through", () => {
    const solid = frameSolid({});
    const dims = pictureFrameDims({});
    const glass = runtime.Manifold.cube([dims.rabbetWidth - 0.2, dims.rabbetHeight - 0.2, dims.rabbet - 0.1], true).translate([0, 0, (dims.rabbet - 0.1) / 2 + 0.01]);
    expect(solid.intersect(glass).volume()).toBeLessThan(1e-3);
    const lip = runtime.Manifold.cube([dims.sightWidth + 2, dims.sightHeight + 2, 0.5], true).translate([0, 0, dims.rabbet + 0.5]);
    expect(solid.intersect(lip).volume()).toBeGreaterThan(1);
  });

  it("repeats the outer edge's pattern a whole number of times round the frame", () => {
    for (const edge of PICTURE_FRAME_EDGES.filter((entry) => entry !== "plain")) {
      const along = pictureFrameEdgeFunction(edge, 3, 20, 517);
      expect(along(0)).toBeCloseTo(along(517), 3);
      expect(along(0.3)).toBeCloseTo(along(517.3), 3);
    }
    expect(pictureFrameEdgeFunction("plain", 3, 20, 517)(10)).toBe(0);
  });
});

describe("picture frame in the editor", () => {
  it("stands in the library's decorative section and starts at its own size", () => {
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "decorative")?.shapes).toContain("pictureFrame");
    const shape = frameShape();
    const natural = pictureFrameNaturalSize(shape.pictureFrame);
    expect(shape.width).toBeCloseTo(natural.width, 6);
    expect(shape.depth).toBeCloseTo(natural.depth, 6);
    expect(shape.height).toBeCloseTo(natural.height, 6);
  });

  it("fits its box to a changed setting, keeping a stretch, and stretches with its box", () => {
    const shape = frameShape();
    const bigger = { ...shape, ...pictureFrameSettingsPatch(shape, { artWidth: 210, artHeight: 297 }) } as WorkplaneShape;
    expect(bigger.width).toBeCloseTo(pictureFrameNaturalSize(bigger.pictureFrame).width, 6);
    expect(bigger.pictureFrame?.artWidth).toBe(210);
    const tall = { ...bigger, height: bigger.height * 2 };
    const wavy = { ...tall, ...pictureFrameSettingsPatch(tall, { edge: "waves" }) } as WorkplaneShape;
    expect(wavy.height).toBeCloseTo(pictureFrameNaturalSize(wavy.pictureFrame).height * 2, 6);
    const triangles = pictureFrameTriangles(wavy);
    let maxY = 0;
    for (let i = 1; i < triangles.length; i += 3) maxY = Math.max(maxY, triangles[i]);
    expect(maxY).toBeCloseTo(wavy.height, 3);
    expect(workplaneShapesEqual(bigger, wavy)).toBe(false);
    expect(workplaneShapesEqual(bigger, { ...bigger, pictureFrame: { ...bigger.pictureFrame } })).toBe(true);
  });

  it("trades portrait for landscape and back, a stretch with it, where it stands (Discussion #2980)", () => {
    const asset = libraryShapeAssets.find((entry) => entry.kind === "pictureFrame")!;
    const placed = makeShapeFromAsset(asset, { x: 10, z: -20, elevation: 0 }) as WorkplaneShape;
    const shape = { ...placed, ...pictureFrameSettingsPatch(placed, { outline: "arch", mat: true }) } as WorkplaneShape;
    const wide = { ...shape, ...pictureFrameSwapPatch(shape) } as WorkplaneShape;
    expect(wide.pictureFrame).toEqual({ ...shape.pictureFrame, artWidth: 180, artHeight: 130 });
    const own = pictureFrameNaturalSize(wide.pictureFrame);
    expect([wide.width, wide.depth, wide.height]).toEqual([expect.closeTo(own.width, 6), expect.closeTo(own.depth, 6), expect.closeTo(own.height, 6)]);
    expect(wide.width!).toBeGreaterThan(wide.depth!);
    expect([wide.x, wide.z]).toEqual([expect.closeTo(shape.x, 6), expect.closeTo(shape.z, 6)]);

    // Stretched to half as wide again and turned: the box lies on its side, and a second swap gives the frame back.
    const stretched = { ...shape, width: shape.width! * 1.5, rotation: 30 } as WorkplaneShape;
    const swapped = { ...stretched, ...pictureFrameSwapPatch(stretched) } as WorkplaneShape;
    expect(swapped.width).toBeCloseTo(stretched.depth!, 1);
    expect(swapped.depth).toBeCloseTo(stretched.width!, 1);
    const back = { ...swapped, ...pictureFrameSwapPatch(swapped) } as WorkplaneShape;
    expect(back.pictureFrame).toEqual(stretched.pictureFrame);
    for (const key of ["width", "depth", "height", "x", "z"] as const) expect(back[key]).toBeCloseTo(stretched[key]!, 3);
  });

  it("is offered through MCP with its settings as one object", () => {
    expect(creatableShapeKinds).toContain("pictureFrame");
    expect(Object.keys(shapeSettingSchema)).toContain("pictureFrame");
    expect(MCP_SHAPE_SETTING_KEYS).toContain("pictureFrame");
    expect(mcpPictureFrameSettings('{"profile":"bead"}')).toEqual({ profile: "bead" });
    expect(mcpPictureFrameSettings("not json")).toBeNull();
    expect(mcpPictureFrameSettings([1])).toBeNull();
  });

  it("keeps its settings in a saved design", async () => {
    const shape = { ...frameShape(), id: "frame-1" };
    const framed = { ...shape, ...pictureFrameSettingsPatch(shape, { outline: "oval", profile: "bead", edge: "pearls", mat: true }) } as WorkplaneShape;
    const shapes = [framed];
    const file = await exportLylProject({
      projectId: "p", projectName: "Frame", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(file);
    const back = restored.shapes.find((entry) => entry.id === "frame-1");
    expect(back?.kind).toBe("pictureFrame");
    expect(pictureFrameSettingsEqual(back?.pictureFrame, framed.pictureFrame)).toBe(true);
    expect(back?.pictureFrame?.outline).toBe("oval");
  });
});

it("refuses a saved frame whose settings are not an object", async () => {
  const shapes = [{ ...frameShape(), pictureFrame: "big" } as never];
  await expect((async () => {
    const file = await exportLylProject({
      projectId: "p", projectName: "Frame", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    await importLylProject(file);
  })()).rejects.toThrow(/pictureFrame/);
});
