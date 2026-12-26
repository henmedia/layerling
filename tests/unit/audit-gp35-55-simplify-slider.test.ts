// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<typeof import("@/lib/geometryWorker")>()),
  simplifyKeptSourceOffThread: async (_positions: unknown, target: number) => ({ positions: [], triangleCount: target }),
}));

let root: Root | null = null;
beforeAll(() => {
  vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });
});
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function open(triangleCount: number, fitTriangles?: number) {
  const positions = new Array<number>(triangleCount * 9).fill(0);
  for (let index = 0; index < positions.length; index += 9) {
    positions[index + 3] = 1;
    positions[index + 7] = 1;
  }
  const shape = {
    id: "m",
    name: "m",
    kind: "mesh",
    color: "#3388ff",
    x: 0,
    z: 0,
    elevation: 0,
    size: 1,
    width: 1,
    depth: 1,
    height: 1,
    rotation: 0,
    importedMesh: { positions, baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount, sourceFormat: "json" },
  } as unknown as WorkplaneShape;
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(MeshSimplifyPanel, { shape, fitTriangles, onApply: () => {}, onCancel: () => {} })));
  return {
    slider: container.querySelector<HTMLInputElement>(".mesh-compare-slider input[type='range']")!,
    triangles: container.querySelector<HTMLInputElement>(".mesh-compare-field.triangles input")!,
  };
}

function slideTo(slider: HTMLInputElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(slider, value);
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("Audit gp35-55: MeshSimplifyPanel slider reaches fitTriangles below 1% and formats aria-valuetext", () => {
  it("allows sliding away from and back to fitTriangles when below 1% of sourceTriangles", () => {
    // 30 / 7000 = 0.4286% (< 0.5%, which previously read "0 %" and clamped slider min to 1%).
    const { slider, triangles } = open(7_000, 30);
    expect(triangles.value).toBe("30");
    expect(Number(slider.min)).toBeLessThan(1);
    expect(slider.getAttribute("aria-valuetext")).toBe("0.4 %");

    slideTo(slider, "5");
    expect(triangles.value).toBe("350");

    slideTo(slider, slider.min);
    expect(triangles.value).toBe("30");
  });

  it("keeps integer 1..99% range when opened without sub-1% fitTriangles", () => {
    const { slider, triangles } = open(3_500);
    expect(triangles.value).toBe("1750");
    expect(slider.min).toBe("1");
    expect(slider.max).toBe("99");
    expect(slider.step).toBe("1");
    expect(slider.getAttribute("aria-valuetext")).toBe("50 %");
  });
});
