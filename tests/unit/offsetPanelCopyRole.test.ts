// @vitest-environment jsdom
import { act, createElement, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OffsetPanel } from "@/components/workplane/OffsetPanel";
import { setLanguage } from "@/lib/i18n";
import type { OffsetCopyRole } from "@/lib/offsetCopy";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function renderOffsetPanel(initialKeepCopy = false, initialCopyAs: OffsetCopyRole = "hole") {
  let latestKeepCopy = initialKeepCopy;
  let latestCopyAs = initialCopyAs;
  const onApply = vi.fn();

  function Harness() {
    const [keepCopy, setKeepCopy] = useState(initialKeepCopy);
    const [copyAs, setCopyAs] = useState<OffsetCopyRole>(initialCopyAs);
    return createElement(OffsetPanel, {
      targetName: "Calculator",
      distance: 2,
      shrink: false,
      sideways: false,
      keepCopy,
      copyAs,
      edges: "round",
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      busy: false,
      error: null,
      appliedFeatureCount: 0,
      reversibleFeatureCount: 0,
      historyOptions: [],
      onRemoveFeature: () => {},
      onDistanceChange: () => {},
      onShrinkChange: () => {},
      onSidewaysChange: () => {},
      onKeepCopyChange: (next) => {
        latestKeepCopy = next;
        setKeepCopy(next);
      },
      onCopyAsChange: (next) => {
        latestCopyAs = next;
        setCopyAs(next);
      },
      onEdgesChange: () => {},
      onApply,
      onCancel: () => {},
    });
  }

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => root.render(createElement(Harness)));

  return {
    container,
    getKeepCopy: () => latestKeepCopy,
    getCopyAs: () => latestCopyAs,
    onApply,
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

describe("OffsetPanel keep-original role choice (Discussion #2559)", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("hides the role choice until Keep the original is ticked, defaults to hole, and switches to solid", () => {
    setLanguage("en");
    const harness = renderOffsetPanel(false, "hole");
    try {
      expect(harness.container.querySelector(".offset-copy-role")).toBeNull();

      const checkboxes = harness.container.querySelectorAll<HTMLInputElement>('input[type="checkbox"]');
      const keepCopyBox = checkboxes[1];
      expect(keepCopyBox).toBeDefined();

      act(() => {
        keepCopyBox.click();
      });
      expect(harness.getKeepCopy()).toBe(true);

      const roleGroup = harness.container.querySelector(".offset-copy-role");
      expect(roleGroup).not.toBeNull();
      const radios = [...roleGroup!.querySelectorAll<HTMLButtonElement>('button[role="radio"]')];
      expect(radios).toHaveLength(2);
      expect(radios[0].textContent).toBe("Added body is a hole");
      expect(radios[0].getAttribute("aria-checked")).toBe("true");
      expect(radios[1].textContent).toBe("Added body is solid, the original becomes the hole");
      expect(radios[1].getAttribute("aria-checked")).toBe("false");

      act(() => {
        radios[1].click();
      });
      expect(harness.getCopyAs()).toBe("solid");
      expect(radios[1].getAttribute("aria-checked")).toBe("true");
      expect(radios[0].getAttribute("aria-checked")).toBe("false");

      // Unchecking hides the group again, re-checking remembers the solid choice in panel state.
      act(() => {
        keepCopyBox.click();
      });
      expect(harness.container.querySelector(".offset-copy-role")).toBeNull();

      act(() => {
        keepCopyBox.click();
      });
      const radiosAgain = [...harness.container.querySelectorAll<HTMLButtonElement>('.offset-copy-role button[role="radio"]')];
      expect(radiosAgain[1].getAttribute("aria-checked")).toBe("true");
    } finally {
      harness.unmount();
    }
  });

  it("renders German labels without English fallback", () => {
    setLanguage("de");
    const harness = renderOffsetPanel(true, "solid");
    try {
      const radios = [...harness.container.querySelectorAll<HTMLButtonElement>('.offset-copy-role button[role="radio"]')];
      expect(radios[0].textContent).toBe("Neuer Körper ist ein Loch");
      expect(radios[1].textContent).toBe("Neuer Körper ist massiv, das Original wird zum Loch");
      const hint = harness.container.querySelector(".offset-copy-role .shell-openings-summary")?.textContent ?? "";
      expect(hint).toContain("massiv");
      expect(hint).not.toMatch(/\bsolid\b/i);
    } finally {
      harness.unmount();
    }
  });
});
