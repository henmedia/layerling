// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const { parseMock } = vi.hoisted(() => ({
  parseMock: vi.fn<(file: File) => Promise<number[][] | null>>(),
}));

vi.mock("@/lib/pattiesMotif", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/pattiesMotif")>();
  return { ...original, pattiesMotifFromFile: parseMock };
});

import { PattiesMotifLoader } from "@/components/workplane/PattiesMotifLoader";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  parseMock.mockReset();
});

function mount(onLoaded: (loops: number[][]) => void) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(PattiesMotifLoader, { onLoaded })));
  return host.querySelector<HTMLInputElement>('[data-testid="patties-motif-file"]')!;
}

function pickFile(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  act(() => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("PattiesMotifLoader async guards", () => {
  it("ignores stale resolution when a second file finishes before the first", async () => {
    const first = deferred<number[][] | null>();
    const second = deferred<number[][] | null>();
    parseMock.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    const onLoaded = vi.fn();
    const input = mount(onLoaded);

    pickFile(input, new File(["a"], "first.png", { type: "image/png" }));
    pickFile(input, new File(["b"], "second.svg", { type: "image/svg+xml" }));

    const secondLoops = [[0, 0, 1, 0, 0, 1]];
    await act(async () => {
      second.resolve(secondLoops);
      await second.promise;
    });
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(onLoaded).toHaveBeenLastCalledWith(secondLoops);
    expect(host!.querySelector('[role="alert"]')).toBeNull();

    // First (stale) file resolves as failure: must not overwrite second file or show alert.
    await act(async () => {
      first.resolve(null);
      await first.promise;
    });
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(host!.querySelector('[role="alert"]')).toBeNull();
  });

  it("does not invoke onLoaded after unmount", async () => {
    const pending = deferred<number[][] | null>();
    parseMock.mockReturnValueOnce(pending.promise);
    const onLoaded = vi.fn();
    const input = mount(onLoaded);

    pickFile(input, new File(["a"], "slow.png", { type: "image/png" }));
    act(() => root!.unmount());
    root = null;

    await act(async () => {
      pending.resolve([[0, 0, 1, 0, 0, 1]]);
      await pending.promise;
    });
    expect(onLoaded).not.toHaveBeenCalled();
  });

  it("sets failed state if pattiesMotifFromFile rejects", async () => {
    parseMock.mockRejectedValueOnce(new Error("read failed"));
    const onLoaded = vi.fn();
    const input = mount(onLoaded);

    await act(async () => {
      pickFile(input, new File(["x"], "bad.svg", { type: "image/svg+xml" }));
      await Promise.resolve();
    });
    expect(onLoaded).not.toHaveBeenCalled();
    expect(host!.querySelector('[role="alert"]')).not.toBeNull();
  });
});
