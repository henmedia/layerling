// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppFooter } from "@/components/AppFooter";
import { useAppUpdate } from "@/lib/useAppUpdate";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

function HookProbe({ version, enabled }: { version: string; enabled?: boolean }) {
  useAppUpdate(version, enabled);
  return null;
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container = null;
  vi.restoreAllMocks();
});

describe("audit gp5-02: useAppUpdate and AppFooter duplicate GitHub fetch", () => {
  it("skips GitHub release fetch when useAppUpdate is disabled", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ tag_name: "v9.0.0", html_url: "https://github.com/henmedia/layerling/releases/tag/v9.0.0" })),
    );

    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(HookProbe, { version: "1.0.0", enabled: false }));
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    await act(async () => {
      root!.render(createElement(HookProbe, { version: "1.0.0", enabled: true }));
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("does not fetch GitHub releases in AppFooter when updateInfo is passed by the caller", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ tag_name: "v9.0.0", html_url: "https://github.com/henmedia/layerling/releases/tag/v9.0.0" })),
    );

    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(AppFooter, { version: "1.0.0", updateInfo: null }));
    });
    expect(fetchSpy).not.toHaveBeenCalled();

    await act(async () => {
      root!.render(createElement(AppFooter, { version: "1.0.0" }));
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it("does not stay checking when it is switched off while the answer is still out", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(() => new Promise<Response>(() => undefined));
    const seen: boolean[] = [];
    function Probe({ enabled }: { enabled: boolean }) {
      seen.push(useAppUpdate("1.0.0", enabled).isChecking);
      return null;
    }
    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => root!.render(createElement(Probe, { enabled: true })));
    expect(seen.at(-1)).toBe(true);
    await act(async () => root!.render(createElement(Probe, { enabled: false })));
    expect(seen.at(-1)).toBe(false);
  });
});
