import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, inspectLylProjectPackage, LYL_LIMITS } from "@/lib/lylProject";
import { sha256Hex } from "@/lib/projectAssets";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function baseBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#12a4cc",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 20,
    height: 20,
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    ...overrides,
  };
}

async function baseDocText() {
  const b1 = baseBox();
  const b2 = baseBox({ x: 10 });
  const bytes = await exportLylProject({
    projectId: "p",
    projectName: "P",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_000_000,
    shapes: [b2],
    history: [editorHistoryEntry([b1], []), editorHistoryEntry([b2], [])],
    historyIndex: 1,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
  return strFromU8(unzipSync(bytes)["project.json"]);
}

describe("Audit gp31-05: lylProject bounds history.entries, importedMesh dimensions, and handles deep nesting iteratively", () => {
  it("rejects history.entries exceeding LYL_LIMITS.states in both inspectLylProjectPackage and importLylProject", async () => {
    const doc = JSON.parse(await baseDocText());
    doc.history.entries = Array.from({ length: LYL_LIMITS.states + 10 }, (_, i) => ({
      stateId: doc.states[i % 2].id,
      selectedObjectIds: [],
    }));
    doc.history.index = 1;
    const bytes = zipSync({ "project.json": strToU8(JSON.stringify(doc)) });
    await expect(inspectLylProjectPackage(bytes, { bounded: true })).rejects.toThrow(/too many undo states/i);
    await expect(importLylProject(bytes)).rejects.toThrow(/too many undo states/i);
  });

  it("still accepts valid history up to LYL_LIMITS.states", async () => {
    const doc = JSON.parse(await baseDocText());
    doc.history.entries = Array.from({ length: 10 }, (_, i) => ({
      stateId: doc.states[i % 2].id,
      selectedObjectIds: [],
    }));
    doc.history.index = 9;
    const bytes = zipSync({ "project.json": strToU8(JSON.stringify(doc)) });
    const summary = await inspectLylProjectPackage(bytes, { bounded: true });
    expect(summary.projectName).toBe("P");
    const restored = await importLylProject(bytes);
    expect(restored.history).toHaveLength(10);
  });

  it("rejects non-positive importedMesh base dimensions and invalid triangleCount", async () => {
    const meshBytes = new Uint8Array(16 + 9 * 8);
    meshBytes.set(strToU8("LYLMSH1\0"), 0);
    const mv = new DataView(meshBytes.buffer);
    mv.setUint32(8, 9, true);
    mv.setUint32(12, 0, true);
    for (let i = 0; i < 9; i += 1) mv.setFloat64(16 + i * 8, i, true);
    const hash = await sha256Hex(meshBytes);
    const assetPath = `assets/derived-mesh/${hash}.lylmesh`;
    const baseText = await baseDocText();

    const makeBad = (meshRef: Record<string, unknown>) => {
      const doc = JSON.parse(baseText);
      doc.assets.push({
        id: "mesh-1",
        kind: "derived-mesh",
        path: assetPath,
        mediaType: "application/vnd.layerling.mesh",
        byteLength: meshBytes.byteLength,
        sha256: hash,
      });
      doc.states[1].nodes[0].definition.kind = "mesh";
      doc.states[1].nodes[0].importedMesh = { meshAssetId: "mesh-1", sourceFormat: "json", ...meshRef };
      return zipSync({ "project.json": strToU8(JSON.stringify(doc)), [assetPath]: meshBytes });
    };

    await expect(importLylProject(makeBad({ baseWidth: 0, baseDepth: 10, baseHeight: 10, triangleCount: 1 }))).rejects.toThrow(/baseWidth|positive|range/i);
    await expect(importLylProject(makeBad({ baseWidth: 10, baseDepth: -5, baseHeight: 10, triangleCount: 1 }))).rejects.toThrow(/baseDepth|positive|range/i);
    await expect(importLylProject(makeBad({ baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: -1 }))).rejects.toThrow(/triangleCount/i);
    await expect(importLylProject(makeBad({ baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1.5 }))).rejects.toThrow(/triangleCount/i);

    // Control: valid positive dimensions and integer triangleCount still open cleanly.
    const valid = await importLylProject(makeBad({ baseWidth: 10, baseDepth: 10, baseHeight: 10, triangleCount: 1 }));
    expect(valid.shapes[0].importedMesh?.triangleCount).toBe(1);
  });

  it("handles deeply nested JSON objects without stack overflow on import, currentStateOnly, and export", async () => {
    const doc = JSON.parse(await baseDocText());
    let cur: Record<string, unknown> = {};
    const root = cur;
    for (let i = 0; i < 4000; i += 1) {
      const next: Record<string, unknown> = {};
      cur.nested = next;
      cur = next;
    }
    const deepPictureData = "A".repeat(3000);
    cur.imageOwn = { data: deepPictureData };
    doc.states[1].nodes[0].definition.pictureFrame = root;
    const bytes = zipSync({ "project.json": strToU8(JSON.stringify(doc)) });

    const full = await importLylProject(bytes);
    expect(full.shapes).toHaveLength(1);
    const curOnly = await importLylProject(bytes, { currentStateOnly: true });
    expect(curOnly.shapes).toHaveLength(1);

    // Re-export should also not stack overflow in hasSettingPicture / storeSettingPictures,
    // and re-importing should restore the extracted setting picture iteratively.
    const reExported = await exportLylProject({
      projectId: "p",
      projectName: "P",
      createdAt: full.createdAt,
      modifiedAt: full.modifiedAt,
      shapes: full.shapes,
      history: full.history,
      historyIndex: full.historyIndex,
      assets: full.assets,
      workspace: full.workspace,
      snapGrid: full.snapGrid,
      placementElevation: full.placementElevation,
    });
    expect(reExported.byteLength).toBeGreaterThan(0);

    const reopened = await importLylProject(reExported, { currentStateOnly: true });
    let leaf = reopened.shapes[0].pictureFrame as Record<string, unknown>;
    for (let i = 0; i < 4000; i += 1) leaf = leaf.nested as Record<string, unknown>;
    expect((leaf.imageOwn as { data?: string }).data).toBe(deepPictureData);
  });
});
