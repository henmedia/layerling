import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Antigravity round 31, fork A: packages are unpacked without a copy of the whole file per worker (1), the package is
 * not copied before it is read (1.2), one broken custom shape does not cost a server backup every other shape (39.1),
 * and the backup's worker for the design content cannot keep it waiting for ever (18).
 */

const inflateCalls = vi.hoisted(() => ({ entries: 0, buffers: [] as number[], packed: [] as number[], running: 0, most: 0 }));

vi.mock("fflate", async (original) => {
  const real = await original<typeof import("fflate")>();
  type OnData = (error: Error | null, data: Uint8Array, final: boolean) => void;
  class TrackedAsyncInflate extends real.AsyncInflate {
    private active = true;
    constructor(optsOrCb?: unknown, cb?: unknown) {
      let release = () => {};
      const wrap = (fn: OnData): OnData => (error, data, final) => {
        if (error || final) release();
        fn(error, data, final);
      };
      if (typeof optsOrCb === "function") {
        super(wrap(optsOrCb as OnData));
      } else {
        super(optsOrCb as never, typeof cb === "function" ? wrap(cb as OnData) : undefined);
      }
      release = () => {
        if (!this.active) return;
        this.active = false;
        inflateCalls.running -= 1;
      };
      inflateCalls.entries += 1;
      inflateCalls.running += 1;
      inflateCalls.most = Math.max(inflateCalls.most, inflateCalls.running);
      const origPush = this.push.bind(this);
      this.push = (data: Uint8Array, final?: boolean) => {
        inflateCalls.buffers.push(data.buffer.byteLength);
        inflateCalls.packed.push(data.byteLength);
        return origPush(data, final);
      };
      const origTerminate = this.terminate.bind(this);
      this.terminate = () => {
        release();
        return origTerminate();
      };
    }
  }
  return {
    ...real,
    AsyncInflate: TrackedAsyncInflate as unknown as typeof real.AsyncInflate,
  };
});

const customShapes = vi.hoisted(() => ({ list: null as unknown, read: (() => Promise.reject(new Error("unset"))) as (shape: { fileName: string }) => Promise<Uint8Array> }));
vi.mock("@/lib/customShapesServer", () => ({
  CUSTOM_SHAPES_FOLDER: "Custom shapes",
  listServerCustomShapes: () => Promise.resolve(customShapes.list),
  readServerCustomShape: (shape: { fileName: string }) => customShapes.read(shape),
  readServerCustomShapeWithRevision: async (shape: { fileName: string }) => ({ bytes: await customShapes.read(shape) }),
}));

import { exportLylProject, readLylCardText, withLylProjectName, withLylThumbnail } from "@/lib/lylProject";
import { serverCustomShapesBackupEntries } from "@/lib/backupDownload";
import { DESIGN_CONTENT_WORKER_TIMEOUT_MS, designContentOffThread } from "@/lib/designContentOffThread";
import { designContentOf } from "@/lib/designContent";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

/** Well-packing bytes, different per seed: large enough that fflate would hand each to a worker of its own. */
function bigEntry(seed: number, size = 900_000) {
  const bytes = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) bytes[i] = (Math.floor(i / 7) * 13 + seed) % 17;
  return bytes;
}

function projectJson(name: string, padding = 0) {
  return strToU8(JSON.stringify({ metadata: { projectName: name, description: "" }, padding: "x".repeat(padding) }));
}

beforeEach(() => {
  inflateCalls.entries = 0;
  inflateCalls.buffers = [];
  inflateCalls.packed = [];
  inflateCalls.running = 0;
  inflateCalls.most = 0;
});

