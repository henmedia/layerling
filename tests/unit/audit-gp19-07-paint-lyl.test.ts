import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { unzipSync } from "fflate";
import { closeSeams, meshIsClosed } from "@/lib/paintMesh";
import { paintStrokeCuts } from "@/lib/paint";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, forgetProjectPackingCaches, importLylProject } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp19-07: paintMesh edge checks", () => {
  it("meshIsClosed matches closed, open, degenerate, duplicate-edge, and flat typed-array inputs", () => {
    const tetra: [number, number, number][] = [
      [0, 2, 1],
      [0, 1, 3],
      [1, 2, 3],
      [2, 0, 3],
    ];
    expect(meshIsClosed(tetra)).toBe(true);
    expect(meshIsClosed(tetra.flat())).toBe(true);
    expect(meshIsClosed(new Uint32Array(tetra.flat()))).toBe(true);
    expect(meshIsClosed([])).toBe(false);
    expect(meshIsClosed([[0, 1, 2]])).toBe(false);
    expect(meshIsClosed([[0, 1, 1]])).toBe(false);
    // Missing face -> open
    expect(meshIsClosed(tetra.slice(0, 3))).toBe(false);
    // Duplicate same-direction edge (even with every reverse present) -> not closed
    expect(meshIsClosed([...tetra, [0, 2, 1]])).toBe(false);
    expect(meshIsClosed([...tetra, [0, 2, 1], [0, 1, 2]])).toBe(false);
    // Two opposite triangles only (every directed edge has its partner once) -> true, matching prior contract
    expect(meshIsClosed([[0, 1, 2], [0, 2, 1]])).toBe(true);
  });

  it("closeSeams reports closedness accurately for valid, open, and duplicate-edge meshes", () => {
    const pos = [
      0, 0, 0,
      10, 0, 0,
      0, 10, 0,
      0, 0, 10,
    ];
    const tetra = [
      0, 2, 1,
      0, 1, 3,
      1, 2, 3,
      2, 0, 3,
    ];
    expect(closeSeams(pos, tetra).closed).toBe(true);
    expect(closeSeams(pos, tetra.slice(0, 9)).closed).toBe(false);
    // Duplicate directed edge inside a mesh whose open edge count is 0
    expect(closeSeams(pos, [...tetra, 0, 2, 1, 0, 1, 2]).closed).toBe(false);
    expect(closeSeams([], []).closed).toBe(false);
  });
});

describe("audit gp19-07: lylProject encodeMeshCache fast path", () => {
  it("preserves IEEE-754 float64 bit values (including -0, normals) and rejects non-finite numbers", async () => {
    const positions = [
      -0, 0, 1.2345678901234567,
      10, -2.5e-12, 0,
      0, 10, 3.141592653589793,
      -0, 0, 1.2345678901234567,
      0, 10, 3.141592653589793,
      0, 0, 10,
    ];
    const normals = [
      0, 0, -1,
      0, 0, -1,
      0, 0, -1,
      -1, -0, 0,
      -1, -0, 0,
      -1, -0, 0,
    ];
    const shape: WorkplaneShape = {
      id: "m1",
      name: "Mesh",
      kind: "mesh",
      color: "#888888",
      x: 0,
      z: 0,
      elevation: 0,
      size: 10,
      width: 10,
      depth: 10,
      height: 10,
      rotation: 0,
      importedMesh: {
        positions,
        normals,
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 10,
        triangleCount: 2,
        sourceFormat: "stl",
      },
    };
    forgetProjectPackingCaches();
    const pkg = await exportLylProject({
      projectId: "p-test",
      projectName: "Mesh Bit Exact",
      createdAt: 1700000000000,
      modifiedAt: 1700000000000,
      shapes: [shape],
      history: [editorHistoryEntry([shape], ["m1"])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
      placementElevation: 0,
      placementWorkplane: horizontalPlacementWorkplane(),
      compressionLevel: 1,
    });
    // Check raw LYLMSH1 header + payload length
    const files = unzipSync(pkg);
    const meshEntry = Object.keys(files).find((k) => k.endsWith(".lylmesh"));
    expect(meshEntry).toBeDefined();
    expect(files[meshEntry!].byteLength).toBe(16 + (positions.length + normals.length) * 8);

    const restored = await importLylProject(pkg);
    const gotPos = restored.shapes[0].importedMesh!.positions;
    const gotNorm = restored.shapes[0].importedMesh!.normals!;
    expect(gotPos.length).toBe(positions.length);
    for (let i = 0; i < positions.length; i += 1) {
      expect(Object.is(gotPos[i], positions[i])).toBe(true);
    }
    for (let i = 0; i < normals.length; i += 1) {
      expect(Object.is(gotNorm[i], normals[i])).toBe(true);
    }

    const badShape: WorkplaneShape = {
      ...shape,
      id: "m-bad",
      importedMesh: { ...shape.importedMesh!, positions: [...positions.slice(0, -1), Number.NaN] },
    };
    await expect(exportLylProject({
      projectId: "p-bad",
      projectName: "Bad",
      createdAt: 1700000000000,
      modifiedAt: 1700000000000,
      shapes: [badShape],
      history: [editorHistoryEntry([badShape], ["m-bad"])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: 1,
      placementElevation: 0,
      placementWorkplane: horizontalPlacementWorkplane(),
      compressionLevel: 1,
    })).rejects.toThrow(/invalid coordinate/i);
  });
});

describe("audit gp19-07: paint_object MCP cut status parity", () => {
  it("treats gaps strokes like fill strokes when reporting cut status", () => {
    const editor = readFileSync(path.resolve(__dirname, "../../apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const paintStart = editor.indexOf('if (command.action === "paint_object")');
    expect(paintStart).toBeGreaterThan(-1);
    const paintEnd = editor.indexOf('if (command.action === "', paintStart + 10);
    const block = editor.slice(paintStart, paintEnd > paintStart ? paintEnd : paintStart + 12000);
    // The modes that cut nothing (fill, gaps and the faces read from a slicer's 3MF) are named once, in paintStrokeCuts.
    expect(block).toContain("laid.cut || !strokes.some(paintStrokeCuts)");
    expect(paintStrokeCuts({ mode: "fill" })).toBe(false);
    expect(paintStrokeCuts({ mode: "gaps" })).toBe(false);
    expect(paintStrokeCuts({ mode: "faces" })).toBe(false);
    expect(paintStrokeCuts({ mode: "circle" })).toBe(true);
  });
});
