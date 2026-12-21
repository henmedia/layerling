// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TabPresenceNotice } from "@/components/TabPresenceNotice";
import { t } from "@/lib/i18n";

class FakeChannel {
  static instances: FakeChannel[] = [];
  onmessage: ((event: MessageEvent) => void) | null = null;
  closed = false;
  posted: unknown[] = [];

  constructor() {
    FakeChannel.instances.push(this);
  }

  postMessage(data: unknown) {
    if (this.closed) return;
    this.posted.push(data);
    for (const peer of FakeChannel.instances) {
      if (peer === this || peer.closed) continue;
      peer.onmessage?.(new MessageEvent("message", { data }));
    }
  }

  close() {
    this.closed = true;
  }
}

describe("TabPresenceNotice bfcache restore (audit gp19-49)", () => {
  afterEach(() => {
    FakeChannel.instances = [];
    vi.unstubAllGlobals();
  });

  it("re-announces hello and drops stale peers when restored from bfcache (pageshow.persisted)", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("BroadcastChannel", FakeChannel);

    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(TabPresenceNotice, { version: "1.208.0", projectId: "design-1" })));
      const tabChannel = FakeChannel.instances[0];
      expect(tabChannel.posted.some((m) => (m as { kind?: string }).kind === "hello")).toBe(true);

      // A remote peer announces it has the same design open.
      act(() => {
        tabChannel.onmessage?.(new MessageEvent("message", {
          data: { kind: "here", tabId: "remote-closed-while-frozen", version: "1.208.0", projectId: "design-1", startedAt: 1 },
        }));
      });
      expect(host.textContent).toContain(t("tabs.sameProject"));

      // This tab enters bfcache: pagehide sends "bye".
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      });
      expect(tabChannel.posted.at(-1)).toMatchObject({ kind: "bye" });

      // While frozen, the remote peer closed; another peer on design-1 stays open and answers "hello".
      const postedBefore = tabChannel.posted.length;
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
      });

      // Must have re-announced "hello" and dropped the stale peer that never answered.
      const after = tabChannel.posted.slice(postedBefore);
      expect(after.some((m) => (m as { kind?: string }).kind === "hello")).toBe(true);
      expect(host.textContent).not.toContain(t("tabs.sameProject"));

      // When a still-live peer answers "here", the warning returns.
      act(() => {
        tabChannel.onmessage?.(new MessageEvent("message", {
          data: { kind: "here", tabId: "remote-still-open", version: "1.208.0", projectId: "design-1", startedAt: 2 },
        }));
      });
      expect(host.textContent).toContain(t("tabs.sameProject"));
    } finally {
      act(() => root.unmount());
    }
  });

  it("ignores non-persisted pageshow events", () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.stubGlobal("BroadcastChannel", FakeChannel);

    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      act(() => root.render(createElement(TabPresenceNotice, { version: "1.208.0", projectId: "design-1" })));
      const tabChannel = FakeChannel.instances[0];
      act(() => {
        tabChannel.onmessage?.(new MessageEvent("message", {
          data: { kind: "here", tabId: "remote-1", version: "1.208.0", projectId: "design-1", startedAt: 1 },
        }));
      });
      const postedBefore = tabChannel.posted.length;
      act(() => {
        window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
      });
      expect(tabChannel.posted.length).toBe(postedBefore);
      expect(host.textContent).toContain(t("tabs.sameProject"));
    } finally {
      act(() => root.unmount());
    }
  });
});
