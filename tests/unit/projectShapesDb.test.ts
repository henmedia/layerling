import { afterEach, describe, expect, it, vi } from "vitest";
import {
  findNewerRevision,
  openProjectShapesDatabase,
  PROJECT_REVISION_INDEX,
  PROJECT_SHAPE_RESOURCES_STORE_NAME,
  PROJECT_SHAPES_DB_VERSION,
  PROJECT_SHAPES_LEGACY_DB_VERSION,
  PROJECT_SHAPES_STORE_NAME,
} from "@/lib/projectShapesDb";

type FakeRequest = {
  result?: unknown;
  error?: unknown;
  transaction?: { abort: () => void; objectStore: (name: string) => unknown };
  onsuccess?: () => void;
  onerror?: () => void;
  onblocked?: () => void;
  onupgradeneeded?: () => void;
};

type Gate = { raiseAllowed: () => boolean; proceed: () => boolean; failed: () => void };
const openGate = (): Gate & { failed: ReturnType<typeof vi.fn>; proceed: ReturnType<typeof vi.fn> } => ({ raiseAllowed: () => true, proceed: vi.fn(() => true), failed: vi.fn() });

/** One database that stands at `version` with `stores`; 0 = not there yet. Opens by the rules of IndexedDB. */
function browserWith(version: number, stores: string[], options: { index?: boolean; failIndex?: boolean } = {}) {
  const asked: Array<number | undefined> = [];
  const closed = vi.fn();
  const requests: FakeRequest[] = [];
  const state = { version, stores: [...stores], blocked: false, index: options.index ?? version >= 4 };
  const open = (_name: string, wanted?: number) => {
    asked.push(wanted);
    const request: FakeRequest = {};
    requests.push(request);
    queueMicrotask(() => {
      if (wanted !== undefined && wanted < state.version) {
        request.error = new DOMException("The requested version is less than the existing version.", "VersionError");
        request.onerror?.();
        return;
      }
      let versionAfter = state.version;
      request.result = {
        get version() { return versionAfter; },
        objectStoreNames: { contains: (name: string) => state.stores.includes(name) },
        createObjectStore: (name: string) => {
          state.stores.push(name);
          return { indexNames: { contains: () => false }, createIndex: () => { state.index = true; } };
        },
        close: closed,
      };
      if (state.blocked) {
        request.onblocked?.();
        return;
      }
      const next = wanted ?? (state.version || 1);
      if (next > state.version) {
        let aborted = false;
        request.transaction = {
          abort: () => { aborted = true; },
          objectStore: () => ({
            indexNames: { contains: () => state.index },
            createIndex: () => {
              if (options.failIndex) throw new DOMException("full", "QuotaExceededError");
              state.index = true;
            },
          }),
        };
        request.onupgradeneeded?.();
        if (aborted) {
          request.error = new DOMException("The upgrade was aborted.", "AbortError");
          request.onerror?.();
          return;
        }
        state.version = next;
        versionAfter = next;
      }
      request.onsuccess?.();
    });
    return request;
  };
  return { factory: { open } as unknown as IDBFactory, asked, closed, requests, state };
}

const BOTH = [PROJECT_SHAPES_STORE_NAME, PROJECT_SHAPE_RESOURCES_STORE_NAME];

afterEach(() => vi.useRealTimers());

