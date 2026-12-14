// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const { motifFromFileMock } = vi.hoisted(() => ({
  motifFromFileMock: vi.fn(),
}));

vi.mock("@/lib/pattiesMotif", async () => {
  const actual = await vi.importActual<typeof import("@/lib/pattiesMotif")>("@/lib/pattiesMotif");
  return { ...actual, pattiesMotifFromFile: motifFromFileMock };
});

import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  motifFromFileMock.mockReset();
  vi.restoreAllMocks();
});

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makePatties(id: string): WorkplaneShape {
  return {
    id,
    kind: "patties",
    name: id,
    x: 0,
    z: 0,
    elevation: 0,
    size: 40,
    width: 40,
    depth: 40,
    height: 10,
    color: "#3b82f6",
    rotation: 0,
    patties: { pattern: "motif", motif: "heart" },
  } as WorkplaneShape;
}

describe("Audit gp2-08a: PattiesMotifLoader keyed by shape id", () => {
  it("drops an in-flight motif load when switching to another patties shape", async () => {
    HTMLElement.prototype.scrollTo = vi.fn();
    const loadA = deferred<number[][] | null>();
    motifFromFileMock.mockReturnValueOnce(loadA.promise);

    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    const onUpdate = vi.fn();
    const render = (shape: WorkplaneShape) => {
      act(() => {
        root!.render(createElement(ShapeInspector, {
          shape,
          snap: "1 mm",
          snapOpen: false,
          workspace: DEFAULT_WORKPLANE_WORKSPACE,
          onUpdate,
          onSnapChange: vi.fn(),
          onSnapOpenChange: vi.fn(),
        }));
      });
    };

    render(makePatties("patties-a"));
    const input = host.querySelector<HTMLInputElement>('[data-testid="patties-motif-file"]');
    expect(input).not.toBeNull();
    const file = new File(["<svg/>"], "a.svg", { type: "image/svg+xml" });
    Object.defineProperty(input!, "files", { value: [file], configurable: true });
    act(() => {
      input!.dispatchEvent(new Event("change", { bubbles: true }));
    });

    // Switch to another patties shape before the file finishes parsing.
    render(makePatties("patties-b"));

    await act(async () => {
      loadA.resolve([[0, 0, 10, 0, 10, 10]]);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(onUpdate).not.toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });
});
