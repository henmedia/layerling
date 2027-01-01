// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { freeWorkAreas, pointInFreeArea } from "@/lib/visibleWorkArea";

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

describe("the place of a field that opens in the view", () => {
  // A phone: the cube at the top left, the bar below it, the open panel's head on the right.
  const phone = () => {
    const view = put("canvas", [0, 200, 390, 810]);
    put("view-cube", [10, 222, 92, 304]);
    put("camera-controls", [10, 318, 100, 800]);
    put("shape-inspector minimized", [115, 210, 390, 288]);
    return view;
  };

  it("stays beside its arrow where nothing lies over it", () => {
    expect(pointInFreeArea({ x: 250, y: 300 }, 64, 20, freeWorkAreas(phone(), 390, 610))).toEqual({ x: 250, y: 300 });
    expect(pointInFreeArea({ x: 20, y: 30 }, 64, 20, [])).toBeNull();
  });

  it("has no place beside an open panel on a phone: the field then stands over everything", () => {
    const view = phone();
    put("shape-inspector", [115, 210, 390, 810]);
    expect(pointInFreeArea({ x: 102, y: 72 }, 64, 20, freeWorkAreas(view, 390, 610))).toBeNull();
  });

  it("moves clear of the cube, the bar, the panel and a message, whole", () => {
    const view = phone();
    put("editor-status", [110, 300, 380, 350]);
    for (const point of [{ x: 102, y: 72 }, { x: 312, y: 60 }, { x: 64, y: 38 }, { x: 250, y: 120 }, { x: 60, y: 400 }]) {
      const { x, y } = pointInFreeArea(point, 64, 20, freeWorkAreas(view, 390, 610, ".editor-status"))!;
      for (const other of document.querySelectorAll(".view-cube, .camera-controls, .shape-inspector, .editor-status")) {
        const box = other.getBoundingClientRect();
        expect(x + 64 <= box.left || x - 64 >= box.right || y + 220 <= box.top || y + 180 >= box.bottom, `${point.x},${point.y} under ${other.className}`).toBe(true);
      }
      expect(x - 64 >= 0 && x + 64 <= 390 && y - 20 >= 0 && y + 20 <= 610).toBe(true);
    }
  });
});
