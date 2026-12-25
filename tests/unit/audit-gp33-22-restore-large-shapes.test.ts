import { readFileSync } from "node:fs";
import { crc32 as nodeCrc32 } from "node:zlib";
import { resolve } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { strFromU8, unzipSync, zipSync, zlibSync } from "fflate";
import * as boundedUnzip from "@/lib/boundedUnzip";
import { crc32 } from "@/lib/crc32";
import { exportLylProject, inspectLylProjectPackage, lylPackageFitsItsDirectory } from "@/lib/lylProject";
import { listMyShapes, packCustomShapesBackup, restoreCustomShapesFromBackup } from "@/lib/myShapes";
import { createBackupWriter, packBackup } from "@/lib/projectBackup";
import { attachProjectAsset, projectAssetFromBytes } from "@/lib/projectAssets";
import { importedShapeFromStl } from "@/lib/stlImport";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/** Bytes that went through the unpacking, whoever asked for it. */
const unpacked = vi.hoisted(() => ({ bytes: 0 }));
vi.mock("@/lib/boundedUnzip", async (importOriginal) => {
  const original = await importOriginal<typeof boundedUnzip>();
  return { ...original, inflateBounded: (packed: Uint8Array, maxBytes: number, name: string) => { unpacked.bytes += packed.byteLength; return original.inflateBounded(packed, maxBytes, name); } };
});

function installMyShapesDb() {
  const stores = new Map(["meta", "packages", "folders"].map((name) => [name, new Map<string, unknown>()]));
  const db = {
    objectStoreNames: { contains: () => true },
    close: () => undefined,
    transaction: () => {
      let pending = 0;
      const tx: { error: null; oncomplete?: () => void; objectStore: (name: string) => unknown } = {
        error: null,
        objectStore: (name) => {
          const map = stores.get(name)!;
          const run = <T>(work: () => T) => {
            pending += 1;
            const request: { result?: T; onsuccess?: () => void } = {};
            queueMicrotask(() => {
              request.result = work();
              request.onsuccess?.();
              pending -= 1;
              if (pending === 0) tx.oncomplete?.();
            });
            return request;
          };
          return { getAll: () => run(() => [...map.values()]), get: (key: string) => run(() => map.get(key)), put: (value: { id: string }) => run(() => map.set(value.id, value)) };
        },
      };
      return tx;
    },
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const request: { result?: unknown; error: null; onsuccess?: () => void } = { error: null };
      queueMicrotask(() => { request.result = db; request.onsuccess?.(); });
      return request;
    },
  });
}

/** An STL whose points hardly pack, as a scan's do. */
function stlBytes(triangles: number) {
  const bytes = new Uint8Array(84 + triangles * 50);
  const view = new DataView(bytes.buffer);
  view.setUint32(80, triangles, true);
  let seed = 7;
  const next = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let index = 0; index < triangles; index += 1) for (let value = 3; value < 12; value += 1) view.setFloat32(84 + index * 50 + value * 4, next() * 100, true);
  return bytes;
}

let large: Uint8Array;
beforeAll(async () => {
  const source = stlBytes(6_000);
  const asset = await projectAssetFromBytes("scan.stl", "stl", source);
  const shape = attachProjectAsset(importedShapeFromStl("scan.stl", source.slice().buffer), asset.id);
  large = await exportLylProject({ projectName: "Scan", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_000_000, shapes: [shape], notes: [], history: [], historyIndex: 0, assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 });
}, 30_000);
afterEach(() => vi.unstubAllGlobals());

const backupOf = (packages: Uint8Array[]) => packBackup(packCustomShapesBackup(packages.map((bytes, index) => ({ bytes, name: `Shape ${index}`, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1, fingerprint: `f${index}` })), []));

/** Where the packed bytes of a file of a ZIP begin, and how many there are. */
function placeIn(zip: Uint8Array, wanted: (name: string) => boolean) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.byteLength - 22;
  while (view.getUint32(end, true) !== 0x06054b50) end -= 1;
  for (let at = view.getUint32(end + 16, true), left = view.getUint16(end + 10, true); left > 0; left -= 1) {
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    if (wanted(strFromU8(zip.subarray(at + 46, at + 46 + nameLength)))) return { directory: at, start: local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true), packed: view.getUint32(at + 20, true) };
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  throw new Error("not in the ZIP");
}

