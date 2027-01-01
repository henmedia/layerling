// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PlateBar } from "@/components/workplane/PlateBar";
import { SelectionSetsSection } from "@/components/workplane/SelectionSetsSection";
import { missingForTool, type SelectionFacts } from "@/components/workplane/SecondaryToolbar";
import { MESSAGES_EN } from "@/lib/messages.en";

/*
 * Antigravity round 35, fork G: rename fields keep the old name on Escape even when the browser fires blur as the field
 * goes away (34 did not hold: React does not dispatch events while it commits), the body lock named on
 * greyed-out tools (31), Escape used up by an opened toolbar group or the backup note (35.1), the two questions that
 * now move and trap the keyboard (35.2), the double click left to more tools (35.4) and the lasso span without spreads (16).
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;
const originalRemoveChild = Node.prototype.removeChild;

beforeEach(() => {
  // Chrome fires blur on a focused field the moment it is taken out of the page; jsdom does not. Done here as Chrome does it.
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child instanceof HTMLElement && child.ownerDocument.activeElement === child) {
      child.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      child.dispatchEvent(new FocusEvent("blur"));
    }
    return originalRemoveChild.call(this, child) as T;
  };
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  Node.prototype.removeChild = originalRemoveChild;
  container?.remove();
  container = null;
  root = null;
});

function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function press(input: HTMLInputElement, key: string) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => {
    input.dispatchEvent(event);
  });
  return event;
}

describe("a rename field closed with Escape", () => {
  it("keeps the plate's old name", () => {
    const renamed: string[] = [];
    const noop = () => {};
    act(() => {
      root!.render(createElement(PlateBar, {
        plates: [{ label: "Plate 1: Lid", name: "Lid" }, { label: "Plate 2", name: "" }] as never,
        active: 0, selectionCount: 0, perRow: 0, onPerRow: noop, onSelect: noop, onAdd: noop, onShowAll: noop,
        onSelectBodies: noop, onRename: (_index: number, name: string) => renamed.push(name), onMove: noop, onRemove: noop,
        onArrange: noop, onExport: noop, onClose: noop,
      }));
    });
    const tab = container!.querySelector<HTMLElement>("[role=tab]")!;
    act(() => {
      tab.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
    });
    const input = container!.querySelector<HTMLInputElement>("input.plate-bar-rename");
    expect(input).not.toBeNull();
    act(() => input!.focus());
    typeInto(input!, "Wrong name");
    press(input!, "Escape");
    expect(container!.querySelector("input.plate-bar-rename")).toBeNull();
    expect(renamed).toEqual([]);
  });

  it("still saves with Enter and on leaving the field", () => {
    const renamed: string[] = [];
    act(() => {
      root!.render(createElement(SelectionSetsSection, {
        sets: [{ name: "Screws", ids: ["a"] }] as never, shapes: [{ id: "a" }], selectedIds: [], renaming: "Screws",
        onSave: () => {}, onSelect: () => {}, onRename: (_name: string, next: string) => renamed.push(next), onRemove: () => {},
      }));
    });
    let input = container!.querySelector<HTMLInputElement>("input.outliner-set-input")!;
    act(() => input.focus());
    typeInto(input, "Dropped");
    press(input, "Escape");
    expect(container!.querySelector("input.outliner-set-input")).toBeNull();
    expect(renamed).toEqual([]);

    // Opened again: Enter saves.
    act(() => {
      root!.render(createElement(SelectionSetsSection, {
        sets: [{ name: "Screws", ids: ["a"] }] as never, shapes: [{ id: "a" }], selectedIds: [], renaming: null,
        onSave: () => {}, onSelect: () => {}, onRename: (_name: string, next: string) => renamed.push(next), onRemove: () => {},
      }));
    });
    act(() => {
      root!.render(createElement(SelectionSetsSection, {
        sets: [{ name: "Screws", ids: ["a"] }] as never, shapes: [{ id: "a" }], selectedIds: [], renaming: "Screws",
        onSave: () => {}, onSelect: () => {}, onRename: (_name: string, next: string) => renamed.push(next), onRemove: () => {},
      }));
    });
    input = container!.querySelector<HTMLInputElement>("input.outliner-set-input")!;
    act(() => input.focus());
    typeInto(input, "Bolts");
    press(input, "Enter");
    expect(renamed).toEqual(["Bolts"]);
  });
});

describe("a greyed-out tool on a part of locked shape", () => {
  const nothing: SelectionFacts = { count: 0, locked: false, hasGroup: false, isMesh: false, loftable: false };
  it("names the shape lock where it is all that is missing", () => {
    expect(missingForTool({ id: "fillet", enabled: false, needs: "oneBody" }, false, { ...nothing, count: 1, bodyLocked: true }))
      .toBe(MESSAGES_EN["status.shapeLockRefused"]);
    // The plain lock still comes first, and what else is missing is still named.
    expect(missingForTool({ id: "fillet", enabled: false, needs: "oneBody" }, false, { ...nothing, count: 1, locked: true, bodyLocked: true }))
      .toBe(MESSAGES_EN["editor.needs.locked"]);
    expect(missingForTool({ id: "fillet", enabled: false, needs: "oneBody" }, false, { ...nothing, count: 3, bodyLocked: true }))
      .toBe(MESSAGES_EN["editor.needs.oneBody"]);
  });
});

describe("sources", () => {
  const src = (path: string) => readFileSync(join(__dirname, "../../apps/web/src", path), "utf8");

  it("uses up an Escape that closes an opened toolbar group or the backup note", () => {
    const collapse = src("components/workplane/useToolbarCollapse.ts");
    expect(collapse).toContain('if (!more && !content.querySelector(".toolbar-section[data-open]")) return;');
    expect(collapse).toContain("markEscapeHandled(event);");
    expect(src("components/DesignTabs.tsx")).toContain("markEscapeHandled(event);");
  });

  it("moves the two questions and keeps their keys", () => {
    for (const path of ["components/HeightColoursQuestion.tsx", "components/WorkplaneViewport.tsx"]) {
      const code = src(path);
      expect(code).toContain("useModalDialog(dialogRef");
      expect(code).toContain("{...movable.handleProps}");
    }
  });

  it("leaves the double click to the tape, section, mould, workplane and carrying modes", () => {
    const viewport = src("components/WorkplaneViewport.tsx");
    const start = viewport.indexOf("const toolBlocksDoubleClick");
    const body = viewport.slice(start, viewport.indexOf(");", start));
    for (const ref of ["tapeDeleteModeRef", "tapeMoveModeRef", "sectionMeasureModeRef", "openingPick", "workplaneModeRef", "faceSketchPickRef", "cruiseAssetRef", "carryIdsRef"]) {
      expect(body).toContain(ref);
    }
  });

  it("works out the lasso's span without spreading its points", () => {
    expect(src("components/WorkplaneViewport.tsx")).not.toContain("Math.max(...xs)");
  });
});
