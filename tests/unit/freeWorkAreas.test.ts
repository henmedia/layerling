// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { freeWorkAreas } from "@/lib/visibleWorkArea";

type Box = [left: number, top: number, right: number, bottom: number];

function put(className: string, box: Box) {
  const element = document.createElement("div");
  element.className = className;
  place(element, box);
  document.body.append(element);
  return element;
}

function place(element: Element, [left, top, right, bottom]: Box) {
  element.getBoundingClientRect = () => ({ left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) });
}

/** Each as left, top, right, bottom, from the view's own corner. */
const free = (view: Element) => freeWorkAreas(view, 800, 600).map(({ left, top, right, bottom }) => [left, top, right, bottom]);

afterEach(() => { document.body.innerHTML = ""; });

describe("the free parts of the view (Discussion #2978)", () => {
  it("are the whole view with nothing over it", () => {
    expect(freeWorkAreas(null, 800, 600)).toEqual([{ left: 0, right: 800, top: 0, bottom: 600 }]);
    const view = put("canvas", [100, 50, 900, 650]);
    put("shape-inspector", [550, 50, 550, 650]);
    put("camera-controls", [0, 50, 90, 650]);
    expect(free(view)).toEqual([[0, 0, 800, 600]]);
  });

  it("leave out only what is covered", () => {
    const view = put("canvas", [100, 50, 900, 650]);
    const panel = put("shape-inspector minimized", [650, 50, 900, 100]);
    expect(free(view)).toEqual([[0, 0, 550, 600], [0, 50, 800, 600]]);
    // Opened again it takes its whole side.
    place(panel, [650, 50, 900, 650]);
    expect(free(view)).toEqual([[0, 0, 550, 600]]);
  });

  it.each(["view-cube", "camera-controls collapsed", "focus-mode-bar", "plate-bar", "history-memory-meter zone-green over-view", "outliner-panel", "shape-inspector floating", "grid-settings", "touch-multi-select", "view-scrollbar horizontal", "view-mode-exit", "shape-menu-dropdown shape-menu-under-inspector"])("go round %s", (className) => {
    const view = put("canvas", [100, 50, 900, 650]);
    put(className, [300, 250, 500, 350]);
    expect(free(view)).toEqual([[0, 0, 200, 600], [400, 0, 800, 600], [0, 0, 800, 200], [0, 300, 800, 600]]);
  });

  it("hold no piece twice and none inside another with many bars", () => {
    const view = put("canvas", [0, 0, 800, 600]);
    const bars: Box[] = [[10, 20, 90, 100], [10, 120, 110, 500], [200, 10, 600, 50], [500, 0, 800, 48], [300, 560, 420, 590], [130, 120, 300, 400]];
    bars.forEach((bar) => put("camera-controls", bar));
    const areas = freeWorkAreas(view, 800, 600);
    expect(areas.length).toBeGreaterThan(3);
    areas.forEach((area, index) => {
      bars.forEach(([left, top, right, bottom]) => expect(area.right <= left || area.left >= right || area.bottom <= top || area.top >= bottom).toBe(true));
      areas.forEach((other, at) => {
        if (at !== index) expect(other.left <= area.left && other.right >= area.right && other.top <= area.top && other.bottom >= area.bottom).toBe(false);
      });
    });
  });
});
