// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DesignDescriptionPopover } from "@/components/DesignDescriptionPopover";
import { cardTooltip } from "@/lib/cardTooltip";

const NAME = "Coffee Bottle Exact Dimensions (Ready for decoration)";

describe("the full name of a design on its card (Discussion #2763)", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it("comes before the hint in the tooltip, and stands alone without one", () => {
    expect(cardTooltip(NAME, "Drag onto a folder")).toBe(`${NAME}\nDrag onto a folder`);
    expect(cardTooltip(NAME, false)).toBe(NAME);
    expect(cardTooltip(NAME)).toBe(NAME);
  });

  it("is the heading of the description box, as plain text", () => {
    vi.useFakeTimers();
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const host = document.body.appendChild(document.createElement("div"));
    const root = createRoot(host);
    const name = "Cup **v2** <b>";
    act(() => root.render(createElement("div", { className: "card" }, createElement(DesignDescriptionPopover, { name, text: "For **PETG**" }))));
    act(() => {
      host.querySelector(".card")!.dispatchEvent(new MouseEvent("pointerenter"));
      vi.advanceTimersByTime(1000);
    });
    const box = document.body.querySelector(".design-description-popover")!;
    expect(box.firstElementChild!.textContent).toBe(name);
    // Without its own dir, a name in Latin letters would turn an Arabic description left to right.
    expect(box.firstElementChild!.getAttribute("dir")).toBe("auto");
    expect(box.querySelector("strong")!.textContent).toBe("PETG");
    act(() => root.unmount());
  });
});
