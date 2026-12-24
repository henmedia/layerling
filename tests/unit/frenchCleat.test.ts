import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error the tool list is a plain .mjs module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { frenchCleatOf, frenchCleatShape, regeneratedFrenchCleatShape } from "@/lib/editorFrenchCleat";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  FRENCH_CLEAT_DEFAULTS,
  FRENCH_CLEAT_LIMITS,
  FRENCH_CLEAT_MIN_FLAT,
  FRENCH_CLEAT_PAIR_GAP,
  FRENCH_CLEAT_SCREW_EDGE,
  FRENCH_CLEAT_TIP,
  frenchCleatPlan,
  frenchCleatSection,
  frenchCleatSize,
  frenchCleatSlopeRun,
  normalizeFrenchCleatSettings,
} from "@/lib/frenchCleat";
import { groupMarksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { frenchCleatAsset, libraryShapeAssets } from "@/lib/shapeCatalog";
import { simplifiedMeshShape } from "@/lib/simplifiedMeshShape";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { FrenchCleatSettings, WorkplaneShape } from "@/types/layerling";

// The exact kernel (Manifold), which cuts the screw holes, loads its files relative to the page; in node they are the public folder.
(globalThis as unknown as { window: unknown }).window = { location: { href: pathToFileURL(resolve("apps/web/public") + "/").href } };

type Tool = { name: string; inputSchema: { properties: Record<string, { minimum?: number; maximum?: number; enum?: string[] }> } };

async function exported(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "cleat",
    projectName: "Cleat",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history: [editorHistoryEntry(shapes, [])],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
}

/** Settings from one end of the limits to the other, as the card or a program may give them. */
const EXTREMES: FrenchCleatSettings[] = [5, 12, 40].flatMap((thickness) =>
  [30, 45, 60].flatMap((angle) =>
    [0, 0.2, 2].flatMap((play) =>
      [15, 200].map((railHeight) => normalizeFrenchCleatSettings({ ...FRENCH_CLEAT_DEFAULTS, thickness, angle, play, railHeight, screwShaft: 10, screwHead: 20 })!))));

describe("French cleat settings (Discussion #1625)", () => {
  it("holds every measure within its limits and takes the default for what is no number", () => {
    expect(normalizeFrenchCleatSettings(FRENCH_CLEAT_DEFAULTS)).toEqual(FRENCH_CLEAT_DEFAULTS);
    expect(normalizeFrenchCleatSettings({ part: "ceiling", length: 9999, play: "0,4", angle: Number.NaN })).toEqual({
      ...FRENCH_CLEAT_DEFAULTS,
      length: FRENCH_CLEAT_LIMITS.length.max,
      play: 0.4,
    });
    expect(normalizeFrenchCleatSettings(null)).toBeNull();
  });

  it("always leaves a full strip below the slope and the screws inside it, and is the same made safe twice", () => {
    for (const settings of EXTREMES) {
      const label = JSON.stringify(settings);
      expect(normalizeFrenchCleatSettings(settings), label).toEqual(settings);
      for (const [key, limits] of Object.entries(FRENCH_CLEAT_LIMITS)) {
        const value = settings[key as keyof typeof FRENCH_CLEAT_LIMITS];
        expect(value, `${key} ${label}`).toBeGreaterThanOrEqual(limits.min);
        expect(value, `${key} ${label}`).toBeLessThanOrEqual(limits.max);
      }
      const flat = settings.railHeight - frenchCleatSlopeRun(settings.thickness + settings.play, settings.angle);
      expect(flat, label).toBeGreaterThanOrEqual(FRENCH_CLEAT_MIN_FLAT - 1e-9);
      expect(settings.screwHead, label).toBeLessThanOrEqual(flat - 2 * FRENCH_CLEAT_SCREW_EDGE + 1e-9);
      expect(settings.screwHead, label).toBeGreaterThan(settings.screwShaft);
      // The 90 degree cone ends within the thinner rail.
      expect((settings.screwHead - settings.screwShaft) / 2, label).toBeLessThan(settings.thickness);
    }
  });

  it("puts in only as many screws as fit side by side", () => {
    const settings = normalizeFrenchCleatSettings({ ...FRENCH_CLEAT_DEFAULTS, length: 30, screws: 20 })!;
    expect(settings.screws).toBe(2);
    expect(normalizeFrenchCleatSettings({ ...FRENCH_CLEAT_DEFAULTS, screws: 0 })!.screws).toBe(0);
  });
});

describe("French cleat fit (Discussion #1625)", () => {
  it("hooks in: the slopes meet all along, the hanger clears the groove's bottom and the object the wall rail", () => {
    for (const settings of [FRENCH_CLEAT_DEFAULTS, ...EXTREMES]) {
      const label = JSON.stringify(settings);
      const { thickness, play } = settings;
      const cot = 1 / Math.tan((settings.angle * Math.PI) / 180);
      // Seated on the wall as [off the wall, up]: the wall rail's large face looks into the room, the hanger's to the wall
      // and upside down.
      const wall = frenchCleatSection(settings, thickness).map(([z, y]) => [thickness - y, z]);
      const hanger = frenchCleatSection(settings, thickness + play).map(([z, y]) => [y, -z]);
      const [, , wallTip, wallRoot] = wall;
      const [, hangerFoot, hangerTip, hangerRoot] = hanger;
      const slope = (from: number[], to: number[]) => (to[1] - from[1]) / (to[0] - from[0]);
      expect(slope(wallRoot, wallTip), label).toBeCloseTo(cot, 6);
      expect(slope(hangerTip, hangerRoot), label).toBeCloseTo(cot, 6);
      // Let the hanger down until its slope lies on the wall rail's.
      const onSlope = (from: number[], off: number) => from[1] + (off - from[0]) * cot;
      const drop = onSlope(wallRoot, 5) - onSlope(hangerTip, 5);
      expect(hangerFoot[1] + drop - wallRoot[1], label).toBeCloseTo(FRENCH_CLEAT_TIP * cot, 6);
      // What hangs on the hanger's small face is the play away from the wall rail's large face.
      expect(hangerRoot[0] - wall[0][0], label).toBeCloseTo(play, 9);
      // The slopes cover each other over all but the two cut-off ends.
      expect(wallTip[0] - hangerTip[0], label).toBeCloseTo(thickness - 2 * FRENCH_CLEAT_TIP, 9);
    }
  });

  it("lies on its large faces, the two rails beside each other", () => {
    const plan = frenchCleatPlan(FRENCH_CLEAT_DEFAULTS);
    expect(plan.rails.map((rail) => rail.rail)).toEqual(["wall", "hanger"]);
    expect(plan.rails[1].z - (plan.rails[0].z + FRENCH_CLEAT_DEFAULTS.railHeight)).toBeCloseTo(FRENCH_CLEAT_PAIR_GAP, 9);
    expect(plan.rails[1].thickness - plan.rails[0].thickness).toBeCloseTo(FRENCH_CLEAT_DEFAULTS.play, 9);
    expect(frenchCleatSize(FRENCH_CLEAT_DEFAULTS)).toEqual({ width: 100, depth: 85, height: 12.2 });
    expect(frenchCleatSize({ ...FRENCH_CLEAT_DEFAULTS, part: "wall" })).toEqual({ width: 100, depth: 40, height: 12 });
    expect(frenchCleatSize({ ...FRENCH_CLEAT_DEFAULTS, part: "hanger" })).toEqual({ width: 100, depth: 40, height: 12.2 });
  });
});

describe("French cleat shape (Discussion #1625)", () => {
  it("is a group of boxes, wedges and countersunk holes that carries its settings", async () => {
    for (const part of ["pair", "wall", "hanger"] as const) {
      const settings = { ...FRENCH_CLEAT_DEFAULTS, part };
      const shape = await frenchCleatShape(settings);
      expect(shape.groupOperation).toBe("group");
      expect(frenchCleatOf(shape)).toEqual(settings);
      expect(groupMarksOf(shape).frenchCleat).toEqual(settings);
      expect(shape.groupedShapes!.filter((entry) => entry.hole).map((entry) => entry.kind)).toEqual(Array(part === "pair" ? 4 : 2).fill("countersink"));
      expect(shape.groupedShapes!.filter((entry) => !entry.hole).every((entry) => entry.kind === "box" || entry.kind === "wedge")).toBe(true);
      const size = frenchCleatSize(settings);
      expect(shape.elevation).toBe(0);
      expect(shape.width).toBeCloseTo(size.width, 3);
      expect(shape.depth).toBeCloseTo(size.depth, 3);
      expect(shape.height).toBeCloseTo(size.height, 3);
    }
  });

  it("is made again where it lies: same id and name, its middle and its bottom where they were", async () => {
    const old = { ...(await frenchCleatShape(FRENCH_CLEAT_DEFAULTS)), id: "cleat-1", name: "Rail for the drill", x: 30, z: -12, elevation: 5 };
    const longer: FrenchCleatSettings = { ...FRENCH_CLEAT_DEFAULTS, part: "wall", length: 180, thickness: 15 };
    const next = await regeneratedFrenchCleatShape(old, longer);
    expect(next).toMatchObject({ id: "cleat-1", name: "Rail for the drill" });
    expect(frenchCleatOf(next)).toEqual(longer);
    expect(next.x).toBeCloseTo(30, 6);
    expect(next.z).toBeCloseTo(-12, 6);
    expect(next.elevation).toBeCloseTo(5, 6);
    expect(next.width).toBeCloseTo(180, 3);
  });

  it("keeps the face a scaled, mirrored cleat lies on, and loses its card when simplified", async () => {
    const built = await frenchCleatShape(FRENCH_CLEAT_DEFAULTS);
    // Scaled to twice its height and mirrored in Y: the large face is on top, and has to stay there.
    const old: WorkplaneShape = { ...built, height: built.height * 2, elevation: 5, mirrorY: true };
    const next = await regeneratedFrenchCleatShape(old, { ...FRENCH_CLEAT_DEFAULTS, thickness: 20 });
    expect((next.elevation ?? 0) + next.height).toBeCloseTo(5 + old.height, 6);
    const positions = new Array(36).fill(0).map((_, index) => (index % 7) - 3);
    expect(simplifiedMeshShape(built, positions)!.frenchCleat).toBeUndefined();
  });

  it("is in the shape library with the wall systems, with an MCP tool whose limits are the shape's", () => {
    expect(libraryShapeAssets.map((asset) => asset.id)).toContain(frenchCleatAsset.id);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "wallSystem")!.shapes).toContain("frenchCleat");
    const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_french_cleat")!;
    expect(tool).toBeDefined();
    expect(tool.inputSchema.properties.part.enum).toEqual(["pair", "wall", "hanger"]);
    for (const [key, limits] of Object.entries(FRENCH_CLEAT_LIMITS)) {
      expect(tool.inputSchema.properties[key], key).toMatchObject({ minimum: limits.min, maximum: limits.max });
    }
  });

  it("is saved and opened with its settings, and a project with a cleat out of range is refused", async () => {
    const settings: FrenchCleatSettings = { ...FRENCH_CLEAT_DEFAULTS, part: "hanger", length: 150, angle: 35 };
    const shape = await frenchCleatShape(settings);
    const opened = await importLylProject(await exported([shape]));
    expect(frenchCleatOf(opened.shapes[0])).toEqual(settings);
    const files = unzipSync(await exported([shape]));
    const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    document.states.forEach((state) => state.nodes.forEach((node) => {
      if (node.definition.frenchCleat) Object.assign(node.definition, { frenchCleat: { ...FRENCH_CLEAT_DEFAULTS, angle: 80 } });
    }));
    files["project.json"] = strToU8(JSON.stringify(document));
    await expect(importLylProject(zipSync(files))).rejects.toThrow(/frenchCleat\.angle/);
  });
});