describe("#1 a package is unpacked without the whole file going to each worker", () => {
  it("hands each large entry over as its own packed bytes, at most four at a time, and keeps every file", async () => {
    const entries: Record<string, Uint8Array> = { "project.json": projectJson("Big") };
    for (let index = 0; index < 7; index += 1) entries[`assets/mesh-${index}.bin`] = bigEntry(index);
    const archive = zipSync(entries);
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1]);
    const out = await withLylThumbnail(archive, png);
    // The seven large entries went off the page: each chunk as a buffer of its own packed size, handed over.
    expect(inflateCalls.entries).toBe(7);
    expect(inflateCalls.packed.length).toBeGreaterThanOrEqual(7);
    inflateCalls.packed.forEach((packed, index) => expect(inflateCalls.buffers[index]).toBe(packed));
    expect(inflateCalls.buffers.every((size) => size < archive.byteLength / 4)).toBe(true);
    expect(inflateCalls.most).toBeLessThanOrEqual(4);
    const files = unzipSync(out);
    for (const [name, bytes] of Object.entries(entries)) expect(files[name]).toEqual(bytes);
    expect(files["thumbnail.png"]).toEqual(png);
    // The input is untouched (nothing of it was handed over).
    expect(unzipSync(archive)["assets/mesh-3.bin"]).toEqual(entries["assets/mesh-3.bin"]);
  });

  it("reads a large project.json for the start page's card the same way", async () => {
    const archive = zipSync({ "project.json": projectJson("Card", 2_000_000), "assets/mesh.bin": bigEntry(1) });
    expect(await readLylCardText(archive)).toEqual({ projectName: "Card", description: "" });
    // Only project.json was unpacked, and only its own bytes went to the worker.
    expect(inflateCalls.entries).toBe(1);
    expect(inflateCalls.packed.length).toBeGreaterThanOrEqual(1);
    inflateCalls.packed.forEach((packed, index) => expect(inflateCalls.buffers[index]).toBe(packed));
    expect(inflateCalls.buffers.every((size) => size < archive.byteLength)).toBe(true);
  });

  it("still opens a whole design made by the editor, with small and large files", async () => {
    const history = [editorHistoryEntry([], [])];
    const bytes = await exportLylProject({
      projectId: "p", projectName: "Opened", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [], history, historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const { importLylProject } = await import("@/lib/lylProject");
    expect((await importLylProject(bytes)).projectName).toBe("Opened");
  });

  it("refuses a damaged entry as before", async () => {
    const archive = zipSync({ "project.json": projectJson("Broken"), "assets/mesh.bin": bigEntry(2) });
    const files = unzipSync(archive);
    expect(files["assets/mesh.bin"]).toBeDefined();
    // Spoil the packed stream of the large entry (after its local header and name).
    const spoiled = archive.slice();
    const at = strFromU8(spoiled.subarray(0, Math.min(spoiled.length, 4000)), true).indexOf("assets/mesh.bin");
    for (let i = at + 20; i < at + 400; i += 1) spoiled[i] = 0xff;
    await expect(withLylThumbnail(spoiled, new Uint8Array([1]))).rejects.toBeTruthy();
  });
});

describe("#1.2 the package is read as it is handed in", () => {
  it("gives the very same bytes back when name and description already match", async () => {
    const archive = zipSync({ "project.json": projectJson("Same") });
    expect(await withLylProjectName(archive, "Same")).toBe(archive);
  });
});

describe("#39.1 one custom shape that cannot be read leaves the others in the server backup", () => {
  afterEach(() => {
    customShapes.list = null;
  });

  it("leaves out the broken one and names it", async () => {
    const history = [editorHistoryEntry([], [])];
    const good = await exportLylProject({
      projectId: "s", projectName: "Good", createdAt: 1_700_000_000_000, modifiedAt: 1_700_000_100_000,
      shapes: [], history, historyIndex: 0, assets: [], workspace: DEFAULT_WORKPLANE_WORKSPACE, snapGrid: DEFAULT_SNAP_GRID, placementElevation: 0,
    });
    const shape = (name: string) => ({ fileName: `${name}.lyl`, folder: null, name, updatedAt: 1, size: 1, revision: "r" });
    customShapes.list = { shapes: [shape("Gone"), shape("Good"), shape("Damaged")], folders: [] };
    customShapes.read = async ({ fileName }) => {
      if (fileName === "Gone.lyl") throw new Error("This shape is no longer on the server");
      if (fileName === "Damaged.lyl") return new Uint8Array([80, 75, 3, 4, 1, 2, 3]);
      return good;
    };
    const result = await serverCustomShapesBackupEntries();
    expect(result.count).toBe(1);
    expect(result.skipped).toEqual(["Gone", "Damaged"]);
    expect(result.entries.some((entry) => entry.bytes === good)).toBe(true);
  });
});

/** A worker that never answers, or whose answer cannot be read back. */
class SilentWorker {
  static last: SilentWorker | null = null;
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessageerror: (() => void) | null = null;
  terminated = false;
  constructor() {
    SilentWorker.last = this;
  }
  postMessage() {}
  terminate() {
    this.terminated = true;
  }
}

describe("#18 the backup's design content does not wait for ever on its worker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const archive = () => zipSync({ "project.json": projectJson("Backup"), "thumbnail.png": new Uint8Array([1, 2, 3]) });

  it("reads the package on the page when the worker stays silent", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", SilentWorker);
    const bytes = archive();
    const pending = designContentOffThread(bytes);
    await vi.advanceTimersByTimeAsync(DESIGN_CONTENT_WORKER_TIMEOUT_MS + 1);
    vi.useRealTimers();
    expect(await pending).toEqual(designContentOf(bytes));
    expect(SilentWorker.last?.terminated).toBe(true);
  });

  it("reads the package on the page when the worker's answer cannot be read", async () => {
    vi.stubGlobal("Worker", SilentWorker);
    const bytes = archive();
    const pending = designContentOffThread(bytes);
    SilentWorker.last?.onmessageerror?.();
    expect(await pending).toEqual(designContentOf(bytes));
    expect(SilentWorker.last?.terminated).toBe(true);
  });
});
