// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentsPanel } from "@/components/workplane/AttachmentsPanel";
import { FontManagerPanel } from "@/components/workplane/FontManagerPanel";
import { IconTagPanel } from "@/components/workplane/IconTagPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("Async panel operations ignore stale results after unmount", () => {
  it("AttachmentsPanel does not call onChange or onNotice if unmounted while reading files", async () => {
    const onChange = vi.fn();
    const onNotice = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(AttachmentsPanel, {
      attachments: [],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice,
    })));
    cleanups.push(() => { host.remove(); });

    const buf = deferred<ArrayBuffer>();
    const file = new File(["hello"], "notes.txt", { type: "text/plain" });
    Object.defineProperty(file, "arrayBuffer", { value: () => buf.promise });

    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // Unmount before the async read finishes.
    act(() => root.unmount());

    buf.resolve(new TextEncoder().encode("hello").buffer);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });

    expect(onChange).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
  });

  it("IconTagPanel ignores an earlier file load that finishes after a newer file is chosen", async () => {
    const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test");
    const revokeUrl = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    cleanups.push(() => { createUrl.mockRestore(); revokeUrl.mockRestore(); });

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(IconTagPanel, {
      onClose: () => {},
      onCreate: async () => {},
    })));
    cleanups.push(() => { act(() => root.unmount()); host.remove(); });

    const first = deferred<string>();
    const second = deferred<string>();
    const svgA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const svgB = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8"/></svg>';
    const fileA = new File([svgA], "first.svg", { type: "image/svg+xml" });
    const fileB = new File([svgB], "second.svg", { type: "image/svg+xml" });
    Object.defineProperty(fileA, "text", { value: () => first.promise });
    Object.defineProperty(fileB, "text", { value: () => second.promise });

    const input = host.querySelector<HTMLInputElement>('[data-testid="icon-tag-file"]')!;
    Object.defineProperty(input, "files", { value: [fileA], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });

    Object.defineProperty(input, "files", { value: [fileB], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });

    // Second resolves first, then stale first fails — error must NOT overwrite the valid second file.
    second.resolve(svgB);
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
    first.reject(new Error("stale failure"));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });

    expect(host.querySelector(".icon-tag-error")).toBeNull();
    expect(host.textContent).toContain("second.svg");
  });

  it("FontManagerPanel does not call onNotice or onUse if unmounted while reading a font file", async () => {
    const onUse = vi.fn();
    const onNotice = vi.fn();
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(FontManagerPanel, {
      canApply: true,
      loadRuntime: async () => ({} as never),
      onUse,
      onNotice,
      onClose: () => {},
    })));
    cleanups.push(() => { host.remove(); });

    const buf = deferred<ArrayBuffer>();
    const file = new File([new Uint8Array([1, 2, 3])], "test.ttf", { type: "font/ttf" });
    Object.defineProperty(file, "arrayBuffer", { value: () => buf.promise });

    const input = host.querySelector<HTMLInputElement>("#font-manager-file")!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => { input.dispatchEvent(new Event("change", { bubbles: true })); });

    act(() => root.unmount());
    buf.reject(new Error("aborted"));
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });

    expect(onUse).not.toHaveBeenCalled();
    expect(onNotice).not.toHaveBeenCalled();
  });
});
