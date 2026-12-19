import { beforeAll, describe, expect, it } from "vitest";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { libraryShapeAssets, makeShapeFromAsset, skadisTClipAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tClipBoard, tClipLength } from "@/lib/skadisGeometry";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE, normalizeShapeCustomizations } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { normalizePatties } from "@/lib/pattiesSettings";
import { normalizePictureFrameSettings } from "@/lib/pictureFrame/frameSettings";
import { ARCH_PART_LIBRARY_ENTRIES } from "@/lib/archPartShape";
import type { ShapeAsset, ShapeCustomization, ShapeKind, WorkplaneShape } from "@/types/layerling";

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v);
    }
    return out as T;
  }
  return value;
}

describe("audit gp15-26: shape round-trip and canonicalization invariants", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  it("keeps skadis tClip depth strictly idempotent across canonicalizeShape and .lyl save/open", async () => {
    const base = makeShapeFromAsset(skadisTClipAsset, { x: 0, z: 0 }, { width: 19.95, depth: 16 });
    const c1 = canonicalizeShape({ ...base });
    const c2 = canonicalizeShape({ ...c1 });
    expect(c2.depth).toBe(c1.depth);
    expect(tClipLength(true, tClipBoard(true, tClipLength(true, 6.3)))).toBe(tClipLength(true, 6.3));
    expect(tClipLength(false, tClipBoard(false, 18.6))).toBe(18.6);

    const bytes = await exportLylProject({
      projectId: "tclip-idempotent",
      projectName: "T-Clip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [c1],
      history: [editorHistoryEntry([c1], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const r1 = await importLylProject(bytes);
    const r2 = await importLylProject(bytes);
    expect(r1.shapes[0].depth).toBe(c1.depth);
    expect(r2.shapes[0].depth).toBe(r1.shapes[0].depth);
  });
});
