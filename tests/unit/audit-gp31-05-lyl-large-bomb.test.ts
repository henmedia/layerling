// @vitest-environment jsdom
import { deflateSync, strToU8, unzipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { exportLylProject, importLylProject, inspectLylProjectPackage, readLylCardText, withLylThumbnail } from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function baseBox(): WorkplaneShape {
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
  };
}

function craftedZip(entries: Array<{ name: string; packed: Uint8Array; claimedExpanded: number; method?: number }>): Uint8Array {
  const locals: Uint8Array[] = [];
  const cds: Uint8Array[] = [];
  let offset = 0;
  for (const e of entries) {
    const method = e.method ?? 8;
    const nameBytes = strToU8(e.name);
    const local = new Uint8Array(30 + nameBytes.length + e.packed.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 2048, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, e.packed.length, true);
    lv.setUint32(22, e.claimedExpanded, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    local.set(e.packed, 30 + nameBytes.length);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 2048, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, e.packed.length, true);
    cv.setUint32(24, e.claimedExpanded, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    locals.push(local);
    cds.push(cd);
    offset += local.length;
  }
  const cdSize = cds.reduce((a, b) => a + b.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const l of locals) { out.set(l, p); p += l.length; }
  for (const c of cds) { out.set(c, p); p += c.length; }
  out.set(eocd, p);
  return out;
}

describe("Audit gp31-05: unzipArchive bounds >=512 KB deflate entries against zip bombs", () => {
  it("rejects a >=512 KB entry whose deflate stream expands past its declared directory size", async () => {
    const valid = await exportLylProject({
      projectId: "p",
      projectName: "Valid",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [baseBox()],
      history: [editorHistoryEntry([baseBox()], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const projJson = unzipSync(valid)["project.json"];
    const projPacked = deflateSync(projJson, { level: 6 });

    // 32 MB of zeros compresses to ~32 KB; directory falsely claims 524,288 bytes (hits >= 512 KB large-entry path).
    const bombPacked = deflateSync(new Uint8Array(32 * 1024 * 1024), { level: 9 });
    const bombExtraZip = craftedZip([
      { name: "project.json", packed: projPacked, claimedExpanded: projJson.byteLength },
      { name: "extra/bomb.bin", packed: bombPacked, claimedExpanded: 524_288 },
    ]);

    await expect(importLylProject(bombExtraZip)).rejects.toThrow(/holds more than its directory says/);
    await expect(inspectLylProjectPackage(bombExtraZip, { bounded: true })).rejects.toThrow(/holds more than its directory says/);
    await expect(withLylThumbnail(bombExtraZip, new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).rejects.toThrow(/holds more than its directory says/);

    // Also test bomb directly in project.json claiming 524,288 bytes
    const bombJsonZip = craftedZip([
      { name: "project.json", packed: bombPacked, claimedExpanded: 524_288 },
    ]);
    await expect(importLylProject(bombJsonZip)).rejects.toThrow(/holds more than its directory says/);
    expect(await readLylCardText(bombJsonZip)).toBeNull();
  });

  it("still unpacks a legitimate >=512 KB entry bit-identically", async () => {
    // Derived mesh with 10,000 triangles -> 90,000 float64 numbers = 720,016 bytes (> 512 KB) that compresses well.
    const positions = new Array<number>(90_000);
    for (let i = 0; i < positions.length; i += 3) {
      const k = (i / 3) % 100;
      positions[i] = k;
      positions[i + 1] = (k * 3) % 50;
      positions[i + 2] = (k * 7) % 40;
    }
    const meshShape: WorkplaneShape = {
      ...baseBox(),
      id: "big-mesh",
      kind: "mesh",
      importedMesh: {
        positions,
        baseWidth: 100,
        baseDepth: 40,
        baseHeight: 50,
        triangleCount: 10_000,
        sourceFormat: "json",
      },
    };
    const bytes = await exportLylProject({
      projectId: "p-large",
      projectName: "Large Valid",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_000_000,
      shapes: [meshShape],
      history: [editorHistoryEntry([meshShape], [])],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: DEFAULT_SNAP_GRID,
      placementElevation: 0,
    });
    const restored = await importLylProject(bytes);
    expect(restored.shapes).toHaveLength(1);
    expect(restored.shapes[0].importedMesh?.positions).toEqual(positions);
    expect(restored.shapes[0].importedMesh?.triangleCount).toBe(10_000);
  });
});
