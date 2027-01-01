// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { TapeLengthField, type TapeLengthFieldValue } from "@/components/workplane/TapeLengthField";
import { keepTypingOnPress } from "@/lib/blurActiveTextField";

/*
 * A press beside the number in the tape's lengths, on "ΔY" say, applied what was typed and closed the field, and one
 * beside the text of a note ended the typing: the browser moves the focus to the page on mousedown (seen in the browser).
 */

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => { while (cleanups.length) cleanups.pop()!(); });

/** As a browser does it: unless the press is prevented, the focus goes to the field pressed, or else to the page. */
function press(target: Element, button = 0) {
  let goesOn = true;
  act(() => {
    target.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
    goesOn = !target.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, button }));
    if (goesOn) return;
    const field = target.closest<HTMLElement>("input, textarea, select, button, a");
    if (field) field.focus(); else (document.activeElement as HTMLElement | null)?.blur();
  });
  return goesOn;
}

function mount(element: React.ReactElement) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(element));
  cleanups.push(() => { act(() => root.unmount()); host.remove(); });
  return host;
}

describe("gp33-28: a press beside a field in the view goes on with the typing", () => {
  it("keeps the tape's lengths open on their labels, and takes the number over once", () => {
    const applied: TapeLengthFieldValue[] = [];
    let cancelled = 0;
    const host = mount(createElement(TapeLengthField, {
      x: 0, y: 0, length: "50", axes: [{ axis: "X", text: "30" }, { axis: "Y", text: "40" }],
      onApply: (value: TapeLengthFieldValue) => applied.push(value), onCancel: () => { cancelled += 1; },
    }));
    const [x, y] = ["x", "y"].map((axis) => host.querySelector<HTMLInputElement>(`input[data-axis="${axis}"]`)!);
    act(() => {
      x.focus();
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(x, "36");
      x.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const labels = host.querySelectorAll(".tape-length-axis span");
    for (const beside of [labels[0], host.querySelector(".tape-length-axes")!, host.querySelector(".tape-length-field")!]) {
      expect(press(beside)).toBe(true);
      expect(document.activeElement).toBe(x);
    }
    expect([applied, cancelled]).toEqual([[], 0]);
    // The label of another number gives it the focus, also while text is marked, as after opening the field: the
    // browser passes a click on a label on only without. What was typed stays.
    expect(x.value).toBe("36");
    x.select();
    expect(press(labels[1], 2)).toBe(true);
    expect(document.activeElement).toBe(x);
    expect(press(labels[1])).toBe(true);
    expect(document.activeElement).toBe(y);
    expect(x.value).toBe("36");
    act(() => x.focus());
    expect(press(y)).toBe(false);
    expect(document.activeElement).toBe(y);
    expect([applied, cancelled]).toEqual([[], 0]);
    // A press on the page applies it.
    press(document.body);
    expect([applied, cancelled]).toEqual([[{ field: "X", text: "36" }], 0]);
  });

  it("leaves the press to buttons, links and text to be marked, and to a card nobody types in", () => {
    const host = mount(createElement("div", { className: "note-card", onMouseDown: keepTypingOnPress },
      createElement("textarea", { className: "note-text" }),
      createElement("label", { className: "note-for-ai" }, createElement("input", { type: "checkbox" }), createElement("span", null, "For the AI")),
      createElement("span", { className: "note-hint" }, "On the workplane"),
      createElement("div", { className: "note-reply" }, createElement("span", null, "Reply")),
      createElement("button", null, createElement("svg")), createElement("a", { href: "#x" }, "?")));
    const text = host.querySelector("textarea")!;
    const typing = () => act(() => text.focus());
    typing();
    expect(press(host.querySelector(".note-hint")!)).toBe(true);
    expect(document.activeElement).toBe(text);
    for (const own of [".note-reply span", "button svg", "a", "textarea", "input", ".note-for-ai", ".note-for-ai span"]) {
      typing();
      expect(press(host.querySelector(own)!), own).toBe(false);
    }
    act(() => host.querySelector("input")!.focus());
    expect(press(host.querySelector(".note-hint")!)).toBe(false);
  });

  it("leaves a press alone in a window that is drawn elsewhere on the page", () => {
    const host = mount(createElement("div", { onMouseDown: keepTypingOnPress },
      createElement("textarea"), createPortal(createElement("p", { className: "elsewhere" }, "Help"), document.body)));
    act(() => host.querySelector("textarea")!.focus());
    expect(press(document.querySelector(".elsewhere")!)).toBe(false);
  });

  it("is wired to every card and field the view leaves alone on a press", () => {
    const source = (name: string) => readFileSync(resolve("apps/web/src/components/workplane", name), "utf8");
    const cards = source("ViewportOverlays.tsx").split(/className="note-card(?= point-card|")/).slice(1);
    expect(cards.length).toBeGreaterThanOrEqual(2);
    for (const card of cards) expect(card.slice(0, card.indexOf(">\n"))).toContain("onMouseDown={keepTypingOnPress}");
    expect(source("TransformOverlay.tsx")).toMatch(/className=\{`rotation-edit [^>]*?[\s\S]{0,360}onMouseDown=\{keepTypingOnPress\}/);
  });
});
