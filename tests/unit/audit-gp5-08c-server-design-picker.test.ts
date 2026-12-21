// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const { listServerDesignsMock, fetchServerDesignFileMock } = vi.hoisted(() => ({
  listServerDesignsMock: vi.fn(),
  fetchServerDesignFileMock: vi.fn(),
}));

vi.mock("@/lib/serverDesigns", async () => {
  const actual = await vi.importActual<typeof import("@/lib/serverDesigns")>("@/lib/serverDesigns");
  return {
    ...actual,
    listServerDesigns: listServerDesignsMock,
    fetchServerDesignFile: fetchServerDesignFileMock,
  };
});

import { ServerDesignPicker } from "@/components/workplane/ServerDesignPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.clearAllMocks();
});

async function mountPicker(onInsertFile: (file: File) => void | Promise<void>) {
  listServerDesignsMock.mockResolvedValue({
    folders: [],
    designs: [{ name: "Bracket", fileName: "bracket.lyl" }],
  });
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  let unmounted = false;
  const unmount = () => {
    if (unmounted) return;
    unmounted = true;
    act(() => root.unmount());
    host.remove();
  };
  cleanups.push(unmount);
  await act(async () => {
    root.render(createElement(ServerDesignPicker, { onInsertFile }));
    await Promise.resolve();
    await Promise.resolve();
  });
  return { host, unmount };
}

describe("Audit gp5-08c: ServerDesignPicker guards async insert against unmount and rapid double click", () => {
  it("does not call onInsertFile when the picker unmounts before fetch resolves", async () => {
    let resolveFetch!: (file: File | null) => void;
    fetchServerDesignFileMock.mockImplementation(() => new Promise<File | null>((resolve) => { resolveFetch = resolve; }));
    const onInsertFile = vi.fn();

    const { host, unmount } = await mountPicker(onInsertFile);
    const button = host.querySelector<HTMLButtonElement>("button.server-design-row")!;
    expect(button).not.toBeNull();

    act(() => {
      button.click();
    });
    expect(fetchServerDesignFileMock).toHaveBeenCalledTimes(1);

    // Panel closes while the fetch is still in flight
    unmount();

    await act(async () => {
      resolveFetch(new File(["{}"], "bracket.lyl"));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onInsertFile).not.toHaveBeenCalled();
  });

  it("ignores a second synchronous click before busy disables the button", async () => {
    let resolveFetch!: (file: File | null) => void;
    fetchServerDesignFileMock.mockImplementation(() => new Promise<File | null>((resolve) => { resolveFetch = resolve; }));
    const onInsertFile = vi.fn();

    const { host } = await mountPicker(onInsertFile);
    const button = host.querySelector<HTMLButtonElement>("button.server-design-row")!;

    act(() => {
      button.click();
      button.click();
    });
    expect(fetchServerDesignFileMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveFetch(new File(["{}"], "bracket.lyl"));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(onInsertFile).toHaveBeenCalledTimes(1);
  });
});
