// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import type { WorkplaneShape } from "@/types/layerling";

const mockSimplify = vi.hoisted(() => ({
  error: null as Error | null,
}));

vi.mock("@/lib/geometryWorker", () => ({
  forgetSimplifySourceOffThread: vi.fn(),
  simplifyKeptSourceOffThread: () => Promise.reject(mockSimplify.error ?? new Error("simplify failed")),
}));

vi.mock("three", async () => {
  const actual = await vi.importActual<typeof import("three")>("three");
  class MockWebGLRenderer {
    constructor() { throw new Error("No WebGL in jsdom"); }
  }
  return { ...actual, WebGLRenderer: MockWebGLRenderer };
});

import { MeshSimplifyPanel } from "@/components/workplane/MeshSimplifyPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const meshShape: WorkplaneShape = {
  id: "mesh-1",
  name: "Test Mesh",
  kind: "mesh",
  x: 0,
  z: 0,
  width: 20,
  depth: 20,
  height: 20,
  elevation: 0,
  rotation: 0,
  color: "#38bdf8",
  importedMesh: {
    fileName: "test.stl",
    sourceFormat: "json",
    positions: Array.from({ length: 900 }, (_, i) => i % 10),
    triangleCount: 100,
    baseWidth: 20,
    baseDepth: 20,
    baseHeight: 20,
  },
} as WorkplaneShape;

let host: HTMLElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  await setLanguage("en", false);
});

describe("Audit gp48-14: MeshSimplifyPanel distinguishes missing program chunk from geometry failure", () => {
  it("shows translated error.programPartLoadFailed when meshSimplify chunk fails to load", async () => {
    await setLanguage("de", false);
    const err = new Error("Loading chunk 9269 failed.\n(error: http://localhost/_next/static/chunks/9269.js)");
    err.name = "ChunkLoadError";
    mockSimplify.error = err;

    act(() => {
      root.render(createElement(MeshSimplifyPanel, { shape: meshShape, onApply: vi.fn(), onCancel: vi.fn() }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    const alert = host.querySelector('.mesh-compare-warning[role="alert"]');
    expect(alert?.textContent).toContain(t("error.programPartLoadFailed"));
    expect(alert?.textContent).not.toContain(t("simplify.failedHint"));
  });

  it("keeps simplify.failedHint for non-load geometry errors", async () => {
    await setLanguage("de", false);
    mockSimplify.error = new Error("Degenerate mesh cannot simplify");

    act(() => {
      root.render(createElement(MeshSimplifyPanel, { shape: meshShape, onApply: vi.fn(), onCancel: vi.fn() }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });

    const alert = host.querySelector('.mesh-compare-warning[role="alert"]');
    expect(alert?.textContent).toContain(t("simplify.failedHint"));
  });
});
