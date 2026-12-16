// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MyShapesSection } from "@/components/workplane/MyShapesSection";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function mountSection(overrides: Partial<Parameters<typeof MyShapesSection>[0]> = {}) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(createElement(MyShapesSection, {
    shapes: [],
    folders: [],
    serverAvailable: false,
    canSave: true,
    defaultName: "Bracket",
    onInsert: () => {},
    onSave: async () => true,
    onRename: () => {},
    onDelete: () => {},
    onMoveToServer: () => {},
    onMoveToFolder: () => {},
    onCreateFolder: async () => "f1",
    onRenameFolder: async () => null,
    onDeleteFolder: () => {},
    onBackup: () => {},
    onLoad: () => {},
    onShown: () => {},
    onDragDone: () => {},
    ...overrides,
  })));
  return host;
}

describe("Audit gp5-08c: MyShapesSection prevents duplicate submit before saving renders", () => {
  it("calls onSave only once on two synchronous form submits", async () => {
    let resolveSave!: (ok: boolean) => void;
    const onSave = vi.fn(() => new Promise<boolean>((resolve) => { resolveSave = resolve; }));
    const host = mountSection({ onSave });

    const startSaveButton = host.querySelector<HTMLButtonElement>(".my-shapes-save-button")!;
    act(() => { startSaveButton.click(); });

    const form = host.querySelector<HTMLFormElement>("form.my-shapes-name-form")!;
    expect(form).not.toBeNull();

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onSave).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSave(true);
      await Promise.resolve();
    });
  });

  it("calls onCreateFolder only once on two synchronous form submits", async () => {
    let resolveCreate!: (id: string | null) => void;
    const onCreateFolder = vi.fn(() => new Promise<string | null>((resolve) => { resolveCreate = resolve; }));
    const host = mountSection({ onCreateFolder });

    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>(".my-shapes-icon-button"));
    // New folder button is the second icon button (after sort)
    const newFolderButton = buttons[1]!;
    act(() => { newFolderButton.click(); });

    const input = host.querySelector<HTMLInputElement>("#my-shape-folder-name")!;
    expect(input).not.toBeNull();
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "Clips");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const form = host.querySelector<HTMLFormElement>("form.my-shapes-name-form")!;
    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    expect(onCreateFolder).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveCreate("f1");
      await Promise.resolve();
    });
  });
});
