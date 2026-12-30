import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import {
  ARCH_PART_LIBRARY_ENTRIES,
  ARCH_PART_LIMITS,
  ARCH_PART_MODELS,
  archPartAutoBarWidth,
  archPartBarWidthMax,
  archPartBuild,
  archPartEntryPartCount,
  archPartModelText,
  archPartNaturalSize,
  archPartOffers,
  archPartOutlines,
  archPartParams,
  archPartPieceCount,
  archPartPieces,
  archPartTriangles,
  unionArchPartShells,
} from "@/lib/archPartShape";
import { buildScene, COL } from "@/lib/archParts/engine";
import {
  archPartCutoutShape,
  archPartModelPatch,
  archPartSettingsPatch,
  archPartTextureRegions,
  keepsTextureAway,
  mcpArchPartFields,
  mcpArchPartPatch,
  mcpNamesArchPartFields,
  withArchPartRegions,
} from "@/lib/archPartWall";
import { transformMesh } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { displayShapeName, libraryShapeAssets, makeShapeFromAsset, shapeAssetLabel } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { SURFACE_TEXTURE_MAX_EXCEPT_REGIONS } from "@/lib/surfaceTexture";
import { creatableShapeKinds, shapeSettingSchema } from "../../scripts/layerling-mcp-tools.mjs";
import type { WorkplaneShape } from "@/types/layerling";

let manifold: Awaited<ReturnType<typeof manifoldModule>>;

beforeAll(async () => {
  manifold = await manifoldModule();
  manifold.setup();
  rememberManifoldRuntime(manifold);
});

function part(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const model = overrides.archPartModel ?? "rundbogenfenster";
  const natural = archPartNaturalSize({ archPartModel: model });
  return {
    id: "part",
    name: "Building part",
    kind: "archPart",
    color: "#cccccc",
    x: 0,
    z: 0,
    elevation: 0,
    rotation: 0,
    width: natural.width,
    depth: natural.depth,
    height: natural.height,
    size: Math.max(natural.width, natural.depth),
    archPartModel: model,
    ...overrides,
  };
}

function bounds(positions: ArrayLike<number>) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], positions[i + k]);
      hi[k] = Math.max(hi[k], positions[i + k]);
    }
  }
  return { lo, hi };
}

/** A plate's triangles, as a texture takes them: the box from (-50, 0, -50) to (50, 5, 50). */
function plateTriangles() {
  const corners = [[-50, 0, -50], [50, 0, -50], [50, 0, 50], [-50, 0, 50], [-50, 5, -50], [50, 5, -50], [50, 5, 50], [-50, 5, 50]];
  const faces = [[4, 5, 6], [4, 6, 7], [0, 2, 1], [0, 3, 2], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [0, 4, 7], [0, 7, 3]];
  return faces.flatMap((face) => face.flatMap((corner) => corners[corner]));
}

const plate: WorkplaneShape = { id: "plate", name: "Wall", kind: "box", color: "#aaaaaa", x: 0, z: 0, elevation: 0, rotation: 0, width: 100, depth: 100, height: 5, size: 100 };

/** The bay window built with these settings, its closed pieces as kernel solids. */
function bayWindow(panes: number, windowEmpty: boolean) {
  const model = ARCH_PART_MODELS.find((entry) => entry.id === "erker")!;
  const params = { ...archPartParams({ archPartModel: "erker" }), panes, windowEmpty };
  const mb = buildScene(model, params, true, false).part;
  const triangles = new Map<number, number[]>();
  mb.stlPieces.forEach((piece, index) => {
    if (piece < 0) return;
    if (!triangles.has(piece)) triangles.set(piece, []);
    triangles.get(piece)!.push(index);
  });
  const solids = [...triangles.values()].map((list) => {
    const points: number[] = [], corners: number[] = [], seen = new Map<string, number>();
    let lowY = Infinity, highY = -Infinity;
    for (const index of list) {
      for (let k = 0; k < 3; k += 1) {
        const p = mb.stlTris[index].slice(k * 3, k * 3 + 3);
        lowY = Math.min(lowY, p[1]);
        highY = Math.max(highY, p[1]);
        const key = p.map((value) => value.toFixed(5)).join(",");
        if (!seen.has(key)) {
          seen.set(key, points.length / 3);
          points.push(...p);
        }
        corners.push(seen.get(key)!);
      }
    }
    const solid = manifold.Manifold.ofMesh(new manifold.Mesh({ numProp: 3, vertProperties: Float32Array.from(points), triVerts: Uint32Array.from(corners) }));
    return { solid, frame: mb.stlColors[list[0]] === COL.frame, height: highY - lowY };
  });
  // As the engine sizes its muntins: a share of the frame, which is a share of the part's smaller side.
  const barW = Math.max(0.75, Math.max(1.4, Math.min(params.w, params.h) * 0.1) * 0.42);
  const crossBars = solids.filter((entry) => entry.frame && Math.abs(entry.height - barW) < 1e-3);
  return { solids, crossBars, frameCount: solids.filter((entry) => entry.frame).length };
}

