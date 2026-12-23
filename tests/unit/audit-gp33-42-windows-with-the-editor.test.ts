// @vitest-environment jsdom
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CommandPalette } from "@/components/workplane/CommandPalette";
import { DrawingDimensionsWindow } from "@/components/workplane/DrawingDimensionsWindow";
import { NewDesignFromSelectionDialog } from "@/components/workplane/NewDesignFromSelectionDialog";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { editorKeysHeld, editorWindowHome, modalHoldsKeys } from "@/lib/editorKeyTargets";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="40mm" height="20mm" viewBox="0 0 40 20"><path d="M2 2 H38 V18 H2 Z"/></svg>`;

describe("Audit gp33-42: windows drawn over the editor go with it when the start page comes", () => {
  let stage: HTMLDivElement;
  let root: Root;
  const editor = (inFront: boolean) => { stage.className = inFront ? "editor-stage active" : "editor-stage"; };
  const show = (element: ReactElement) => act(async () => { root.render(element); });
  const press = (key: string) => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
    act(() => { document.body.dispatchEvent(event); });
    return event.defaultPrevented;
  };
  beforeEach(() => {
    (globalThis as { ResizeObserver?: unknown }).ResizeObserver ??= class { observe() {} disconnect() {} };
    Element.prototype.scrollIntoView ??= () => undefined;
    (SVGElement.prototype as unknown as { getScreenCTM: () => unknown }).getScreenCTM = () => null;
    stage = document.body.appendChild(document.createElement("div"));
    editor(true);
    root = createRoot(stage.appendChild(document.createElement("div")));
  });
  afterEach(() => {
    act(() => root.unmount());
    stage.remove();
    vi.useRealTimers();
  });

  /** The start page has the keys to itself, and the window is back as it was. */
  const checkWindow = async (find: () => HTMLElement | null, closed: ReturnType<typeof vi.fn>) => {
    const open = find();
    expect(open).not.toBeNull();
    expect(stage.contains(open)).toBe(true);
    expect(modalHoldsKeys()).toBe(true);
    editor(false);
    expect(modalHoldsKeys()).toBe(false);
    // The editor's own keys stay held, as always behind the start page.
    expect(editorKeysHeld()).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    expect(press("Escape")).toBe(false);
    expect(press("Tab")).toBe(false);
    expect(closed).not.toHaveBeenCalled();
    editor(true);
    expect(find()).toBe(open);
    expect(modalHoldsKeys()).toBe(true);
  };
  const type = (field: HTMLInputElement, value: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

  it("the command search", async () => {
    const onClose = vi.fn();
    await show(createElement(CommandPalette, { commands: [], onClose }));
    const field = () => document.querySelector<HTMLInputElement>(".command-palette input")!;
    type(field(), "fillet");
    await checkWindow(() => document.querySelector(".command-palette"), onClose);
    expect(field().value).toBe("fillet");
    expect(press("Escape")).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("a new design from the selection", async () => {
    const onCancel = vi.fn();
    await show(createElement(NewDesignFromSelectionDialog, { initialName: "Box", count: 1, busy: false, onConfirm: vi.fn(), onCancel }));
    const field = () => document.querySelector<HTMLInputElement>("[data-testid='new-from-selection-input']")!;
    type(field(), "Lid of the box");
    await checkWindow(() => document.querySelector("[data-testid='new-from-selection-dialog']"), onCancel);
    expect(field().value).toBe("Lid of the box");
  });

  it("the dimensions of a drawing", async () => {
    const onClose = vi.fn();
    await show(createElement(DrawingDimensionsWindow, { load: async () => { throw new Error("Nothing to draw"); }, sourceKey: 1, dimensions: [], onChange: vi.fn(), onClose }));
    await checkWindow(() => document.querySelector("[data-testid='drawing-dimensions-window']"), onClose);
  });

  it("the tool insert's large picture", async () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    await show(createElement(ToolInsertPanel, { workspace: DEFAULT_WORKPLANE_WORKSPACE, onClose, onCreate: vi.fn() }));
    const input = stage.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = Object.defineProperty(new File([SVG], "tools.svg", { type: "image/svg+xml" }), "text", { value: async () => SVG });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => { vi.advanceTimersByTime(150); });
    act(() => stage.querySelector<HTMLButtonElement>('[data-testid="tool-insert-enlarge"]')!.click());
    await checkWindow(() => document.querySelector("[data-testid='tool-insert-large']"), onClose);
  });

  it("without a stage, the page is their home; no dialog of the editor is drawn past the stage", () => {
    stage.className = "";
    expect(editorWindowHome()).toBe(document.body);
    editor(false);
    expect(editorWindowHome()).toBe(stage);
    const folder = resolve(process.cwd(), "apps/web/src/components/workplane");
    const past = readdirSync(folder).filter((name) => name.endsWith(".tsx")).filter((name) => {
      const source = readFileSync(resolve(folder, name), "utf8");
      return source.split("createPortal(").slice(1).some((call) => {
        const target = /^\s*(document\.body|editorWindowHome\(\)),?$/m.exec(call);
        return target?.[1] === "document.body" && call.slice(0, target.index).includes('aria-modal="true"');
      });
    });
    expect(past).toEqual([]);
  });
});
