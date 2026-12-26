import { describe, expect, it } from "vitest";
import type { WorkplaneShape } from "@/types/layerling";
import { meshForShape } from "@/lib/editorMeshCore";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { guideSectionForShape } from "@/lib/guideLinks";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { MARBLE_TRACK_KEYS, marbleTrackLayout, marbleTrackNaturalSize, marbleTrackSettings, type MarbleTrackFields } from "@/lib/marbleTrack";
import { marbleTrackSettingsPatch, marbleTrackUpdatePatch } from "@/lib/marbleTrackEdit";
import { createMarbleTrackGeometry, marbleTrackTriangles } from "@/lib/marbleTrackGeometry";
import { localizedError } from "@/lib/userErrors";
import { MESSAGES_EN } from "@/lib/messages.en";
import { MCP_SHAPE_SETTING_KEYS } from "@/lib/mcpShapeSettings";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
// @ts-expect-error the tool list is a plain .mjs module
import { settingKinds } from "../../scripts/layerling-mcp-shape-settings.mjs";
import { MARBLE_TRACK_CASES, marbleTrackVolume } from "./marbleTrackCases";

const keyOf = (positions: ArrayLike<number>, at: number) => [0, 1, 2].map((axis) => Math.round(positions[at + axis] * 1e3)).join(",");

/** How many edges are not met exactly once in each direction. */
function openEdges(positions: Float32Array) {
  const seen = new Map<string, number>();
  for (let i = 0; i < positions.length; i += 9) {
    const corners = [keyOf(positions, i), keyOf(positions, i + 3), keyOf(positions, i + 6)];
    for (let c = 0; c < 3; c += 1) {
      const [a, b] = [corners[c], corners[(c + 1) % 3]];
      seen.set(`${a}|${b}`, (seen.get(`${a}|${b}`) ?? 0) + 1);
    }
  }
  return [...seen].filter(([edge, count]) => count !== 1 || seen.get(edge.split("|").reverse().join("|")) !== 1).length;
}

