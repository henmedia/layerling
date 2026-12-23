// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { strFromU8, unzipSync, zipSync } from "fflate";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import { exportLylProject } from "@/lib/lylProject";
import { listMyShapes, packCustomShapesBackup, restoreCustomShapesFromBackup } from "@/lib/myShapes";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { attachProjectAsset, projectAssetFromBytes } from "@/lib/projectAssets";
import { packBackup } from "@/lib/projectBackup";
import { importedShapeFromStl } from "@/lib/stlImport";
import { useCustomShapes, type CustomShapesOptions } from "@/lib/useCustomShapes";
import { localizedThrownError } from "@/lib/userErrors";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** How many packed bytes of the files are handed to the unpacking, here and in its workers. */
const fed = vi.hoisted(() => ({ here: 0, workers: 0 }));
vi.mock("fflate", async (importOriginal) => {
  const original = await importOriginal<typeof import("fflate")>();
  return {
    ...original,
    Inflate: class extends original.Inflate {
      override push(chunk: Uint8Array, final?: boolean) {
        fed.here += chunk.byteLength;
        super.push(chunk, final);
      }
    },
    AsyncInflate: class extends original.AsyncInflate {
      constructor(callback: ConstructorParameters<typeof original.AsyncInflate>[0]) {
        super(callback as never);
        const push = this.push;
        this.push = (chunk, final) => {
          fed.workers += chunk.byteLength;
          push.call(this, chunk, final);
        };
      }
    },
  };
});

function installFakeIndexedDb() {
  const stores = new Map<string, Map<string, unknown>>();
  const ensureStore = (name: string) => {
    let map = stores.get(name);
    if (!map) {
      map = new Map();
      stores.set(name, map);
    }
    return map;
  };
  const makeRequest = <T>(getValue: () => T) => {
    const req = { result: undefined as T, error: null as unknown, onsuccess: null as (() => void) | null, onerror: null as (() => void) | null };
    queueMicrotask(() => {
      try {
        req.result = getValue();
        req.onsuccess?.();
      } catch (err) {
        req.error = err;
        req.onerror?.();
      }
    });
    return req;
  };
  const fakeDb = {
    objectStoreNames: { contains: (name: string) => stores.has(name) },
    createObjectStore: (name: string) => { ensureStore(name); return {}; },
    transaction: (_names: string[], _mode: string) => {
      const tx = {
        error: null as unknown,
        oncomplete: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onabort: null as (() => void) | null,
        objectStore: (name: string) => {
          const map = ensureStore(name);
          return {
            getAll: () => makeRequest(() => [...map.values()]),
            get: (key: string) => makeRequest(() => map.get(key)),
            put: (value: { id: string }) => makeRequest(() => { map.set(value.id, value); return value.id; }),
            delete: (key: string) => makeRequest(() => { map.delete(key); return undefined; }),
          };
        },
      };
      queueMicrotask(() => queueMicrotask(() => tx.oncomplete?.()));
      return tx;
    },
    close: () => {},
  };
  vi.stubGlobal("indexedDB", {
    open: () => {
      const req = {
        result: fakeDb,
        error: null as unknown,
        onupgradeneeded: null as (() => void) | null,
        onsuccess: null as (() => void) | null,
        onerror: null as (() => void) | null,
        onblocked: null as (() => void) | null,
      };
      queueMicrotask(() => {
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  });
  return stores;
}

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.unstubAllGlobals();
});

function mountEditor() {
  let api!: ReturnType<typeof useCustomShapes>;
  const options = {
    sharedProjectsEnabled: false, setNotice: vi.fn(), commitShapes: vi.fn(), setProjectAssets: vi.fn(), downloadBlob: vi.fn(async () => undefined),
    shapesRef: { current: [] }, selectedIdsRef: { current: [] }, notesRef: { current: [] }, historyViewStateRef: { current: null }, projectAssetsRef: { current: [] },
    workspaceSettingsRef: { current: DEFAULT_WORKPLANE_WORKSPACE }, snapGridRef: { current: DEFAULT_SNAP_GRID }, projectInfoRef: { current: { projectId: "design" } }, placementWorkplaneRef: { current: horizontalPlacementWorkplane(0) },
  } satisfies CustomShapesOptions;
  const Host = () => { api = useCustomShapes(options); return null; };
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(createElement(Host)));
  cleanups.push(() => act(() => root.unmount()));
  return { options, insert: (id: string) => api.insertMyShape(id) };
}

