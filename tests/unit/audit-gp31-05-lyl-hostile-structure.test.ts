import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, inspectLylProjectPackage, LYL_LIMITS, LYL_SCHEMA_ID, recoverReadableLylProject } from "@/lib/lylProject";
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

  const deepPictureData = "A".repeat(3000);

  async function nestedPackage(depth: number, state = 1) {
    const doc = JSON.parse(await baseDocText());
    doc.states[state].nodes[0].definition.pictureFrame = "PICTURE_PLACEHOLDER";
    // Six containers above pictureFrame, plus the leaf object and its imageOwn.
    // Build the chain as text: JSON.stringify itself overflows on the 4,000-level fixture.
    const count = depth - 8;
    const picture = '{"nested":'.repeat(count) + JSON.stringify({ imageOwn: { data: deepPictureData } }) + "}".repeat(count);
    const json = JSON.stringify(doc).replace('"PICTURE_PLACEHOLDER"', picture);
    return zipSync({ "project.json": strToU8(json) });
  }

  it.each([501, 4000])("refuses %i levels before reading even a subset of the project (#3256)", async (depth) => {
    // Also cover a deep undo state that currentStateOnly would otherwise discard.
    const bytes = await nestedPackage(depth, depth === 501 ? 0 : 1);
    await expect(importLylProject(bytes)).rejects.toThrow(/nested too deeply/i);
    await expect(importLylProject(bytes, { currentStateOnly: true })).rejects.toThrow(/nested too deeply/i);
    await expect(inspectLylProjectPackage(bytes)).rejects.toThrow(/nested too deeply/i);
    await expect(inspectLylProjectPackage(bytes, { bounded: true })).rejects.toThrow(/nested too deeply/i);
    await expect(recoverReadableLylProject(bytes)).resolves.toBeNull();
  });

  it("counts arrays and objects alike and accepts exactly 500 levels", async () => {
    expect(LYL_LIMITS.projectJsonDepth).toBe(500);
    const doc = JSON.parse(await baseDocText());
    doc.extra = "ARRAY_PLACEHOLDER";
    const pack = (count: number) => zipSync({
      "project.json": strToU8(JSON.stringify(doc).replace('"ARRAY_PLACEHOLDER"', "[".repeat(count) + "0" + "]".repeat(count))),
    });
    await expect(inspectLylProjectPackage(pack(499))).resolves.toBeDefined();
    await expect(inspectLylProjectPackage(pack(500))).rejects.toThrow(/nested too deeply/i);
  });

  it("still opens groups nested directly in a legacy JSON project", async () => {
    const group = (id: string, child: WorkplaneShape) => baseBox({ id, groupedShapes: [child] });
    const project = {
      schema: LYL_SCHEMA_ID,
      formatVersion: 0,
      project: { id: "p", name: "Legacy", createdAt: 100, modifiedAt: 200 },
      shapes: [group("outer", group("inner", baseBox()))],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
    };
    const restored = await importLylProject(strToU8(JSON.stringify(project)));
    expect(restored.shapes[0].groupedShapes?.[0].groupedShapes?.[0].id).toBe("box-1");
    const deep = JSON.stringify({ ...project, extra: "ARRAY_PLACEHOLDER" }).replace('"ARRAY_PLACEHOLDER"', "[".repeat(500) + "0" + "]".repeat(500));
    await expect(importLylProject(strToU8(deep))).rejects.toThrow(/nested too deeply/i);
  });

  it("imports, saves and reopens the picture just below the nesting limit", async () => {
    const depth = LYL_LIMITS.projectJsonDepth - 1;
    const bytes = await nestedPackage(depth);
    const full = await importLylProject(bytes);
    const curOnly = await importLylProject(bytes, { currentStateOnly: true });
    const checkPicture = (shape: WorkplaneShape) => {
      let leaf = shape.pictureFrame as Record<string, unknown>;
      for (let i = 0; i < depth - 8; i += 1) leaf = leaf.nested as Record<string, unknown>;
      expect((leaf.imageOwn as { data?: string }).data).toBe(deepPictureData);
    };
    checkPicture(full.shapes[0]);
    checkPicture(curOnly.shapes[0]);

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
    checkPicture(reopened.shapes[0]);
  });
});
