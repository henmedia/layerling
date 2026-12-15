// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILD_MISMATCH_EVENT } from "@/lib/buildStamp";
import { useNewVersionNotice } from "@/lib/useNewVersionNotice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
let state: ReturnType<typeof useNewVersionNotice> | null = null;

function Probe() {
  state = useNewVersionNotice();
  return null;
}

const originalStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT;

beforeEach(() => {
  process.env.NEXT_PUBLIC_STATIC_EXPORT = "false";
  state = null;
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container = null;
  process.env.NEXT_PUBLIC_STATIC_EXPORT = originalStaticExport;
  vi.restoreAllMocks();
});

describe("audit gp4-02: useNewVersionNotice immediate mismatch notice", () => {
  it("shows the mismatch reload notice immediately even when /version.json hangs, then enriches it once fetched", async () => {
    let resolveVersionFetch: ((response: Response) => void) | null = null;
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveVersionFetch = resolve;
        }),
    );

    container = document.createElement("div");
    root = createRoot(container);
    act(() => {
      root!.render(createElement(Probe));
    });
    expect(state?.latest).toBeNull();

    // Worker reports a build mismatch while /version.json is still pending.
    act(() => {
      window.dispatchEvent(new CustomEvent(BUILD_MISMATCH_EVENT));
    });
    expect(state?.latest).toEqual({ version: "", build: "", highlights: [] });
    expect(state?.reason).toBe("mismatch");

    // When /version.json eventually resolves, the offer is enriched with the server's info.
    await act(async () => {
      resolveVersionFetch?.(new Response(JSON.stringify({ version: "1.203.0", build: "b9", highlights: [] })));
    });
    expect(state?.latest?.version).toBe("1.203.0");
    expect(state?.latest?.build).toBe("b9");
    expect(state?.reason).toBe("mismatch");
  });
});
