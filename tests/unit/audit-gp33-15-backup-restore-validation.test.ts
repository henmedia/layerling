import { afterEach, describe, expect, it, vi } from "vitest";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import {
  listMyShapeFolders,
  listMyShapes,
  packCustomShapesBackup,
  restoreCustomShapesFromBackup,
} from "@/lib/myShapes";
import { CUSTOM_SHAPES_BACKUP_FOLDER, CUSTOM_SHAPES_MANIFEST, packBackup } from "@/lib/projectBackup";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

function installMyShapesDb() {
  const stores = new Map<string, Map<string, unknown>>([
    ["meta", new Map()],
    ["packages", new Map()],
    ["folders", new Map()],
  ]);
  const makeDb = () => ({
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      return {};
    },
    close: () => undefined,
    transaction: () => {
      let pending = 0;
      const tx: {
        error: unknown;
        oncomplete?: () => void;
        onerror?: () => void;
        onabort?: () => void;
        abort: () => void;
        objectStore: (name: string) => unknown;
      } = {
        error: null,
        abort: () => queueMicrotask(() => tx.onabort?.()),
        objectStore: (name: string) => {
          const map = stores.get(name)!;
          const run = <T>(fn: () => T) => {
            pending += 1;
            const req: { result?: T; onsuccess?: () => void } = {};
            queueMicrotask(() => {
              req.result = fn();
              req.onsuccess?.();
              pending -= 1;
              if (pending === 0) tx.oncomplete?.();
            });
            return req;
          };
          return {
            getAll: () => run(() => [...map.values()]),
            get: (key: string) => run(() => map.get(key)),
            put: (value: { id: string }) => run(() => { map.set(value.id, value); return value.id; }),
            delete: (key: string) => run(() => { map.delete(key); return undefined; }),
          };
        },
      };
      return tx;
    },
  });
  vi.stubGlobal("indexedDB", {
    open: () => {
      const req: { result?: unknown; error: null; onsuccess?: () => void; onupgradeneeded?: () => void } = { error: null };
      queueMicrotask(() => {
        req.result = makeDb();
        req.onsuccess?.();
      });
      return req;
    },
  });
  return stores;
}

async function makeValidShapeLyl(name: string): Promise<Uint8Array> {
  const box: WorkplaneShape = {
    id: "b1",
    name,
    kind: "box",
    color: "#d41721",
    x: 0,
    z: 0,
    elevation: 0,
    size: 20,
    width: 20,
    depth: 10,
    height: 6,
    rotation: 0,
    locked: false,
    hidden: false,
  };
  return exportLylProject({
    projectName: name,
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_000_000,
    shapes: [box],
    notes: [],
    history: [],
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 0,
  });
}

async function makeLegacyV1ShapeLyl(name: string): Promise<Uint8Array> {
  const modern = await makeValidShapeLyl(name);
  const files = unzipSync(modern);
  const doc = JSON.parse(strFromU8(files["project.json"])) as Record<string, unknown>;
  doc.schema = "com.sketchforge.project";
  doc.formatVersion = 1;
  doc.minimumReaderVersion = 1;
  files["project.json"] = new TextEncoder().encode(JSON.stringify(doc));
  return zipSync(files);
}

afterEach(() => vi.unstubAllGlobals());

