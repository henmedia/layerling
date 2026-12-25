import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { exportLylProject, importLylProject } from "@/lib/lylProject";
import {
  listMyShapeFolders,
  listMyShapes,
  packCustomShapesBackup,
  renameMyShape,
  restoreCustomShapesFromBackup,
} from "@/lib/myShapes";
import { MESSAGES_PT_PT } from "@/lib/messages.pt-pt";
import { MESSAGES_TH } from "@/lib/messages.th";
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
              try {
                req.result = fn();
              } catch (error) {
                tx.error = error;
                tx.onabort?.();
                return;
              }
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
  it("takes every shape main took, whatever stands beside it: the body count, the date, the picture and the fingerprint are put right", async () => {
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

    const before = Date.now();
    const result = await restoreCustomShapesFromBackup(zip);
    // On the start page a shape that is not taken is gone: none of these was refused before (cross-read).
    expect(result).toEqual({ added: 7, skipped: 0, unlisted: [], unreadable: [] });
    const listed = new Map((await listMyShapes()).map((shape) => [shape.name, shape]));
    expect([...listed.keys()].sort()).toEqual(["BadDate", "BadFp", "BadThumb", "Frac", "HugeThumb", "Inf", "Neg"]);
    expect(["Inf", "Neg", "Frac"].map((name) => listed.get(name)!.bodyCount)).toEqual([0, 0, 2]);
    expect(listed.get("BadDate")!.createdAt).toBeGreaterThanOrEqual(before);
    expect(["BadThumb", "HugeThumb"].map((name) => listed.get(name)!.thumbnail)).toEqual(["", ""]);
    expect(listed.get("BadFp")!.fingerprint).toBeUndefined();
    for (const shape of listed.values()) expect(() => new Date(shape.createdAt).toISOString()).not.toThrow();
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
    // The folders of the library come back as they always did; one that only an unreadable shape names is not made.
    expect((await listMyShapeFolders()).map((folder) => folder.name)).toEqual(["CorruptOnlyFolder"]);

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
    expect((await listMyShapeFolders()).map((f) => f.name).sort()).toEqual(["CorruptOnlyFolder", "EmptyKeep", "KeepFolder"]);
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

  it("keeps a shape in the list whose date, count or fingerprint cannot be used, with these put right", async () => {
    const stores = installMyShapesDb();
    const base = { createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, byteLength: 10 };
    stores.get("meta")!.set("bad-1", { ...base, id: "bad-1", name: "NaNDate", createdAt: Number.NaN });
    stores.get("meta")!.set("bad-2", { ...base, id: "bad-2", name: "InfCount", bodyCount: Number.POSITIVE_INFINITY });
    stores.get("meta")!.set("bad-3", { ...base, id: "bad-3", name: "BadFp", fingerprint: 42 });
    stores.get("meta")!.set("bad-4", { ...base, id: "bad-4", name: "NullFp", fingerprint: null });
    stores.get("meta")!.set("ok-1", { ...base, id: "ok-1", name: "Good", fingerprint: "f", folderId: "x" });

    const listed = new Map((await listMyShapes()).map((shape) => [shape.id, shape]));
    expect([...listed.keys()].sort()).toEqual(["bad-1", "bad-2", "bad-3", "bad-4", "ok-1"]);
    expect(listed.get("bad-1")!.createdAt).toBe(0);
    expect(listed.get("bad-2")!.bodyCount).toBe(0);
    expect(listed.get("bad-3")!.fingerprint).toBeUndefined();
    expect(listed.get("bad-4")!.fingerprint).toBeUndefined();
    expect(listed.get("ok-1")).toEqual({ ...base, id: "ok-1", name: "Good", fingerprint: "f", folderId: "x" });
    // And it can be renamed and moved like any other.
    await renameMyShape("bad-3", "Renamed");
    expect((await listMyShapes()).find((shape) => shape.id === "bad-3")!.name).toBe("Renamed");
  });

  it("the same backup once more is told by its list, without reading the packages again", async () => {
    installMyShapesDb();
    const lyl = await makeValidShapeLyl("Box");
    const item = (bytes: Uint8Array) => packBackup(packCustomShapesBackup([{ bytes, name: "Box", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, fingerprint: "f", folder: "A/B" }], ["A", "A/B"]));
    expect((await restoreCustomShapesFromBackup(item(lyl))).added).toBe(1);
    // A copy that would not open shows that it was not read.
    expect(await restoreCustomShapesFromBackup(item(new Uint8Array([1, 2, 3])))).toEqual({ added: 0, skipped: 1, unlisted: [], unreadable: [] });
    // The same shape for another folder is not here yet, so that one is read.
    const elsewhere = packBackup(packCustomShapesBackup([{ bytes: new Uint8Array([1, 2, 3]), name: "Box", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1, fingerprint: "f", folder: "A/C" }], ["A"]));
    expect(await restoreCustomShapesFromBackup(elsewhere)).toMatchObject({ added: 0, skipped: 0, unlisted: [], unreadable: ["Box"] });
    expect((await listMyShapeFolders()).map((folder) => folder.name).sort()).toEqual(["A", "B"]);
  });

  it("keeps a shape a newer layerling saved, as before: it opens after the update", async () => {
    installMyShapesDb();
    const newer = async (fields: Record<string, unknown>, kind = "box") => {
      const files = unzipSync(await makeValidShapeLyl("Newer"));
      const document = { ...JSON.parse(strFromU8(files["project.json"])) as Record<string, unknown>, ...fields };
      files["project.json"] = new TextEncoder().encode(JSON.stringify(document).replace(/"kind":"box"/g, `"kind":"${kind}"`));
      return zipSync(files);
    };
    const packages = [
      await newer({ formatVersion: 999 }),
      await newer({ minimumReaderVersion: 999 }),
      await newer({ createdWithVersion: "99.0.0" }, "a-shape-of-tomorrow"),
    ];
    for (const bytes of packages) await expect(importLylProject(bytes)).rejects.toThrow(/newer/);
    const zip = packBackup(packCustomShapesBackup(packages.map((bytes, index) => ({ bytes, name: `Newer ${index}`, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1 })), []));
    expect(await restoreCustomShapesFromBackup(zip)).toEqual({ added: 3, skipped: 0, unlisted: [], unreadable: [] });
    expect((await listMyShapes()).map((shape) => shape.name)).toEqual(["Newer 0", "Newer 1", "Newer 2"]);
  });

  it("a real design of 1.0.0 (.skf) and the released ones come back as shapes", async () => {
    installMyShapesDb();
    const files = ["version-1-project.skf", ...readdirSync(resolve(process.cwd(), "tests/fixtures/released-designs")).filter((name) => name.endsWith(".lyl")).map((name) => `released-designs/${name}`)];
    const items = files.map((file, index) => ({ bytes: new Uint8Array(readFileSync(resolve(process.cwd(), "tests/fixtures", file))), name: `Old ${index}`, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1 }));
    expect(items.length).toBeGreaterThanOrEqual(2);
    expect(await restoreCustomShapesFromBackup(packBackup(packCustomShapesBackup(items, [])))).toEqual({ added: items.length, skipped: 0, unlisted: [], unreadable: [] });
  }, 30_000);

  it("a design written as plain JSON comes back as well: it is inserted like any other", async () => {
    installMyShapesDb();
    const json = (shapes: unknown) => new TextEncoder().encode(JSON.stringify({ schema: "com.layerling.project", formatVersion: 0, project: { name: "By hand" }, shapes }));
    const box = { id: "b1", name: "Box", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 10, height: 6, rotation: 0 };
    expect((await importLylProject(json([box]))).shapes).toHaveLength(1);
    const items = [["By hand", json([box])], ["Broken", new TextEncoder().encode("{ not json")]] as const;
    const zip = packBackup(packCustomShapesBackup(items.map(([name, bytes], index) => ({ bytes, name, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1 })), []));
    expect(await restoreCustomShapesFromBackup(zip)).toMatchObject({ added: 1, skipped: 0, unlisted: [], unreadable: ["Broken"] });
  });

  it("tells the other tabs what is in when the storage is full half-way", async () => {
    const stores = installMyShapesDb();
    const told: unknown[] = [];
    vi.stubGlobal("BroadcastChannel", class { postMessage(data: unknown) { told.push(data); } close() {} });
    const packages = stores.get("packages")!;
    const set = packages.set.bind(packages);
    packages.set = ((key: string, value: unknown) => {
      if (packages.size >= 2) throw new Error("QuotaExceededError");
      return set(key, value);
    }) as typeof packages.set;
    const lyl = await makeValidShapeLyl("Box");
    const zip = packBackup(packCustomShapesBackup([0, 1, 2, 3].map((index) => ({ bytes: lyl, name: `Box ${index}`, createdAt: 1_700_000_000_000 + index, thumbnail: "", bodyCount: 1, fingerprint: `f${index}` })), []));
    await expect(restoreCustomShapesFromBackup(zip)).rejects.toThrow("Quota");
    expect(told).toHaveLength(1);
  });
});

