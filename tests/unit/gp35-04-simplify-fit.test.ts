// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";
import type { WorkplaneShape } from "@/types/layerling";

/* Cut out and Offset send a dense mesh to Simplify mesh with the count they take: the panel must be able to start there. */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const asked = vi.hoisted(() => [] as number[]);
vi.mock("@/lib/geometryWorker", async (original) => ({
  ...(await original<typeof import("@/lib/geometryWorker")>()),
  simplifyKeptSourceOffThread: async (_positions: unknown, target: number) => {
    asked.push(target);
    return { positions: [], triangleCount: target };
  },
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
  // Only the count matters here: one triangle over and over.
  const positions = new Array<number>(triangleCount * 9).fill(0);
  for (let index = 0; index < positions.length; index += 9) { positions[index + 3] = 1; positions[index + 7] = 1; }
  const shape = {
    id: "m", name: "m", kind: "mesh", color: "#3388ff", x: 0, z: 0, elevation: 0, size: 1, width: 1, depth: 1, height: 1, rotation: 0,
    importedMesh: { positions, baseWidth: 1, baseDepth: 1, baseHeight: 1, triangleCount, sourceFormat: "json" },
  } as unknown as WorkplaneShape;
  const container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root!.render(createElement(MeshSimplifyPanel, { shape, fitTriangles, onApply: () => {}, onCancel: () => {} })));
  return container.querySelector<HTMLInputElement>(".mesh-compare-field.triangles input")!;
}

it("starts on the count the other tool takes, also where that is less than one hundredth of the mesh", () => {
  // As the 3,000 of Cut out and Offset for a mesh of more than 300,000 triangles, a hundred times smaller.
  expect(open(3_500, 30).value).toBe("30");
});

it("opened by itself it starts at half and goes no lower than one hundredth, as ever", () => {
  const field = open(3_500);
  expect(field.value).toBe("1750");
  const type = (value: string) => {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { field.dispatchEvent(new FocusEvent("focusout", { bubbles: true })); });
  };
  type("10");
  expect(field.value).toBe("35");
});
