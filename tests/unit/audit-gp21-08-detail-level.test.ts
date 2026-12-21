// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { detailSnapshot, setDetail, setDetailLevel, subscribeDetail } from "@/lib/detailLevel";

describe("Audit gp21-08: detailLevel idempotency and storage filtering", () => {
  beforeEach(() => {
    window.localStorage.clear();
    setDetailLevel("editor", 5);
  });

  it("changes nothing when setDetailLevel is called with the current plain level", () => {
    const before = detailSnapshot("editor");
    const listener = vi.fn();
    const unsubscribe = subscribeDetail(listener);
    const setItemSpy = vi.spyOn(Storage.prototype, "setItem");
    const removeItemSpy = vi.spyOn(Storage.prototype, "removeItem");
    try {
      setDetailLevel("editor", 5);
      expect(detailSnapshot("editor")).toBe(before);
      expect(detailSnapshot("editor").flags).toBe(before.flags);
      expect(listener).not.toHaveBeenCalled();
      expect(setItemSpy).not.toHaveBeenCalled();
      expect(removeItemSpy).not.toHaveBeenCalled();
    } finally {
      unsubscribe();
      setItemSpy.mockRestore();
      removeItemSpy.mockRestore();
    }
  });

  it("still resets custom overrides when setDetailLevel is called with the same level", () => {
    setDetail("editor", "notes", false);
    const custom = detailSnapshot("editor");
    expect(custom.state.own).toEqual({ notes: false });

    const listener = vi.fn();
    const unsubscribe = subscribeDetail(listener);
    try {
      setDetailLevel("editor", 5);
      expect(detailSnapshot("editor").state).toEqual({ level: 5, own: {} });
      expect(listener).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });

  it("ignores storage events for unrelated keys", () => {
    const listener = vi.fn();
    const unsubscribe = subscribeDetail(listener);
    try {
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.projects", newValue: "[]" }));
      expect(listener).not.toHaveBeenCalled();

      window.localStorage.setItem("layerling.detailLevel.editor", JSON.stringify({ level: 3, own: {} }));
      window.dispatchEvent(new StorageEvent("storage", { key: "layerling.detailLevel.editor", newValue: JSON.stringify({ level: 3, own: {} }) }));
      expect(listener).toHaveBeenCalledTimes(1);
      expect(detailSnapshot("editor").state.level).toBe(3);
    } finally {
      unsubscribe();
    }
  });
});
