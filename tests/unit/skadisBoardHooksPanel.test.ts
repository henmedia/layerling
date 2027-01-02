// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { t } from "@/lib/i18n";
import { DEFAULT_SKADIS_BOARD, DEFAULT_SKADIS_CLEARANCE, DEFAULT_SKADIS_SPACER, skadisHookDepth } from "@/lib/skadisGeometry";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The switch for hooks on the back in the panel of a Nordic Board (Discussion #3342): it takes the screw holes' place, and
 * switched off again the board is as it was.
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) {
  HTMLElement.prototype.scrollTo = () => {};
}

let root: Root | null = null;
let host: HTMLDivElement | null = null;
const close = () => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
};
afterEach(close);

const board = (overrides: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...makeShapeFromAsset(libraryShapeAssets.find((entry) => entry.id === "skadisBoard")!, { x: 0, z: 0, elevation: 0 }), id: "board", ...overrides });

/** The panel of this board, and the board after a click on the switch with this label. */
function panel(shape: WorkplaneShape) {
  close();
  const onUpdate = vi.fn();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape,
    snap: 1,
    snapOpen: false,
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    onUpdate,
    onSnapChange: vi.fn(),
    onSnapOpenChange: vi.fn(),
    onUnitsChange: vi.fn(),
    showStuds: false,
    onObjectSnapChange: vi.fn(),
    onSnapHighlightChange: vi.fn(),
  })));
  const container = host;
  const box = (label: string) => [...container.querySelectorAll<HTMLElement>("label")].filter((row) => row.textContent?.startsWith(label)).map((row) => row.querySelector<HTMLInputElement>("input[type=checkbox]")).find(Boolean)!;
  return {
    container,
    checked: (label: string) => box(label).checked,
    click: (label: string) => {
      act(() => box(label).click());
      return canonicalizeShape({ ...shape, ...(onUpdate.mock.calls[0][0] as Partial<WorkplaneShape>) });
    },
  };
}

const hooks = t("prop.skadisBoardHooks");
const screws = t("prop.skadisScrewHoles");
const HOOKED = DEFAULT_SKADIS_BOARD + skadisHookDepth(DEFAULT_SKADIS_CLEARANCE);

describe("the switch for hooks on a Nordic Board's back (Discussion #3342)", () => {
  it("puts the hooks in place of the screw holes and gives both back as they were", () => {
    const before = board({ skadisScrewSize: 5 });
    expect(panel(before).checked(hooks)).toBe(false);
    const hooked = panel(before).click(hooks);
    expect(hooked.skadisBoardHooks).toBe(true);
    expect(hooked.depth).toBeCloseTo(HOOKED, 6);
    const shown = panel(hooked);
    expect(shown.checked(hooks)).toBe(true);
    expect(shown.checked(screws)).toBe(false);
    expect(shown.container.textContent).not.toContain(t("prop.skadisSpacer"));
    const off = shown.click(hooks);
    expect(off.skadisBoardHooks).toBeUndefined();
    expect(off.skadisScrewSize).toBe(5);
    expect(off.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER, 6);
  });

  it("takes the hooks off when the screw holes are switched on", () => {
    const back = panel(board({ skadisBoardHooks: true, skadisScrewHoles: false })).click(screws);
    expect(back.skadisBoardHooks).toBeUndefined();
    expect(back.skadisScrewHoles).toBeUndefined();
    expect(back.depth).toBeCloseTo(DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER, 6);
  });

  it("says so, without being asked, where the board has no room for a hook", () => {
    expect(panel(board({ skadisBoardHooks: true })).container.textContent).not.toContain(t("skadis.boardHooksNoRoomHint"));
    expect(panel(board({ skadisBoardHooks: true, width: 40, height: 50 })).container.textContent).toContain(t("skadis.boardHooksNoRoomHint"));
  });
});
