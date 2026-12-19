// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { TabPresenceNotice } from "@/components/TabPresenceNotice";
import { RAISE_ASK_WAIT_MS, sessionRaisePolicy } from "@/lib/projectShapesRaisePolicy";

it("remembers a tab seen on the start page even if it cannot answer again when storage opens", () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const channels: Channel[] = [];
  class Channel {
    constructor() { channels.push(this); }
    onmessage: ((event: MessageEvent) => void) | null = null;
    postMessage() {}
    close() {}
  }
  vi.stubGlobal("BroadcastChannel", Channel);
  const root = createRoot(document.createElement("div"));
  try {
    act(() => root.render(createElement(TabPresenceNotice, { version: "1.208.0", projectId: null })));
    const data = { kind: "here", tabId: "older", version: "1.205.0", projectId: null };
    act(() => channels[0].onmessage!(new MessageEvent("message", { data })));
    const policy = sessionRaisePolicy();
    policy.start();
    vi.advanceTimersByTime(RAISE_ASK_WAIT_MS + 1);
    expect(policy.raiseAllowed()).toBe(false);
    expect(policy.proceed()).toBe(false);
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
