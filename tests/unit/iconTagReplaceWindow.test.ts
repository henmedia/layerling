// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IconTagPanel } from "@/components/workplane/IconTagPanel";
import { t } from "@/lib/i18n";
import { tracedIconSource } from "@/lib/pictureIcon";

/** 60 x 60 pixels: a light board with a dark mast under it, on transparent or on white. */
function surfer(background: [number, number, number, number]) {
  const data = new Uint8ClampedArray(60 * 60 * 4);
  for (let y = 0; y < 60; y += 1) {
    for (let x = 0; x < 60; x += 1) {
      const board = y >= 20 && y < 28 && x >= 5 && x < 55;
      const mast = y >= 28 && y < 55 && x >= 26 && x < 34;
      data.set(board ? [230, 230, 230, 255] : mast ? [20, 20, 20, 255] : background, (y * 60 + x) * 4);
    }
  }
  return { width: 60, height: 60, data };
}

describe("the icon tag window opened by \"Another file\" on a tag's card (Discussion #3059)", () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    URL.createObjectURL = vi.fn(() => "blob:outline");
    URL.revokeObjectURL = vi.fn();
    host = document.body.appendChild(document.createElement("div"));
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); });

  const open = (background: [number, number, number, number], onCreate = vi.fn(async () => {})) => {
    const source = tracedIconSource("surfer", surfer(background));
    act(() => root.render(createElement(IconTagPanel, { replacing: { source, fileName: "surfer.png" }, onClose: () => {}, onCreate })));
    return onCreate;
  };
  const choice = (part: "dark" | "light" | "whole") => [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((button) => button.textContent === t(`iconTag.part.${part}`))!;

  it("starts with the picture and hands over the part chosen; the tag keeps its width", async () => {
    const onCreate = open([0, 0, 0, 0]);
    expect(host.textContent).toContain("surfer.png");
    expect(host.querySelector(".icon-tag-width")).toBeNull();
    expect(choice("light").getAttribute("aria-checked")).toBe("true");
    act(() => choice("whole").click());
    expect(choice("whole").getAttribute("aria-checked")).toBe("true");
    await act(async () => { host.querySelector<HTMLButtonElement>(".icon-tag-ok")!.click(); });
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect((onCreate.mock.calls as unknown as [{ part: string }][])[0][0].part).toBe("whole");
  });

  it("greys the whole picture out without transparency and says why", () => {
    open([255, 255, 255, 255]);
    expect(choice("whole").disabled).toBe(true);
    expect(host.textContent).toContain(t("iconTag.wholeNeedsTransparent"));
    expect(choice("dark").disabled).toBe(false);
  });
});
