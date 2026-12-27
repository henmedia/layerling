// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getPresentationBackground,
  PRESENTATION_BACKGROUND_STORAGE_KEY,
  setPresentationBackground,
  subscribeToPresentationBackground,
} from "@/lib/presentationBackground";

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
  try {
    window.localStorage.clear();
  } catch {
    // ignore
  }
  setPresentationBackground("");
});

describe("Audit gp39-08: presentationBackground cross-tab and storage resilience", () => {
  it("ignores storage events from another storageArea so a newer in-memory choice is not reverted when storage is full", () => {
    setPresentationBackground("#666666");
    const origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new DOMException("QuotaExceededError", "QuotaExceededError");
    };
    cleanups.push(() => {
      Storage.prototype.setItem = origSet;
    });
    setPresentationBackground("#777777");
    expect(getPresentationBackground()).toBe("#777777");

    const told = vi.fn();
    cleanups.push(subscribeToPresentationBackground(told));
    const otherArea = {} as Storage;
    const ev = new StorageEvent("storage", { key: null });
    Object.defineProperty(ev, "storageArea", { value: otherArea });
    window.dispatchEvent(ev);

    expect(getPresentationBackground()).toBe("#777777");
    expect(told).not.toHaveBeenCalled();
  });

  it("keeps the in-memory choice if localStorage is blocked when a storage event arrives", () => {
    setPresentationBackground("#3a3f44");
    const origGet = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new DOMException("SecurityError", "SecurityError");
    };
    cleanups.push(() => {
      Storage.prototype.getItem = origGet;
    });

    const told = vi.fn();
    cleanups.push(subscribeToPresentationBackground(told));
    window.dispatchEvent(new StorageEvent("storage", { key: PRESENTATION_BACKGROUND_STORAGE_KEY, newValue: "#ffffff" }));

    expect(getPresentationBackground()).toBe("#3a3f44");
    expect(told).not.toHaveBeenCalled();
  });

  it("reads the latest value from localStorage on an out-of-order storage event and stays quiet when unchanged", () => {
    const told = vi.fn();
    cleanups.push(subscribeToPresentationBackground(told));
    setPresentationBackground("#111111");
    expect(told).toHaveBeenCalledTimes(1);

    // Another tab wrote #222222 and then #333333; the older event arrives after #333333 is stored.
    window.localStorage.setItem(PRESENTATION_BACKGROUND_STORAGE_KEY, "#333333");
    window.dispatchEvent(new StorageEvent("storage", { key: PRESENTATION_BACKGROUND_STORAGE_KEY, newValue: "#222222" }));
    expect(getPresentationBackground()).toBe("#333333");
    expect(told).toHaveBeenCalledTimes(2);

    // A duplicate/unrelated clear event whose stored result matches current does not notify again.
    window.dispatchEvent(new StorageEvent("storage", { key: PRESENTATION_BACKGROUND_STORAGE_KEY, newValue: "#333333" }));
    expect(told).toHaveBeenCalledTimes(2);
  });
});
