// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ShapeInspector, TagSideViewContext, type TextLayerPatch } from "@/components/workplane/ShapeInspector";
import { layeredTextShape, textLayerStack } from "@/lib/editorTextTags";
import { t } from "@/lib/i18n";
import { DEFAULT_TEXT_LAYERS } from "@/lib/textLayers";
import { loadTextFonts } from "@/lib/textFonts";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (!HTMLElement.prototype.scrollTo) HTMLElement.prototype.scrollTo = () => {};

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeAll(() => loadTextFonts());
afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
});

const CABLE = { diameter: 4, grip: 1, play: 0.2 };
const tag = (overrides: Partial<WorkplaneShape>) => {
  const source = { id: "t", name: "Tag", kind: "text", color: "#ffffff", x: 0, z: 0, elevation: 0, rotation: 0, width: 60, depth: 14, height: 1.2, size: 60, text: "Anna", ...overrides } as WorkplaneShape;
  return layeredTextShape(source, DEFAULT_TEXT_LAYERS, [], "tag", source);
};

function card(shape: WorkplaneShape) {
  const onLayerText = vi.fn<(patch: TextLayerPatch) => void>();
  const showSide = vi.fn<(side: "front" | "back") => void>();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  const show = (next: WorkplaneShape) => act(() => root!.render(createElement(TagSideViewContext.Provider, { value: showSide }, createElement(ShapeInspector, {
    shape: next, snap: 1, snapOpen: false, workspace: DEFAULT_WORKPLANE_WORKSPACE, onUpdate: vi.fn(), onSnapChange: vi.fn(), onSnapOpenChange: vi.fn(), textLayerStack: textLayerStack(next), onLayerText, onTextTags: vi.fn(),
  }))));
  show(shape);
  const back = [...host.querySelectorAll<HTMLButtonElement>(".tag-side-switch button")][1]!;
  return { host, back, onLayerText, show, showSide };
}

describe("audit gp33-10: text on the back of an upright tag that keeps a cable channel for later (#2887)", () => {
  it("offers the back, since upright letters have no channel cut, and says nothing about one", () => {
    const { host: el, back } = card(tag({ textVertical: true, width: 14, depth: 60, textCable: CABLE }));
    expect(back.disabled).toBe(false);
    expect(el.textContent).not.toContain(t("nameTag.cableBackNote"));
  });

  it("lets the kept channel go with the first back text, so the two never meet on straight letters", () => {
    vi.useFakeTimers();
    const { host: el, back, onLayerText } = card(tag({ textVertical: true, width: 14, depth: 60, textCable: CABLE }));
    act(() => back.click());
    const box = el.querySelector<HTMLTextAreaElement>(".name-tag-card textarea")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, "Hi");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { vi.advanceTimersByTime(3000); });
    expect(onLayerText).toHaveBeenCalledTimes(1);
    expect(onLayerText.mock.calls[0]![0]).toMatchObject({ back: { text: "Hi" }, cable: null });
  });

  it.each([["straight letters with their channel cut", {}, true], ["curved letters", { textCurved: true }, false]] as const)("goes back to the front when undo brings %s back while the back is open", (_name, before, channel) => {
    const { host: el, back, show, showSide } = card(tag({ textVertical: true, width: 14, depth: 60, textCable: CABLE }));
    act(() => back.click());
    expect(showSide).toHaveBeenLastCalledWith("back");
    show(tag({ textCable: CABLE, ...before }));
    // Typing on in the back's box would have taken the channel off without a word.
    expect(el.querySelector(".tag-back")).toBeNull();
    expect(showSide).toHaveBeenLastCalledWith("front");
    expect(showSide).toHaveBeenCalledTimes(2);
    const tabs = [...el.querySelectorAll<HTMLButtonElement>(".tag-side-switch button")];
    if (channel) expect(tabs.map((tab) => [tab.getAttribute("aria-selected"), tab.disabled])).toEqual([["true", false], ["false", true]]);
    // The front stays the open side when the letters are upright once more.
    show(tag({ textVertical: true, width: 14, depth: 60, textCable: CABLE }));
    expect(el.querySelector(".tag-back")).toBeNull();
  });

  it("keeps the back closed on straight letters with a channel, and leaves a tag without one alone", () => {
    const straight = card(tag({ textCable: CABLE }));
    expect(straight.back.disabled).toBe(true);
    expect(straight.host.textContent).toContain(t("nameTag.cableBackNote"));
    act(() => root!.unmount());
    host!.remove();
    vi.useFakeTimers();
    const plain = card(tag({}));
    expect(plain.back.disabled).toBe(false);
    act(() => plain.back.click());
    const box = plain.host.querySelector<HTMLTextAreaElement>(".name-tag-card textarea")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(box, "Hi");
      box.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => { vi.advanceTimersByTime(3000); });
    expect(plain.onLayerText.mock.calls[0]![0]).not.toHaveProperty("cable");
  });
});
