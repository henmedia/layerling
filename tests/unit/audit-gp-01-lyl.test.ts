import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { exportLylProject, importLylProject, inspectLylProjectPackage } from "@/lib/lylProject";
import { projectAttachmentFromBytes } from "@/lib/projectAttachments";
import { sha256Hex } from "@/lib/projectAssets";
import type { WorkplaneShape } from "@/types/layerling";

const baseWorkspace = { units: "mm" as const, width: 200, depth: 200, showGrid: true };
const box = {
  id: "box-1",
  name: "Box",
  kind: "box",
  x: 0,
  y: 0,
  z: 0,
  size: 20,
  width: 20,
  depth: 10,
  height: 5,
  rotation: 0,
  color: "#d84a3a",
} as WorkplaneShape;

describe("audit gp-01: lylProject packing and unpacking", () => {
  it("round-trips identical-byte .md and .txt attachments without mediaType collision", async () => {
    const content = strToU8("Same notes in two formats\n");
    const md = await projectAttachmentFromBytes("notes.md", content);
    const txt = await projectAttachmentFromBytes("notes.txt", content);

    const packed = await exportLylProject({
      projectId: "p-att",
      projectName: "Same text",
      createdAt: Date.UTC(2026, 11, 1),
      modifiedAt: Date.UTC(2026, 11, 1),
      shapes: [box],
      history: [],
      historyIndex: 0,
      assets: [],
      attachments: [md, txt],
      workspace: baseWorkspace,
      snapGrid: 1,
      placementElevation: 0,
      compressionLevel: 1,
    });

    const summary = await inspectLylProjectPackage(packed, { bounded: true });
    expect(summary.projectName).toBe("Same text");

    const restored = await importLylProject(packed);
    expect(restored.attachments?.map((a) => [a.name, a.mediaType, strFromU8(a.bytes)])).toEqual([
      ["notes.md", "text/markdown", "Same notes in two formats\n"],
      ["notes.txt", "text/plain", "Same notes in two formats\n"],
    ]);
  });

  it("does not eagerly pre-allocate untrusted Central Directory expanded sizes in bounded unzip", async () => {
    // Build a valid deflated ZIP with 4 tiny entries, then patch their Central Directory
    // uncompressed sizes to 256 MiB each (1 GiB total claimed, 4 bytes actual).
    const payload = strToU8("x");
    const zip = zipSync({
      "project.json": [strToU8("{}"), { level: 6 }],
      "a.bin": [payload, { level: 6 }],
      "b.bin": [payload, { level: 6 }],
      "c.bin": [payload, { level: 6 }],
      "d.bin": [payload, { level: 6 }],
    });
    const forged = new Uint8Array(zip);
    const view = new DataView(forged.buffer, forged.byteOffset, forged.byteLength);
    let eocd = forged.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const count = view.getUint16(eocd + 10, true);
    let offset = view.getUint32(eocd + 16, true);
    for (let i = 0; i < count; i += 1) {
      const nameLen = view.getUint16(offset + 28, true);
      const name = strFromU8(forged.subarray(offset + 46, offset + 46 + nameLen));
      if (name.endsWith(".bin")) {
        view.setUint32(offset + 24, 250 * 1024 * 1024, true);
      }
      offset += 46 + nameLen + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
    }

    const beforeBytes = process.memoryUsage().arrayBuffers;
    await expect(inspectLylProjectPackage(forged, { bounded: true })).rejects.toThrow(/not a layerling project/i);
    const afterBytes = process.memoryUsage().arrayBuffers;
    // Before the fix, 4 x 256 MiB = 1 GiB was eagerly allocated in ArrayBuffers.
    expect(afterBytes - beforeBytes).toBeLessThan(64 * 1024 * 1024);
  });

  it("rejects non-finite Float64 coordinates in derived mesh and display edge assets on unpack", async () => {
    const meshShape: WorkplaneShape = {
      ...box,
      id: "mesh-1",
      kind: "mesh",
      importedMesh: {
        positions: [0, 0, 0, 10, 0, 0, 0, 10, 0],
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
        baseWidth: 10,
        baseDepth: 10,
        baseHeight: 1,
        triangleCount: 1,
        sourceFormat: "stl",
      },
      cadDisplayEdges: [{ points: [0, 0, 0, 10, 0, 0] }],
    };
    const packed = await exportLylProject({
      projectId: "p-nan",
      projectName: "NaN test",
      createdAt: Date.UTC(2026, 11, 1),
      modifiedAt: Date.UTC(2026, 11, 1),
      shapes: [meshShape],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: baseWorkspace,
      snapGrid: 1,
      placementElevation: 0,
      compressionLevel: 1,
    });

    // Inject NaN into the derived mesh asset and update its sha256 so integrity passes.
    const files = unzipSync(packed);
    const doc = JSON.parse(strFromU8(files["project.json"])) as { assets: Array<{ kind: string; path: string; sha256: string }> };
    const meshAsset = doc.assets.find((a) => a.kind === "derived-mesh")!;
    const meshBytes = new Uint8Array(files[meshAsset.path]);
    new DataView(meshBytes.buffer, meshBytes.byteOffset, meshBytes.byteLength).setFloat64(16, Number.NaN, true);
    files[meshAsset.path] = meshBytes;
    meshAsset.sha256 = await sha256Hex(meshBytes);
    files["project.json"] = strToU8(JSON.stringify(doc));
    await expect(importLylProject(zipSync(files))).rejects.toThrow(/invalid coordinate/i);

    // Inject Infinity into the display edges asset.
    const files2 = unzipSync(packed);
    const doc2 = JSON.parse(strFromU8(files2["project.json"])) as { assets: Array<{ kind: string; path: string; sha256: string }> };
    const edgeAsset = doc2.assets.find((a) => a.kind === "display-edges")!;
    const edgeBytes = new Uint8Array(files2[edgeAsset.path]);
    new DataView(edgeBytes.buffer, edgeBytes.byteOffset, edgeBytes.byteLength).setFloat64(20, Number.POSITIVE_INFINITY, true);
    files2[edgeAsset.path] = edgeBytes;
    edgeAsset.sha256 = await sha256Hex(edgeBytes);
    files2["project.json"] = strToU8(JSON.stringify(doc2));
    await expect(importLylProject(zipSync(files2))).rejects.toThrow(/invalid coordinate/i);
  });

  it("does not collide with Object.prototype keys when checking missing archive assets", async () => {
    const packed = await exportLylProject({
      projectId: "p-proto",
      projectName: "Proto test",
      createdAt: Date.UTC(2026, 11, 1),
      modifiedAt: Date.UTC(2026, 11, 1),
      shapes: [box],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: baseWorkspace,
      snapGrid: 1,
      placementElevation: 0,
      compressionLevel: 1,
    });
    const files = unzipSync(packed);
    const doc = JSON.parse(strFromU8(files["project.json"])) as { assets: Array<Record<string, unknown>> };
    doc.assets.push({ id: "bad", kind: "brep", path: "toString", mediaType: "text/plain", sha256: "0".repeat(64) });
    files["project.json"] = strToU8(JSON.stringify(doc));

    await expect(inspectLylProjectPackage(zipSync(files), { bounded: true })).rejects.toThrow("Missing asset 'toString'");
    await expect(importLylProject(zipSync(files))).rejects.toThrow("Missing asset 'toString'");
  });
});
