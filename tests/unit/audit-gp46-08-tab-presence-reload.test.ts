// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TabPresenceNotice } from "@/components/TabPresenceNotice";
import { leaveGuardReleased, provideDesignSaveState, SAVE_SETTLE_MIN_MS } from "@/lib/leaveGuard";
import { SAVE_NOW_EVENT } from "@/lib/useNewVersionNotice";

class FakeChannel {
  static instances: FakeChannel[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;

  constructor() {
    FakeChannel.instances.push(this);
  }

  postMessage() {}

  close() {
    this.closed = true;
  }
}

describe("Audit gp46-08: TabPresenceNotice reload saves pending edits before reloading", () => {
  const originalLocation = window.location;

  afterEach(() => {
    FakeChannel.instances = [];
    provideDesignSaveState(() => ({ saving: false, unsaved: false }));
    Object.defineProperty(window, "location", { value: originalLocation, configurable: true });
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps the leave guard armed if the flushed save fails", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("BroadcastChannel", FakeChannel);

    const reload = vi.fn();
    Object.defineProperty(window, "location", { value: { ...originalLocation, reload }, configurable: true });

    let state = { saving: false, unsaved: false };
    provideDesignSaveState(() => state);
    const onSaveNow = () => {
      state = { saving: false, unsaved: true };
    };
    window.addEventListener(SAVE_NOW_EVENT, onSaveNow);

    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(TabPresenceNotice, { version: "1.217.0", projectId: "design-1" })));
      const channel = FakeChannel.instances[0];
      act(() => {
        channel.onmessage?.(new MessageEvent("message", {
          data: { kind: "here", tabId: "newer-tab", version: "1.218.0", projectId: null, startedAt: 1 },
        }));
      });

      const button = host.querySelector<HTMLButtonElement>(".tab-presence-reload");
      expect(button).not.toBeNull();

      act(() => {
        button!.click();
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(SAVE_SETTLE_MIN_MS + 250);
      });

      expect(leaveGuardReleased()).toBe(false);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(SAVE_NOW_EVENT, onSaveNow);
      act(() => root.unmount());
    }
  });

  it("dispatches SAVE_NOW_EVENT and awaits in-flight saves before releasing the leave guard and reloading", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("BroadcastChannel", FakeChannel);

    const reload = vi.fn();
    Object.defineProperty(window, "location", { value: { ...originalLocation, reload }, configurable: true });

    let state = { saving: false, unsaved: false };
    provideDesignSaveState(() => state);
    let saveNowCount = 0;
    const onSaveNow = () => {
      saveNowCount += 1;
      state = { saving: true, unsaved: false };
    };
    window.addEventListener(SAVE_NOW_EVENT, onSaveNow);

    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(TabPresenceNotice, { version: "1.217.0", projectId: "design-1" })));
      const channel = FakeChannel.instances[0];
      act(() => {
        channel.onmessage?.(new MessageEvent("message", {
          data: { kind: "here", tabId: "newer-tab", version: "1.218.0", projectId: null, startedAt: 1 },
        }));
      });

      const button = host.querySelector<HTMLButtonElement>(".tab-presence-reload");
      expect(button).not.toBeNull();

      act(() => {
        button!.click();
      });

      expect(saveNowCount).toBe(1);
      expect(reload).not.toHaveBeenCalled();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(SAVE_SETTLE_MIN_MS + 400);
      });
      // Still saving: must not reload yet.
      expect(reload).not.toHaveBeenCalled();
      expect(leaveGuardReleased()).toBe(false);

      state = { saving: false, unsaved: false };
      await act(async () => {
        await vi.advanceTimersByTimeAsync(300);
      });

      expect(leaveGuardReleased()).toBe(true);
      expect(reload).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(SAVE_NOW_EVENT, onSaveNow);
      act(() => root.unmount());
    }
  });
});
