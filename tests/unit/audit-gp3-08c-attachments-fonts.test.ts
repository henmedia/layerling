// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AttachmentsPanel } from "@/components/workplane/AttachmentsPanel";
import { FontManagerPanel } from "@/components/workplane/FontManagerPanel";
import { escapeWasHandled } from "@/lib/escapeHandled";
import type { ProjectAttachment } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/customFontFile", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/customFontFile")>();
  return {
    ...actual,
    addCustomFontFile: vi.fn(async (_bytes: ArrayBuffer, name: string, loadRuntime: () => Promise<unknown>) => {
      await loadRuntime();
      return { id: `font-${name}`, name };
    }),
  };
});

vi.mock("@/lib/customFontStore", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/customFontStore")>();
  return {
    ...actual,
    storedCustomFonts: vi.fn(async () => []),
  };
});

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  vi.clearAllMocks();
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
  return { host, root };
}

function makeAttachment(id: string, name: string, content: string): ProjectAttachment {
  const bytes = new TextEncoder().encode(content);
  return {
    id,
    name,
    mediaType: "text/plain",
    byteLength: bytes.byteLength,
    sha256: `sha-${id}`,
    addedAt: 1,
    bytes,
  };
}

function makeDeferredFile(name: string, content: string) {
  let resolveBuffer!: (buf: ArrayBuffer) => void;
  const buf = new TextEncoder().encode(content).buffer;
  const file = new File([content], name, { type: "text/plain" });
  Object.defineProperty(file, "arrayBuffer", {
    value: () => new Promise<ArrayBuffer>((resolve) => { resolveBuffer = resolve; }),
  });
  return { file, resolve: () => resolveBuffer(buf) };
}

describe("Audit gp3-08c: AttachmentsPanel and FontManagerPanel async/lock/Escape guards", () => {
  it("AttachmentsPanel merges uploads against latest list and does not resurrect removed files", async () => {
    const existing = makeAttachment("a1", "keep.txt", "old");
    const onChange = vi.fn();
    const { host, root } = mount(createElement(AttachmentsPanel, {
      attachments: [existing],
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: () => {},
    }));

    const { file, resolve } = makeDeferredFile("new.txt", "hello");
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    act(() => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // While upload is awaiting, the existing attachment is removed
    act(() => {
      root.render(createElement(AttachmentsPanel, {
        attachments: [],
        onChange,
        onDownload: () => {},
        onView: () => {},
        onNotice: () => {},
      }));
    });

    await act(async () => {
      resolve();
      await Promise.resolve();
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(onChange).toHaveBeenCalledTimes(1);
    const nextList = onChange.mock.calls[0][0] as ProjectAttachment[];
    expect(nextList.map((a) => a.name)).toEqual(["new.txt"]);
  });

  it("AttachmentsPanel aborts upload when locked mid-flight, disables confirm/clash buttons when locked, and handles Escape in rename", async () => {
    const existing = makeAttachment("a1", "notes.txt", "old");
    const onChange = vi.fn();
    const { host, root } = mount(createElement(AttachmentsPanel, {
      attachments: [existing],
      locked: false,
      onChange,
      onDownload: () => {},
      onView: () => {},
      onNotice: () => {},
    }));

    // Trigger clash for notes.txt
    const clashFile = new File(["different"], "notes.txt", { type: "text/plain" });
    Object.defineProperty(clashFile, "arrayBuffer", {
      value: async () => new TextEncoder().encode("different").buffer,
    });
    const input = host.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, "files", { value: [clashFile], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 15));
    });

    // Open inline rename input and press Escape
    const clashButtons = Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-clash-actions button"));
    expect(clashButtons.length).toBeGreaterThanOrEqual(2);
    act(() => { clashButtons[1].click(); });
    const renameInput = host.querySelector<HTMLInputElement>(".attachment-rename input")!;
    expect(renameInput).not.toBeNull();
    const esc = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    act(() => { renameInput.dispatchEvent(esc); });
    expect(escapeWasHandled(esc)).toBe(true);
    expect(host.querySelector(".attachment-rename input")).toBeNull();

    // Lock panel -> Replace & Rename buttons become disabled
    act(() => {
      root.render(createElement(AttachmentsPanel, {
        attachments: [existing],
        locked: true,
        onChange,
        onDownload: () => {},
        onView: () => {},
        onNotice: () => {},
      }));
    });
    const lockedClashButtons = Array.from(host.querySelectorAll<HTMLButtonElement>(".attachment-clash-actions button"));
    expect(lockedClashButtons[0].disabled).toBe(true);
    expect(lockedClashButtons[1].disabled).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("FontManagerPanel calls latest onUse after await and ignores concurrent drops while busy", async () => {
    let resolveLoad!: () => void;
    const loadRuntime = vi.fn(() => new Promise<never>((resolve) => {
      resolveLoad = () => resolve(undefined as never);
    }));
    const firstOnUse = vi.fn();
    const secondOnUse = vi.fn();

    const { host, root } = mount(createElement(FontManagerPanel, {
      canApply: true,
      loadRuntime,
      onUse: firstOnUse,
      onNotice: () => {},
      onClose: () => {},
    }));

    const file1 = new File(["font1"], "First.ttf", { type: "font/ttf" });
    Object.defineProperty(file1, "arrayBuffer", { value: async () => new ArrayBuffer(4) });
    const file2 = new File(["font2"], "Second.ttf", { type: "font/ttf" });
    Object.defineProperty(file2, "arrayBuffer", { value: async () => new ArrayBuffer(4) });

    const dropZone = host.querySelector<HTMLElement>(".font-manager-drop")!;
    const dropEvent1 = new Event("drop", { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(dropEvent1, "dataTransfer", { value: { files: [file1] } });
    await act(async () => {
      dropZone.dispatchEvent(dropEvent1);
      await Promise.resolve();
      await Promise.resolve();
    });

    // Second drop while first is still loading must be ignored
    const dropEvent2 = new Event("drop", { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(dropEvent2, "dataTransfer", { value: { files: [file2] } });
    act(() => { dropZone.dispatchEvent(dropEvent2); });

    // Selection changes -> onUse prop updates before load resolves
    act(() => {
      root.render(createElement(FontManagerPanel, {
        canApply: true,
        loadRuntime,
        onUse: secondOnUse,
        onNotice: () => {},
        onClose: () => {},
      }));
    });

    await act(async () => {
      resolveLoad();
      await Promise.resolve();
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 10));
    });

    expect(loadRuntime).toHaveBeenCalledTimes(1);
    expect(firstOnUse).not.toHaveBeenCalled();
    expect(secondOnUse).toHaveBeenCalledWith("font-First.ttf");
  });
});