describe("opening the designs kept in the browser", () => {
  it("keeps a new database usable by an old tab until the raise is allowed", async () => {
    const browser = browserWith(0, []);
    const gate = { ...openGate(), raiseAllowed: () => false, start: vi.fn() };
    const first = await openProjectShapesDatabase(browser.factory, gate);
    expect(browser.state).toMatchObject({ version: 3, stores: BOTH, index: false });
    expect(gate.start).toHaveBeenCalledOnce();
    first.close();
    gate.raiseAllowed = () => true;
    await openProjectShapesDatabase(browser.factory, gate);
    expect(browser.state).toMatchObject({ version: 4, stores: BOTH, index: true });
    expect(gate.proceed).toHaveBeenCalledOnce();
  });

  it("does not create version 4 without a gate", async () => {
    const browser = browserWith(0, []);
    await openProjectShapesDatabase(browser.factory);
    expect(browser.asked).toEqual([undefined, PROJECT_SHAPES_LEGACY_DB_VERSION]);
    expect(browser.state.index).toBe(false);
  });

  it("reopens as it stands if another tab reached version 4 before creation at version 3", async () => {
    const browser = browserWith(0, []);
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      if (version === 3) Object.assign(browser.state, { version: 4, stores: BOTH, index: true });
      return open(name, version);
    }) as IDBFactory["open"];
    const db = await openProjectShapesDatabase(browser.factory);
    expect(db.version).toBe(4);
    expect(browser.asked).toEqual([undefined, 3, undefined]);
  });

  it("leaves a database at version 3 alone when nobody has allowed the raise", async () => {
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH);
    await openProjectShapesDatabase(browser.factory);
    await openProjectShapesDatabase(browser.factory, { raiseAllowed: () => false, proceed: () => true, failed: vi.fn() });
    expect(browser.state.version).toBe(3);
    expect(browser.asked).toEqual([undefined, undefined]);
    expect(browser.closed).not.toHaveBeenCalled();
  });

  it("raises version 3 to 4 with the index when the gate allows it, and stays quiet afterwards", async () => {
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH);
    const gate = openGate();
    await openProjectShapesDatabase(browser.factory, gate);
    expect(browser.state).toMatchObject({ version: 4, index: true });
    expect(gate.proceed).toHaveBeenCalledTimes(1);
    await openProjectShapesDatabase(browser.factory, gate);
    expect(browser.asked).toEqual([undefined, 4, undefined]);
  });

  it("aborts the raise when an old tab showed up before it began, and keeps working on version 3", async () => {
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH);
    const gate = { raiseAllowed: () => true, proceed: vi.fn(() => false), failed: vi.fn() };
    const database = await openProjectShapesDatabase(browser.factory, gate);
    expect(database).toBeTruthy();
    expect(browser.state).toMatchObject({ version: 3, index: false });
    expect(gate.failed).toHaveBeenCalledTimes(1);
  });

  it("keeps working when creating the index fails (full storage)", async () => {
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH, { failIndex: true });
    const gate = openGate();
    // The fake throws inside onupgradeneeded; IndexedDB turns that into an aborted upgrade.
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      const request = open(name, version) as FakeRequest;
      const upgrade = () => request.onupgradeneeded;
      Object.defineProperty(request, "onupgradeneeded", {
        configurable: true,
        get: () => upgrade,
        set: (handler: () => void) => {
          Object.defineProperty(request, "onupgradeneeded", { configurable: true, writable: true, value: () => {
            try { handler(); } catch { request.transaction?.abort(); }
          } });
        },
      });
      return request as unknown as IDBOpenDBRequest;
    }) as IDBFactory["open"];
    await expect(openProjectShapesDatabase(browser.factory, gate)).resolves.toBeTruthy();
    expect(browser.state.version).toBe(3);
    expect(gate.failed).toHaveBeenCalledTimes(1);
  });

  it("keeps working when the raise stays blocked, and does not try again", async () => {
    vi.useFakeTimers();
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH);
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      // Only the raise is blocked by another tab; it is let go after the wait.
      browser.state.blocked = version !== undefined;
      return open(name, version);
    }) as IDBFactory["open"];
    const gate = openGate();
    const opening = openProjectShapesDatabase(browser.factory, gate);
    await vi.advanceTimersByTimeAsync(15_000);
    await expect(opening).resolves.toBeTruthy();
    expect(gate.failed).toHaveBeenCalledTimes(1);
    expect(browser.state.version).toBe(3);
  });

  it("asks the other tabs only when the storage can still be raised", async () => {
    const start = vi.fn();
    const gate = { ...openGate(), raiseAllowed: () => false, start };
    await openProjectShapesDatabase(browserWith(PROJECT_SHAPES_DB_VERSION, BOTH).factory, gate);
    expect(start).not.toHaveBeenCalled();
    await openProjectShapesDatabase(browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH).factory, gate);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it("gives up on an open that queues behind a blocked raise and never gets the blocked event", async () => {
    vi.useFakeTimers();
    const request: FakeRequest = {};
    const factory = { open: () => request } as unknown as IDBFactory;
    const refused = expect(openProjectShapesDatabase(factory)).rejects.toThrow("busy in another tab");
    await vi.advanceTimersByTimeAsync(15_000);
    await refused;
    request.result = { close: vi.fn() };
    request.onsuccess?.();
    expect((request.result as { close: () => void }).close).toHaveBeenCalledTimes(1);
  });

  it("lets a connection go when another tab raises the version", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION, BOTH);
    const database = await openProjectShapesDatabase(browser.factory);
    (database as unknown as { onversionchange: () => void }).onversionchange();
    expect(browser.closed).toHaveBeenCalledTimes(1);
  });

  it("opens a database a newer layerling has raised further, as it stands", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION + 1, BOTH);
    await expect(openProjectShapesDatabase(browser.factory, openGate())).resolves.toBeTruthy();
    expect(browser.asked).toEqual([undefined]);
    expect(browser.state.version).toBe(PROJECT_SHAPES_DB_VERSION + 1);
    expect(browser.closed).not.toHaveBeenCalled();
  });

  it("closes and refuses a newer database that lost one of its stores", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION + 1, [PROJECT_SHAPES_STORE_NAME]);
    await expect(openProjectShapesDatabase(browser.factory)).rejects.toThrow("newer version");
    expect(browser.closed).toHaveBeenCalledTimes(1);
  });

  it("brings an old database without stores to version 3 as before", async () => {
    const browser = browserWith(2, [PROJECT_SHAPES_STORE_NAME]);
    await openProjectShapesDatabase(browser.factory);
    expect(browser.state).toMatchObject({ version: 3, stores: BOTH });
  });

  it("passes on a refusal of the first open", async () => {
    const asked: unknown[] = [];
    const factory = { open: (_name: string, version?: number) => {
      asked.push(version);
      const request: FakeRequest = { error: new DOMException("full", "QuotaExceededError") };
      queueMicrotask(() => request.onerror?.());
      return request;
    } } as unknown as IDBFactory;
    await expect(openProjectShapesDatabase(factory)).rejects.toMatchObject({ name: "QuotaExceededError" });
    expect(asked).toEqual([undefined]);
  });

  it("passes on a full storage while creating a new database", async () => {
    const browser = browserWith(0, []);
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      if (version === undefined) return open(name, version);
      const request: FakeRequest = { error: new DOMException("full", "QuotaExceededError") };
      queueMicrotask(() => request.onerror?.());
      return request as unknown as IDBOpenDBRequest;
    }) as IDBFactory["open"];
    await expect(openProjectShapesDatabase(browser.factory)).rejects.toMatchObject({ name: "QuotaExceededError" });
  });

  it("aborts an upgrade that starts only after the open timed out", async () => {
    vi.useFakeTimers();
    const browser = browserWith(0, []);
    // A new database: the unversioned open finds nothing, the versioned open is blocked and times out.
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      const request = open(name, version) as FakeRequest;
      if (version !== undefined) browser.state.blocked = true;
      return request as unknown as IDBOpenDBRequest;
    }) as IDBFactory["open"];
    const refused = expect(openProjectShapesDatabase(browser.factory)).rejects.toThrow("busy in another tab");
    await vi.advanceTimersByTimeAsync(15_000);
    await refused;
    const request = browser.requests[browser.requests.length - 1];
    const abort = vi.fn();
    request.transaction = { abort, objectStore: () => undefined };
    request.onupgradeneeded?.();
    expect(abort).toHaveBeenCalledOnce();
  });

  it("waits for a blocking tab, then gives up and closes a connection that comes late", async () => {
    vi.useFakeTimers();
    const browser = browserWith(PROJECT_SHAPES_LEGACY_DB_VERSION, BOTH);
    browser.state.blocked = true;
    const refused = expect(openProjectShapesDatabase(browser.factory)).rejects.toThrow("busy in another tab");
    await vi.advanceTimersByTimeAsync(15_000);
    await refused;
    browser.requests[0].onsuccess?.();
    expect(browser.closed).toHaveBeenCalledTimes(1);
  });
});