describe("Audit gp33-22: bringing back a backup with many large shapes", () => {
  it("does not unpack the mesh of each large shape to check it", async () => {
    installMyShapesDb();
    expect(large.byteLength).toBeGreaterThan(150_000);
    const zip = backupOf([large, large, large, large]);
    unpacked.bytes = 0;
    expect(await restoreCustomShapesFromBackup(zip)).toEqual({ added: 4, skipped: 0, unlisted: [], unreadable: [] });
    expect((await listMyShapes()).map((shape) => shape.byteLength)).toEqual([large, large, large, large].map((bytes) => bytes.byteLength));
    // Read in full it was all of the four packages; project.json is all that is left.
    expect(unpacked.bytes).toBeLessThan(large.byteLength / 10);
  });

  it("names a large shape that was damaged in the backup, cut short, or lost one of its files, and keeps it out", async () => {
    installMyShapesDb();
    const inBackup = backupOf([large, large]);
    const outer = placeIn(inBackup, (name) => name.endsWith("Shape 1.lyl"));
    inBackup[outer.start + placeIn(large, (name) => name.endsWith(".stl")).start + 40_000] ^= 0xff;
    expect(await restoreCustomShapesFromBackup(inBackup)).toMatchObject({ added: 1, unreadable: ["Shape 1"] });

    const files = unzipSync(large);
    const mesh = Object.keys(files).find((name) => name.endsWith(".stl"))!;
    const without = zipSync({ ...Object.fromEntries(Object.entries(files).filter(([name]) => name !== mesh)), "other.stl": files[mesh] });
    const shorter = zipSync({ ...files, [mesh]: files[mesh].subarray(0, files[mesh].byteLength - 1) });
    const broken = zipSync({ ...files, "project.json": new TextEncoder().encode("{}") });
    const cases = [large.subarray(0, large.byteLength - 5_000), large.subarray(5_000), without, shorter, broken];
    for (const bytes of cases) expect(bytes.byteLength).toBeGreaterThan(100 * 1024);
    installMyShapesDb();
    const answer = await restoreCustomShapesFromBackup(backupOf(cases));
    // A reason for each name, in the same order.
    expect(answer.unreadableErrors).toHaveLength(answer.unreadable.length);
    expect(answer).toMatchObject({ added: 0, skipped: 0, unlisted: [], unreadable: cases.map((_, index) => `Shape ${index}`) });
    expect(await listMyShapes()).toEqual([]);
  });

  it("names a large shape with what shows without unpacking it: a hash that is none, a file kept as it is that is another, two files of one name", async () => {
    const files = unzipSync(large);
    const mesh = Object.keys(files).find((name) => name.endsWith(".stl"))!;
    const packed = (change: (asset: { path: string; byteLength: number; sha256: string }) => void, content: Parameters<typeof zipSync>[0]) => {
      const document = JSON.parse(strFromU8(files["project.json"]));
      change(document.assets.find((asset: { path: string }) => asset.path === mesh));
      return zipSync({ ...content, "project.json": new TextEncoder().encode(JSON.stringify(document)) });
    };
    const other = files[mesh].slice();
    other[5_000] ^= 0xff;
    // The second one is written without the mark for UTF-8, where the byte of an é stands for the same letter.
    const twice = packed((asset) => { asset.path = "assets/caf\u00e9.stl"; }, { "assets/caf\u00e9.stl": files[mesh].subarray(0, 150_000), "assets/caf#.stl": files[mesh].subarray(150_000) });
    for (let at = 0; at + 15 <= twice.byteLength; at += 1) if (strFromU8(twice.subarray(at, at + 15), true) === "assets/caf#.stl") twice[at + 10] = 0xe9;
    const cases = [
      packed((asset) => { asset.sha256 = "not-even-a-sha256"; }, { [mesh]: files[mesh] }),
      packed((asset) => { asset.sha256 = asset.sha256.toUpperCase(); }, { [mesh]: files[mesh] }),
      packed(() => undefined, { [mesh]: [other, { level: 0 }] }),
      twice,
    ];
    for (const bytes of cases) expect(bytes.byteLength).toBeGreaterThan(100 * 1024);
    installMyShapesDb();
    expect(await restoreCustomShapesFromBackup(backupOf(cases))).toMatchObject({ added: 0, skipped: 0, unlisted: [], unreadable: cases.map((_, index) => `Shape ${index}`) });
    // Kept as it is and the right one: in, and nothing of it unpacked.
    const right = packed(() => undefined, { [mesh]: [files[mesh], { level: 0 }] });
    const zip = backupOf([right]);
    unpacked.bytes = 0;
    expect(await restoreCustomShapesFromBackup(zip)).toMatchObject({ added: 1, unreadable: [] });
    expect(unpacked.bytes).toBeLessThan(large.byteLength / 10);
  });

  it("takes a large shape from a backup whose checksum is wrong when the package itself is right, and one a newer layerling saved", async () => {
    installMyShapesDb();
    const zip = backupOf([large]);
    const at = placeIn(zip, (name) => name.endsWith(".lyl"));
    new DataView(zip.buffer, zip.byteOffset).setUint32(at.directory + 16, 0, true);
    expect(await restoreCustomShapesFromBackup(zip)).toMatchObject({ added: 1, unreadable: [] });

    const files = unzipSync(large);
    const newer = zipSync({ ...files, "project.json": new TextEncoder().encode(JSON.stringify({ ...JSON.parse(strFromU8(files["project.json"])), formatVersion: 999 })) });
    installMyShapesDb();
    expect(await restoreCustomShapesFromBackup(backupOf([newer]))).toMatchObject({ added: 1, unreadable: [] });
  });

  it("reads the checksums a backup is written with", async () => {
    installMyShapesDb();
    const writer = createBackupWriter(new Date(1_700_000_000_000));
    for (const entry of packCustomShapesBackup([{ bytes: large, name: "Scan", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1 }], [])) writer.add(entry.name, entry.bytes);
    const zip = new Uint8Array(await writer.finish().arrayBuffer());
    unpacked.bytes = 0;
    expect(await restoreCustomShapesFromBackup(zip)).toMatchObject({ added: 1, unreadable: [] });
    expect(unpacked.bytes).toBeLessThan(large.byteLength / 10);
    for (const length of [0, 1, 7, 8, 9, 63, 1_000, large.byteLength]) expect(crc32(large.subarray(3, 3 + length))).toBe(nodeCrc32(large.subarray(3, 3 + length)));
  });

  it("the look at the directory agrees with reading the package, for the sample designs", async () => {
    const sample = new Uint8Array(readFileSync(resolve(process.cwd(), "tests/fixtures/version-1-project.skf")));
    for (const bytes of [large, sample]) {
      await expect(inspectLylProjectPackage(bytes, { bounded: true })).resolves.toBeTruthy();
      expect(await lylPackageFitsItsDirectory(bytes)).toBe(true);
    }
    for (const bytes of [new Uint8Array(0), new Uint8Array(200_000), zlibSync(large)]) expect(await lylPackageFitsItsDirectory(bytes)).toBe(false);
  });
});
