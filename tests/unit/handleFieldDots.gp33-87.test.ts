// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ShapeInspector } from "@/components/workplane/ShapeInspector";
import { focusLinkedField, linkedFieldsForHandle, linkedFieldsRule } from "@/lib/linkedInspectorFields";
import { t } from "@/lib/i18n";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

// The dots on a body - slope, narrowing, corner radius, rounding of the top edges - framed no field in the panel and
// a click on one put the cursor nowhere, though each has its number there (gp33-87).
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};
if (!HTMLElement.prototype.scrollIntoView) HTMLElement.prototype.scrollIntoView = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
});

function panel(patch: Partial<WorkplaneShape>) {
  const shape = { id: "body", kind: "roundedBox", name: "Body", color: "#3b82f6", x: 0, z: 0, elevation: 0, rotation: 0, size: 20, width: 20, depth: 20, height: 12, cornerFillet: 3, topBottomFillet: 0, ...patch } as WorkplaneShape;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() => root!.render(createElement(ShapeInspector, {
    shape, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(),
  })));
}

/** The dot as the view draws it. */
const dot = (key: string) => linkedFieldsForHandle("height", key, "height-top slope-end");
const framed = (key: string) => {
  const rule = linkedFieldsRule(dot(key)).replace(/\s*\{[^}]*\}\s*$/, "");
  return rule ? [...document.querySelectorAll<HTMLElement>(rule)] : [];
};
const rows = (key: string) => framed(key).map((row) => row.dataset.property);

/** Folds a card up or open by its title. */
function toggle(title: string) {
  const header = [...host!.querySelectorAll<HTMLButtonElement>(".property-card-header")].find((entry) => entry.textContent!.trim() === title)!;
  act(() => header.click());
  return header;
}

describe("the dots on a body frame their field and a click goes there", () => {
  it("corner radius and rounding of the top edges, on a Rounded box and on a Box", () => {
    for (const kind of ["roundedBox", "box"] as const) {
      panel({ kind, ...(kind === "box" ? { cornerFillet: undefined, topBottomFillet: undefined } : {}) });
      expect(rows("corner-radius"), kind).toEqual(["cornerFillet"]);
      expect(rows("end-radius"), kind).toEqual(["topBottomFillet"]);
      expect(focusLinkedField(dot("corner-radius"))).toBe(true);
      expect(document.activeElement!.closest<HTMLElement>("[data-property]")!.dataset.property).toBe("cornerFillet");
      act(() => root!.unmount());
      host!.remove();
    }
  });

  it("each corner's own radius, and the top's own rounding", () => {
    panel({ cornerFillets: [1, 2, 3, 4] });
    expect([0, 1, 2, 3].map((index) => rows(`corner-radius-${index}`).join())).toEqual(["cornerFillet-backLeft", "cornerFillet-backRight", "cornerFillet-frontRight", "cornerFillet-frontLeft"]);
    // The same corner: the rows hold the radii in the order of the dots.
    expect([0, 1, 2, 3].map((index) => Number(framed(`corner-radius-${index}`)[0].querySelector<HTMLInputElement>(".range-value-control input")!.value))).toEqual([1, 2, 3, 4]);
    act(() => root!.unmount());
    host!.remove();
    panel({ topBottomFillet: 2, bottomFillet: 1 });
    expect(rows("end-radius")).toEqual(["topFillet"]);
  });

  it("a polygon's corner radius", () => {
    panel({ kind: "polygon", sides: 6 });
    expect(rows("corner-radius")).toEqual(["cornerFillet"]);
  });

  for (const [key, title, id] of [["slope-end", t("inspector.slope"), "slopeEnd"], ["narrow-end", t("inspector.narrow"), "narrowEnd"]] as const) {
    it(`${title}: the row, or the card's title while it is folded up`, () => {
      panel({ kind: "box", slopeEnd: 6, narrowEnd: 10 });
      const has = () => host!.querySelector(`[data-property="${id}"]`) !== null;
      if (!has()) toggle(title);
      expect(rows(key)).toEqual([id]);
      const header = toggle(title);
      expect(has()).toBe(false);
      expect(framed(key)).toEqual([header]);
    });
  }
});
