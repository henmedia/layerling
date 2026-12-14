// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QrCodePanel } from "@/components/workplane/QrCodePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function setTextarea(el: HTMLTextAreaElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
  setter.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("QrCodePanel async create guards", () => {
  it("prevents duplicate concurrent onCreate calls and settles safely after unmount", async () => {
    let rejectCreate!: (reason: unknown) => void;
    const onCreate = vi.fn(() => new Promise<void>((_resolve, reject) => { rejectCreate = reject; }));

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(QrCodePanel, { onClose: () => {}, onCreate })));
    cleanups.push(() => {
      host.remove();
    });

    const textarea = host.querySelector<HTMLTextAreaElement>('[data-testid="qr-code-text"]')!;
    act(() => setTextarea(textarea, "https://layerling.com"));

    // Two rapid Enter presses in the same tick must only call onCreate once.
    act(() => {
      textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    });
    expect(onCreate).toHaveBeenCalledTimes(1);

    // Unmount while onCreate is still pending, then reject it: no state update error should occur.
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    cleanups.push(() => errorSpy.mockRestore());

    act(() => root.unmount());
    await act(async () => {
      rejectCreate(new Error("cancelled"));
      await Promise.resolve();
    });
    expect(errorSpy).not.toHaveBeenCalled();
  });
});
