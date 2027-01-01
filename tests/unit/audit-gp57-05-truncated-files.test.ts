import { describe, expect, it } from "vitest";
import { strToU8, zipSync } from "fflate";
import { inflateBounded, unzipBoundedEntries } from "@/lib/boundedUnzip";
import { editorHistoryEntry } from "@/lib/editorHistory";
import {
  exportLylProject,
  importLylProject,
  packagedDesignParts,
  readLylCardText,
  withLylDescription,
} from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

describe("audit gp57-05: empty and truncated deflated files", () => {
  it("returns null from readLylCardText, packagedDesignParts and withLylDescription on a 0-byte input", async () => {
    const empty = new Uint8Array(0);
    expect(await readLylCardText(empty)).toBeNull();
    expect(await readLylCardText(new ArrayBuffer(0))).toBeNull();
    expect(await packagedDesignParts(empty)).toBeNull();
    expect(await packagedDesignParts(new ArrayBuffer(0))).toBeNull();
    expect(await withLylDescription(empty, "Notes")).toBeNull();
  });

  it("rejects a deflated entry with 0 packed bytes when the directory declares non-zero expanded size", () => {
    expect(inflateBounded(new Uint8Array(0), 0, "empty.txt")).toHaveLength(0);
    expect(() => inflateBounded(new Uint8Array(0), 100, "truncated.txt")).toThrow(/'truncated\.txt' is damaged/);

    const zip = zipSync({ "data.txt": [strToU8("hello ".repeat(200)), { level: 6 }] });
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    let eocd = zip.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const cd = view.getUint32(eocd + 16, true);
    view.setUint32(cd + 20, 0, true);
    expect(() => unzipBoundedEntries(zip)).toThrow(/'data\.txt' is damaged/);
  });

  it("rejects a large deflated entry in a .lyl archive whose packed size was truncated to 0", async () => {
    const box: WorkplaneShape = {
      id: "b1",
      name: "Box",
      kind: "box",
      color: "#336699",
      x: 0,
      z: 0,
      size: 20,
      width: 20,
      depth: 20,
      height: 10,
      rotation: 0,
    };
    // Create a large (> 524,288 bytes) compressible attachment so unzipArchive routes it to the async large-entry path.
    const bigText = strToU8("A".repeat(600_000));
    const lyl = await exportLylProject({
      projectId: "p-big",
      projectName: "Big",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [box],
      history: [editorHistoryEntry([box], [])],
      historyIndex: 0,
      assets: [],
      attachments: [{
        id: "att-1",
        name: "notes.txt",
        mediaType: "text/plain",
        bytes: bigText,
        byteLength: bigText.byteLength,
        sha256: "",
      }],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
      compressionLevel: 6,
    });
    const corrupted = lyl.slice();
    const view = new DataView(corrupted.buffer, corrupted.byteOffset, corrupted.byteLength);
    let eocd = corrupted.byteLength - 22;
    while (eocd >= 0 && view.getUint32(eocd, true) !== 0x06054b50) eocd -= 1;
    const count = view.getUint16(eocd + 10, true);
    let off = view.getUint32(eocd + 16, true);
    let foundLarge = false;
    for (let i = 0; i < count; i++) {
      const expanded = view.getUint32(off + 24, true);
      if (expanded >= 524_288) {
        view.setUint32(off + 20, 0, true);
        foundLarge = true;
      }
      off += 46 + view.getUint16(off + 28, true) + view.getUint16(off + 30, true) + view.getUint16(off + 32, true);
    }
    expect(foundLarge).toBe(true);
    await expect(importLylProject(corrupted)).rejects.toThrow(/is damaged/);
  });
});