describe("checking for a newer stored revision", () => {
  const fakeStore = (indexed: boolean, keys: unknown[], record?: { revision?: number }) => {
    const getKey = vi.fn(() => ({} as IDBRequest));
    const get = vi.fn(() => ({} as IDBRequest));
    const requests: IDBRequest[] = [];
    const make = (result: unknown) => { const r = { result } as IDBRequest; requests.push(r); return r; };
    const store = {
      indexNames: { contains: (name: string) => indexed && name === PROJECT_REVISION_INDEX },
      index: () => ({ getKey: () => make(keys[0]) }),
      get: () => make(record),
    } as unknown as IDBObjectStore;
    return { store, requests, getKey, get };
  };

  it("looks only at the key through the index, when there is one", () => {
    vi.stubGlobal("IDBKeyRange", { bound: (...args: unknown[]) => args });
    const result = vi.fn();
    const { store, requests } = fakeStore(true, [["p", 7]]);
    findNewerRevision(store, "p", 5, result, vi.fn());
    requests[0].onsuccess?.(new Event("success"));
    expect(result).toHaveBeenCalledWith(true);
    const none = vi.fn();
    const second = fakeStore(true, [undefined]);
    findNewerRevision(second.store, "p", 5, none, vi.fn());
    second.requests[0].onsuccess?.(new Event("success"));
    expect(none).toHaveBeenCalledWith(false);
    vi.unstubAllGlobals();
  });

  it("counts numbers only: the range ends at Infinity, so another type never looks newer", () => {
    const bound = vi.fn((...args: unknown[]) => args);
    vi.stubGlobal("IDBKeyRange", { bound });
    const { store } = fakeStore(true, [undefined]);
    findNewerRevision(store, "p", 5, vi.fn(), vi.fn());
    expect(bound).toHaveBeenCalledWith(["p", 5], ["p", Infinity], true, false);
    vi.unstubAllGlobals();
  });

  it("falls back to reading the record when the index is missing", () => {
    const newer = vi.fn();
    const a = fakeStore(false, [], { revision: 9 });
    findNewerRevision(a.store, "p", 5, newer, vi.fn());
    a.requests[0].onsuccess?.(new Event("success"));
    expect(newer).toHaveBeenLastCalledWith(true);
    for (const record of [{ revision: 5 }, { revision: 2 }, {}, undefined]) {
      const b = fakeStore(false, [], record);
      findNewerRevision(b.store, "p", 5, newer, vi.fn());
      b.requests[0].onsuccess?.(new Event("success"));
      expect(newer).toHaveBeenLastCalledWith(false);
    }
  });

  it("reports a failed lookup", () => {
    const onError = vi.fn();
    const a = fakeStore(false, []);
    findNewerRevision(a.store, "p", 5, vi.fn(), onError);
    a.requests[0].onerror?.(new Event("error"));
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("two tabs saving one design: the lower revision never replaces the higher one", () => {
    // The check and the write share one readwrite transaction; the stored key decides.
    vi.stubGlobal("IDBKeyRange", { bound: (...args: unknown[]) => args });
    const stored = { revision: 8 };
    for (const [revision, expectNewer] of [[5, true], [8, false], [9, false]] as const) {
      const { store, requests } = fakeStore(true, [stored.revision > revision ? ["p", stored.revision] : undefined]);
      const result = vi.fn();
      findNewerRevision(store, "p", revision, result, vi.fn());
      requests[0].onsuccess?.(new Event("success"));
      expect(result).toHaveBeenCalledWith(expectNewer);
    }
    vi.unstubAllGlobals();
  });
});
