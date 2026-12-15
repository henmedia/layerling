// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/offlineSupport", () => ({
  offlineAvailable: () => true,
}));

import { InstallAppHint } from "@/components/InstallAppHint";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: vi.fn(() => ({
      matches: false,
      media: "",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container = null;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("audit gp4-02: InstallAppHint editor delay timer", () => {
  it("does not pop up after 30 s when appinstalled fired during the editor delay", () => {
    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root!.render(createElement(InstallAppHint, { variant: "editor" }));
    });
    expect(container.querySelector(".install-app-hint")).toBeNull();

    // User installs the PWA from the browser UI before the 30 s editor delay elapses.
    act(() => {
      vi.advanceTimersByTime(10_000);
      window.dispatchEvent(new Event("appinstalled"));
    });
    expect(window.localStorage.getItem("layerling.installedApp")).toBe("1");

    // Advancing past the 30 s timer must not show the floating card in the still-open browser tab.
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(container.querySelector(".install-app-hint")).toBeNull();
  });

  it("still shows after 30 s when the app was not installed", () => {
    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root!.render(createElement(InstallAppHint, { variant: "editor" }));
    });
    expect(container.querySelector(".install-app-hint")).toBeNull();

    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(container.querySelector(".install-app-hint")).not.toBeNull();
  });
});
