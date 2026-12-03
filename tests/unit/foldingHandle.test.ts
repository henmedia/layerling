import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
// @ts-expect-error the tool list is a plain .mjs module
import { tools } from "../../scripts/layerling-mcp-tools.mjs";
import { foldingHandleOf, foldingHandleShape, regeneratedFoldingHandleShape } from "@/lib/editorFoldingHandle";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  FOLDING_HANDLE_DEFAULTS,
  FOLDING_HANDLE_FINGER_ROOM,
  FOLDING_HANDLE_LIMITS,
  FOLDING_HANDLE_MIN_RING,
  FOLDING_HANDLE_TRAY_FLOOR,
  foldingHandleMaxPin,
  foldingHandlePlan,
  foldingHandleSize,
  normalizeFoldingHandleSettings,
  type FoldingHandlePart,
} from "@/lib/foldingHandle";
import { groupMarksOf } from "@/lib/groupMarks";
import { exportLylProject, importLylProject, type LylProjectDocumentV1 } from "@/lib/lylProject";
import { foldingHandleAsset, libraryShapeAssets } from "@/lib/shapeCatalog";
import { SHAPE_LIBRARY_SECTIONS } from "@/lib/shapeLibrarySections";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { FoldingHandleSettings, WorkplaneShape } from "@/types/layerling";

type Tool = { name: string; inputSchema: { properties: Record<string, { minimum?: number; maximum?: number; enum?: string[] }> } };

/** A part's box in the handle's frame: across, along and up. */
function box(part: FoldingHandlePart) {
  const lying = part.rotationZ === 90;
  const axis = part.elevation + part.height / 2;
  return lying
    ? { x0: part.x - part.height / 2, x1: part.x + part.height / 2, z0: part.z - part.depth / 2, z1: part.z + part.depth / 2, y0: axis - part.width / 2, y1: axis + part.width / 2 }
    : { x0: part.x - part.width / 2, x1: part.x + part.width / 2, z0: part.z - part.depth / 2, z1: part.z + part.depth / 2, y0: part.elevation, y1: part.elevation + part.height };
}

const overlaps = (a: ReturnType<typeof box>, b: ReturnType<typeof box>) =>
  a.x0 < b.x1 - 1e-9 && b.x0 < a.x1 - 1e-9 && a.z0 < b.z1 - 1e-9 && b.z0 < a.z1 - 1e-9 && a.y0 < b.y1 - 1e-9 && b.y0 < a.y1 - 1e-9;

