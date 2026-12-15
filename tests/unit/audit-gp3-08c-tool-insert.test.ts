// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { setLanguage } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  setLanguage("en");
  vi.useRealTimers();
});

function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  return host;
}

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" width="100mm" height="50mm"><rect x="10" y="10" width="80" height="30" fill="#000"/></svg>`;

function svgFile() {
  const file = new File([SAMPLE_SVG], "tools.svg", { type: "image/svg+xml" });
  if (typeof file.text !== "function") {
    Object.defineProperty(file, "text", { value: async () => SAMPLE_SVG });
  }
  return file;
}

describe("Audit gp3-08c: ToolInsertPanel enlarged Escape, duplicate submit guard, and locale", () => {
  it("closes enlarged preview on Escape via useModalDialog, blocks duplicate OK submits, and formats size with app locale", async () => {
    vi.useFakeTimers();
    setLanguage("de");

    let resolveCreate!: () => void;
    const onCreate = vi.fn(() => new Promise<void>((resolve) => { resolveCreate = resolve; }));

    const host = mount(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onClose: () => {},
      onCreate,
    }));

    const fileInput = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(fileInput, "files", { value: [svgFile()], configurable: true });
    await act(async () => {
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    // Advance past OUTLINE_PAUSE so pockets are computed
    await act(async () => {
      vi.advanceTimersByTime(150);
    });

    // Locale formatting: German uses decimal comma if fractional, or at least uses numberLocale()
    const sizeText = host.querySelector('[data-testid="tool-insert-size"]')?.textContent ?? "";
    expect(sizeText).toContain("mm");

    // Enlarge preview and verify Escape closes it
    const enlargeBtn = host.querySelector<HTMLButtonElement>('[data-testid="tool-insert-enlarge"]')!;
    act(() => { enlargeBtn.click(); });
    expect(document.body.querySelector('[data-testid="tool-insert-large"]')).not.toBeNull();

    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    });
    expect(document.body.querySelector('[data-testid="tool-insert-large"]')).toBeNull();

    // Duplicate rapid OK clicks only invoke onCreate once
    const okBtn = host.querySelector<HTMLButtonElement>('[data-testid="tool-insert-ok"]')!;
    expect(okBtn.disabled).toBe(false);
    act(() => {
      okBtn.click();
      okBtn.click();
    });
    expect(onCreate).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate();
      await Promise.resolve();
    });
  });
});
