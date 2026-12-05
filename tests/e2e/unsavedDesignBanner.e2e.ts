// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { UnsavedDesignBanner, type UnsavedDesign } from "@/components/UnsavedDesignBanner";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * The red note "This design is not saved" folds to a strip and unfolds again (Facebook, RD Evans and Helie Gibbs,
 * 05.12.2026): it lay in the middle of the work area and could not be put away.
 */
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
  window.localStorage.clear();
});

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(() => {
  act(() => root?.unmount());
  container?.remove();
  container = null;
  root = null;
});

const tooLarge: UnsavedDesign = { message: "This design is too big to save.", kind: "tooLarge", detail: "QuotaExceededError" };
const broken: UnsavedDesign = { message: "storage", kind: "storageFull", detail: "QuotaExceededError", broken: true };

function render(unsaved: UnsavedDesign, onDeleteHistory: () => void = () => {}) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  act(() => root!.render(createElement(UnsavedDesignBanner, { unsaved, historyLength: 5, onDeleteHistory })));
  return container;
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const click = (element: HTMLElement | null) => act(() => element!.dispatchEvent(new MouseEvent("click", { bubbles: true })));

describe("the note 'This design is not saved'", () => {
  it("shows its whole text with a button that folds it", () => {
    const view = render(tooLarge);
    expect(view.querySelector(".unsaved-design-banner")).not.toBeNull();
    expect(view.querySelector(".unsaved-design-banner.folded")).toBeNull();
    expect(view.textContent).toContain("This design is too big to save.");
    expect(byTestId("unsaved-design-fold")).not.toBeNull();
    expect(view.querySelector(".unsaved-design-header.movable")).not.toBeNull();
  });

  it("folds to a strip with only the title, and unfolds again", () => {
    const view = render(tooLarge);
    click(byTestId("unsaved-design-fold"));
    const strip = view.querySelector(".unsaved-design-banner.folded");
    expect(strip).not.toBeNull();
    expect(strip!.textContent).not.toContain("This design is too big to save.");
    expect(strip!.getAttribute("role")).toBe("alert");
    click(byTestId("unsaved-design-unfold"));
    expect(view.querySelector(".unsaved-design-banner.folded")).toBeNull();
    expect(view.textContent).toContain("This design is too big to save.");
  });

  it("stays folded while the reason is the same, also when the browser's words fill in", () => {
    const view = render(tooLarge);
    click(byTestId("unsaved-design-fold"));
    render({ ...tooLarge, detail: "QuotaExceededError - storage 286 MB of 10 GB used" });
    expect(view.querySelector(".unsaved-design-banner.folded")).not.toBeNull();
  });

  it("opens again when another reason comes", () => {
    const view = render(tooLarge);
    click(byTestId("unsaved-design-fold"));
    render(broken);
    expect(view.querySelector(".unsaved-design-banner.folded")).toBeNull();
    expect(view.textContent).toContain("Keep this design with Export");
  });

  it("does not fold itself when the first reason comes back after another one opened it", () => {
    const view = render(tooLarge);
    click(byTestId("unsaved-design-fold"));
    render(broken);
    expect(view.querySelector(".unsaved-design-banner.folded")).toBeNull();
    render(tooLarge);
    expect(view.querySelector(".unsaved-design-banner.folded")).toBeNull();
    expect(view.textContent).toContain("This design is too big to save.");
  });

  it("still deletes the history after the question", () => {
    const onDeleteHistory = vi.fn();
    render(tooLarge, onDeleteHistory);
    click(byTestId("unsaved-design-delete-history"));
    expect(onDeleteHistory).not.toHaveBeenCalled();
    click(byTestId("unsaved-design-confirm-delete-history"));
    expect(onDeleteHistory).toHaveBeenCalledTimes(1);
  });
});
