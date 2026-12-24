// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { releaseControlForView } from "@/lib/blurActiveTextField";

/* A list chosen in the properties kept Delete and the arrow keys after a handle was dragged (gp33-08, F2). */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => { document.body.innerHTML = ""; });

function view() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  // As the view is built: the handle prevents the press and keeps it to itself.
  act(() => root.render(createElement("div", { className: "plane", onPointerDownCapture: (event: React.PointerEvent) => void releaseControlForView(event.currentTarget, event.target) },
    createElement("button", { onPointerDown: (event: React.PointerEvent) => { event.preventDefault(); event.stopPropagation(); } }, "handle"),
    createElement("select", { className: "inside" }))));
  return host.querySelector<HTMLElement>(".plane")!;
}
function field(html: string) {
  const box = document.createElement("div");
  box.innerHTML = html;
  document.body.appendChild(box);
  const element = box.firstElementChild as HTMLElement;
  element.focus();
  expect(document.activeElement).toBe(element);
  return element;
}
const press = (element: Element) => act(() => void element.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true })));

describe("A press on a handle of the 3D view", () => {
  it.each(['<select><option>1</option><option>2</option></select>', '<input type="range">', '<input type="checkbox">'])("takes the keys back from %s", (html) => {
    const plane = view();
    const element = field(html);
    press(plane.querySelector("button")!);
    expect(document.activeElement).not.toBe(element);
  });

  // A text field and a list in the view itself were left alone here at first; see audit-gp33-21-draft-before-drag.
  it("takes them back from a list of the view's own too, but not when the list itself is pressed", () => {
    const plane = view();
    const inside = plane.querySelector<HTMLElement>(".inside")!;
    inside.focus();
    press(inside);
    expect(document.activeElement).toBe(inside);
    press(plane.querySelector("button")!);
    expect(document.activeElement).not.toBe(inside);
  });

  it("is wired to the container that holds the canvas and every handle", () => {
    const source = readFileSync(resolve("apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    expect(source).toContain('<div className="workplane-plane" onPointerDownCapture={(event) => { if (releaseControlForView(event.currentTarget, event.target)');
  });
});
