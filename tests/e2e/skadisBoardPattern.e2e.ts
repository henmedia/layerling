// @vitest-environment jsdom
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/*
 * The Nordic Board's open pattern in the editor: the pattern list and the rib in the settings panel, and a patterned
 * board that stays one body, or one body per piece when it is split for the print bed.
 */
const asset = libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!;

beforeAll(async () => {
  Element.prototype.scrollTo ??= () => {};
  // The exact kernel (Manifold) loads its files relative to the page; in node they are the public folder.
  Object.defineProperty(window, "location", { value: { ...window.location, href: pathToFileURL(resolve("apps/web/public") + "/").href }, configurable: true });
  const { requestManifoldRuntime, loadedManifoldRuntime } = await import("@/lib/manifoldHandle");
  requestManifoldRuntime();
  for (let wait = 0; wait < 200 && !loadedManifoldRuntime(); wait += 1) await new Promise((done) => setTimeout(done, 50));
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

function mount(fields: Partial<WorkplaneShape> = {}, onUpdate: (patch: Partial<WorkplaneShape>) => void = () => {}) {
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, { shape, snap: DEFAULT_SNAP_GRID, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate, onSnapChange: () => {}, onSnapOpenChange: () => {} }));
  });
  return container;
}

const rows = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLLabelElement>("label.range-property")];
const rowNamed = (panel: HTMLElement, name: string) => rows(panel).find((row) => row.querySelector(".range-property-name")?.textContent === name);
const patternList = (panel: HTMLElement) => [...panel.querySelectorAll<HTMLSelectElement>("select")].find((select) => [...select.options].some((option) => option.value === "voronoi"))!;

function choose(select: HTMLSelectElement, value: string) {
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(select, value);
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function type(input: HTMLInputElement, value: string) {
  act(() => input.focus());
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  act(() => input.blur());
}

describe("the Nordic Board's pattern in the settings panel", () => {
  it("offers the solid board, the mesh, the octagons and the Voronoi cells, solid at first and without a rib", () => {
    const panel = mount();
    const list = patternList(panel);
    expect([...list.options].map((option) => [option.value, option.textContent])).toEqual([["solid", "Solid"], ["mesh", "Diamond mesh"], ["octagon", "Octagons"], ["voronoi", "Voronoi"]]);
    expect(list.value).toBe("solid");
    expect(rowNamed(panel, "Rib width")).toBeUndefined();
  });

  it("stores a pattern, shows its rib with the rings' width, and stores the usual rib as none", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    choose(patternList(mount({}, (patch) => patches.push(patch))), "mesh");
    expect(patches.at(-1)).toEqual({ skadisBoardPattern: "mesh", skadisPatternRib: undefined });
    act(() => root?.unmount());
    const panel = mount({ skadisBoardPattern: "mesh" }, (patch) => patches.push(patch));
    const rib = rowNamed(panel, "Rib width")!;
    expect(rib.nextElementSibling?.textContent).toContain("4.5 mm");
    type(rib.querySelector<HTMLInputElement>("input:not([type=range])")!, "5");
    expect(patches.at(-1)).toEqual({ skadisPatternRib: 5 });
    type(rib.querySelector<HTMLInputElement>("input:not([type=range])")!, "3");
    expect(patches.at(-1)).toEqual({ skadisPatternRib: undefined });
  });

  it("drops the rib again with the solid board, and keeps the screw holes' rows to choose how many there are", () => {
    const patches: Partial<WorkplaneShape>[] = [];
    const panel = mount({ skadisBoardPattern: "voronoi", skadisPatternRib: 4 }, (patch) => patches.push(patch));
    expect(rowNamed(panel, "Screw spacing")).toBeTruthy();
    choose(patternList(panel), "solid");
    expect(patches.at(-1)).toEqual({ skadisBoardPattern: undefined, skadisPatternRib: undefined });
  });
});

describe("a patterned Nordic Board in the editor's kernel", () => {
  it("stays one body, and one body per piece when it is split for the print bed", async () => {
    const { meshForShape } = await import("@/lib/editorMeshCore");
    const { meshPartCount } = await import("@/lib/meshPartCount");
    for (const pattern of ["mesh", "octagon", "voronoi"] as const) {
      const board = { ...makeShapeFromAsset(asset, { x: 0, z: 0 }, { skadisBoardPattern: pattern }), id: `board-${pattern}`, elevation: 0, width: 300, height: 240 } as WorkplaneShape;
      expect(meshPartCount(meshForShape(board), 0.0005), pattern).toBe(1);
      // The pattern is there: far more faces than on the solid board.
      expect(meshForShape(board).faces.length, pattern).toBeGreaterThan(1.5 * meshForShape({ ...board, skadisBoardPattern: undefined }).faces.length);
      const split = { ...board, width: 500, height: 300, skadisSplitBed: 256, skadisScrewSpacing: 120 } as WorkplaneShape;
      expect(meshPartCount(meshForShape(split), 0.0005), pattern).toBe(4);
    }
  });
});