function volumeOf(p: Float32Array) {
  let sum = 0;
  for (let i = 0; i < p.length; i += 9) {
    sum += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  return sum / 6;
}

describe("the marble track's mesh", () => {
  it.each(MARBLE_TRACK_CASES)("%s is closed, faces outwards and fills its box", (_name, fields) => {
    const positions = marbleTrackTriangles(fields);
    expect(openEdges(positions)).toBe(0);
    const volume = marbleTrackVolume(fields);
    expect(Math.abs(volumeOf(positions) / volume - 1)).toBeLessThan(0.006);
    const box = createMarbleTrackGeometry(fields).boundingBox!;
    const size = marbleTrackNaturalSize(fields);
    expect(box.max.x).toBeCloseTo(size.width / 2, 3);
    expect(box.min.x).toBeCloseTo(-size.width / 2, 3);
    expect(box.max.z).toBeCloseTo(size.depth / 2, 3);
    expect(box.min.z).toBeCloseTo(-size.depth / 2, 3);
    expect(box.min.y).toBeCloseTo(0, 4);
    expect(box.max.y).toBeCloseTo(size.height, 3);
  });

  it.each(["left", "right"] as const)("keeps a thin, wide floor's thickness on a steep curve to the %s", (marbleTrackTurn) => {
    const fields: MarbleTrackFields = { marbleTrackType: "curve", marbleTrackFloor: "flat", marbleTrackMarble: 100, marbleTrackPlay: 0, marbleTrackWall: 0.8, marbleTrackRadius: 120, marbleTrackAngle: 360, marbleTrackSlope: 30, marbleTrackTurn };
    expect(volumeOf(marbleTrackTriangles(fields)) / marbleTrackVolume(fields)).toBeCloseTo(1, 2);
  });

  it("stretches with its box", () => {
    const { width, depth, height } = marbleTrackNaturalSize({});
    const natural = marbleTrackTriangles({});
    const wide = marbleTrackTriangles({ width: width * 2, depth, height: height * 3 });
    expect(volumeOf(wide) / volumeOf(natural)).toBeCloseTo(6, 3);
  });
});

describe("the marble track's measures", () => {
  it("gives every piece of the same marble, play and wall the same ends", () => {
    const ends = MARBLE_TRACK_CASES.filter(([, fields]) => !fields.marbleTrackMarble && fields.marbleTrackPinHole === undefined).filter(([, fields]) => marbleTrackLayout(fields).pins).map(([, fields]) => {
      const { width, sectionHeight, channel, pins } = marbleTrackLayout(fields);
      return { width, sectionHeight, channel, offset: pins?.offset, height: pins?.height, radius: pins?.radius };
    });
    expect(ends.length).toBeGreaterThan(8);
    for (const end of ends) expect(end).toEqual(ends[0]);
    expect(ends[0]).toMatchObject({ width: 26, sectionHeight: 13, channel: 18, radius: 1 });
  });

  it("falls by its slope along the middle line", () => {
    expect(marbleTrackLayout({}).drop).toBeCloseTo(6);
    expect(marbleTrackLayout({ marbleTrackType: "curve", marbleTrackAngle: 180, marbleTrackSlope: 10 }).drop).toBeCloseTo(5 * Math.PI);
  });

  it("raises a spiral's slope until the marble passes under the turn above", () => {
    const layout = marbleTrackLayout({ marbleTrackType: "curve", marbleTrackAngle: 720, marbleTrackSlope: 1 });
    expect(layout.warnings).toEqual(["slopeRaised"]);
    expect(layout.solid).toBe(false);
    expect(layout.drop / 2).toBeCloseTo(4 + 18);
  });

  it("lets the whole marble pass under the turn above, also without play, on tight turns and just past 350 degrees", () => {
    for (const marbleTrackMarble of [3, 16, 50, 100]) for (const marbleTrackPlay of [0, 2, 5]) for (const marbleTrackWall of [0.8, 4, 20]) for (const marbleTrackRadius of [5, 120]) for (const marbleTrackAngle of [351, 720]) {
      const layout = marbleTrackLayout({ marbleTrackType: "curve", marbleTrackFloor: "flat", marbleTrackSlope: 0, marbleTrackMarble, marbleTrackPlay, marbleTrackWall, marbleTrackRadius, marbleTrackAngle });
      const rise = layout.slope * layout.radius;
      const ball = marbleTrackMarble / 2;
      // The marble at the channel's inner side, lying on the sloping floor.
      const r = layout.radius - marbleTrackPlay / 2;
      const incline = Math.atan(rise / r);
      const [px, py, pz] = [r, ball * -Math.sin(incline), marbleTrackWall + ball * Math.cos(incline)];
      let nearest = Infinity;
      for (let u = -layout.width / 2; u <= layout.width / 2; u += layout.width / 60) for (let turn = -1; turn <= 1; turn += 0.01) {
        const at = layout.radius + u;
        nearest = Math.min(nearest, Math.hypot(at * Math.cos(turn) - px, at * Math.sin(turn) - py, rise * (turn + 2 * Math.PI) - pz));
      }
      expect(nearest - ball, JSON.stringify(layout.settings)).toBeGreaterThan(0);
    }
  });

  it("keeps the upper end's holes below the top of a steep track", () => {
    for (const fields of [{ marbleTrackMarble: 3, marbleTrackPlay: 0, marbleTrackSlope: 60 }, { marbleTrackMarble: 3, marbleTrackPlay: 0, marbleTrackSlope: 60, marbleTrackWall: 8, marbleTrackPinHole: 6 }] as MarbleTrackFields[]) {
      const { pins, sectionHeight, slope } = marbleTrackLayout(fields);
      if (pins) expect(pins.height + pins.radius + slope * pins.depth).toBeLessThanOrEqual(sectionHeight - 0.4 + 1e-6);
    }
  });

  it("keeps a curve wider than its track", () => {
    const layout = marbleTrackLayout({ marbleTrackType: "curve", marbleTrackRadius: 5 });
    expect(layout.warnings).toContain("radiusRaised");
    expect(layout.radius).toBeCloseTo(15);
    expect(marbleTrackLayout({ marbleTrackRadius: 5 }).warnings).toEqual([]);
  });

  it("leaves the holes out where the walls or the track are too small for them", () => {
    expect(marbleTrackLayout({}).pins?.depth).toBeCloseTo(6);
    expect(marbleTrackLayout({ marbleTrackWall: 1.2 })).toMatchObject({ pins: null, warnings: ["noPins"] });
    expect(marbleTrackLayout({ marbleTrackLength: 6 })).toMatchObject({ pins: null, warnings: ["noPins"] });
    expect(marbleTrackLayout({ marbleTrackPinHole: 0 })).toMatchObject({ pins: null, warnings: [] });
  });

  it("brings settings within their limits and takes the default for what is none", () => {
    expect(marbleTrackSettings({ marbleTrackMarble: 900, marbleTrackPlay: -1, marbleTrackSlope: Number.NaN, marbleTrackType: "loop" as never, marbleTrackSolid: "yes" as never })).toMatchObject({
      marbleTrackMarble: 100, marbleTrackPlay: 0, marbleTrackSlope: 6, marbleTrackType: "straight", marbleTrackSolid: true,
    });
  });
});

describe("the marble track as a shape", () => {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "marbleTrack")!;
  const track = (fields: MarbleTrackFields = {}, place: Partial<WorkplaneShape> = {}) =>
    canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, fields as never), id: "track", ...place } as WorkplaneShape);
  const changed = (shape: WorkplaneShape, change: MarbleTrackFields) => canonicalizeShape({ ...shape, ...marbleTrackSettingsPatch(shape, change) });

  it("lies in the library at the size its settings give and has its place in the guide", () => {
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.shapes.includes("marbleTrack"))?.id).toBe("systems");
    const made = track({ marbleTrackType: "curve", marbleTrackAngle: 180 });
    expect(made).toMatchObject({ ...marbleTrackSettings({}), marbleTrackType: "curve", marbleTrackAngle: 180 });
    const natural = marbleTrackNaturalSize(made);
    expect(made.width).toBeCloseTo(natural.width);
    expect(made.depth).toBeCloseTo(natural.depth);
    expect(made.height).toBeCloseTo(natural.height);
    expect(guideSectionForShape(made)).toBe("marbleTrack");
  });

  it("keeps its upper end in place when a setting changes, also turned", () => {
    // The upper end's outer edge, found on the mesh: the only points at full height.
    const top = (shape: WorkplaneShape) => {
      const vertices = meshForShape(shape)!.vertices;
      const highest = Math.max(...vertices.map((vertex) => vertex[1]));
      const rim = vertices.filter((vertex) => vertex[1] > highest - 1e-4);
      return { x: [Math.min, Math.max].map((pick) => pick(...rim.map((vertex) => vertex[0]))), z: [Math.min, Math.max].map((pick) => pick(...rim.map((vertex) => vertex[2]))) };
    };
    for (const rotation of [0, 35, 180]) {
      const before = track({}, { rotation, x: 12, z: -7 });
      const was = top(before);
      for (const change of [{ marbleTrackLength: 170 }, { marbleTrackSlope: 14 }, { marbleTrackType: "curve" }, { marbleTrackType: "curve", marbleTrackTurn: "right", marbleTrackAngle: 300 }] as MarbleTrackFields[]) {
        const after = changed(before, change);
        const now = top(after);
        for (const axis of ["x", "z"] as const) for (const end of [0, 1]) expect(now[axis][end], `${rotation} ${JSON.stringify(change)}`).toBeCloseTo(was[axis][end], 2);
        expect(after.elevation ?? 0).toBeCloseTo(0, 6);
      }
    }
  });

  it("follows its settings over MCP unless a size is asked for", () => {
    const before = track();
    expect(marbleTrackUpdatePatch(before, { marbleTrackLength: 150 })).toEqual(marbleTrackSettingsPatch(before, { marbleTrackLength: 150 }));
    expect(marbleTrackUpdatePatch(before, { marbleTrackLength: 150, height: 40 })).toEqual({ marbleTrackLength: 150, height: 40 });
  });

  it("is told apart, read by an AI, saved and refused with nonsense", async () => {
    expect(workplaneShapesEqual(track(), track())).toBe(true);
    const other: Required<MarbleTrackFields> = {
      marbleTrackType: "curve", marbleTrackFloor: "flat", marbleTrackMarble: 25, marbleTrackPlay: 3, marbleTrackWall: 5, marbleTrackLength: 80,
      marbleTrackRadius: 70, marbleTrackAngle: 400, marbleTrackTurn: "right", marbleTrackSlope: 11, marbleTrackSolid: false, marbleTrackPinHole: 2.2,
    };
    for (const key of MARBLE_TRACK_KEYS) {
      expect(MCP_SHAPE_SETTING_KEYS).toContain(key);
      expect(settingKinds[key]).toEqual(["marbleTrack"]);
      expect(workplaneShapesEqual(track(), { ...track(), [key]: other[key] } as WorkplaneShape), key).toBe(false);
    }
    const kept = normalizeShapeCustomizations({ marbleTrack: { ...other, marbleTrackMarble: 900, marbleTrackTurn: "up" } } as never).marbleTrack!;
    expect(kept).toMatchObject({ marbleTrackType: "curve", marbleTrackMarble: 100, marbleTrackSolid: false });
    expect(kept.marbleTrackTurn).toBeUndefined();
    const pack = (shapes: WorkplaneShape[]) => exportLylProject({
      projectId: "p", projectName: "Run", createdAt: 1, modifiedAt: 2, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const restored = await importLylProject(await pack([track(other)]));
    expect(restored.shapes[0]).toMatchObject({ kind: "marbleTrack", ...other });
    await expect(pack([{ ...track(), marbleTrackSlope: -1 }]).then(importLylProject)).rejects.toThrow(/marbleTrackSlope/);
    await expect(pack([{ ...track(), marbleTrackFloor: "wavy" as never }]).then(importLylProject)).rejects.toThrow(/marbleTrackFloor/);
    await expect(pack([{ ...track(), marbleTrackSolid: 1 as never }]).then(importLylProject)).rejects.toThrow(/marbleTrackSolid/);
  });

  it("says in plain words when its exact body cannot be built", () => {
    for (const raw of ["The marble track sewed into 2 shells", "The marble track came out as 0 solids", "The marble track is not a valid solid"]) expect(localizedError(raw), raw).toBe(MESSAGES_EN["error.solidNotValid"]);
  });
});
