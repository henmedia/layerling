import { describe, expect, it } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  exportLylProject,
  importLylProject,
  recoverReadableLylProject,
  type LylProjectDocumentV1,
} from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function makeBox(id: string, name: string): WorkplaneShape {
  return {
    id,
    name,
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
    locked: false,
    hidden: false,
  };
}

function makeMesh(id: string, name: string, offsetX: number): WorkplaneShape {
  return {
    ...makeBox(id, name),
    kind: "mesh",
    importedMesh: {
      positions: [
        offsetX, 0, 0, offsetX + 10, 0, 0, offsetX, 10, 0,
        offsetX, 0, 10, offsetX + 10, 0, 0, offsetX, 10, 0,
      ],
      baseWidth: 10,
      baseDepth: 10,
      baseHeight: 10,
      triangleCount: 2,
      sourceFormat: "json",
    },
  };
}

describe("Audit gp47-02: damaged .lyl recovery edge cases", () => {
  it("recovers intact bodies when one compressed asset entry in the ZIP has corrupt deflate bytes", async () => {
    const goodBox = makeBox("good-box", "Good box");
    const badMesh = makeMesh("bad-mesh", "Corrupt deflate mesh", 0);
    const packed = await exportLylProject({
      projectId: "p-corrupt-deflate",
      projectName: "Corrupt deflate test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [goodBox, badMesh],
      history: [editorHistoryEntry([goodBox, badMesh], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });

    // Repack with deflate compression on the mesh asset, then corrupt its compressed payload bytes in the ZIP.
    const files = unzipSync(packed);
    const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    const meshAsset = doc.assets.find((a) => a.kind === "derived-mesh");
    expect(meshAsset).toBeDefined();
    // Force deflate (level 6) on the mesh asset entry while keeping project.json valid.
    const repacked = zipSync(files, { level: 6 });

    // Locate the meshAsset local file header in the ZIP and corrupt its compressed payload bytes.
    const corrupted = new Uint8Array(repacked);
    const view = new DataView(corrupted.buffer, corrupted.byteOffset, corrupted.byteLength);
    let eocd = corrupted.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const entryCount = view.getUint16(eocd + 10, true);
    let offset = view.getUint32(eocd + 16, true);
    let mutated = false;
    for (let i = 0; i < entryCount; i += 1) {
      const method = view.getUint16(offset + 10, true);
      const packedSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const local = view.getUint32(offset + 42, true);
      const name = strFromU8(corrupted.subarray(offset + 46, offset + 46 + nameLen));
      offset += 46 + nameLen + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
      if (name === meshAsset!.path) {
        expect(method).toBe(8);
        const dataStart = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
        // Flip bytes across the compressed deflate stream so inflation throws.
        for (let b = 0; b < Math.min(packedSize, 16); b += 1) {
          corrupted[dataStart + b] ^= 0xff;
        }
        mutated = true;
        break;
      }
    }
    expect(mutated).toBe(true);

    // Normal import must fail.
    await expect(importLylProject(corrupted)).rejects.toThrow();

    // Recovery must still rescue the intact box and report the broken mesh as missing.
    const recovered = await recoverReadableLylProject(corrupted);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["good-box"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "bad-mesh", name: "Corrupt deflate mesh" }]);
  });

  it("drops a nodeId that appears three times in state.nodes instead of re-admitting the third copy", async () => {
    const goodBox = makeBox("good-box", "Good box");
    const dupBox = makeBox("dup-box", "Triplicated box");
    const packed = await exportLylProject({
      projectId: "p-dup-3",
      projectName: "Triplicated nodeId test",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      shapes: [goodBox, dupBox],
      history: [editorHistoryEntry([goodBox, dupBox], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });

    const files = unzipSync(packed);
    const doc = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
    const scene = doc.states.find((s) => s.id === doc.sceneStateId)!;
    const dupNode = scene.nodes.find((n) => n.objectId === "dup-box")!;
    // Push two more copies with the exact same nodeId (3 total).
    scene.nodes.push(structuredClone(dupNode), structuredClone(dupNode));
    files["project.json"] = strToU8(JSON.stringify(doc));
    const damaged = zipSync(files);

    await expect(importLylProject(damaged)).rejects.toThrow(/duplicate node ID/i);

    const recovered = await recoverReadableLylProject(damaged);
    expect(recovered).not.toBeNull();
    expect(recovered!.project.shapes.map((s) => s.id)).toEqual(["good-box"]);
    expect(recovered!.missingBodies).toEqual([{ objectId: "dup-box", name: "Triplicated box" }]);
  });
});
