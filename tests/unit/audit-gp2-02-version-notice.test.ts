// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILD_MISMATCH_EVENT } from "@/lib/buildStamp";
import { PROGRAM_FILE_MISSING_EVENT } from "@/lib/newVersionWatch";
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
  process.env.NEXT_PUBLIC_STATIC_EXPORT = "true";
  state = null;
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  container = null;
  process.env.NEXT_PUBLIC_STATIC_EXPORT = originalStaticExport;
  vi.restoreAllMocks();
});

describe("audit gp2-02: useNewVersionNotice snooze resurfacing and mismatch precedence", () => {
  it("resurfaces a snoozed update notice immediately when a missing chunk is encountered, and upgrades to mismatch", async () => {
    let build = "b1";
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ version: "1.201.0", build, highlights: [] })),
    );

    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(Probe));
    });
    expect(state?.latest).toBeNull();

    // A new build arrives and is detected on visibility/online check.
    build = "b2";
    await act(async () => {
      window.dispatchEvent(new Event("online"));
    });
    expect(state?.latest?.build).toBe("b2");
    expect(state?.reason).toBe("update");

    // User clicks "Later" -> hidden for 15 minutes.
    act(() => {
      state?.later();
    });
    expect(state?.latest).toBeNull();

    // Hitting a missing lazy chunk immediately brings the reload offer back.
    act(() => {
      window.dispatchEvent(new CustomEvent(PROGRAM_FILE_MISSING_EVENT));
    });
    expect(state?.latest?.build).toBe("b2");
    expect(state?.reason).toBe("update");

    // User snoozes again, then a CAD worker reports a build mismatch -> resurfaces as "mismatch".
    act(() => {
      state?.later();
    });
    expect(state?.latest).toBeNull();

    await act(async () => {
      window.dispatchEvent(new CustomEvent(BUILD_MISMATCH_EVENT));
    });
    expect(state?.latest?.build).toBe("b2");
    expect(state?.reason).toBe("mismatch");
  });

  it("does not overwrite a worker mismatch with update when an in-flight version check finishes later", async () => {
    let callCount = 0;
    let resolveSlowCheck: ((res: Response) => void) | null = null;
    vi.spyOn(globalThis, "fetch").mockImplementation(() => {
      callCount += 1;
      if (callCount === 1) {
        return Promise.resolve(new Response(JSON.stringify({ version: "1.201.0", build: "b1", highlights: [] })));
      }
      if (callCount === 2) {
        return new Promise<Response>((resolve) => {
          resolveSlowCheck = resolve;
        });
      }
      return Promise.resolve(new Response(JSON.stringify({ version: "1.202.0", build: "b2", highlights: [] })));
    });

    container = document.createElement("div");
    root = createRoot(container);
    await act(async () => {
      root!.render(createElement(Probe));
    });

    // Start an in-flight check(), then fire BUILD_MISMATCH_EVENT before check() resolves.
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    await act(async () => {
      window.dispatchEvent(new CustomEvent(BUILD_MISMATCH_EVENT));
    });
    expect(state?.reason).toBe("mismatch");

    await act(async () => {
      resolveSlowCheck?.(new Response(JSON.stringify({ version: "1.202.0", build: "b2", highlights: [] })));
    });
    expect(state?.reason).toBe("mismatch");
  });
});
