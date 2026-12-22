// @vitest-environment jsdom
import path from "node:path";
import { pathToFileURL } from "node:url";
import { strToU8, zipSync } from "fflate";
import { beforeAll, describe, expect, it } from "vitest";
import { FALLBACK_PART_COLORS } from "@/lib/coloredImport";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { setManifoldAssetBase } from "@/lib/editorMeshCore";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { PAINT_MAX_STROKES } from "@/lib/paint";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapesFrom3mf } from "@/lib/threemfImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

const CORE = "http://schemas.microsoft.com/3dmanufacturing/core/2015/02";

beforeAll(() => {
  setManifoldAssetBase(pathToFileURL(path.resolve("node_modules/manifold-3d") + path.sep).href);
});

function pack3mf(objects: string, items: string, extra: Record<string, string> = {}) {
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xmlns="${CORE}"><resources>${objects}</resources><build>${items}</build></model>`;
  const files: Record<string, Uint8Array> = { "3D/3dmodel.model": strToU8(model) };
  for (const [name, text] of Object.entries(extra)) files[name] = strToU8(text);
  const zipped = zipSync(files, { mtime: new Date(2026, 11, 22, 0, 0, 0) });
  return zipped.buffer.slice(zipped.byteOffset, zipped.byteOffset + zipped.byteLength) as ArrayBuffer;
}

function encodeFilament(filament: number): string {
  if (filament <= 2) return (filament << 2).toString(16).toUpperCase();
  let rem = filament - 3;
  let nibbles = "C";
  while (rem >= 15) {
    nibbles = "F" + nibbles;
    rem -= 15;
  }
  return rem.toString(16).toUpperCase() + nibbles;
}

describe("Audit gp30-01: slicer paint stroke grouping and PAINT_MAX_STROKES cap", () => {
  it("groups >500 fallback filament IDs without a palette by resolved colour and round-trips .lyl", async () => {
    const count = 550;
    const verts: string[] = [];
    const tris: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const b = i * 3;
      verts.push(`<vertex x="${i}" y="0" z="0"/>`, `<vertex x="${i + 0.5}" y="0" z="0"/>`, `<vertex x="${i}" y="1" z="1"/>`);
      tris.push(`<triangle v1="${b}" v2="${b + 1}" v3="${b + 2}" paint_color="${encodeFilament(i + 1)}"/>`);
    }
    const obj = `<object id="1" type="model"><mesh><vertices>${verts.join("")}</vertices><triangles>${tris.join("")}</triangles></mesh></object>`;
    const buf = pack3mf(obj, `<item objectid="1"/>`);
    const res = importedShapesFrom3mf("many-filaments.3mf", buf);
    const shape: WorkplaneShape = { ...res.shapes[0], id: "many-fil" };
    expect(shape.paint).toBeDefined();
    expect(shape.paint!.length).toBeLessThanOrEqual(FALLBACK_PART_COLORS.length);
    expect(shape.paint!.length).toBeLessThanOrEqual(PAINT_MAX_STROKES);
    const coveredFaces = shape.paint!.reduce((sum, s) => {
      for (let at = 1; at < (s.faces?.length ?? 0); at += 2) sum += s.faces![at];
      return sum;
    }, 0);
    expect(coveredFaces).toBe(count);

    const asset = await projectAssetFromBytes("many-filaments.3mf", "3mf", new Uint8Array(buf));
    const lyl = await exportLylProject({
      projectId: "p1", projectName: "Filaments", createdAt: 1, modifiedAt: 2,
      shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const reopened = await importLylProject(lyl);
    expect(reopened.shapes[0].paint).toEqual(shape.paint);
  });

  it("caps >500 distinct palette colours at PAINT_MAX_STROKES so .lyl always reopens", async () => {
    const count = 550;
    const palette = Array.from({ length: count }, (_, i) => `#${(i + 1).toString(16).padStart(6, "0")}`);
    const verts: string[] = [];
    const tris: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const b = i * 3;
      verts.push(`<vertex x="${i}" y="0" z="0"/>`, `<vertex x="${i + 0.5}" y="0" z="0"/>`, `<vertex x="${i}" y="1" z="1"/>`);
      tris.push(`<triangle v1="${b}" v2="${b + 1}" v3="${b + 2}" paint_color="${encodeFilament(i + 1)}"/>`);
    }
    const obj = `<object id="1" type="model"><mesh><vertices>${verts.join("")}</vertices><triangles>${tris.join("")}</triangles></mesh></object>`;
    const buf = pack3mf(obj, `<item objectid="1"/>`, {
      "Metadata/project_settings.config": JSON.stringify({ filament_colour: palette }),
    });
    const res = importedShapesFrom3mf("many-colors.3mf", buf);
    const shape: WorkplaneShape = { ...res.shapes[0], id: "many-col" };
    expect(shape.paint!.length).toBe(PAINT_MAX_STROKES);

    const asset = await projectAssetFromBytes("many-colors.3mf", "3mf", new Uint8Array(buf));
    const lyl = await exportLylProject({
      projectId: "p2", projectName: "Colors", createdAt: 1, modifiedAt: 2,
      shapes: [shape], history: [editorHistoryEntry([shape], [])], historyIndex: 0,
      assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const reopened = await importLylProject(lyl);
    expect(reopened.shapes[0].paint).toHaveLength(PAINT_MAX_STROKES);
  });
});
