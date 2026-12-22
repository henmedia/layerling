// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useViewMode, type ViewMode } from "@/lib/viewMode";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Audit gp31-02: useViewMode fullscreen promise race", () => {
  const origRequest = document.documentElement.requestFullscreen;
  const origExit = document.exitFullscreen;
  const origFsEl = Object.getOwnPropertyDescriptor(document, "fullscreenElement");
  let cleanup: (() => void) | null = null;

  afterEach(() => {
    cleanup?.();
    cleanup = null;
    document.documentElement.requestFullscreen = origRequest;
    document.exitFullscreen = origExit;
    if (origFsEl) Object.defineProperty(document, "fullscreenElement", origFsEl);
    else delete (document as { fullscreenElement?: Element | null }).fullscreenElement;
    document.documentElement.removeAttribute("data-view-mode");
  });

  function mountHook() {
    let api: { mode: ViewMode | null; set: (next: ViewMode | null) => ViewMode | null } = null!;
    function Harness() {
      api = useViewMode();
      return null;
    }
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(h(Harness)));
    cleanup = () => {
      act(() => root.unmount());
      host.remove();
    };
    return { getApi: () => api, unmount: () => { cleanup?.(); cleanup = null; } };
  }

  it("exits fullscreen if presentation was ended before requestFullscreen resolved", async () => {
    let resolveFs!: () => void;
    let fsEl: Element | null = null;
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fsEl });
    document.documentElement.requestFullscreen = vi.fn(() => new Promise<void>((res) => {
      resolveFs = () => {
        fsEl = document.documentElement;
        res();
      };
    }));
    const exitMock = vi.fn(() => {
      fsEl = null;
      return Promise.resolve();
    });
    document.exitFullscreen = exitMock;

    const { getApi } = mountHook();
    act(() => { getApi().set("presentation"); });
    // User leaves presentation before browser resolves requestFullscreen.
    act(() => { getApi().set(null); });
    expect(exitMock).not.toHaveBeenCalled();

    // Browser now grants fullscreen late -> must immediately exit fullscreen.
    await act(async () => {
      resolveFs();
      await Promise.resolve();
    });
    expect(exitMock).toHaveBeenCalledTimes(1);
    expect(fsEl).toBeNull();
  });

  it("stays in fullscreen when requestFullscreen resolves while still in presentation", async () => {
    let resolveFs!: () => void;
    let fsEl: Element | null = null;
    Object.defineProperty(document, "fullscreenElement", { configurable: true, get: () => fsEl });
    document.documentElement.requestFullscreen = vi.fn(() => new Promise<void>((res) => {
      resolveFs = () => {
        fsEl = document.documentElement;
        res();
      };
    }));
    const exitMock = vi.fn(() => {
      fsEl = null;
      return Promise.resolve();
    });
    document.exitFullscreen = exitMock;

    const { getApi } = mountHook();
    act(() => { getApi().set("presentation"); });
    await act(async () => {
      resolveFs();
      await Promise.resolve();
    });
    expect(exitMock).not.toHaveBeenCalled();
    expect(getApi().mode).toBe("presentation");

    // Leaving presentation now exits fullscreen cleanly.
    act(() => { getApi().set(null); });
    expect(exitMock).toHaveBeenCalledTimes(1);
  });
});
