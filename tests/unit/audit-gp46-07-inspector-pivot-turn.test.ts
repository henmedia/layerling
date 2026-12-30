// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { cleanShapePatch } from "@/lib/editorBooleans";
import { MESSAGES_EN } from "@/lib/messages.en";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function barWithOwnPivot(extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const base = canonicalizeShape({
    id: "bar-1",
    name: "Bar",
    kind: "box",
    color: "#3b82f6",
    x: 15,
    z: -8,
    elevation: 10,
    width: 100,
    depth: 12,
    height: 12,
    size: 100,
    rotation: 23,
    rotationX: 17,
    rotationZ: 31,
    mirrorX: true,
    ...extra,
  });
  return {
    ...base,
    rotationPivot: shapePivotFromWorld(base, { x: -35, y: 16, z: -8 }),
  };
}

function renderInspector(shape: WorkplaneShape) {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const patches: Partial<WorkplaneShape>[] = [];
  const onUpdate = vi.fn((patch: Partial<WorkplaneShape>) => {
    patches.push(patch);
  });
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: 1,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate,
      onSnapChange: vi.fn(),
      onSnapOpenChange: vi.fn(),
    }));
  });
  // Open the Rotation card so the X/Y/Z rotation inputs render.
  const rotButton = host.querySelector<HTMLButtonElement>('button[data-linked-card="rotation"]');
  if (rotButton && rotButton.getAttribute("aria-expanded") === "false") {
    act(() => rotButton.click());
  }
  return { host, patches };
}

function rotationInput(container: HTMLElement, shapeId: string, label: string): HTMLInputElement {
  const list = container.querySelector(`#rotation-${shapeId}`)!;
  const row = [...list.querySelectorAll("label")].find((entry) => entry.querySelector("span")?.textContent?.startsWith(label));
  return row!.querySelector<HTMLInputElement>('input[type="text"]')!;
}

function typeAndCommit(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => input.focus());
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("Audit gp46-07: ShapeInspector turnTo keeps own rotationPivot pinned after angle cleaning", () => {
  it("does not drift the own pivot when a typed angle snaps to 0 or rounds to 2 decimals", () => {
    const start = barWithOwnPivot();
    const pivotBefore = shapePivotWorld(start)!;

    // 1. Typing 0.04° on Z (snapped to 0° by cleanRotationDegrees): pivot must not drift.
    const ins1 = renderInspector(start);
    typeAndCommit(rotationInput(ins1.host, start.id, MESSAGES_EN["prop.rotateZ"]), "0.04");
    expect(ins1.patches.length).toBe(1);
    const afterSnap = canonicalizeShape({ ...start, ...cleanShapePatch(ins1.patches[0]) });
    const pivotAfterSnap = shapePivotWorld(afterSnap)!;
    expect(Math.hypot(pivotAfterSnap.x - pivotBefore.x, pivotAfterSnap.y - pivotBefore.y, pivotAfterSnap.z - pivotBefore.z)).toBeLessThan(1e-9);

    // 2. Typing 33.333° on X (rounded to 33.33°): pivot must stay pinned to < 1e-9 mm.
    act(() => root?.unmount());
    host?.remove();
    const ins2 = renderInspector(start);
    typeAndCommit(rotationInput(ins2.host, start.id, MESSAGES_EN["prop.rotateX"]), "33.333");
    expect(ins2.patches.length).toBe(1);
    const afterRound = canonicalizeShape({ ...start, ...cleanShapePatch(ins2.patches[0]) });
    const pivotAfterRound = shapePivotWorld(afterRound)!;
    expect(Math.hypot(pivotAfterRound.x - pivotBefore.x, pivotAfterRound.y - pivotBefore.y, pivotAfterRound.z - pivotBefore.z)).toBeLessThan(1e-9);
    expect(afterRound.rotationX).toBe(33.33);

    // 3. Normal whole-degree turn still rotates around the own pivot cleanly.
    act(() => root?.unmount());
    host?.remove();
    const ins3 = renderInspector(start);
    typeAndCommit(rotationInput(ins3.host, start.id, MESSAGES_EN["prop.rotateZ"]), "90");
    const afterWhole = canonicalizeShape({ ...start, ...cleanShapePatch(ins3.patches[0]) });
    const pivotAfterWhole = shapePivotWorld(afterWhole)!;
    expect(afterWhole.rotation).toBe(90);
    expect(Math.hypot(pivotAfterWhole.x - pivotBefore.x, pivotAfterWhole.y - pivotBefore.y, pivotAfterWhole.z - pivotBefore.z)).toBeLessThan(1e-9);
  });
});
