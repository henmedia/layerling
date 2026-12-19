import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { nextViewMode, viewModeForKey } from "@/lib/viewMode";

/*
 * Discussion #2858: preview (Ctrl+Alt+P) and presentation (Ctrl+Alt+F), the same key again ends them.
 */

const press = (key: string, extra: Partial<{ ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean; code: string }> = {}) => ({
  key,
  code: `Key${key.toUpperCase()}`,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...extra,
});

describe("preview and presentation keys (Discussion #2858)", () => {
  it("knows Ctrl+Alt+P and Ctrl+Alt+F, also as Cmd+Option on a Mac", () => {
    expect(viewModeForKey(press("p", { ctrlKey: true, altKey: true }))).toBe("preview");
    expect(viewModeForKey(press("f", { ctrlKey: true, altKey: true }))).toBe("presentation");
    expect(viewModeForKey(press("p", { metaKey: true, altKey: true }))).toBe("preview");
    // A German keyboard with AltGr gives no letter for P; the key's place still counts.
    expect(viewModeForKey({ ...press("p", { ctrlKey: true, altKey: true }), key: "π" })).toBe("preview");
  });

  it("leaves the focus mode's Ctrl+Shift+F and plain letters alone", () => {
    expect(viewModeForKey(press("f", { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(viewModeForKey(press("f", { ctrlKey: true, altKey: true, shiftKey: true }))).toBeNull();
    expect(viewModeForKey(press("p", { altKey: true }))).toBeNull();
    expect(viewModeForKey(press("p"))).toBeNull();
    expect(viewModeForKey(press("Tab", { ctrlKey: true, altKey: true }))).toBeNull();
  });

  it("ends a view by its own key and swaps to the other one by the other key", () => {
    expect(nextViewMode(null, "preview")).toBe("preview");
    expect(nextViewMode("preview", "preview")).toBeNull();
    expect(nextViewMode("preview", "presentation")).toBe("presentation");
    expect(nextViewMode("presentation", null)).toBeNull();
  });

  it("keeps the bars' heights out of the layout while a view is on", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/focusMode.css"), "utf8");
    // The ribbon writes its height on the root as an inline style: only !important wins over it.
    expect(css).toMatch(/html\[data-view-mode\]\s*\{[^}]*--editor-toolbar-height:\s*0px\s*!important/);
    expect(css).toContain(".view-mode-exit");
  });
});
