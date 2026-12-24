// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { mcpShapeSummary } from "@/lib/editorMcpSummary";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

const open: Array<() => void> = [];
afterEach(() => { while (open.length) open.pop()!(); });

/** The panel of a shape with every card open. */
function panel(shape: WorkplaneShape) {
  const onUpdate = vi.fn<(patch: Partial<WorkplaneShape>) => void>();
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(createElement(ShapeInspector, { shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: vi.fn(), onSnapOpenChange: vi.fn() })));
  for (let level = 0; level < 3; level += 1) {
    host.querySelectorAll<HTMLButtonElement>('button.property-card-header[aria-expanded="false"]').forEach((button) => act(() => button.click()));
  }
  const close = () => { act(() => root.unmount()); host.remove(); };
  open.push(close);
  return { host, onUpdate, close: () => { open.splice(open.indexOf(close), 1); close(); } };
}

const input = (host: HTMLElement, id: string) => host.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="text"]`);
const type = (field: HTMLInputElement, text: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, text);
  field.dispatchEvent(new Event("input", { bubbles: true }));
});
const press = (field: HTMLInputElement, key: string) => act(() => { field.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); });

/** Fields that only show in another style than the one a shape starts with: a width typed far past the limit. */
const STYLES: Array<[string, string, Partial<WorkplaneShape>]> = [
  ["pulley", "pulleyGrooveWidth", { pulleyGroove: "v" }],
  ["hinge", "hingeNutWidth", { hingeScrewHoles: 2, hingeScrewHead: "nut" }],
  ["arrow", "arrowHeadWidth", { arrowStyle: "curved", width: 50, depth: 50 }],
];

/** The kinds added or given new settings since v1.205.0, and those whose fields end in Width with a limit of their own. */
const IDS = ["arrow", "keyhole", "head", "egg", "bearing", "brick", "braille", "latch", "pulley", "dovetail"];

describe("audit gp33-10: every number field of the panel against what is stored and what the AI reads", () => {
  it.each(IDS)("%s", (assetId) => {
    const asset = libraryShapeAssets.find((entry) => entry.id === assetId) ?? libraryShapeAssets.find((entry) => entry.kind === assetId)!;
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "s" } as WorkplaneShape);
    const { host, onUpdate } = panel(shape);
    const ids = [...new Set([...host.querySelectorAll<HTMLElement>("label.range-property[data-property]")].map((row) => row.dataset.property!))].filter((id) => !id.startsWith("rotate"));
    const wrong: string[] = [];
    let checked = 0;
    for (const id of ids) {
      const field = input(host, id);
      if (!field || field.disabled) continue;
      checked += 1;
      const shown = field.value;
      onUpdate.mockClear();
      act(() => field.focus());
      act(() => field.blur());
      if (onUpdate.mock.calls.length) wrong.push(`${id}: entering and leaving the field writes`);
      act(() => field.focus());
      type(field, "7");
      press(field, "Escape");
      act(() => field.blur());
      if (onUpdate.mock.calls.length || field.value !== shown) wrong.push(`${id}: Escape writes or leaves ${field.value} instead of ${shown}`);
      for (const text of ["5000", "-5000"]) {
        onUpdate.mockClear();
        act(() => field.focus());
        type(field, text);
        press(field, "Enter");
        act(() => field.blur());
        if (onUpdate.mock.calls.length > 1) wrong.push(`${id} ${text}: ${onUpdate.mock.calls.length} writes for one Enter`);
        const patch = onUpdate.mock.calls[0]?.[0] as Record<string, unknown> | undefined;
        // A value below the least the bore leaves room for is kept as a wish (a pulley's hub); a head's fields are shares of its size, and so are an egg's widest point, base, teeth height and crack.
        if (typeof patch?.[id] !== "number" || text === "-5000" || assetId === "head" || id === "eggWidest" || id === "eggBase" || id === "eggToothHeight" || id === "eggCrackAt") continue;
        const next = canonicalizeShape({ ...shape, ...patch } as WorkplaneShape);
        const read = (mcpShapeSummary(next).settings as Record<string, unknown> | undefined)?.[id];
        const again = panel(next);
        const field2 = input(again.host, id);
        // The panel shows what the body is built with; the AI has to read the same.
        if (read !== undefined && field2 && Math.abs(Number(field2.value) - Number(read)) > 0.006) wrong.push(`${id} ${text}: the panel shows ${field2.value}, the AI reads ${String(read)}`);
        again.close();
      }
    }
    expect(checked).toBeGreaterThan(0);
    expect(wrong).toEqual([]);
  }, 10000);

  it.each(STYLES)("%s: %s typed past the limit is stored as the limit", (assetId, id, style) => {
    const asset = libraryShapeAssets.find((entry) => entry.id === assetId) ?? libraryShapeAssets.find((entry) => entry.kind === assetId)!;
    const shape = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), id: "s", ...style } as WorkplaneShape);
    const { host, onUpdate } = panel(shape);
    const field = input(host, id)!;
    act(() => field.focus());
    type(field, "5000");
    press(field, "Enter");
    const stored = (onUpdate.mock.calls[0]?.[0] as Record<string, unknown>)[id] as number;
    const limit = Number(host.querySelector<HTMLInputElement>(`label.range-property[data-property="${id}"] input[type="range"]`)!.max);
    expect(stored).toBeCloseTo(limit, 5);
    expect(stored).toBeLessThan(100);
  });
});