const TRIANGLES = 3_000;
let files: Record<string, Uint8Array>;
let mesh: string;
beforeAll(async () => {
  const stl = new Uint8Array(84 + TRIANGLES * 50);
  const view = new DataView(stl.buffer);
  view.setUint32(80, TRIANGLES, true);
  let seed = 7;
  for (let index = 0; index < TRIANGLES; index += 1) for (let value = 3; value < 12; value += 1) view.setFloat32(84 + index * 50 + value * 4, ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 100, true);
  const asset = await projectAssetFromBytes("scan.stl", "stl", stl);
  const shape = attachProjectAsset(importedShapeFromStl("scan.stl", stl.slice().buffer), asset.id);
  files = unzipSync(await exportLylProject({ projectName: "Scan", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_000_000, shapes: [shape], notes: [], history: [], historyIndex: 0, assets: [asset], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0 }));
  mesh = Object.keys(files).find((name) => name.endsWith(".stl"))!;
}, 30_000);

/** The design with other bytes for its mesh; its directory and its document say it is `claimed` long. */
function packageWith(content: Uint8Array, claimed: number, spoil?: (packed: Uint8Array) => void) {
  const document = JSON.parse(strFromU8(files["project.json"]));
  document.assets.find((asset: { path: string }) => asset.path === mesh).byteLength = claimed;
  // Something that hardly packs, so that the package is a large one.
  const filler = new Uint8Array(120_000);
  for (let at = 0, seed = 3; at < filler.length; at += 1) filler[at] = (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >>> 16;
  const zip = zipSync({ [mesh]: content, "project.json": new TextEncoder().encode(JSON.stringify(document)), "filler.bin": [filler, { level: 0 }] });
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  let end = zip.byteLength - 22;
  while (view.getUint32(end, true) !== 0x06054b50) end -= 1;
  const directory = view.getUint32(end + 16, true);
  expect(strFromU8(zip.subarray(directory + 46, directory + 46 + mesh.length))).toBe(mesh);
  const packed = view.getUint32(directory + 20, true);
  view.setUint32(directory + 24, claimed, true);
  view.setUint32(22, claimed, true);
  spoil?.(zip.subarray(30 + mesh.length, 30 + mesh.length + packed));
  return { zip, packed };
}

/** Brought back from a backup and put into the design, as in the editor. */
async function restoredAndInserted(zip: Uint8Array) {
  installFakeIndexedDb();
  const backup = packBackup(packCustomShapesBackup([{ bytes: zip, name: "Scan", createdAt: 1_700_000_000_000, thumbnail: "", bodyCount: 1 }], []));
  expect(await restoreCustomShapesFromBackup(backup)).toMatchObject({ added: 1, unreadable: [] });
  const editor = mountEditor();
  fed.here = 0;
  fed.workers = 0;
  let error: unknown = null;
  const inserted = await editor.insert((await listMyShapes())[0].id).catch((reason: unknown) => { error = reason; return null; });
  return { ...editor, inserted, error, fed: fed.here + fed.workers, workers: fed.workers };
}

describe("Audit gp33-22: a large shape that is wrong inside is refused when it is put into the design", () => {
  const nothingOnThePlate = ({ options, inserted, error }: Awaited<ReturnType<typeof restoredAndInserted>>) => {
    expect(inserted).toBeNull();
    expect(error).toBeInstanceOf(Error);
    expect(localizedThrownError(error).trim()).not.toBe("");
    expect(options.commitShapes).not.toHaveBeenCalled();
    expect(options.setProjectAssets).not.toHaveBeenCalled();
    expect(options.projectAssetsRef.current).toEqual([]);
  };

  it("one whose mesh unpacks to a hundred times what the package says: given up after the first pieces, here and in a worker", async () => {
    const bomb = new Uint8Array(60_000_000);
    for (const claimed of [200_000, 600_000]) {
      const { zip, packed } = packageWith(bomb, claimed);
      const result = await restoredAndInserted(zip);
      nothingOnThePlate(result);
      expect(String(result.error)).toContain("holds more than its directory says");
      expect(result.workers > 0).toBe(claimed === 600_000);
      // The document's own few kilobytes and one or two pieces of 16 KB, of 58 KB and more.
      expect(packed).toBeGreaterThan(55_000);
      expect(result.fed).toBeLessThan(45_000);
    }
  }, 60_000);

  it("one whose mesh is shorter than it says, is no deflate stream, or is another mesh", async () => {
    const size = files[mesh].byteLength;
    const other = files[mesh].slice();
    other[5_000] ^= 0xff;
    const refused = [
      { zip: packageWith(files[mesh].subarray(0, size - 50), size).zip, says: "invalid size" },
      { zip: packageWith(files[mesh], size, (packed) => packed.fill(0xff)).zip, says: "Could not expand" },
      { zip: packageWith(other, size).zip, says: "failed its integrity check" },
    ];
    for (const { zip, says } of refused) {
      const result = await restoredAndInserted(zip);
      nothingOnThePlate(result);
      expect(String(result.error)).toContain(says);
    }
  }, 60_000);

  it("the sound one goes in", async () => {
    const result = await restoredAndInserted(packageWith(files[mesh], files[mesh].byteLength).zip);
    expect(result.error).toBeNull();
    expect(result.options.commitShapes).toHaveBeenCalledTimes(1);
  }, 60_000);
});
