// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { LidPanel } from "@/components/workplane/LidPanel";
import { t } from "@/lib/i18n";
import { lidGasketRing, MIN_LID_GASKET_RING } from "@/lib/lidGasket";
import { LID_DEFAULTS, type LidOptions } from "@/lib/lidTool";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length) cleanups.pop()!();
});

function renderLidPanel(settings: Partial<LidOptions>) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  cleanups.push(() => {
    act(() => root.unmount());
    host.remove();
  });
  act(() => root.render(createElement(LidPanel, {
    targetName: "Box",
    settings: { ...LID_DEFAULTS, ...settings },
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    busy: false,
    error: null,
    onChange: () => {},
    onApply: () => {},
    onCancel: () => {},
  })));
  return host;
}

describe("Audit gp30-09: LidPanel inline warning when gasket ring is thinner than MIN_LID_GASKET_RING", () => {
  it("shows lid.error.gasketThinRing as a role=status span below the gasket hint when ring width < MIN_LID_GASKET_RING", () => {
    const thin = { gasket: true, gasketWidth: 1, gasketDepth: 0.8, gasketRise: 2 };
    expect(lidGasketRing({ width: thin.gasketWidth, depth: thin.gasketDepth, rise: thin.gasketRise }).width).toBeLessThan(MIN_LID_GASKET_RING);

    const host = renderLidPanel(thin);
    const hint = host.querySelector('[data-testid="lid-gasket-hint"]');
    expect(hint).not.toBeNull();
    const warning = hint!.nextElementSibling;
    expect(warning).not.toBeNull();
    expect(warning!.tagName).toBe("SPAN");
    expect(warning!.className).toBe("shell-openings-summary");
    expect(warning!.getAttribute("role")).toBe("status");
    expect(warning!.textContent).toBe(t("lid.error.gasketThinRing"));
  });

  it("stays quiet for valid gasket rings (default and exact MIN_LID_GASKET_RING boundary)", () => {
    const defaultHost = renderLidPanel({ gasket: true });
    expect(defaultHost.textContent).not.toContain(t("lid.error.gasketThinRing"));
    expect(defaultHost.querySelector('[data-testid="lid-gasket-hint"]')?.textContent).toContain("1.52 mm");

    // Boundary: width 1, depth 1.6, rise 0.3 => height 1.9, ring width = min(0.8, 0.95 * 1.6 / 1.9) = 0.8 exactly.
    const atBoundary = { gasket: true, gasketWidth: 1, gasketDepth: 1.6, gasketRise: 0.3 };
    expect(lidGasketRing({ width: atBoundary.gasketWidth, depth: atBoundary.gasketDepth, rise: atBoundary.gasketRise }).width).toBeCloseTo(MIN_LID_GASKET_RING, 9);
    const boundaryHost = renderLidPanel(atBoundary);
    expect(boundaryHost.textContent).not.toContain(t("lid.error.gasketThinRing"));
  });

  it("does not show the thin-ring warning when gasket is off or unsupported by the lid type", () => {
    const offHost = renderLidPanel({ gasket: false, gasketWidth: 1, gasketDepth: 0.8, gasketRise: 2 });
    expect(offHost.textContent).not.toContain(t("lid.error.gasketThinRing"));

    const slideHost = renderLidPanel({ gasket: true, type: "slide", gasketWidth: 1, gasketDepth: 0.8, gasketRise: 2 });
    expect(slideHost.textContent).not.toContain(t("lid.error.gasketThinRing"));
    expect(slideHost.textContent).toContain(t("lid.error.gasketType"));
  });
});
