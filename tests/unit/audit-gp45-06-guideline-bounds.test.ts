// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { GuideLinePanel } from "@/components/workplane/GuideLinePanel";
import { guideLinesForBox, newGuideLines } from "@/lib/guideLines";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("GP45-06: guide line offsets stay finite and bounded", () => {
  const box = { minX: -10, maxX: 10, minY: 0, maxY: 20, minZ: -10, maxZ: 10 };

  it("never stores Infinity or out-of-range coordinates from extreme offsets", () => {
    const fromInf = newGuideLines([], guideLinesForBox(box, ["left"], Number.POSITIVE_INFINITY, null));
    for (const seg of fromInf) {
      expect([seg.x, seg.y, seg.z, seg.x2, seg.y2, seg.z2].every(Number.isFinite)).toBe(true);
    }
    expect(fromInf).toHaveLength(0);

    const fromHuge = newGuideLines([], guideLinesForBox(box, ["left"], 1e308, null));
    for (const seg of fromHuge) {
      expect([seg.x, seg.y, seg.z, seg.x2, seg.y2, seg.z2].every(Number.isFinite)).toBe(true);
    }
    expect(fromHuge).toHaveLength(0);

    // Normal offsets (positive, zero, negative) still work identically.
    const normal = newGuideLines([], guideLinesForBox(box, ["left"], -5, null));
    expect(normal).toHaveLength(1);
    expect(normal[0].x).toBe(-15);
  });

  it("disables Apply and refuses overflowing 1e308 offsets in GuideLinePanel, and allows minus on touch", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    const onChange = vi.fn();
    const onApply = vi.fn();
    const cmWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, scale: "1:10 (centimeters)" as const };

    try {
      act(() => {
        root.render(
          createElement(GuideLinePanel, {
            targetName: "Box",
            settings: { edges: ["left"], offset: 0 },
            workspace: cmWorkspace,
            onChange,
            onApply,
            onCancel: () => {},
          }),
        );
      });
      const input = host.querySelector<HTMLInputElement>('[data-testid="guide-line-offset"]')!;
      const applyButton = host.querySelector<HTMLButtonElement>('[data-testid="guide-line-apply"]')!;
      expect(input.inputMode).toBe("text");

      const setInputValue = (value: string) => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        act(() => {
          setter.call(input, value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
      };

      setInputValue("1e308");
      expect(applyButton.disabled).toBe(true);
      expect(onChange).not.toHaveBeenCalled();

      setInputValue("-2.5");
      expect(applyButton.disabled).toBe(false);
      expect(onChange).toHaveBeenLastCalledWith({ offset: -25 });
    } finally {
      act(() => root.unmount());
      host.remove();
    }
  });
});
