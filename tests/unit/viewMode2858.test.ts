import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { isTurntableKey, nextViewMode, viewModeForKey } from "@/lib/viewMode";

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
    // A Mac gives π for Option+P; a Greek letter is the key's place, as the editor reads other scripts.
    expect(viewModeForKey({ ...press("p", { metaKey: true, altKey: true }), key: "π" })).toBe("preview");
    // ... and ƒ for Option+F, a Latin letter: Cmd is never AltGr (Antigravity, round 2).
    expect(viewModeForKey({ ...press("f", { metaKey: true, altKey: true }), key: "ƒ" })).toBe("presentation");
  });

  it("lets AltGr type its sign on P or F (Antigravity, review of #2858)", () => {
    // US international: AltGr+P types ö; Hungarian and Czech: AltGr+F types [. Windows sends AltGr as Ctrl+Alt.
    expect(viewModeForKey({ ...press("p", { ctrlKey: true, altKey: true }), key: "ö" })).toBeNull();
    expect(viewModeForKey({ ...press("f", { ctrlKey: true, altKey: true }), key: "[" })).toBeNull();
    // A Cyrillic keyboard has no Latin letter there: the key's place counts.
    expect(viewModeForKey({ ...press("p", { ctrlKey: true, altKey: true }), key: "з" })).toBe("preview");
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

  it("knows T alone as the presentation's turntable", () => {
    expect(isTurntableKey(press("t"))).toBe(true);
    expect(isTurntableKey(press("T"))).toBe(true);
    // Another script: the key's place counts.
    expect(isTurntableKey({ ...press("t"), key: "е" })).toBe(true);
    expect(isTurntableKey(press("t", { ctrlKey: true }))).toBe(false);
    expect(isTurntableKey(press("t", { shiftKey: true }))).toBe(false);
    expect(isTurntableKey(press("t", { altKey: true }))).toBe(false);
    expect(isTurntableKey(press("r"))).toBe(false);
  });

  it("keeps the bars' heights out of the layout while a view is on", () => {
    const css = readFileSync(resolve(process.cwd(), "apps/web/src/app/focusMode.css"), "utf8");
    // The ribbon writes its height on the root as an inline style: only !important wins over it.
    expect(css).toMatch(/html\[data-view-mode\]\s*\{[^}]*--editor-toolbar-height:\s*0px\s*!important/);
    expect(css).toContain(".view-mode-exit");
  });
});