describe("Audit gp33-15: the shapes left out are named wherever a backup is made or brought back", () => {
  const read = (file: string) => readFileSync(resolve(process.cwd(), "apps/web/src", file), "utf8").replace(/\r\n/g, "\n");

  it("on the start page also when no shape could be read, and those the backup's list does not name", () => {
    const page = read("app/page.tsx");
    const at = page.indexOf("if (designs.length === 0 && shapeCount === 0) {");
    expect(page.slice(at, at + 300)).toContain("setDashboardNotice(emptyBackupNotice(unreadableShapes))");
    expect(page).toContain("...restoredShapes.unlisted.map((entry) => entry.name)]");
  });

  it("in the backup of My shapes in the editor", () => {
    const hook = read("lib/useCustomShapes.ts");
    const at = hook.indexOf("const backUpMyShapes");
    const block = hook.slice(at, hook.indexOf("const loadMyShapeFiles", at));
    expect(block).toContain("await customShapesBackupEntries(unreadable)");
    expect(block).toContain('setNotice(unreadable.length > 0 ? missing() : t("status.myShapesNoneToBackUp"))');
    expect(block).toMatch(/setNotice\(unreadable\.length > 0 \? `\$\{done\}/);
  });

  it("in words that fit shapes as well as designs", () => {
    expect(MESSAGES_PT_PT["notice.backupSkipped"]).not.toContain("projetos");
    expect(MESSAGES_TH["notice.backupSkipped"]).not.toContain("ดีไซน์");
    for (const messages of [MESSAGES_PT_PT, MESSAGES_TH]) expect(messages["notice.backupSkipped"]).toMatch(/\{count\}.*\{names\}/);
  });
});
