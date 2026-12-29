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
const broken: UnsavedDesign = { message: "storage", kind: "storageFull", detail: "QuotaExceededError", writeRefused: true };

function render(unsaved: UnsavedDesign, onDeleteHistory: () => void = () => {}, copy: { onSaveCopy?: () => void; savingCopy?: boolean; historyLength?: number } = {}) {
  container ??= document.body.appendChild(document.createElement("div"));
  root ??= createRoot(container);
  const { historyLength = 5, ...rest } = copy;
  act(() => root!.render(createElement(UnsavedDesignBanner, { unsaved, historyLength, onDeleteHistory, ...rest })));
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
    expect(view.textContent).toContain("keep this design with Export");
    // Names the likely session-only site-data cause (#2565) without calling storage certainly damaged.
    expect(view.textContent).toContain("chrome://settings/content/siteData");
    expect(view.textContent).toContain("300 MB");
    expect(view.textContent).toContain("delete the site data");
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

  it("puts the rescue copy before diagnostics and waits for the storage probe before offering deletion (#2565)", () => {
    const onSaveCopy = vi.fn();
    const view = render({ ...broken, writeRefused: undefined }, () => {}, { onSaveCopy });
    expect(byTestId("unsaved-design-delete-history")).toBeNull();
    render(broken, () => {}, { onSaveCopy });
    const copy = byTestId("unsaved-design-save-copy")!;
    expect(copy.compareDocumentPosition(view.querySelector(".unsaved-design-detail")!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(byTestId("unsaved-design-delete-history")).toBeNull();
    click(copy);
    expect(onSaveCopy).toHaveBeenCalledOnce();
    render({ ...broken, writeRefused: false }, () => {}, { onSaveCopy });
    expect(byTestId("unsaved-design-delete-history")).not.toBeNull();
  });

  it("still deletes the history after the question", () => {
    const onDeleteHistory = vi.fn();
    render(tooLarge, onDeleteHistory);
    click(byTestId("unsaved-design-delete-history"));
    expect(onDeleteHistory).not.toHaveBeenCalled();
    click(byTestId("unsaved-design-confirm-delete-history"));
    expect(onDeleteHistory).toHaveBeenCalledTimes(1);
  });

  // "Save a copy to this computer" (Facebook user group, 16.12.2026): the note said "keep a copy with Export" without a
  // button for it, and where the browser's storage itself is full, deleting the history freed nothing.
  it("saves a copy to this computer at one click, without a question", () => {
    const onSaveCopy = vi.fn();
    const onDeleteHistory = vi.fn();
    const view = render(tooLarge, onDeleteHistory, { onSaveCopy });
    const button = byTestId("unsaved-design-save-copy");
    expect(button?.textContent).toContain("Save a copy to this computer");
    expect(view.textContent).toContain("without its undo steps");
    click(button);
    expect(onSaveCopy).toHaveBeenCalledTimes(1);
    expect(onDeleteHistory).not.toHaveBeenCalled();
  });

  it("puts the copy first and lets Delete history step back beside it", () => {
    render(tooLarge, () => {}, { onSaveCopy: () => {} });
    const buttons = [...document.querySelectorAll<HTMLButtonElement>(".unsaved-design-buttons button")];
    expect(buttons.map((button) => button.dataset.testid)).toEqual(["unsaved-design-save-copy", "unsaved-design-delete-history"]);
    expect(buttons[0].classList.contains("primary")).toBe(true);
    expect(buttons[1].classList.contains("secondary")).toBe(true);
  });

  it("offers the copy where deleting the history cannot help: broken storage, another reason, no earlier steps", () => {
    const onSaveCopy = vi.fn();
    render(broken, () => {}, { onSaveCopy });
    expect(byTestId("unsaved-design-delete-history")).toBeNull();
    click(byTestId("unsaved-design-save-copy"));
    render({ message: "Something else", kind: "other", detail: "" }, () => {}, { onSaveCopy });
    expect(byTestId("unsaved-design-delete-history")).toBeNull();
    click(byTestId("unsaved-design-save-copy"));
    render(tooLarge, () => {}, { onSaveCopy, historyLength: 1 });
    expect(byTestId("unsaved-design-delete-history")).toBeNull();
    click(byTestId("unsaved-design-save-copy"));
    expect(onSaveCopy).toHaveBeenCalledTimes(3);
  });

  it("waits while a save runs", () => {
    const onSaveCopy = vi.fn();
    render(tooLarge, () => {}, { onSaveCopy, savingCopy: true });
    const button = byTestId("unsaved-design-save-copy") as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    click(button);
    expect(onSaveCopy).not.toHaveBeenCalled();
    render(tooLarge, () => {}, { onSaveCopy, savingCopy: false });
    expect((byTestId("unsaved-design-save-copy") as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the copy out of the question before the history goes, and brings it back after Cancel", () => {
    const view = render(tooLarge, () => {}, { onSaveCopy: () => {} });
    click(byTestId("unsaved-design-delete-history"));
    expect(byTestId("unsaved-design-save-copy")).toBeNull();
    expect(view.textContent).not.toContain("without its undo steps");
    const cancel = [...view.querySelectorAll<HTMLButtonElement>(".unsaved-design-actions button")].find((button) => button.textContent === "Cancel");
    click(cancel ?? null);
    expect(byTestId("unsaved-design-save-copy")).not.toBeNull();
  });

  it("has no copy button where the editor gives none, as before", () => {
    render(tooLarge);
    expect(byTestId("unsaved-design-save-copy")).toBeNull();
    expect(byTestId("unsaved-design-delete-history")?.classList.contains("secondary")).toBe(false);
  });
});
