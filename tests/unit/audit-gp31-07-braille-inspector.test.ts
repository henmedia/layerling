// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { BrailleGrade2Translation } from "@/lib/braille";

type Deferred<T> = {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (err: Error) => void;
};

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (err: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const pendingTranslations: Array<{ text: string; defer: Deferred<BrailleGrade2Translation> }> = [];
let loadedFlag = false;

vi.mock("@/lib/brailleLiblouis", () => ({
  isLiblouisLoaded: () => loadedFlag,
  onLiblouisReady: () => () => {},
  loadLiblouis: () => Promise.resolve(),
  translateBrailleGrade2Sync: () => null,
  translateBrailleGrade2: (text: string) => {
    const defer = deferred<BrailleGrade2Translation>();
    pendingTranslations.push({ text, defer });
    return defer.promise;
  },
}));

import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
  pendingTranslations.length = 0;
  loadedFlag = false;
});

function makeBrailleShape(fields: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "braille")!;
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
}

function renderInspector(shape: WorkplaneShape, onUpdate: (patch: Partial<WorkplaneShape>) => void) {
  if (!container) {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  }
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
    }));
  });
  return container!;
}

function selectGrade(panel: HTMLElement, grade: "grade1" | "grade2") {
  const select = panel.querySelector<HTMLSelectElement>(".select-property select")!;
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!;
    setter.call(select, grade);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function typeBrailleText(panel: HTMLElement, text: string) {
  const textarea = panel.querySelector<HTMLTextAreaElement>(".text-property textarea")!;
  act(() => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!;
    setter.call(textarea, text);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Audit gp31-07: ShapeInspector slow-network Grade 2 races", () => {
  it("cancels an in-flight Grade 2 translation when the inspector unmounts", async () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = makeBrailleShape({ brailleText: "necessary", brailleGrade: "grade1" });
    const panel = renderInspector(shape, (patch) => patches.push(patch));

    selectGrade(panel, "grade2");
    expect(pendingTranslations).toHaveLength(1);

    // User deselects the shape or switches project while liblouis is still loading.
    act(() => root!.unmount());
    root = null;

    await act(async () => {
      pendingTranslations[0].defer.resolve({ cells: "\u281D\u2811\u2809", skipped: [] });
      await Promise.resolve();
    });

    expect(patches).toEqual([]);
  });

  it("does not overwrite an Undo or external text edit that happened while Grade 2 was loading", async () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = makeBrailleShape({ id: "braille-undo", brailleText: "Beta", brailleGrade: "grade1" });
    const panel = renderInspector(shape, (patch) => patches.push(patch));

    selectGrade(panel, "grade2");
    expect(pendingTranslations).toHaveLength(1);
    expect(pendingTranslations[0].text).toBe("Beta");

    // User presses Undo before liblouis finishes: same shape.id, reverted brailleText.
    renderInspector({ ...shape, brailleText: "Alpha" }, (patch) => patches.push(patch));

    await act(async () => {
      pendingTranslations[0].defer.resolve({ cells: "\u2820\u2803\u2811\u281E\u2801", skipped: [] });
      await Promise.resolve();
    });

    expect(patches).toEqual([]);
  });

  it("keeps the pending Grade 2 choice when the user types new text while liblouis is still loading", async () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = makeBrailleShape({ brailleText: "Braille", brailleGrade: "grade1" });
    const panel = renderInspector(shape, (patch) => patches.push(patch));

    selectGrade(panel, "grade2");
    expect(pendingTranslations).toHaveLength(1);

    // While liblouis is still loading, user edits text; must stay Grade 2 instead of silently committing Grade 1.
    typeBrailleText(panel, "necessary");
    expect(patches).toEqual([]);
    expect(pendingTranslations).toHaveLength(2);
    expect(pendingTranslations[1].text).toBe("necessary");

    await act(async () => {
      pendingTranslations[0].defer.resolve({ cells: "\u2820\u2803\u2817\u2807", skipped: [] });
      pendingTranslations[1].defer.resolve({ cells: "\u281D\u2811\u2809", skipped: [] });
      await Promise.resolve();
    });

    expect(patches).toHaveLength(1);
    expect(patches[0].brailleGrade).toBe("grade2");
    expect(patches[0].brailleText).toBe("necessary");
    expect(patches[0].brailleCells).toBe("\u281D\u2811\u2809");
  });

  it("still applies a normal async Grade 2 switch and reports load errors", async () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const shape = makeBrailleShape({ brailleText: "necessary", brailleGrade: "grade1" });
    const panel = renderInspector(shape, (patch) => patches.push(patch));

    selectGrade(panel, "grade2");
    await act(async () => {
      pendingTranslations[0].defer.resolve({ cells: "\u281D\u2811\u2809", skipped: [] });
      await Promise.resolve();
    });
    expect(patches).toHaveLength(1);
    expect(patches[0].brailleGrade).toBe("grade2");
    expect(patches[0].brailleCells).toBe("\u281D\u2811\u2809");

    // Load failure still shows the warning status.
    selectGrade(panel, "grade2");
    await act(async () => {
      pendingTranslations[1].defer.reject(new Error("offline"));
      await Promise.resolve();
    });
    expect(panel.querySelector(".property-warning")?.textContent).toBeTruthy();
  });
});
