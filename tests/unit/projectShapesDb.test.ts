import { afterEach, describe, expect, it, vi } from "vitest";
import { openProjectShapesDatabase, PROJECT_SHAPE_RESOURCES_STORE_NAME, PROJECT_SHAPES_DB_VERSION, PROJECT_SHAPES_STORE_NAME } from "@/lib/projectShapesDb";

type FakeRequest = {
  result?: unknown;
  error?: unknown;
  transaction?: { abort: () => void };
  onsuccess?: () => void;
  onerror?: () => void;
  onblocked?: () => void;
  onupgradeneeded?: () => void;
};

/** One database that stands at `version` with `stores`; 0 = not there yet. Opens by the rules of IndexedDB. */
function browserWith(version: number, stores: string[]) {
  const asked: Array<number | undefined> = [];
  const closed = vi.fn();
  const requests: FakeRequest[] = [];
  const state = { version, stores: [...stores], blocked: false };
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
      request.result = {
        objectStoreNames: { contains: (name: string) => state.stores.includes(name) },
        createObjectStore: (name: string) => { state.stores.push(name); },
        close: closed,
      };
      if (state.blocked) {
        request.onblocked?.();
        return;
      }
      const next = wanted ?? (state.version || 1);
      if (next > state.version) {
        let aborted = false;
        request.transaction = { abort: () => { aborted = true; } };
        request.onupgradeneeded?.();
        if (aborted) {
          request.error = new DOMException("The upgrade was aborted.", "AbortError");
          request.onerror?.();
          return;
        }
        state.version = next;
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
  it("creates both stores in a new browser, and asks only once", async () => {
    const browser = browserWith(0, []);
    await openProjectShapesDatabase(browser.factory);
    expect(browser.state).toMatchObject({ version: PROJECT_SHAPES_DB_VERSION, stores: BOTH });
    expect(browser.asked).toEqual([PROJECT_SHAPES_DB_VERSION]);
  });

  it("opens a database a newer layerling has raised, as it stands", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION + 1, BOTH);
    await expect(openProjectShapesDatabase(browser.factory)).resolves.toBeTruthy();
    expect(browser.asked).toEqual([PROJECT_SHAPES_DB_VERSION, undefined]);
    expect(browser.state.version).toBe(PROJECT_SHAPES_DB_VERSION + 1);
    expect(browser.closed).not.toHaveBeenCalled();
  });

  it("closes and refuses a newer database that lost one of its stores", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION + 1, [PROJECT_SHAPES_STORE_NAME]);
    await expect(openProjectShapesDatabase(browser.factory)).rejects.toThrow("newer version");
    expect(browser.closed).toHaveBeenCalledTimes(1);
  });

  it("leaves no empty database behind when it was deleted between the two attempts", async () => {
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION + 1, BOTH);
    const open = browser.factory.open.bind(browser.factory);
    browser.factory.open = ((name: string, version?: number) => {
      if (version === undefined) Object.assign(browser.state, { version: 0, stores: [] });
      return open(name, version);
    }) as IDBFactory["open"];
    await expect(openProjectShapesDatabase(browser.factory)).rejects.toMatchObject({ name: "AbortError" });
    expect(browser.state).toMatchObject({ version: 0, stores: [] });
  });

  it("passes on any other refusal without a second attempt", async () => {
    const asked: unknown[] = [];
    const factory = { open: (_name: string, version?: number) => {
      asked.push(version);
      const request: FakeRequest = { error: new DOMException("full", "QuotaExceededError") };
      queueMicrotask(() => request.onerror?.());
      return request;
    } } as unknown as IDBFactory;
    await expect(openProjectShapesDatabase(factory)).rejects.toMatchObject({ name: "QuotaExceededError" });
    expect(asked).toEqual([PROJECT_SHAPES_DB_VERSION]);
  });

  it("aborts an upgrade that starts only after the open timed out", async () => {
    vi.useFakeTimers();
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION - 1, BOTH);
    browser.state.blocked = true;
    const refused = expect(openProjectShapesDatabase(browser.factory)).rejects.toThrow("busy in another tab");
    await vi.advanceTimersByTimeAsync(15_000);
    await refused;
    const request = browser.requests[0];
    const abort = vi.fn();
    request.transaction = { abort };
    request.onupgradeneeded?.();
    expect(abort).toHaveBeenCalledOnce();
  });

  it("stops counting blocked time once the upgrade starts", async () => {
    vi.useFakeTimers();
    const browser = browserWith(PROJECT_SHAPES_DB_VERSION - 1, BOTH);
    browser.state.blocked = true;
    const opening = openProjectShapesDatabase(browser.factory);
    const opened = expect(opening).resolves.toBeTruthy();
    await vi.advanceTimersByTimeAsync(14_000);
    const request = browser.requests[0];
    const abort = vi.fn();
    request.transaction = { abort };
    request.onupgradeneeded?.();
    await vi.advanceTimersByTimeAsync(2_000);
    request.onsuccess?.();
    await opened;
    expect(abort).not.toHaveBeenCalled();
    expect(browser.closed).not.toHaveBeenCalled();
  });

  it("waits for a blocking tab, then gives up and closes a connection that comes late", async () => {
    vi.useFakeTimers();
    const browser = browserWith(2, [PROJECT_SHAPES_STORE_NAME]);
    browser.state.blocked = true;
    const opening = openProjectShapesDatabase(browser.factory);
    const refused = expect(opening).rejects.toThrow("busy in another tab");
    await vi.advanceTimersByTimeAsync(15_000);
    await refused;
    browser.requests[0].onsuccess?.();
    expect(browser.closed).toHaveBeenCalledTimes(1);
  });
});
