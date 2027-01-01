// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import manifoldModule from "manifold-3d";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DrillJigPanel } from "@/components/workplane/DrillJigPanel";
import { LightLettersPanel } from "@/components/workplane/LightLettersPanel";
import { ShadePhotosCard } from "@/components/workplane/ShadePhotosCard";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { DEFAULT_DRILL_JIG } from "@/lib/drillJig";
import { t } from "@/lib/i18n";
import { LIGHT_LETTERS_DEFAULTS, type LightLettersRecord } from "@/lib/lightLetters";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { normalizeVaseSettings } from "@/lib/vaseSettings";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Element.prototype.scrollIntoView ??= () => {};

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (original) => ({ ...(await original<typeof import("@/lib/editorMeshCore")>()), getManifoldRuntime: () => kernel.runtime }));

beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => {
    runtime.setup();
    rememberManifoldRuntime(runtime);
    return runtime;
  });
  await kernel.runtime;
});

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
  localStorage.clear();
});

function mountNode(element: React.ReactElement) {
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

describe("GP52-18 accessibility & keyboard fixes", () => {
  it("LightLettersPanel handles stop Arrow and Delete/Backspace from reaching window and ignore Alt/Ctrl/Meta", async () => {
    const record: LightLettersRecord = {
      settings: { ...LIGHT_LETTERS_DEFAULTS, source: "outline", cable: "first", mount: "screws" },
      outline: { rings: [[[0, -40], [40, 40], [-40, 40]]] },
    };
    const host = mountNode(createElement(LightLettersPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      editing: { id: "sign-1", record },
      selection: null,
      onTakeSelection: async () => record.outline!,
      onClose: () => {},
      onCreate: async () => "sign-1",
    }));

    // Wait for the debounced plan to render the SVG preview and handles.
    await act(async () => {
      await new Promise((resolveTimer) => setTimeout(resolveTimer, 200));
    });

    const handle = host.querySelector<SVGCircleElement>("[data-testid^='light-letters-handle-']");
    expect(handle).not.toBeNull();
    const svg = handle!.ownerSVGElement;
    expect(svg).not.toBeNull();

    const leaked: string[] = [];
    const onWindowKey = (event: KeyboardEvent) => {
      leaked.push(event.key);
    };
    window.addEventListener("keydown", onWindowKey);
    cleanups.push(() => window.removeEventListener("keydown", onWindowKey));

    act(() => {
      handle!.focus();
      handle!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }));
    });
    expect(leaked).toEqual([]);

    // Alt+ArrowRight must not be hijacked as a handle move.
    const cxBeforeAlt = handle!.getAttribute("cx");
    act(() => {
      handle!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", altKey: true, bubbles: true, cancelable: true }));
    });
    expect(handle!.getAttribute("cx")).toBe(cxBeforeAlt);

    leaked.length = 0;
    act(() => {
      handle!.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
    });
    expect(leaked).toEqual([]);
    // After deleting the handle, focus stays on the preview SVG so a second Delete does not reach the 3D scene.
    expect(document.activeElement).toBe(svg);
    act(() => {
      svg!.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true, cancelable: true }));
    });
    expect(leaked).toEqual([]);
  });

  it("ShadePhotosCard announces blocker warnings as alerts and exposes the disabled reason on start/sample buttons", () => {
    const blockedVase = normalizeVaseSettings({ lamp: "keine" });
    const host = mountNode(createElement(ShadePhotosCard, {
      id: "shade-1",
      vase: blockedVase,
      frame: { width: 140, depth: 140, height: 180 },
      rows: null,
      photoRows: () => null,
      moreRows: null,
      disabled: false,
      open: true,
      onOpenChange: () => {},
      onChange: () => {},
      onInteractionActiveChange: () => {},
      formatLength: (mm) => `${mm} mm`,
    }));

    const blocker = host.querySelector<HTMLElement>("[data-testid='shade-blocked']");
    expect(blocker).not.toBeNull();
    expect(blocker!.getAttribute("role")).toBe("alert");
    expect(blocker!.id).toBeTruthy();

    const startBtn = host.querySelector<HTMLButtonElement>("[data-testid='shade-start']");
    const sampleBtn = host.querySelector<HTMLButtonElement>("[data-testid='shade-sample']");
    expect(startBtn?.disabled).toBe(true);
    expect(sampleBtn?.disabled).toBe(true);
    expect(startBtn?.getAttribute("aria-describedby")).toBe(blocker!.id);
    expect(sampleBtn?.getAttribute("aria-describedby")).toBe(blocker!.id);
    expect(startBtn?.getAttribute("title")).toBe(t("shade.blocked.lamp"));
    expect(sampleBtn?.getAttribute("title")).toBe(t("shade.blocked.lamp"));
  });

  it("DrillJigPanel explains why the Center button is disabled when no face center is available", () => {
    const host = mountNode(createElement(DrillJigPanel, {
      targetName: "Box",
      ready: true,
      busy: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      source: "spots",
      holeSizes: [],
      holeSize: null,
      coordinates: { x: 10, y: 10 },
      extent: { width: 40, height: 40 },
      corner: "bottomLeft",
      centerAvailable: false,
      several: null,
      settings: DEFAULT_DRILL_JIG,
      plan: null,
      count: 1,
      onSource: () => {},
      onHoleSize: () => {},
      onCoordinates: () => {},
      onCorner: () => {},
      onCenter: () => {},
      onSettings: () => {},
      onSize: () => {},
      onRepick: () => {},
      onApply: () => {},
      onCancel: () => {},
    }));

    const centerBtn = Array.from(host.querySelectorAll("button")).find((btn) => btn.textContent === t("threadInsert.center"));
    expect(centerBtn).toBeDefined();
    expect(centerBtn!.disabled).toBe(true);
    expect(centerBtn!.getAttribute("title")).toBe(t("threadInsert.centerNone"));
    const describedId = centerBtn!.getAttribute("aria-describedby");
    expect(describedId).toBeTruthy();
    expect(host.querySelector(`#${CSS.escape(describedId!)}`)?.textContent).toBe(t("threadInsert.centerNone"));
  });

  it("ToolInsertPanel preset name input ignores Enter during IME composition", () => {
    const host = mountNode(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onClose: () => {},
      onCreate: async () => "insert-1",
    }));

    const input = host.querySelector<HTMLInputElement>("[data-testid='tool-insert-preset-name']");
    const select = host.querySelector<HTMLSelectElement>("[data-testid='tool-insert-preset']");
    expect(input).not.toBeNull();
    expect(select).not.toBeNull();

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    act(() => {
      setter.call(input!, "Workshop");
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const composingEnter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    Object.defineProperty(composingEnter, "isComposing", { value: true });
    act(() => {
      input!.dispatchEvent(composingEnter);
    });
    expect(Array.from(select!.options).some((opt) => opt.textContent === "Workshop")).toBe(false);

    const normalEnter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    act(() => {
      input!.dispatchEvent(normalEnter);
    });
    expect(normalEnter.defaultPrevented).toBe(true);
    expect(Array.from(select!.options).some((opt) => opt.textContent === "Workshop")).toBe(true);
  });

  it("globals.css sizes new controls for touch screens under @media (pointer: coarse)", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");
    const coarseBlocks = Array.from(css.matchAll(/@media\s*\(pointer:\s*coarse\)\s*\{([\s\S]*?)\n\}/g), (m) => m[1]).join("\n");
    expect(coarseBlocks).toContain(".rotation-edit .rotation-direction");
    expect(coarseBlocks).toContain(".bed-overhang-move");
    expect(coarseBlocks).toContain(".bed-overhang-dismiss");
    expect(coarseBlocks).toContain(".tool-insert-preset-row");
    expect(coarseBlocks).toContain(".light-letters-places button");
    expect(coarseBlocks).toContain(".edge-modifier-check");
    expect(coarseBlocks).toContain(".qr-code-check");
  });
});
