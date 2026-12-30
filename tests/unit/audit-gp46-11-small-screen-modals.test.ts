// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TabletHint } from "@/components/TabletHint";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const globalsCss = readFileSync(resolve(process.cwd(), "apps/web/src/app/globals.css"), "utf8");

function ruleAt(css: string, anchor: string, span = 450): string {
  const index = css.indexOf(anchor);
  return index >= 0 ? css.slice(index, index + span) : "";
}

describe("Audit gp46-11: small-screen TabletHint, Workspace Settings, and landscape view bar", () => {
  const cleanups: Array<() => void> = [];
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    vi.restoreAllMocks();
  });

  it("wraps TabletHint's guide link inside .install-app-hint-actions so narrow phones wrap the button below the text", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn((query: string) => ({
      matches: query === "(pointer: coarse)" || query === "(hover: none)",
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as unknown as typeof window.matchMedia;
    cleanups.push(() => { window.matchMedia = originalMatchMedia; });
    window.localStorage.removeItem("layerling.tabletHintDismissed");

    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    cleanups.push(() => {
      act(() => root.unmount());
      host.remove();
    });

    act(() => {
      root.render(createElement(TabletHint, { variant: "dashboard" }));
    });

    const actions = host.querySelector(".tablet-hint .install-app-hint-actions");
    expect(actions).not.toBeNull();
    expect(actions?.querySelector("a.install-app-hint-button")).not.toBeNull();
  });

  it("keeps floating hints below Workspace Settings modal and prevents 375px vertical squeezing/top overflow", () => {
    const floating = ruleAt(globalsCss, ".install-app-hint.install-app-hint-floating {", 320);
    const zMatch = floating.match(/z-index:\s*(\d+)/);
    const modal = ruleAt(globalsCss, ".workspace-modal {", 200);
    const modalZ = modal.match(/z-index:\s*(\d+)/);
    expect(Number(zMatch?.[1])).toBeLessThan(Number(modalZ?.[1]));

    const narrow = ruleAt(globalsCss, "@media (max-width: 700px) {\n  .install-app-hint.install-app-hint-floating", 650);
    expect(narrow).toContain("max-height:");
    expect(narrow).toContain("overflow-y: auto");
    expect(narrow).toContain(".install-app-hint-text");
  });

  it("gives Workspace Settings a pinned header and single-column scrollable layout on 375x667 phones", () => {
    const phoneStart = globalsCss.indexOf("@media (max-width: 640px) {\n  .bed-overhang-warning");
    expect(phoneStart).toBeGreaterThan(0);
    const modalIdx = globalsCss.indexOf(".workspace-modal-layout {", phoneStart);
    expect(modalIdx).toBeGreaterThan(phoneStart);
    const chunk = globalsCss.slice(modalIdx, modalIdx + 1200);
    expect(chunk).toContain("flex-direction: column;");
    expect(chunk).toContain("overflow: hidden auto;");
    // The search and the categories keep their height: squeezed to a line, they could not be reached.
    expect(chunk).toMatch(/\.workspace-settings-nav \{\s*flex: 0 0 auto;/);
    expect(chunk).toContain("overflow: visible;");
  });

  it("repositions the multi-column view bar beside the cube on landscape phones and 200% zoom (max-height: 440px)", () => {
    const shortRule = ruleAt(globalsCss, "@media (max-height: 440px) {", 600);
    expect(shortRule).toContain(".camera-controls[data-two-columns=\"true\"]");
    expect(shortRule).toContain("repeat(6, auto)");
    // Below the floating title bar, 46 px high from the top of the stage.
    expect(shortRule).toContain("top: 48px");
  });
});
