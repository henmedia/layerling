// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconTagPanel } from "@/components/workplane/IconTagPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
// The preview's object URL: Vitest 5.1.2 cannot read the bytes of a jsdom 31 Blob, and the test is about the create.
beforeEach(() => {
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:preview");
  vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
});
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.restoreAllMocks();
});

describe("Audit gp4-08c: IconTagPanel prevents duplicate create before busy renders", () => {
  it("invokes onCreate only once on two synchronous Enter presses", async () => {
    let resolveCreate!: () => void;
    const onCreate = vi.fn(() => new Promise<void>((resolve) => { resolveCreate = resolve; }));

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });
    act(() => root.render(createElement(IconTagPanel, { onClose: () => {}, onCreate })));

    const fileInput = host.querySelector<HTMLInputElement>('[data-testid="icon-tag-file"]')!;
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>';
    const file = new File([svg], "star.svg", { type: "image/svg+xml" });
    Object.defineProperty(file, "text", { value: async () => svg });

    await act(async () => {
      Object.defineProperty(fileInput, "files", { value: [file], configurable: true });
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    const widthInput = host.querySelector<HTMLInputElement>('.icon-tag-width input[type="text"]')!;
    expect(widthInput).not.toBeNull();

    // Two synchronous Enter presses before React re-renders with busy=true
    act(() => {
      widthInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      widthInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onCreate).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate();
      await Promise.resolve();
    });
  });
});
