import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, LYL_PAINT_FILES_FORMAT_VERSION, lylPackageFitsItsDirectory } from "@/lib/lylProject";
import type { PaintStroke } from "@/lib/paint";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Finding 3 (gp35-54): Format-6 .lyl packages (paint stored in assets/paint/*.lylpaint plus optional trailing
 * inline strokes) carrying a named colour ("red", "lime") must open cleanly and pass directory validation,
 * while genuinely damaged strokes are still refused.
 */

const [a, b, c, d, e, f, g, h] = [[-10, 0, -10], [10, 0, -10], [10, 0, 10], [-10, 0, 10], [-10, 10, -10], [10, 10, -10], [10, 10, 10], [-10, 10, 10]];
const cube = [a, b, c, a, c, d, e, g, f, e, h, g, a, f, b, a, e, f, d, c, g, d, g, h, a, d, h, a, h, e, b, f, g, b, g, c].flat();

/** Build a format-6 package (>= 2 MB of total paint JSON across states) with BOTH paint asset files AND trailing inline strokes. */
async function buildFormat6Package() {
  const faces = (color: string, count: number, from: number): PaintStroke => ({
    mode: "faces", color, size: [20, 10, 20], faces: Array.from({ length: count }, (_, index) => [index * 4 + from, 1]).flat(), faceCount: count * 4,
  }) as PaintStroke;
  const trailingStroke: PaintStroke = {
    mode: "circle", color: "#00ff00", size: [20, 10, 20], point: [0, 10, 0], normal: [0, 1, 0], diameter: 2,
  };
  const paint: PaintStroke[] = [faces("#ff0000", 20_000, 0), faces("#0000ff", 20_000, 1), trailingStroke];
  const makeBody = (step: number): WorkplaneShape => ({
    id: "body", name: "Body", kind: "mesh", color: "#123456", x: step, z: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0,
    importedMesh: { positions: [...cube], baseWidth: 20, baseDepth: 20, baseHeight: 10, triangleCount: 12, sourceFormat: "json" },
    paint,
  }) as WorkplaneShape;

  // 20 states * ~350 KB > 2 MB triggers format 6 (LYL_PAINT_FILES_FORMAT_VERSION).
  const states = Array.from({ length: 20 }, (_, step) => [makeBody(step)]);
  const bytes = await exportLylProject({
    projectId: "fmt6", projectName: "PaintedFormat6", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
    shapes: states[states.length - 1], history: states.map((shapes) => editorHistoryEntry(shapes, [])), historyIndex: states.length - 1,
    assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
  });
  const files = unzipSync(bytes);
  const projectJson = strFromU8(files["project.json"]);
  const doc = JSON.parse(projectJson) as { formatVersion: number };
  expect(doc.formatVersion).toBeGreaterThanOrEqual(LYL_PAINT_FILES_FORMAT_VERSION);
  const paintFileName = Object.keys(files).find((name) => name.endsWith(".lylpaint") && strFromU8(files[name]).includes('"color":"#ff0000"'))!;
  expect(paintFileName).toBeTruthy();
  expect(projectJson).toContain('"color":"#00ff00"');
  return { files, paintFileName, expectedPaint: paint };
}

async function rewritePaintAsset(files: Record<string, Uint8Array>, paintFileName: string, replaceFrom: string, replaceTo: string) {
  const nextAssetBytes = strToU8(strFromU8(files[paintFileName]).replace(replaceFrom, replaceTo));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", nextAssetBytes));
  const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const doc = JSON.parse(strFromU8(files["project.json"])) as { assets: Array<{ path: string; byteLength: number; sha256: string }> };
  for (const asset of doc.assets) {
    if (asset.path === paintFileName) {
      asset.byteLength = nextAssetBytes.byteLength;
      asset.sha256 = sha256;
    }
  }
  return zipSync({
    ...files,
    [paintFileName]: nextAssetBytes,
    "project.json": strToU8(JSON.stringify(doc)),
  });
}

describe("Finding 3: format-6 packages carrying named paint colors", () => {
  it("opens a format-6 package with a named color inside assets/paint/*.lylpaint and keeps rejecting damaged strokes", async () => {
    const { files, paintFileName, expectedPaint } = await buildFormat6Package();
    const withNamedAsset = await rewritePaintAsset(files, paintFileName, '"color":"#ff0000"', '"color":"red"');
    const opened = await importLylProject(withNamedAsset);
    expect(opened.shapes[0].paint).toEqual(expectedPaint);
    expect(await lylPackageFitsItsDirectory(withNamedAsset)).toBe(true);

    const withDamagedAsset = await rewritePaintAsset(files, paintFileName, '"color":"#ff0000"', '"color":7');
    await expect(importLylProject(withDamagedAsset)).rejects.toThrow(/damaged paint/);
  });

  it("opens a format-6 package with a named color on a trailing inline stroke after strokesAssetId", async () => {
    const { files, expectedPaint } = await buildFormat6Package();
    const withNamedInline = zipSync({
      ...files,
      "project.json": strToU8(strFromU8(files["project.json"]).replaceAll('"color":"#00ff00"', '"color":"lime"')),
    });
    const opened = await importLylProject(withNamedInline);
    expect(opened.shapes[0].paint).toEqual(expectedPaint);
    expect(await lylPackageFitsItsDirectory(withNamedInline)).toBe(true);
  });
});
