// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ToolInsertPanel } from "@/components/workplane/ToolInsertPanel";
import { normalizeToolInsertSettings, TOOL_INSERT_DEFAULTS, type ToolInsertRecord } from "@/lib/toolInsert";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

beforeAll(() => {
  if (typeof globalThis.DOMPoint === "undefined") {
    (globalThis as unknown as { DOMPoint: unknown }).DOMPoint = class {
      x: number;
      y: number;
      constructor(x = 0, y = 0) { this.x = x; this.y = y; }
      matrixTransform() { return { x: this.x, y: this.y }; }
    };
  }
});

function pointerEvent(type: string, init: { button?: number; pointerId?: number; pointerType?: string; isPrimary?: boolean; clientX?: number; clientY?: number } = {}) {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: init.button ?? 0,
    clientX: init.clientX ?? 30,
    clientY: init.clientY ?? 20,
  });
  Object.defineProperty(event, "pointerId", { value: init.pointerId ?? 1 });
  Object.defineProperty(event, "pointerType", { value: init.pointerType ?? "touch" });
  Object.defineProperty(event, "isPrimary", { value: init.isPrimary ?? true });
  return event;
}

const SAMPLE_RECORD: ToolInsertRecord = {
  settings: normalizeToolInsertSettings({
    ...TOOL_INSERT_DEFAULTS,
    grips: [{ id: "grip-1", x: 30, y: 20 }],
  }),
  pockets: {
    rings: [{ nodes: [{ x: 10, y: 10, corner: true }, { x: 60, y: 10, corner: true }, { x: 60, y: 40, corner: true }, { x: 10, y: 40, corner: true }] }],
    box: { minX: 10, minY: 10, maxX: 60, maxY: 40 },
  },
};

function mountEditing() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => {
    root.render(createElement(ToolInsertPanel, {
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      editing: { id: "ins-1", record: SAMPLE_RECORD },
      onClose: () => {},
      onCreate: async () => "ins-1",
    }));
  });
  const svg = host.querySelector<SVGSVGElement>('[data-testid="tool-insert-pockets"]')!;
  Object.defineProperty(svg, "getScreenCTM", {
    value: () => ({ inverse: () => ({}) }),
    configurable: true,
  });
  return { host, svg };
}

describe("Audit gp30-05: ToolInsertPanel touch and pointer guards on grip recesses", () => {
  it("does not delete a grip recess on pointercancel, ignores secondary/non-primary pointers, and leaves no touch hover ghost", () => {
    const { host, svg } = mountEditing();
    const grips = () => host.querySelectorAll('[data-testid="tool-insert-grip"]');
    expect(grips()).toHaveLength(1);

    // 1. Touch press on grip followed by pointercancel (OS gesture / second finger) must NOT delete the grip
    act(() => {
      grips()[0].dispatchEvent(pointerEvent("pointerdown", { pointerId: 1, pointerType: "touch", clientX: 30, clientY: 20 }));
    });
    act(() => {
      svg.dispatchEvent(pointerEvent("pointercancel", { pointerId: 1, pointerType: "touch", clientX: 30, clientY: 20 }));
    });
    expect(grips()).toHaveLength(1);

    // 2. Right-click (button 2) and non-primary touch (second finger) on ground must NOT add grips
    const ground = svg.querySelector<SVGRectElement>(".tool-insert-ground")!;
    act(() => {
      ground.dispatchEvent(pointerEvent("pointerdown", { button: 2, pointerType: "mouse", clientX: 50, clientY: 25 }));
    });
    act(() => {
      ground.dispatchEvent(pointerEvent("pointerdown", { pointerId: 2, pointerType: "touch", isPrimary: false, clientX: 50, clientY: 25 }));
    });
    expect(grips()).toHaveLength(1);

    // 3. Touch pointermove must not leave a hover ghost circle behind
    act(() => {
      svg.dispatchEvent(pointerEvent("pointermove", { pointerId: 1, pointerType: "touch", clientX: 55, clientY: 35 }));
    });
    expect(host.querySelector('[data-testid="tool-insert-grip-ghost"]')).toBeNull();

    // 4. Control: primary left-click on ground adds a grip, and tap+pointerup on grip removes it
    act(() => {
      ground.dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerType: "mouse", clientX: 55, clientY: 35 }));
    });
    expect(grips()).toHaveLength(2);
    act(() => {
      grips()[0].dispatchEvent(pointerEvent("pointerdown", { button: 0, pointerType: "mouse", clientX: 30, clientY: 20 }));
    });
    act(() => {
      svg.dispatchEvent(pointerEvent("pointerup", { button: 0, pointerType: "mouse", clientX: 30, clientY: 20 }));
    });
    expect(grips()).toHaveLength(1);
  });
});