async function exported(shapes: WorkplaneShape[]) {
  return exportLylProject({
    projectId: "handle",
    projectName: "Handle",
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

describe("folding handle settings (Discussion #1897)", () => {
  it("holds every measure within its limits and takes the default for what is no number", () => {
    expect(normalizeFoldingHandleSettings(FOLDING_HANDLE_DEFAULTS)).toEqual(FOLDING_HANDLE_DEFAULTS);
    expect(normalizeFoldingHandleSettings({ mount: "sideways", span: 9999, play: "0,4", grip: Number.NaN })).toEqual({
      ...FOLDING_HANDLE_DEFAULTS,
      span: FOLDING_HANDLE_LIMITS.span.max,
      play: 0.4,
    });
    expect(normalizeFoldingHandleSettings(null)).toBeNull();
  });

  it("keeps the pin thin enough to leave the eye its ring, and the reach long enough for the eye and the bar", () => {
    const settings = normalizeFoldingHandleSettings({ ...FOLDING_HANDLE_DEFAULTS, thickness: 6, pin: 10, play: 0.5, grip: 20, reach: 15 })!;
    expect(settings.pin).toBe(foldingHandleMaxPin(6, 0.5));
    expect((6 - (settings.pin + 2 * 0.5)) / 2).toBeCloseTo(FOLDING_HANDLE_MIN_RING, 6);
    expect(settings.reach).toBe(6 / 2 + 20 + 2);
  });
});

describe("folding handle parts (Discussion #1897)", () => {
  for (const mount of ["external", "recessed"] as const) {
    it(`prints in place ${mount}: the handle lies the play above its base and touches neither lugs, pins nor tray`, () => {
      const plan = foldingHandlePlan({ ...FOLDING_HANDLE_DEFAULTS, mount });
      const floor = mount === "recessed" ? FOLDING_HANDLE_TRAY_FLOOR : 0;
      const handle = plan.parts.filter((part) => part.role === "handle");
      const fixed = plan.parts.filter((part) => part.role !== "handle");
      expect(Math.min(...handle.map((part) => box(part).y0))).toBeCloseTo(floor + FOLDING_HANDLE_DEFAULTS.play, 9);
      // The eye's bore takes the pin with the play all round; the arm starts outside the bore.
      expect(plan.bore).toBeCloseTo(FOLDING_HANDLE_DEFAULTS.pin + 2 * FOLDING_HANDLE_DEFAULTS.play, 9);
      for (const arm of handle.filter((part) => part.name === "Arm")) expect(box(arm).z0).toBeGreaterThan(plan.bore / 2);
      for (const eye of handle.filter((part) => part.kind === "tube")) expect(eye.width / 2 - eye.wall!).toBeCloseTo(plan.bore / 2, 9);
      // Apart from the pins running through the eyes' bores, nothing fixed reaches into the handle.
      for (const part of handle.filter((entry) => entry.kind !== "tube")) {
        for (const other of fixed) expect(overlaps(box(part), box(other)), `${part.name} and ${other.name}`).toBe(false);
      }
      for (const eye of handle.filter((part) => part.kind === "tube")) {
        for (const other of fixed.filter((entry) => entry.role !== "pin")) expect(overlaps(box(eye), box(other)), `eye and ${other.name}`).toBe(false);
      }
      // Each pin reaches from its lug through the whole eye.
      for (const side of [-1, 1]) {
        const pin = box(fixed.find((part) => part.role === "pin" && Math.sign(part.x) === side)!);
        const eye = box(handle.find((part) => part.kind === "tube" && Math.sign(part.x) === side)!);
        const lug = box(fixed.find((part) => part.role === "lug" && part.kind === "box" && Math.sign(part.x) === side)!);
        expect(pin.x0).toBeLessThanOrEqual(eye.x0 + 1e-9);
        expect(pin.x1).toBeGreaterThanOrEqual(eye.x1 - 1e-9);
        expect(overlaps(pin, lug)).toBe(true);
        expect(Math.min(Math.abs(lug.x0 - eye.x1), Math.abs(eye.x0 - lug.x1))).toBeCloseTo(FOLDING_HANDLE_DEFAULTS.play, 9);
      }
    });
  }

  it("lays a recessed handle in a tray flush with its rim, with room for the fingers in front of the bar", () => {
    const plan = foldingHandlePlan({ ...FOLDING_HANDLE_DEFAULTS, mount: "recessed" });
    const handleTop = Math.max(...plan.parts.filter((part) => part.role === "handle").map((part) => box(part).y1));
    expect(plan.top).toBeCloseTo(handleTop, 9);
    const tray = plan.parts.filter((part) => part.role === "tray");
    expect(tray).toHaveLength(5);
    const front = box(tray.reduce((far, part) => (part.z > far.z ? part : far)));
    expect(front.z0 - FOLDING_HANDLE_DEFAULTS.reach).toBeCloseTo(FOLDING_HANDLE_DEFAULTS.play + FOLDING_HANDLE_FINGER_ROOM, 9);
    const size = foldingHandleSize({ ...FOLDING_HANDLE_DEFAULTS, mount: "recessed" });
    expect(size.height).toBeCloseTo(FOLDING_HANDLE_TRAY_FLOOR + FOLDING_HANDLE_DEFAULTS.play + FOLDING_HANDLE_DEFAULTS.thickness, 6);
  });
});

describe("folding handle shape (Discussion #1897)", () => {
  it("is a group of boxes, lying cylinders and lying tubes that carries its settings", () => {
    const shape = foldingHandleShape(FOLDING_HANDLE_DEFAULTS);
    expect(shape.groupOperation).toBe("group");
    expect(foldingHandleOf(shape)).toEqual(FOLDING_HANDLE_DEFAULTS);
    expect(shape.groupedShapes!.every((part) => ["box", "cylinder", "tube"].includes(part.kind) && !part.hole)).toBe(true);
    expect(shape.elevation).toBe(0);
    const size = foldingHandleSize(FOLDING_HANDLE_DEFAULTS);
    expect(shape.width).toBeCloseTo(size.width, 3);
    expect(shape.depth).toBeCloseTo(size.depth, 3);
    expect(shape.height).toBeCloseTo(size.height, 3);
    expect(groupMarksOf(shape).foldingHandle).toEqual(FOLDING_HANDLE_DEFAULTS);
  });

  it("is made again round its pins: same id, the axis and the bottom where they were", () => {
    const old = { ...foldingHandleShape(FOLDING_HANDLE_DEFAULTS), id: "handle-1", x: 30, z: -12, elevation: 5 };
    const longer: FoldingHandleSettings = { ...FOLDING_HANDLE_DEFAULTS, reach: 70 };
    const next = regeneratedFoldingHandleShape(old, longer);
    expect(next.id).toBe("handle-1");
    expect(foldingHandleOf(next)).toEqual(longer);
    // The axis lies at the back of the handle, so its depth grows towards the bar only.
    expect(next.z - next.depth! / 2).toBeCloseTo(old.z - old.depth! / 2, 6);
    expect(next.x).toBeCloseTo(30, 6);
    expect(next.elevation).toBeCloseTo(5, 6);
  });

  it("is in the shape library beside the hinge, with an MCP tool whose limits are the shape's", () => {
    expect(libraryShapeAssets.map((asset) => asset.id)).toContain(foldingHandleAsset.id);
    expect(SHAPE_LIBRARY_SECTIONS.find((section) => section.id === "connections")!.shapes).toContain("foldingHandle");
    const tool = (tools as Tool[]).find((entry) => entry.name === "layerling_create_folding_handle")!;
    expect(tool).toBeDefined();
    expect(tool.inputSchema.properties.mount.enum).toEqual(["external", "recessed"]);
    for (const [key, limits] of Object.entries(FOLDING_HANDLE_LIMITS)) {
      expect(tool.inputSchema.properties[key], key).toMatchObject({ minimum: limits.min, maximum: limits.max });
    }
  });

  it("is saved and opened with its settings, and a project with a handle out of range is refused", async () => {
    const shape = foldingHandleShape({ ...FOLDING_HANDLE_DEFAULTS, mount: "recessed", span: 100 });
    const opened = await importLylProject(await exported([shape]));
    expect(foldingHandleOf(opened.shapes[0])).toEqual({ ...FOLDING_HANDLE_DEFAULTS, mount: "recessed", span: 100 });
    const files = unzipSync(await exported([shape]));
    const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    document.states.forEach((state) => state.nodes.forEach((node) => {
      if (node.definition.foldingHandle) Object.assign(node.definition, { foldingHandle: { ...FOLDING_HANDLE_DEFAULTS, pin: 99 } });
    }));
    files["project.json"] = strToU8(JSON.stringify(document));
    await expect(importLylProject(zipSync(files))).rejects.toThrow(/foldingHandle\.pin/);
  });
});
