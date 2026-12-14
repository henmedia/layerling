// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const pendingGuideLoads: Array<(value: unknown) => void> = [];
const pendingLangLoads: Array<() => void> = [];

vi.mock("@/lib/guideHelp", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/guideHelp")>();
  return {
    ...actual,
    loadGuideIndex: vi.fn(() => new Promise((resolve) => {
      pendingGuideLoads.push(resolve);
    })),
  };
});

vi.mock("@/lib/i18n", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/i18n")>();
  return {
    ...actual,
    setLanguage: vi.fn(() => new Promise<void>((resolve) => {
      pendingLangLoads.push(resolve);
    })),
  };
});

import { InteractiveHelp } from "@/components/InteractiveHelp";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { DesignDescriptionPopover } from "@/components/DesignDescriptionPopover";

let root: Root | null = null;
let host: HTMLElement | null = null;

afterEach(() => {
  vi.useRealTimers();
  act(() => root?.unmount());
  host?.remove();
  root = null;
  host = null;
  pendingGuideLoads.length = 0;
  pendingLangLoads.length = 0;
  vi.restoreAllMocks();
});

describe("Audit gp2-08b: shell component async races and popover blur", () => {
  it("InteractiveHelp does not reopen after clicking Close while loadGuideIndex is in flight", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        createElement(
          "div",
          null,
          createElement("button", { type: "button", title: "Export STL" }, "Export"),
          createElement(InteractiveHelp, { onExit: vi.fn() }),
        ),
      );
    });

    const targetBtn = host.querySelector<HTMLButtonElement>("button")!;
    act(() => {
      targetBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    expect(pendingGuideLoads.length).toBe(1);
    expect(host.querySelector(".interactive-help-window")).not.toBeNull();

    // Close the help card while loadGuideIndex is still pending.
    const closeBtn = host.querySelector<HTMLButtonElement>(".interactive-help-window button")!;
    act(() => {
      closeBtn.click();
    });
    expect(host.querySelector(".interactive-help-window")).toBeNull();

    // Late resolution must not reopen the closed card.
    await act(async () => {
      pendingGuideLoads[0](null);
      await Promise.resolve();
    });
    expect(host.querySelector(".interactive-help-window")).toBeNull();
  });

  it("LanguageSwitch keeps the newer choice selected when an earlier setLanguage finishes first", async () => {
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(createElement(LanguageSwitch));
    });

    const trigger = host.querySelector<HTMLButtonElement>(".theme-switch-button")!;
    act(() => trigger.click());
    const deBtn = host.querySelector<HTMLButtonElement>('button[lang="de"]')!;
    act(() => deBtn.click());
    expect(pendingLangLoads.length).toBe(1);

    // Pick a second language while the first is still loading.
    act(() => trigger.click());
    const frBtn = host.querySelector<HTMLButtonElement>('button[lang="fr"]')!;
    act(() => frBtn.click());
    expect(pendingLangLoads.length).toBe(2);

    // First language finishes: must not clear the pending "fr" choice.
    await act(async () => {
      pendingLangLoads[0]();
      await Promise.resolve();
    });

    act(() => trigger.click());
    const frItem = host.querySelector<HTMLButtonElement>('button[lang="fr"]')!;
    expect(frItem.getAttribute("aria-checked")).toBe("true");
  });

  it("DesignDescriptionPopover closes when keyboard focus leaves a link inside the popover", () => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);

    act(() => {
      root!.render(
        createElement(
          "div",
          null,
          createElement(
            "article",
            { className: "card" },
            createElement("button", { type: "button", className: "project-card-open" }, "Card"),
            createElement(DesignDescriptionPopover, { text: "See [docs](https://example.com)" }),
          ),
          createElement("button", { type: "button", className: "outside" }, "Outside"),
        ),
      );
    });

    const card = host.querySelector<HTMLElement>(".card")!;
    const outside = host.querySelector<HTMLButtonElement>(".outside")!;

    // Open popover via pointerenter on card.
    act(() => {
      const enter = Object.assign(new Event("pointerenter", { bubbles: false }), { pointerType: "mouse", buttons: 0 });
      card.dispatchEvent(enter);
      vi.advanceTimersByTime(400);
    });
    const popover = document.body.querySelector<HTMLElement>(".design-description-popover");
    expect(popover).not.toBeNull();
    const link = popover!.querySelector<HTMLAnchorElement>("a")!;
    expect(link).not.toBeNull();

    // Move focus into the link inside the popover, then move focus outside.
    act(() => {
      link.focus();
      outside.focus();
      vi.advanceTimersByTime(300);
    });
    expect(document.body.querySelector(".design-description-popover")).toBeNull();
  });
});
