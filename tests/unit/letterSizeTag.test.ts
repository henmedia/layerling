// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LetterSizeTag } from "@/components/workplane/LetterSizeTag";
import { letterSizeTagPoint } from "@/lib/rotateArrowSpacing";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the letter size beside a selected text (forum, 633052)", () => {
  let host: HTMLDivElement;
  let root: Root;
  const onCommit = vi.fn();
  const draw = (props: Partial<Parameters<typeof LetterSizeTag>[0]> = {}) => act(() => {
    root.render(createElement(LetterSizeTag, { x: 10, y: 20, label: "14.2", disabled: false, armed: false, accept: () => true, onCommit, ...props }));
  });
  const field = () => host.querySelector("input");
  const open = () => act(() => host.querySelector("button")!.click());
  const type = (text: string) => act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field()!, text);
    field()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const press = (key: string) => act(() => { field()!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true })); });

  beforeEach(() => {
    onCommit.mockClear();
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("names the number and applies a typed size once with Enter", () => {
    draw();
    expect(host.querySelector("button")!.textContent).toMatch(/\D+14.2/);
    open();
    type("20");
    press("Enter");
    expect(onCommit.mock.calls).toEqual([["20"]]);
    expect(field()).toBeNull();
  });

  it("applies a typed size once on a press beside it", () => {
    draw();
    open();
    type("18");
    act(() => { document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })); });
    expect(onCommit.mock.calls).toEqual([["18"]]);
  });

  it("changes nothing with Escape, or left as it opened", () => {
    draw();
    open();
    type("18");
    press("Escape");
    open();
    press("Enter");
    expect(onCommit).not.toHaveBeenCalled();
  });

  it("keeps the field open on a press on its name", () => {
    draw();
    open();
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    act(() => { host.querySelector("label span")!.dispatchEvent(down); });
    expect(down.defaultPrevented).toBe(true);
    expect(field()).not.toBeNull();
  });

  it("opens with the calculation, waits for a finger's second tap, and stays shut on a locked text", () => {
    draw({ formula: "10+4.2" });
    open();
    expect(field()!.value).toBe("10+4.2");
    press("Escape");
    draw({ accept: () => false });
    open();
    expect(field()).toBeNull();
    draw({ disabled: true });
    open();
    expect(field()).toBeNull();
  });

  it("stands clear of the numbers under the text and inside the view", () => {
    const area = { left: 0, right: 800, top: 0, bottom: 600 };
    const box = (x: number, y: number) => ({ x, y, halfWidth: 48, halfHeight: 16 });
    expect(letterSizeTagPoint({ x: 400, y: 300 }, 80, 14, [], area)).toEqual({ x: 400, y: 300 });
    // Two boxes, one under the other: past both.
    expect(letterSizeTagPoint({ x: 400, y: 300 }, 80, 14, [box(420, 330), box(390, 305)], area).y).toBe(360);
    expect(letterSizeTagPoint({ x: 400, y: 300 }, 80, 14, [box(600, 300)], area).y).toBe(300);
    expect(letterSizeTagPoint({ x: 790, y: 700 }, 80, 14, [], area)).toEqual({ x: 720, y: 586 });
    // A view narrower than the tag: in its middle.
    expect(letterSizeTagPoint({ x: 140, y: 300 }, 100, 14, [], { left: 50, right: 230, top: 0, bottom: 600 }).x).toBe(140);
  });
});
