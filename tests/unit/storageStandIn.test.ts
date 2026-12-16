import { describe, expect, it } from "vitest";
import { installStorageStandIn, STORAGE_STAND_IN_SCRIPT } from "@/lib/storageStandIn";

function refusing() {
  const host = {} as { localStorage: Storage; sessionStorage: Storage };
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(host, name, { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } });
  }
  return host;
}

describe("stand-in for a browser that refuses its storage", () => {
  it("answers like a storage until the page closes", () => {
    const host = refusing();
    installStorageStandIn(host);
    expect(host.localStorage.getItem("a")).toBeNull();
    host.localStorage.setItem("a", "1");
    host.localStorage.setItem("b", "2");
    expect([host.localStorage.length, host.localStorage.key(1), host.localStorage.key(2), host.localStorage.getItem("a")]).toEqual([2, "b", null, "1"]);
    host.localStorage.removeItem("a");
    expect(host.localStorage.getItem("a")).toBeNull();
    expect(host.sessionStorage.length).toBe(0);
  });

  it("leaves a storage that works alone, and does not throw where it cannot be replaced", () => {
    const works = { localStorage: {} as Storage, sessionStorage: {} as Storage };
    const before = { ...works };
    installStorageStandIn(works);
    expect(works.localStorage).toBe(before.localStorage);
    expect(works.sessionStorage).toBe(before.sessionStorage);
    const fixed = Object.freeze({ localStorage: null, sessionStorage: null });
    expect(() => installStorageStandIn(fixed)).not.toThrow();
  });

  it("works as the inline script of the page's head", () => {
    const host = refusing();
    new Function("window", STORAGE_STAND_IN_SCRIPT)(host);
    host.localStorage.setItem("x", "y");
    expect(host.localStorage.getItem("x")).toBe("y");
  });
});