describe("building parts (archPart)", () => {
  it("builds every part of the catalogue in both poses, the mount pose glued on at y = 0", () => {
    expect(ARCH_PART_MODELS).toHaveLength(62);
    for (const model of ARCH_PART_MODELS) {
      for (const pose of ["mount", "print"] as const) {
        const shape = part({ archPartModel: model.id, archPartPose: pose === "print" ? "print" : undefined });
        const natural = archPartNaturalSize(shape);
        const triangles = archPartTriangles({ ...shape, ...natural });
        expect(triangles.length, `${model.id} ${pose}`).toBeGreaterThan(9 * 12);
        expect(triangles.length % 9).toBe(0);
        const { lo, hi } = bounds(triangles);
        expect(lo[1], `${model.id} ${pose} floor`).toBeGreaterThan(-1e-3);
        expect(hi[1] - lo[1], `${model.id} ${pose} height`).toBeCloseTo(natural.height, 1);
        if (pose === "mount") expect(lo[1], `${model.id} sits on its glued side`).toBeLessThan(1e-3);
      }
    }
  }, 240_000);

  it("names every part in German and in English", () => {
    for (const model of ARCH_PART_MODELS) {
      expect(archPartModelText(model, "de").name).toBeTruthy();
      expect(archPartModelText(model, "en").name).toBeTruthy();
    }
  });

  it("offers the print pose only to parts that print better another way", () => {
    expect(archPartOffers(ARCH_PART_MODELS.find((model) => model.id === "rundbogenfenster")!).printPose).toBe(false);
    expect(ARCH_PART_MODELS.some((model) => archPartOffers(model).printPose)).toBe(true);
  });

  it("lays its outlines on its glued side, and none in the print pose", () => {
    const outlines = archPartOutlines(part());
    expect(outlines.length).toBeGreaterThan(0);
    for (const point of outlines.flat()) expect(Math.abs(point[1])).toBeLessThan(1e-3);
    expect(archPartOutlines(part({ archPartPose: "print" }))).toEqual([]);
  });

  it("keeps a texture away from under a part glued on the textured body", () => {
    const window = part({ elevation: 5 });
    const regions = archPartTextureRegions(plate, [plate, window], plateTriangles());
    expect(regions.length).toBeGreaterThan(0);
    for (const region of regions) {
      expect(region.normal[1]).toBeCloseTo(1, 6);
      expect(region.points.length).toBeGreaterThanOrEqual(3);
    }
    const natural = archPartNaturalSize(window);
    const reach = Math.max(...regions.flatMap((region) => region.points.flatMap(([u, v]) => [Math.abs(u), Math.abs(v)])));
    expect(reach).toBeLessThan(Math.max(natural.width, natural.depth));

    const layer = { exceptRegions: [] as typeof regions };
    expect(withArchPartRegions(layer, plate, [plate, window], plateTriangles()).exceptRegions).toHaveLength(regions.length);
  });

  it("leaves the texture alone for parts far off, switched off, hidden or in the print pose", () => {
    const positions = plateTriangles();
    expect(archPartTextureRegions(plate, [plate, part({ x: 500, elevation: 5 })], positions)).toEqual([]);
    expect(keepsTextureAway(part({ archPartSmoothTexture: false }))).toBe(false);
    expect(keepsTextureAway(part({ hidden: true }))).toBe(false);
    expect(keepsTextureAway(part({ archPartPose: "print" }))).toBe(false);
    expect(keepsTextureAway(part())).toBe(true);
    const layer = { exceptRegions: [] };
    expect(withArchPartRegions(layer, plate, [plate], positions)).toBe(layer);
  });

  it("makes the cutout as a hole behind the part, not in the print pose", () => {
    const window = part({ x: 10, z: -4, elevation: 5 });
    const cutout = archPartCutoutShape(window);
    expect(cutout).not.toBeNull();
    expect(cutout!.hole).toBe(true);
    expect(cutout!.archPartCutout).toBe(true);
    expect(cutout!.width).toBeLessThanOrEqual(window.width! + 1e-6);
    // Glued on the plate's top: the cutout reaches down into it, below the part's glued side.
    expect(cutout!.elevation!).toBeLessThan(5);
    expect(Math.abs(cutout!.x - 10)).toBeLessThan(window.width!);
    // What belongs to the part alone stays with it: a hidden or locked part does not make a hidden or locked cutout.
    const owned = archPartCutoutShape(part({
      hidden: true, locked: true, shapeLocked: true, rotationPivot: { x: 1, y: 2, z: 3 }, formulas: { width: "20*2" }, transparent: true, finish: "metal",
    } as never))!;
    for (const key of ["hidden", "locked", "shapeLocked", "rotationPivot", "formulas", "transparent", "finish"]) expect(owned, key).not.toHaveProperty(key);
    expect(archPartCutoutShape(part({ archPartPose: "print" }))).toBeNull();
    expect(archPartCutoutShape(part({ archPartLightHole: false }))).toBeNull();
    expect(archPartCutoutShape(plate)).toBeNull();
  });

  it("keeps the glued point where it was when a setting changes, also on a turned part", () => {
    const glued = (shape: WorkplaneShape) => transformMesh({ name: "p", vertices: [[0, 0, 0]], faces: [] }, shape).vertices[0];
    const onWall = part({ x: 20, z: 7, elevation: 30, rotationX: 90, rotation: 30 });
    const patch = archPartSettingsPatch(onWall, { archPartWidth: 60 });
    const after = { ...onWall, ...patch };
    expect(after.width!).toBeGreaterThan(onWall.width!);
    const [ax, ay, az] = glued(onWall);
    const [bx, by, bz] = glued(after);
    expect(bx).toBeCloseTo(ax, 6);
    expect(by).toBeCloseTo(ay, 6);
    expect(bz).toBeCloseTo(az, 6);
  });

  it("keeps the box's stretch for a setting and drops it for another part", () => {
    const stretched = part();
    stretched.width = stretched.width! * 2;
    const wider = archPartSettingsPatch(stretched, { archPartHeight: 70 });
    const own = archPartNaturalSize({ ...stretched, archPartHeight: 70 });
    expect(wider.width).toBeCloseTo(own.width * 2, 6);
    const other = archPartModelPatch(stretched, "spitzbogenfenster");
    expect(other.archPartModel).toBe("spitzbogenfenster");
    expect(other.width).toBeCloseTo(archPartNaturalSize({ archPartModel: "spitzbogenfenster" }).width, 6);
  });

  it("drops the print pose when another part has none, and keeps it where the new part has one too", () => {
    const signs = ARCH_PART_MODELS.filter((model) => archPartOffers(model).printPose);
    const windows = ARCH_PART_MODELS.filter((model) => !archPartOffers(model).printPose);
    const sign = part({ archPartModel: signs[0].id, archPartPose: "print" });
    const window = { ...sign, ...archPartModelPatch(sign, windows[0].id) };
    expect(window.archPartPose).toBeUndefined();
    expect(keepsTextureAway(window)).toBe(true);
    expect(archPartCutoutShape({ ...window, archPartModel: "rundbogenfenster" })).not.toBeNull();
    if (signs.length > 1) expect({ ...sign, ...archPartModelPatch(sign, signs[1].id) }.archPartPose).toBe("print");
  });

  it("starts another part from its own settings when an assistant switches it, the settings given on top", () => {
    const wide = part({ archPartWidth: 60, archPartHeight: 90, archPartRelief: 3 });
    const chimney = mcpArchPartPatch(wide, { archPartModel: "schornstein" });
    expect(chimney.archPartWidth).toBeUndefined();
    expect(chimney.archPartHeight).toBeUndefined();
    expect(chimney.width).toBeCloseTo(archPartNaturalSize({ archPartModel: "schornstein" }).width, 6);
    const given = mcpArchPartPatch(wide, { archPartModel: "spitzbogenfenster", archPartRelief: 2 });
    expect(given.archPartRelief).toBe(2);
    expect(given.archPartWidth).toBeUndefined();
    // The same part keeps what it has; only the setting given changes.
    expect(mcpArchPartPatch(wide, { archPartModel: "rundbogenfenster", archPartRelief: 2 }).archPartWidth).toBeUndefined();
    expect({ ...wide, ...mcpArchPartPatch(wide, { archPartRelief: 2 }) }.archPartWidth).toBe(60);
    expect(() => mcpArchPartPatch(wide, { archPartPose: "print" })).toThrow(/archPartPose/);
    const sign = ARCH_PART_MODELS.find((model) => archPartOffers(model).printPose)!;
    expect(mcpArchPartPatch(wide, { archPartModel: sign.id, archPartPose: "print" }).archPartPose).toBe("print");
  });

  it("makes the cutout a plain block, without the taper or twist laid on the part", () => {
    const cutout = archPartCutoutShape(part({ taperTopWidth: 0.5, extrudeTwist: 30, slopeEnd: 0.4 }));
    expect(cutout).not.toBeNull();
    expect(cutout!.taperTopWidth).toBeUndefined();
    expect(cutout!.extrudeTwist).toBeUndefined();
    expect(cutout!.slopeEnd).toBeUndefined();
  });

  it("gives every part on a crowded wall its smooth bed, one region round each part", () => {
    // A row of detailed doors along the plate, more outlines than a texture keeps.
    const doors = Array.from({ length: 12 }, (_, index) => part({ id: `door-${index}`, archPartModel: "klinker_stichbogen_oberlichttuer", x: -44 + index * 8, elevation: 5, width: 6, depth: 10 }));
    const detailed = archPartTextureRegions(plate, [plate, ...doors], plateTriangles());
    expect(detailed.length).toBeGreaterThan(SURFACE_TEXTURE_MAX_EXCEPT_REGIONS);
    const kept = withArchPartRegions({ exceptRegions: [] as typeof detailed }, plate, [plate, ...doors], plateTriangles()).exceptRegions;
    expect(kept).toHaveLength(doors.length);
    for (const region of kept) expect(region.points.length).toBeGreaterThanOrEqual(3);
  });

  it("saves and opens a part with all its settings", async () => {
    const shape = part({
      archPartWidth: 40, archPartHeight: 60, archPartRelief: 2, archPartPanes: 3, archPartArch: 40, archPartOpenPanes: false,
      archPartLightHole: false, archPartClearance: 0.4, archPartBevel: false, archPartSmoothTexture: false, archPartText: "Bakery",
      archPartTextBothSides: true, archPartBarWidth: 1,
    });
    const cutout = { ...part({ id: "cutout", archPartCutout: true, hole: true }) };
    const shapes = [shape, cutout];
    const bytes = await exportLylProject({
      projectId: "p", projectName: "House", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
      assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(JSON.stringify(restored.shapes)).toBe(JSON.stringify(shapes.map(canonicalizeShape)));
  });

  it("refuses a project in which an arch part switch is not true or false (Antigravity on #2426)", async () => {
    for (const key of ["archPartOpenPanes", "archPartLightHole", "archPartHollow", "archPartBevel", "archPartCutout", "archPartSmoothTexture", "archPartTextBothSides"]) {
      const bad = { ...part(), [key]: "yes" } as never;
      const shapes = [bad];
      await expect((async () => {
        const bytes = await exportLylProject({
          projectId: "p", projectName: "House", createdAt: 1, modifiedAt: 2, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0,
          assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
        });
        await importLylProject(bytes);
      })(), key).rejects.toThrow(/true or false/);
    }
  });

  it("tells parts with other settings apart", () => {
    const shape = canonicalizeShape(part());
    expect(workplaneShapesEqual(shape, canonicalizeShape(part()))).toBe(true);
    for (const patch of [{ archPartModel: "spitzbogenfenster" }, { archPartPanes: 2 }, { archPartText: "Inn" }, { archPartPose: "print" as const }, { archPartSmoothTexture: false }, { archPartTextBothSides: true }, { archPartBarWidth: 1 }]) {
      expect(workplaneShapesEqual(shape, canonicalizeShape(part(patch))), JSON.stringify(patch)).toBe(false);
    }
  });

  it("has one library tile per style, each starting as its own part at its own size", () => {
    const section = SHAPE_LIBRARY_SECTIONS.find((entry) => entry.id === "architecture")!;
    // The window frame (Discussion #2490), the caged ladder (Discussion #2571), the entry stairs (Discussion #2602), the grating platform (Discussion #2637) and the corrugated sheet (Discussion #2824) share the section as shapes of their own.
    expect(section.shapes.filter((id) => id !== "windowFrame" && id !== "cagedLadder" && id !== "entryStairs" && id !== "gratingPlatform" && id !== "latticeTower" && id !== "houseRoof" && id !== "corrugatedSheet").sort()).toEqual(ARCH_PART_LIBRARY_ENTRIES.map((entry) => entry.id).sort());
    for (const entry of ARCH_PART_LIBRARY_ENTRIES) {
      const asset = libraryShapeAssets.find((candidate) => candidate.id === entry.id);
      expect(asset, entry.id).toBeDefined();
      const shape = makeShapeFromAsset(asset!);
      expect(shape.kind).toBe("archPart");
      expect(shape.archPartModel).toBe(entry.model);
      const natural = archPartNaturalSize({ archPartModel: entry.model });
      expect(shape.height).toBeCloseTo(natural.height, 6);
      expect(ARCH_PART_MODELS.find((model) => model.id === entry.model)?.cat).toBe(entry.category);
    }
  });

  it("counts the parts behind each style's tile, together all of the catalogue (Issue #2510)", () => {
    const counts = ARCH_PART_LIBRARY_ENTRIES.map((entry) => archPartEntryPartCount(entry.id));
    for (const count of counts) expect(count).toBeGreaterThan(0);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(ARCH_PART_MODELS.length);
    expect(ARCH_PART_MODELS.length).toBe(62);
    expect(archPartEntryPartCount("archPart-cottage")).toBe(ARCH_PART_MODELS.filter((model) => model.cat === "cottage").length);
    expect(archPartEntryPartCount("windowFrame")).toBe(0);
    expect(archPartEntryPartCount("")).toBe(0);
  });

  it("is called after the part it is, not after its style's tile", () => {
    const brick = libraryShapeAssets.find((asset) => asset.id === "archPart-brick")!;
    const shape = part({ archPartModel: "klinker_stichbogen_t_fenster", name: shapeAssetLabel(brick) });
    const name = archPartModelText(ARCH_PART_MODELS.find((model) => model.id === "klinker_stichbogen_t_fenster")!, "en").name;
    expect(displayShapeName(shape)).toBe(name);
    expect(displayShapeName(part({ archPartModel: "klinker_stichbogen_t_fenster", name: "Building part" }))).toBe(name);
    expect(displayShapeName(part({ name: "Front door" }))).toBe("Front door");
  });

  it("builds a small window's muntins at the width set, so they print (Facebook group, 7 December 2026)", () => {
    // A 12 x 8 mm window for a 1:160 house: the bars follow its size unless a width of their own is set. The middle
    // muntin of this window stands on x = 0, so its sides lie at half the bar width either side.
    const model = ARCH_PART_MODELS.find((entry) => entry.id === "sprossenfenster_laeden")!;
    const sides = (fields: Partial<WorkplaneShape>) => {
      const pos = buildScene(model, archPartParams({ archPartModel: model.id, archPartWidth: 12, archPartHeight: 8, ...fields }), true, false).part.pos;
      return (half: number) => pos.some((value: number, index: number) => index % 3 === 0 && Math.abs(value - half) < 1e-9)
        && pos.some((value: number, index: number) => index % 3 === 0 && Math.abs(value + half) < 1e-9);
    };
    const auto = archPartAutoBarWidth(archPartParams({ archPartModel: model.id, archPartWidth: 12, archPartHeight: 8 }));
    expect(auto).toBeCloseTo(0.75);
    expect(sides({})(auto / 2)).toBe(true);
    expect(sides({ archPartBarWidth: 1 })(0.5)).toBe(true);
    expect(sides({ archPartBarWidth: 1.2 })(0.6)).toBe(true);
    // Out of range it is brought within the limits, and 0 gives the bars sized to the part back.
    expect(archPartParams({ archPartModel: model.id, archPartBarWidth: 9 }).barWidth).toBe(3);
    // A large part's own bars are already wider than 3 mm, so it takes up to twice their width, and no more.
    const large = { archPartModel: model.id, archPartWidth: 200, archPartHeight: 150 };
    expect(archPartAutoBarWidth(archPartParams(large))).toBeCloseTo(6.3);
    expect(archPartParams({ ...large, archPartBarWidth: 8 }).barWidth).toBe(8);
    expect(archPartParams({ ...large, archPartBarWidth: 30 }).barWidth).toBe(13);
    expect(archPartBarWidthMax({ w: 400, h: 400 })).toBe(ARCH_PART_LIMITS.barWidth[1]);
    // A tiny part takes less, so its bars stay inside the frame; 1 mm is always possible.
    expect(archPartBarWidthMax({ w: 12, h: 8 })).toBeCloseTo(1.6);
    expect(archPartBarWidthMax({ w: 2, h: 2 })).toBe(1);
    expect(archPartBarWidthMax({ w: 15, h: 40 })).toBe(3);
    expect(archPartParams({ archPartModel: model.id, archPartBarWidth: 0.1 }).barWidth).toBe(ARCH_PART_LIMITS.barWidth[0]);
    expect(archPartParams({ archPartModel: model.id, archPartBarWidth: 0 }).barWidth).toBeUndefined();
  });

  it("offers the bar width to exactly the parts whose bars it changes", () => {
    for (const model of ARCH_PART_MODELS) {
      // Some parts have bars only from a certain number of divisions on, so every number is built.
      const changes = [0, 1, 2, 3, 4, 5].some((panes) => {
        const params = archPartParams({ archPartModel: model.id, archPartPanes: panes });
        const thin = buildScene(model, { ...params, barWidth: 0.6 }, true, false).part.pos;
        const wide = buildScene(model, { ...params, barWidth: 2 }, true, false).part.pos;
        return thin.length !== wide.length || thin.some((value: number, index: number) => value !== wide[index]);
      });
      expect(archPartOffers(model).bars, model.id).toBe(changes);
    }
  });

  it("keeps the bar width, chosen for the nozzle, when the part becomes another window", () => {
    const shape = part({ archPartBarWidth: 1, archPartPanes: 3 });
    const patch = archPartModelPatch(shape, "spitzbogenfenster");
    // The patch leaves the bar width alone, so the shape keeps it, while the other settings start from the new part.
    expect({ ...shape, ...patch }.archPartBarWidth).toBe(1);
    expect("archPartPanes" in patch && patch.archPartPanes === undefined).toBe(true);
  });

  it("checks an assistant's settings", () => {
    expect(mcpArchPartFields({ archPartModel: "spitzbogenfenster", archPartPanes: 2.6, archPartBevel: false, archPartPose: "mount" }))
      .toEqual({ archPartModel: "spitzbogenfenster", archPartPanes: 3, archPartBevel: false, archPartPose: undefined });
    expect(() => mcpArchPartFields({ archPartModel: "castle" })).toThrow(/archPartModel/);
    expect(() => mcpArchPartFields({ archPartWidth: 1 })).toThrow(/archPartWidth/);
    expect(() => mcpArchPartFields({ archPartHollow: "yes" })).toThrow(/archPartHollow/);
    expect(() => mcpArchPartFields({ archPartText: "x".repeat(25) })).toThrow(/archPartText/);
    expect(mcpArchPartFields({ archPartBarWidth: 0.8 })).toEqual({ archPartBarWidth: 0.8 });
    expect(mcpArchPartFields({ archPartBarWidth: 0 })).toEqual({ archPartBarWidth: undefined });
    expect(() => mcpArchPartFields({ archPartBarWidth: 0.2 })).toThrow(/archPartBarWidth/);
    expect(mcpNamesArchPartFields({ archPartRelief: 2 })).toBe(true);
    expect(mcpNamesArchPartFields({ width: 2 })).toBe(false);
  });

  it("gives all three windows of the bay the same muntins, joined to the frame (Issue #2467)", () => {
    for (const windowEmpty of [false, true]) {
      const none = bayWindow(0, windowEmpty), one = bayWindow(1, windowEmpty), two = bayWindow(2, windowEmpty);
      // Each row adds a cross bar to each of the three windows, and the first a middle post too; none leaves no bar.
      expect(none.crossBars, `windowEmpty ${windowEmpty}`).toHaveLength(0);
      expect(one.frameCount - none.frameCount, `windowEmpty ${windowEmpty}`).toBe(6);
      expect(two.frameCount - none.frameCount, `windowEmpty ${windowEmpty}`).toBe(9);
      expect(two.crossBars, `windowEmpty ${windowEmpty}`).toHaveLength(6);
      if (!windowEmpty) continue;
      // With the windows open, every cross bar meets the frame at both ends as well as the middle post: three places.
      for (const bar of two.crossBars) {
        const others = manifold.Manifold.union(two.solids.filter((entry) => entry !== bar).map((entry) => entry.solid));
        expect(bar.solid.intersect(others).decompose()).toHaveLength(3);
      }
    }
  });

  it("offers every part and setting to an assistant", () => {
    expect(creatableShapeKinds).toContain("archPart");
    const schema = shapeSettingSchema as Record<string, { enum?: string[] }>;
    expect(schema.archPartModel.enum).toEqual(ARCH_PART_MODELS.map((model) => model.id));
    for (const key of ["archPartModel", "archPartWidth", "archPartText", "archPartTextBothSides", "archPartPose", "archPartSmoothTexture", "archPartBarWidth"]) {
      expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).toContain(key);
      expect(schema[key], key).toBeDefined();
    }
  });

  it("takes a part apart into one piece per colour, together as large as the joined part (#2465)", () => {
    for (const id of ["saloon_schwingtuer", "rundbogenfenster", "nasenschild_zunft", "satteldachgaube"]) {
      const shape = part({ archPartModel: id });
      const sized = { ...shape, ...archPartNaturalSize(shape) };
      const pieces = archPartPieces(sized);
      expect(pieces.length, id).toBe(archPartPieceCount(shape));
      expect(pieces.length, id).toBeGreaterThan(1);
      expect(new Set(pieces.map((piece) => piece.color)).size, id).toBe(pieces.length);
      const joined = bounds(archPartTriangles(sized, false));
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      for (const piece of pieces) {
        expect(piece.color, id).toMatch(/^#[0-9a-f]{6}$/);
        expect(piece.positions.length % 9, id).toBe(0);
        const box = bounds(piece.positions);
        for (let k = 0; k < 3; k += 1) {
          lo[k] = Math.min(lo[k], box.lo[k]);
          hi[k] = Math.max(hi[k], box.hi[k]);
        }
      }
      for (let k = 0; k < 3; k += 1) {
        expect(lo[k], `${id} min ${k}`).toBeCloseTo(joined.lo[k], 2);
        expect(hi[k], `${id} max ${k}`).toBeCloseTo(joined.hi[k], 2);
      }
    }
  });

  it("puts a hanging sign's text on both sides, readable from behind and still flat on its side to print (Discussion #2477)", () => {
    const signs = ARCH_PART_MODELS.filter((model) => model.mount === "wallSign");
    expect(signs.map((model) => model.id).sort()).toEqual(["nasenschild_wappen", "nasenschild_zunft", "western_haengeschild"]);
    for (const model of signs) {
      expect(archPartOffers(model).textBothSides, model.id).toBe(true);
      const letterColor = model.id === "western_haengeschild" ? COL.frame : COL.gold;
      // The letters' corners on one side of the board (x > 0 the front, x < 0 the back), from the generator's own frame.
      const letters = (both: boolean, back: boolean) => {
        const params = archPartParams({ archPartModel: model.id, archPartText: "INN", archPartTextBothSides: both });
        const mb = buildScene(model, params, true, false).part;
        const out: number[][] = [];
        mb.stlTris.forEach((tri, index) => {
          if (mb.stlColors[index] !== letterColor) return;
          for (let k = 0; k < 9; k += 3) {
            // Only the board's span: the gold screw heads sit on the wall plate, the lance tip at the arm's end.
            const z = tri[k + 2];
            if (z > params.w * 0.24 && z < params.w * 0.94 && (back ? tri[k] < -1.2 : tri[k] > 1.2)) out.push(tri.slice(k, k + 3));
          }
        });
        return out;
      };
      expect(letters(false, true), `${model.id} front only`).toEqual([]);
      const front = letters(true, false), back = letters(true, true);
      expect(back.length, model.id).toBeGreaterThan(0);
      // Walking round the sign turns it half way about the upright through the text's middle: the back's letters are the
      // front's turned so, not mirrored, so they read the right way round.
      // The text is centred on the board, which spans 24 % to 94 % of the reach.
      const cz = archPartParams({ archPartModel: model.id }).w * 0.59;
      const key = (p: number[]) => p.map((value) => value.toFixed(3)).join(",");
      const turned = [...new Set(front.map(([x, y, z]) => key([-x, y, 2 * cz - z])))].sort();
      expect([...new Set(back.map(key))].sort(), model.id).toEqual(turned);

      // In the print pose it rests on the plate with its back: the wall plate, the arm and the lettering all reach down.
      const shape = part({ archPartModel: model.id, archPartTextBothSides: true, archPartPose: "print" });
      const triangles = archPartTriangles({ ...shape, ...archPartNaturalSize(shape) }, false);
      const all = bounds(triangles);
      expect(all.lo[1], model.id).toBeCloseTo(0, 3);
      const onBed: number[] = [];
      for (let t = 0; t < triangles.length; t += 9) {
        if ([1, 4, 7].every((k) => triangles[t + k] < 1e-3)) onBed.push(...triangles.slice(t, t + 9));
      }
      const bed = bounds(onBed);
      expect(bed.hi[0] - bed.lo[0], `${model.id} along the arm`).toBeGreaterThan((all.hi[0] - all.lo[0]) * 0.95);
      expect(bed.hi[2] - bed.lo[2], `${model.id} across`).toBeGreaterThan((all.hi[2] - all.lo[2]) * 0.95);
    }
  });

  it("keeps the text on both sides for hanging signs only", () => {
    expect(archPartOffers(ARCH_PART_MODELS.find((model) => model.id === "fassadenschild_band")!).textBothSides).toBe(false);
    expect(archPartParams({ archPartModel: "fassadenschild_band", archPartTextBothSides: true }).signBothSides).toBe(false);
    expect(archPartParams({ archPartModel: "nasenschild_zunft" }).signBothSides).toBe(false);
  });

  it("keeps a cutout in one piece", () => {
    const shape = part({ archPartModel: "rundbogenfenster", archPartLightHole: true, archPartCutout: true });
    expect(archPartPieceCount(shape)).toBe(1);
    expect(archPartPieces({ ...shape, ...archPartNaturalSize(shape) })).toEqual([]);
  });
  it("does not tear a closed shell open when it takes the chimney pot and the bay window glass apart (#2472)", () => {
    for (const [id, extra] of [["cottage_aussenkamin", { archPartHollow: true }], ["cottage_aussenkamin", { archPartHollow: false }], ["erker", { archPartOpenPanes: false }], ["gotik_portal_wimperg", {}]] as const) {
      const shape = part({ archPartModel: id, ...extra });
      const sized = { ...shape, ...archPartNaturalSize(shape) };
      for (const piece of archPartPieces(sized)) {
        const mesh = new manifold.Mesh({ numProp: 3, vertProperties: piece.positions, triVerts: Uint32Array.from({ length: piece.positions.length / 3 }, (_, i) => i) });
        mesh.merge();
        const solid = new manifold.Manifold(mesh);
        expect(solid.status(), `${id} ${piece.color}`).toBe("NoError");
        expect(solid.volume(), `${id} ${piece.color}`).toBeGreaterThan(0);
      }
    }
  });
  it("builds every part of the catalogue from closed bodies only, so Separate Parts loses no piece (#2472)", () => {
    for (const model of ARCH_PART_MODELS) {
      for (const pose of ["mount", "print"] as const) {
        const build = archPartBuild({ archPartModel: model.id, archPartPose: pose });
        const joined = unionArchPartShells(manifold, build.positions, build.pieces);
        expect(joined, `${model.id} ${pose}`).not.toBeNull();
        expect(joined!.open, `${model.id} ${pose}`).toEqual([]);
      }
    }
  }, 30_000);
  it("keeps released v1.207.0 mesh triangle counts and volumes unchanged for saved designs", () => {
    const meshVolume = (positions: Float32Array) => {
      let vol6 = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const x0 = positions[i], y0 = positions[i + 1], z0 = positions[i + 2];
        const x1 = positions[i + 3], y1 = positions[i + 4], z1 = positions[i + 5];
        const x2 = positions[i + 6], y2 = positions[i + 7], z2 = positions[i + 8];
        vol6 += x0 * (y1 * z2 - z1 * y2) + y0 * (z1 * x2 - x1 * z2) + z0 * (x1 * y2 - y1 * x2);
      }
      return Math.abs(vol6) / 6;
    };
    const cases: readonly [string, Partial<WorkplaneShape>, number, number][] = [
      ["erker", { archPartHeight: 20, archPartRelief: 3 }, 724, 2837.97],
      ["cottage_reetgaube_eyebrow", { archPartWidth: 30, archPartHeight: 6 }, 1172, 514.44],
      ["cottage_aussenkamin", { archPartHollow: true }, 1718, 9180.62],
      ["cottage_aussenkamin", { archPartHollow: false }, 236, 8687.03],
      ["blumenkastenfenster", { archPartHeight: 20 }, 414, 1163.61],
    ];
    for (const [model, extra, expectedTris, expectedVol] of cases) {
      const shape = part({ archPartModel: model, ...extra });
      const tris = archPartTriangles({ ...shape, ...archPartNaturalSize(shape) });
      expect(tris.length / 9, `${model} ${JSON.stringify(extra)}`).toBe(expectedTris);
      expect(meshVolume(tris), `${model} ${JSON.stringify(extra)}`).toBeCloseTo(expectedVol, 1);
    }
  });

  it("builds the cottage chimney pot outward when archPartPotUpright is set, keeping old meshes unchanged", () => {
    const signedVolume = (positions: Float32Array) => {
      let vol6 = 0;
      for (let i = 0; i < positions.length; i += 9) {
        const x0 = positions[i], y0 = positions[i + 1], z0 = positions[i + 2];
        const x1 = positions[i + 3], y1 = positions[i + 4], z1 = positions[i + 5];
        const x2 = positions[i + 6], y2 = positions[i + 7], z2 = positions[i + 8];
        vol6 += x0 * (y1 * z2 - z1 * y2) + y0 * (z1 * x2 - x1 * z2) + z0 * (x1 * y2 - y1 * x2);
      }
      return vol6 / 6;
    };
    const isClosedAndOriented = (positions: Float32Array) => {
      const key = (x: number, y: number, z: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`;
      const index = new Map<string, number>();
      const edges = new Map<string, number>();
      const idxOf = (x: number, y: number, z: number) => {
        const k = key(x, y, z);
        let idx = index.get(k);
        if (idx === undefined) {
          idx = index.size;
          index.set(k, idx);
        }
        return idx;
      };
      for (let i = 0; i < positions.length; i += 9) {
        const vs = [
          idxOf(positions[i], positions[i + 1], positions[i + 2]),
          idxOf(positions[i + 3], positions[i + 4], positions[i + 5]),
          idxOf(positions[i + 6], positions[i + 7], positions[i + 8]),
        ];
        for (let k = 0; k < 3; k += 1) {
          const e = `${vs[k]}>${vs[(k + 1) % 3]}`;
          edges.set(e, (edges.get(e) ?? 0) + 1);
        }
      }
      if (edges.size === 0) return false;
      for (const [edge, count] of edges) {
        const [a, b] = edge.split(">");
        if (count !== 1 || edges.get(`${b}>${a}`) !== 1) return false;
      }
      return true;
    };

    const model = ARCH_PART_MODELS.find((m) => m.id === "cottage_aussenkamin")!;
    for (const hollow of [true, false]) {
      const fields = { archPartModel: model.id, archPartHollow: hollow, archPartPotUpright: true as const };
      const params = archPartParams(fields);
      const scene = buildScene(model, params, true, false, true);
      const H = params.h;
      const minShaft = hollow ? params.smokeDia + 3.8 : 7.0;
      const shaftD = Math.max(6.8, params.relief * 2.3, minShaft);
      const zHole = shaftD * 0.5;
      const potR = hollow ? Math.max(params.smokeDia * 0.5 + 1.1, shaftD * 0.30) : shaftD * 0.28;
      const midR = hollow ? (potR + params.smokeDia * 0.5) * 0.5 : 0;

      // Every raw pot triangle (piece === -1, sitting in [H - 1.2, H + 1.4] with COL.klinker) has an outward normal.
      let potTriCount = 0;
      scene.part.stlTris.forEach((t, ti) => {
        if (scene.part.stlPieces[ti] !== -1) return;
        const ax = t[0], ay = t[1], az = t[2];
        const bx = t[3], by = t[4], bz = t[5];
        const cx = t[6], cy = t[7], cz = t[8];
        if (Math.min(ay, by, cy) < H - 1.2 - 1e-4 || Math.max(ay, by, cy) > H + 1.4 + 1e-4) return;
        if (scene.part.stlColors[ti] !== COL.klinker) return;
        potTriCount += 1;
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const mx = (ax + bx + cx) / 3, my = (ay + by + cy) / 3, mz = (az + bz + cz) / 3;
        if (Math.abs(my - (H + 1.4)) < 1e-4) {
          expect(ny, `hollow=${hollow} top cap`).toBeGreaterThan(0);
        } else if (Math.abs(my - (H - 1.2)) < 1e-4) {
          expect(ny, `hollow=${hollow} bottom cap`).toBeLessThan(0);
        } else {
          const rx = mx, rz = mz - zHole;
          const r = Math.hypot(rx, rz);
          const radialDot = nx * rx + nz * rz;
          if (hollow && r < midR) {
            expect(radialDot, `hollow=${hollow} inner wall ti=${ti} m=[${mx.toFixed(2)},${my.toFixed(2)},${mz.toFixed(2)}] n=[${nx.toFixed(3)},${ny.toFixed(3)},${nz.toFixed(3)}] H=${H} r=${r.toFixed(2)} midR=${midR.toFixed(2)}`).toBeLessThan(0);
          } else {
            expect(radialDot, `hollow=${hollow} outer wall ti=${ti} m=[${mx.toFixed(2)},${my.toFixed(2)},${mz.toFixed(2)}] n=[${nx.toFixed(3)},${ny.toFixed(3)},${nz.toFixed(3)}] H=${H} r=${r.toFixed(2)} midR=${midR.toFixed(2)}`).toBeGreaterThan(0);
          }
        }
      });
      expect(potTriCount, `hollow=${hollow}`).toBe(hollow ? 144 : 64);

      // Unioned export mesh (withOpen = false, used for STL/3MF) is closed, consistently oriented, positive signed volume, and reaches full pot length.
      const shape = part(fields);
      const natural = archPartNaturalSize(fields);
      const sized = { ...shape, ...natural };
      const tris = archPartTriangles(sized, false);
      expect(isClosedAndOriented(tris), `hollow=${hollow} closed/oriented`).toBe(true);
      expect(signedVolume(tris), `hollow=${hollow} signed volume`).toBeGreaterThan(8700);
      const b = bounds(tris);
      // In mount pose the chimney lies on its back (z = engine y), so its full length including the pot is along z.
      // Without archPartPotUpright, the solid pot's 64 triangles were open and dropped on export, making it 2.6 mm shorter.
      expect(b.hi[2] - b.lo[2], `hollow=${hollow} full length with pot`).toBeCloseTo(natural.depth, 1);
      if (!hollow) {
        const legacy = part({ archPartModel: model.id, archPartHollow: false });
        const legacyTris = archPartTriangles({ ...legacy, ...archPartNaturalSize(legacy) }, false);
        const legacyBounds = bounds(legacyTris);
        expect((b.hi[2] - b.lo[2]) - (legacyBounds.hi[2] - legacyBounds.lo[2])).toBeCloseTo(2.6, 1);
      }
    }
  });

  it("gives a part switched to another model the chimney pot the right way out", () => {
    const oldWindow = part({ archPartModel: "spitzbogenfenster" });
    expect(oldWindow.archPartPotUpright).toBeUndefined();
    expect(archPartModelPatch(oldWindow, "cottage_aussenkamin").archPartPotUpright).toBe(true);
  });

  it("gates archPartPotUpright to new shapes and preserves it through save/open without changing old designs", async () => {
    const legacy = part({ archPartModel: "cottage_aussenkamin", archPartHollow: false });
    expect(legacy.archPartPotUpright).toBeUndefined();
    const legacyBefore = archPartTriangles({ ...legacy, ...archPartNaturalSize(legacy) });
    const legacyBytes = await exportLylProject({
      projectId: "p-old", projectName: "Old", createdAt: 1, modifiedAt: 2, shapes: [legacy],
      history: [editorHistoryEntry([legacy], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const legacyRestored = (await importLylProject(legacyBytes)).shapes[0];
    expect(legacyRestored.archPartPotUpright).toBeUndefined();
    expect(Array.from(archPartTriangles({ ...legacyRestored, ...archPartNaturalSize(legacyRestored) }))).toEqual(Array.from(legacyBefore));

    const cottageAsset = libraryShapeAssets.find((a) => a.id === "archPart-cottage")!;
    const fresh = makeShapeFromAsset(cottageAsset);
    expect(fresh.archPartPotUpright).toBe(true);
    const switched = canonicalizeShape({ ...fresh, ...archPartModelPatch(fresh, "cottage_aussenkamin") });
    expect(switched.archPartPotUpright).toBe(true);
    expect(workplaneShapesEqual(canonicalizeShape(legacy), canonicalizeShape({ ...legacy, archPartPotUpright: true }))).toBe(false);

    const freshBytes = await exportLylProject({
      projectId: "p-new", projectName: "New", createdAt: 1, modifiedAt: 2, shapes: [switched],
      history: [editorHistoryEntry([switched], [])], historyIndex: 0, assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const freshRestored = (await importLylProject(freshBytes)).shapes[0];
    expect(freshRestored.archPartPotUpright).toBe(true);

    // Not an MCP-settable field; canonicalize drops false / does not add it to old shapes.
    expect(mcpNamesArchPartFields({ archPartPotUpright: true })).toBe(false);
    expect(MCP_SHAPE_SETTING_KEYS as readonly string[]).not.toContain("archPartPotUpright");
    expect(canonicalizeShape({ ...legacy, archPartPotUpright: false as unknown as true }).archPartPotUpright).toBeUndefined();
  });
});
