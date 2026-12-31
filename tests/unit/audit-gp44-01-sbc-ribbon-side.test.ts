// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { ribbonWays, SBC_BOARDS, SBC_BOARD_ORDER, sbcBoardHasRibbon, sbcBoardHasRibbonSide } from "@/lib/sbcBoards";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { SbcBoardSettings, WorkplaneShape } from "@/types/layerling";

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
});

function mountBoard(settings: SbcBoardSettings) {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  const shape = { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), name: SBC_BOARDS[settings.board].name, sbcBoard: settings } as WorkplaneShape;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root!.render(createElement(ShapeInspector, {
      shape,
      snap: DEFAULT_SNAP_GRID,
      snapOpen: false,
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      onUpdate: () => {},
      onSnapChange: () => {},
      onSnapOpenChange: () => {},
      sbcBoard: { settings, onRegenerate: async () => {} },
    }));
  });
  return container;
}

describe("SBC board ribbonSide visibility matches boards with side ribbon ways (GP44-01)", () => {
  it("reports sbcBoardHasRibbonSide true only when ribbonWays builds at least one side way", () => {
    for (const type of SBC_BOARD_ORDER) {
      const board = SBC_BOARDS[type];
      expect(sbcBoardHasRibbonSide(board), type).toBe(ribbonWays(board, 0, 3).size > 0);
    }
    expect(sbcBoardHasRibbon(SBC_BOARDS.zero2w)).toBe(true);
    expect(sbcBoardHasRibbonSide(SBC_BOARDS.zero2w)).toBe(false);
    expect(sbcBoardHasRibbonSide(SBC_BOARDS.pi5)).toBe(true);
  });

  it("hides ribbonSide on Raspberry Pi Zero 2 W while keeping ribbonUp visible, and keeps both on Pi 5", () => {
    const zeroPanel = mountBoard({ board: "zero2w", clearance: 0 });
    expect(zeroPanel.querySelector("[data-testid=sbc-board-ribbon-up]")).not.toBeNull();
    expect(zeroPanel.querySelector("[data-testid=sbc-board-ribbon-side]")).toBeNull();

    act(() => root?.unmount());
    container?.remove();
    container = null;
    root = null;

    const pi5Panel = mountBoard({ board: "pi5", clearance: 0 });
    expect(pi5Panel.querySelector("[data-testid=sbc-board-ribbon-up]")).not.toBeNull();
    expect(pi5Panel.querySelector("[data-testid=sbc-board-ribbon-side]")).not.toBeNull();
  });
});