describe("Audit gp33-15: custom shapes backup manifest and .lyl restore validation", () => {
  it("rejects non-finite/negative bodyCount, out-of-range createdAt, oversized/invalid thumbnails, and non-string fingerprints in manifestEntries", async () => {
    installMyShapesDb();
    const validLyl = await makeValidShapeLyl("ValidBox");
    // Raw JSON with 1e309 produces bodyCount: Infinity after JSON.parse!
    const badManifestRaw = `{
      "format": "com.layerling.custom-shapes",
      "version": 1,
      "folders": [],
      "shapes": [
        { "file": "inf.lyl", "name": "Inf", "createdAt": 1700000000000, "thumbnail": "", "bodyCount": 1e309 },
        { "file": "neg.lyl", "name": "Neg", "createdAt": 1700000000000, "thumbnail": "", "bodyCount": -2 },
        { "file": "frac.lyl", "name": "Frac", "createdAt": 1700000000000, "thumbnail": "", "bodyCount": 1.5 },
        { "file": "date.lyl", "name": "BadDate", "createdAt": 1e20, "thumbnail": "", "bodyCount": 1 },
        { "file": "badthumb.lyl", "name": "BadThumb", "createdAt": 1700000000000, "thumbnail": "data:image/png;base64,<script>alert(1)</script>", "bodyCount": 1 },
        { "file": "hugethumb.lyl", "name": "HugeThumb", "createdAt": 1700000000000, "thumbnail": "data:image/png;base64,${"A".repeat(7_100_000)}", "bodyCount": 1 },
        { "file": "badfp.lyl", "name": "BadFp", "createdAt": 1700000000000, "thumbnail": "", "bodyCount": 1, "fingerprint": { "bad": true } }
      ]
    }`;
    const zip = packBackup([
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/${CUSTOM_SHAPES_MANIFEST}`, bytes: new TextEncoder().encode(badManifestRaw) },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/inf.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/neg.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/frac.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/date.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/badthumb.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/hugethumb.lyl`, bytes: validLyl },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/badfp.lyl`, bytes: validLyl },
    ]);

    const result = await restoreCustomShapesFromBackup(zip);
    expect(result.added).toBe(0);
    // Valid .lyl entries whose manifest record was rejected fall back to unlisted so the caller can rebuild clean metadata.
    expect(result.unlisted.map((e) => e.name).sort()).toEqual([
      "badfp.lyl",
      "badthumb.lyl",
      "date.lyl",
      "frac.lyl",
      "hugethumb.lyl",
      "inf.lyl",
      "neg.lyl",
    ]);
    expect(await listMyShapes()).toEqual([]);
  });

  it("refuses to store arbitrary non-.lyl / corrupt blobs in IndexedDB and does not create orphan folders for them", async () => {
    installMyShapesDb();
    const validLyl = await makeValidShapeLyl("Good");
    const manifest = {
      format: "com.layerling.custom-shapes",
      version: 1,
      folders: ["CorruptOnlyFolder"],
      shapes: [
        { file: "garbage.lyl", name: "Garbage", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, folder: "EvilFolder" },
        { file: "badzip.lyl", name: "BadZip", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1 },
      ],
    };
    const corruptZip = packBackup([
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/${CUSTOM_SHAPES_MANIFEST}`, bytes: new TextEncoder().encode(JSON.stringify(manifest)) },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/garbage.lyl`, bytes: new TextEncoder().encode("<html>not a lyl</html>") },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/badzip.lyl`, bytes: zipSync({ "project.json": new TextEncoder().encode("{}") }) },
    ]);

    const corruptResult = await restoreCustomShapesFromBackup(corruptZip);
    expect(corruptResult.added).toBe(0);
    // Named, so the notice can say which shapes did not come back.
    expect(corruptResult.unreadable).toEqual(["Garbage", "BadZip"]);
    expect(await listMyShapes()).toEqual([]);
    expect(await listMyShapeFolders()).toEqual([]);

    // Mixed backup: valid shape restores, corrupt sibling is skipped.
    const mixedManifest = {
      format: "com.layerling.custom-shapes",
      version: 1,
      folders: ["EmptyKeep"],
      shapes: [
        { file: "garbage.lyl", name: "Garbage", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, folder: "SkipFolder" },
        { file: "good.lyl", name: "Good", createdAt: 1_700_000_000_000, thumbnail: "data:image/png;base64,iVBORw0KGgo=", bodyCount: 1, folder: "KeepFolder" },
      ],
    };
    const mixedZip = packBackup([
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/${CUSTOM_SHAPES_MANIFEST}`, bytes: new TextEncoder().encode(JSON.stringify(mixedManifest)) },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/garbage.lyl`, bytes: new Uint8Array([1, 2, 3, 4]) },
      { name: `${CUSTOM_SHAPES_BACKUP_FOLDER}/good.lyl`, bytes: validLyl },
    ]);
    const mixedResult = await restoreCustomShapesFromBackup(mixedZip);
    expect(mixedResult.added).toBe(1);
    expect(mixedResult.unreadable).toEqual(["Garbage"]);
    expect((await listMyShapes()).map((s) => s.name)).toEqual(["Good"]);
    expect((await listMyShapeFolders()).map((f) => f.name).sort()).toEqual(["EmptyKeep", "KeepFolder"]);
  });

  it("still restores valid current and legacy com.sketchforge.project v1 backups and broadcasts once", async () => {
    installMyShapesDb();
    const broadcasts: unknown[] = [];
    class SpyChannel {
      constructor(public readonly name: string) {}
      postMessage(data: unknown) { broadcasts.push(data); }
      close() {}
    }
    vi.stubGlobal("BroadcastChannel", SpyChannel);

    const legacyV1 = await makeLegacyV1ShapeLyl("OldBracket");
    expect((await importLylProject(legacyV1)).shapes).toHaveLength(1);
    const modernV2 = await makeValidShapeLyl("NewBracket");
    const entries = packCustomShapesBackup(
      [
        { bytes: legacyV1, name: "OldBracket", createdAt: 1_700_000_000_000, thumbnail: "data:image/png;base64,iVBORw0KGgo=", bodyCount: 1, folder: "Brackets/M3" },
        { bytes: modernV2, name: "NewBracket", createdAt: 1_700_000_001_000, thumbnail: "", bodyCount: 1, fingerprint: "fp-new", folder: "Brackets/M4" },
      ],
      ["Brackets", "Brackets/M3", "Brackets/M4", "EmptyFolder"],
    );
    const zip = packBackup(entries);
    const first = await restoreCustomShapesFromBackup(zip);
    expect(first).toEqual({ added: 2, skipped: 0, unlisted: [], unreadable: [] });
    expect((await listMyShapes()).map((s) => s.name)).toEqual(["OldBracket", "NewBracket"]);
    expect((await listMyShapeFolders()).map((f) => f.name).sort()).toEqual(["Brackets", "EmptyFolder", "M3", "M4"]);
    // One batched broadcast instead of 2 shapes + 4 folders = 6 broadcasts!
    expect(broadcasts).toHaveLength(1);

    // Re-restoring skips both cleanly.
    const second = await restoreCustomShapesFromBackup(zip);
    expect(second).toEqual({ added: 0, skipped: 2, unlisted: [], unreadable: [] });
  });

  it("filters out corrupt non-finite meta records in listMyShapes", async () => {
    const stores = installMyShapesDb();
    stores.get("meta")!.set("bad-1", { id: "bad-1", name: "NaNDate", createdAt: Number.NaN, thumbnail: "", bodyCount: 1, byteLength: 10 });
    stores.get("meta")!.set("bad-2", { id: "bad-2", name: "InfCount", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: Number.POSITIVE_INFINITY, byteLength: 10 });
    stores.get("meta")!.set("bad-3", { id: "bad-3", name: "BadFp", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, byteLength: 10, fingerprint: 42 });
    stores.get("meta")!.set("ok-1", { id: "ok-1", name: "Good", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, byteLength: 10 });

    const listed = await listMyShapes();
    expect(listed.map((s) => s.id)).toEqual(["ok-1"]);
  });
});
