// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import { attachProjectAsset, projectAssetFromBytes } from "@/lib/projectAssets";
import { decodeSvgBytes, importedShapeFromSvg } from "@/lib/svgImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

// A design keeps an SVG that came in as a mesh byte for byte and builds the mesh from it again when it
// is opened. That has to read the file as the import did, whatever its encoding.
const drawing = (encoding: string) =>
  `<?xml version="1.0" encoding="${encoding}"?><svg xmlns="http://www.w3.org/2000/svg" width="20mm" height="10mm" viewBox="0 0 20 10"><rect x="1" y="1" width="18" height="8"/></svg>`;

function utf16(text: string, bigEndian: boolean) {
  const bytes = new Uint8Array(2 + text.length * 2);
  const view = new DataView(bytes.buffer);
  view.setUint16(0, 0xfeff, !bigEndian);
  for (let index = 0; index < text.length; index += 1) view.setUint16(2 + index * 2, text.charCodeAt(index), !bigEndian);
  return bytes;
}

const files: Array<[string, () => Uint8Array]> = [
  ["UTF-8", () => new TextEncoder().encode(drawing("UTF-8"))],
  ["UTF-8 with a byte order mark", () => new TextEncoder().encode(`﻿${drawing("UTF-8")}`)],
  ["UTF-16, little endian", () => utf16(drawing("UTF-16"), false)],
  ["UTF-16, big endian", () => utf16(drawing("UTF-16"), true)],
];

describe("a design that keeps an SVG file", () => {
  it.each(files)("opens again with a file in %s", async (_label, make) => {
    const bytes = make();
    const shape = { ...importedShapeFromSvg("drawing.svg", decodeSvgBytes(bytes)), mirrorZ: true };
    const asset = await projectAssetFromBytes("drawing.svg", "svg", bytes, "image/svg+xml");
    const shapes = [attachProjectAsset(shape, asset.id)];
    const file = await exportLylProject({
      projectName: "SVG", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000, shapes,
      history: [editorHistoryEntry(shapes, [])], historyIndex: 0, assets: [asset],
      workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const opened = await importLylProject(file);
    expect(opened.shapes).toHaveLength(1);
    expect(opened.shapes[0].importedMesh?.triangleCount).toBe(shape.importedMesh?.triangleCount);
  });
});
