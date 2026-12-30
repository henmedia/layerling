import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FOCUS_FOOTER_ALWAYS_EDGE_PX,
  FOCUS_FOOTER_EDGE_PX,
  browserFillsScreen,
  focusBarReachesPanels,
  focusModeShown,
  isAtBottomEdge,
  isFocusFooterControlTarget,
  isFocusFooterPointer,
  isFocusModeKey,
  shouldTriggerFocusFooter,
} from "@/lib/focusMode";

const key = (over: Partial<{ key: string; code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean }>) => ({
  key: "F",
  code: "KeyF",
  ctrlKey: true,
  metaKey: false,
  shiftKey: true,
  altKey: false,
  ...over,
});

describe("focus mode (Discussion #1554)", () => {
  it("shows when chosen, or while the browser fills the screen unless it was switched off there", () => {
    expect(focusModeShown(false, false, false)).toBe(false);
    expect(focusModeShown(true, false, false)).toBe(true);
    expect(focusModeShown(false, true, false)).toBe(true);
    expect(focusModeShown(false, true, true)).toBe(false);
    expect(focusModeShown(true, true, true)).toBe(true);
  });

  it("takes Ctrl+Shift+F and Cmd+Shift+F, not F, Shift+F or Ctrl+Alt+Shift+F", () => {
    expect(isFocusModeKey(key({}))).toBe(true);
    expect(isFocusModeKey(key({ ctrlKey: false, metaKey: true }))).toBe(true);
    // A keyboard layout that gives another letter on that key still counts by its position.
    expect(isFocusModeKey(key({ key: "Ф" }))).toBe(true);
    expect(isFocusModeKey(key({ ctrlKey: false }))).toBe(false);
    expect(isFocusModeKey(key({ shiftKey: false }))).toBe(false);
    expect(isFocusModeKey(key({ altKey: true }))).toBe(false);
    expect(isFocusModeKey(key({ key: "g", code: "KeyG" }))).toBe(false);
  });

  it("knows the browser's full screen by display-mode or by a window as large as the screen", () => {
    const screen = { width: 1920, height: 1080 };
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, screen })).toBe(true);
    // Rounding at a zoom that is not 100 %.
    expect(browserFillsScreen({ innerWidth: 1919.5, innerHeight: 1079.5, screen })).toBe(true);
    // A maximised window keeps the task bar and the browser's bars.
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 937, screen })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 800, innerHeight: 600, screen, matchMedia: () => ({ matches: true }) })).toBe(true);
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, screen: null })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, screen: { width: 0, height: 0 } })).toBe(false);
  });

  it("knows when the bar in the middle reaches the panels at the right edge", () => {
    expect(focusBarReachesPanels(583, 540)).toBe(true);
    expect(focusBarReachesPanels(583, 1080)).toBe(true);
    expect(focusBarReachesPanels(583, 1366)).toBe(false);
    // The properties follow the toolbar size.
    expect(focusBarReachesPanels(583, 1300)).toBe(false);
    expect(focusBarReachesPanels(583, 1300, 1.2)).toBe(true);
    expect(focusBarReachesPanels(583, 1536)).toBe(false);
    expect(focusBarReachesPanels(583, 1920)).toBe(false);
    expect(focusBarReachesPanels(0, 540)).toBe(false);
  });

  it("is not fooled by the browser's zoom (#1738)", () => {
    const screen = { width: 1920, height: 1080 };
    // A maximised window zoomed out to 75 %: the page is 2560 x 1333 of its own pixels, the window 1920 wide as ever.
    expect(browserFillsScreen({ innerWidth: 2560, innerHeight: 1333, outerWidth: 1920, screen })).toBe(false);
    // The same at 50 % and at 80 %, and at 100 % with the window's border.
    expect(browserFillsScreen({ innerWidth: 3840, innerHeight: 2000, outerWidth: 1920, screen })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 2400, innerHeight: 1200, outerWidth: 1920, screen })).toBe(false);
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 937, outerWidth: 1936, screen })).toBe(false);
    // F11 still counts, zoomed or not.
    expect(browserFillsScreen({ innerWidth: 1920, innerHeight: 1080, outerWidth: 1920, screen })).toBe(true);
    expect(browserFillsScreen({ innerWidth: 2560, innerHeight: 1440, outerWidth: 1920, screen })).toBe(true);
  });

  it("reveals the footer at the bottom edge only for mouse or hovering pen, not touch", () => {
    expect(isFocusFooterPointer("mouse")).toBe(true);
    expect(isFocusFooterPointer("pen")).toBe(true);
    expect(isFocusFooterPointer("touch")).toBe(false);
    expect(isFocusFooterPointer("")).toBe(false);

    expect(FOCUS_FOOTER_EDGE_PX).toBe(12);
    expect(FOCUS_FOOTER_ALWAYS_EDGE_PX).toBe(5);
    expect(isAtBottomEdge(1080 - FOCUS_FOOTER_EDGE_PX, 1080)).toBe(true);
    expect(isAtBottomEdge(1079, 1080)).toBe(true);
    expect(isAtBottomEdge(1080, 1080)).toBe(true);
    expect(isAtBottomEdge(1080 - FOCUS_FOOTER_EDGE_PX - 1, 1080)).toBe(false);
    expect(isAtBottomEdge(1081, 1080)).toBe(false);
    expect(isAtBottomEdge(0, 0)).toBe(false);
    expect(isAtBottomEdge(Number.NaN, 1080)).toBe(false);
    // Without a DOM control target (null), the whole 12 px strip triggers and above 12 px does not.
    expect(shouldTriggerFocusFooter(1080 - 10, 1080, null)).toBe(true);
    expect(shouldTriggerFocusFooter(1080 - 13, 1080, null)).toBe(false);
    expect(isFocusFooterControlTarget(null)).toBe(false);
  });

  it("keeps --editor-footer-height at 0 in focus mode, gates the overlay off in view modes, and respects reduced motion", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/focusMode.css"), "utf8");
    expect(css).toMatch(/html\[data-focus-mode="on"\]\s*\{[^}]*--editor-footer-height:\s*0px/);
    expect(css).toContain('html[data-focus-mode="on"]:not([data-view-mode]) .layerling-editor > .dashboard-legal.editor-legal.focus-footer-shown');
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toMatch(/html\[data-view-mode\][^{]*\.dashboard-legal\.editor-legal[^{]*\{[^}]*display:\s*none\s*!important/);
  });

  it("lifts the bottom scrollbar and controls above it by 10 px in focus mode while leaving normal mode unchanged", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/viewScrollbars.css"), "utf8");
    expect(css).toMatch(/\.view-scrollbars\s*\{[^}]*--view-scrollbar-bottom:\s*4px;/);
    expect(css).toMatch(/html\[data-focus-mode="on"\] \.view-scrollbars\s*\{\s*--view-scrollbar-bottom:\s*14px;\s*\}/);
    expect(css).toMatch(/\.workplane-stage:has\(> \.view-scrollbars\) \.grid-settings\s*\{[^}]*bottom:\s*26px;/);
    expect(css).toMatch(/html\[data-focus-mode="on"\] \.workplane-stage:has\(> \.view-scrollbars\) \.grid-settings\s*\{\s*bottom:\s*36px;\s*\}/);
    expect(css).toMatch(/html\[data-focus-mode="on"\] \.sketch-workspace-stage:has\(> \.view-scrollbars\) \.grid-settings\s*\{\s*bottom:\s*36px;\s*\}/);
    expect(css).toMatch(/html\[data-focus-mode="on"\]\[data-view-cube-position\^="bottom-"\] \.workplane-stage:has\(> \.view-scrollbars\) \.view-cube\s*\{\s*bottom:\s*36px;\s*\}/);
    expect(css).toMatch(/html\[data-focus-mode="on"\]\[data-view-cube-position="bottom-right"\] \.workplane-stage:has\(> \.view-scrollbars\):has\(> \.grid-settings\) \.view-cube\s*\{\s*bottom:\s*61px;\s*\}/);
  });
});
