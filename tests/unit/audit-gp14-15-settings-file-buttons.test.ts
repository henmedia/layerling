// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SettingsFileButtons } from "@/components/workplane/SettingsFileButtons";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

describe("audit gp14-15: SettingsFileButtons resilience", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
  });

  it("exports settings without crashing when window.localStorage getter throws", () => {
    const origDesc = Object.getOwnPropertyDescriptor(window, "localStorage");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
    const origCreate = URL.createObjectURL;
    const origRevoke = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn();
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    try {
      act(() => {
        root.render(
          React.createElement(SettingsFileButtons, {
            workspace: DEFAULT_WORKPLANE_WORKSPACE,
            snap: DEFAULT_SNAP_GRID,
            onWorkspaceChange: vi.fn(),
            onSnapChange: vi.fn(),
          }),
        );
      });
      const exportBtn = container.querySelector("button") as HTMLButtonElement;
      expect(() => {
        act(() => exportBtn.click());
      }).not.toThrow();
      expect(clickSpy).toHaveBeenCalledTimes(1);
    } finally {
      if (origDesc) Object.defineProperty(window, "localStorage", origDesc);
      URL.createObjectURL = origCreate;
      URL.revokeObjectURL = origRevoke;
    }
  });

  it("shows import failed status instead of rejecting when file.text() throws", async () => {
    act(() => {
      root.render(
        React.createElement(SettingsFileButtons, {
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          snap: DEFAULT_SNAP_GRID,
          onWorkspaceChange: vi.fn(),
          onSnapChange: vi.fn(),
        }),
      );
    });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    const badFile = new File(["{}"], "broken.json", { type: "application/json" });
    Object.defineProperty(badFile, "text", {
      value: () => Promise.reject(new Error("Read error")),
    });
    Object.defineProperty(input, "files", { configurable: true, value: [badFile] });

    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 10));
    });

    const status = container.querySelector('[role="status"]');
    expect(status?.textContent).toBeTruthy();
  });
});
