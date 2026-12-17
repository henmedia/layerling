import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const APP_DIR = path.resolve(process.cwd(), "apps/web/src/app");

describe("Audit gp10-06: prefers-reduced-motion disables UI animations", () => {
  it("disables entrance and spinner animations under prefers-reduced-motion: reduce", () => {
    const globals = fs.readFileSync(path.join(APP_DIR, "globals.css"), "utf8");
    const dashboard = fs.readFileSync(path.join(APP_DIR, "dashboard.css"), "utf8");
    const historyView = fs.readFileSync(path.join(APP_DIR, "historyView.css"), "utf8");

    const reduceBlock = (css: string) => {
      const blocks = [...css.matchAll(/@media\s*\(\s*prefers-reduced-motion:\s*reduce\s*\)\s*\{([\s\S]*?)\n\}/g)];
      return blocks.map((m) => m[1]).join("\n");
    };

    const gReduce = reduceBlock(globals);
    for (const sel of [
      ".editor-loading-screen",
      ".editor-skeleton-shimmer::after",
      ".project-preview-spinner",
      ".edge-modifier-spinner",
      ".split-panel-spinner",
      ".tape-tool-popover",
      ".section-tool-popover",
      ".outliner-panel",
    ]) {
      expect(gReduce).toContain(sel);
    }

    // A circle standing still would read as a hang: the spinners fade instead of turning.
    expect(globals).toContain("@keyframes spinner-breathe");
    for (const css of [globals, dashboard, historyView]) expect(reduceBlock(css)).toContain("animation: spinner-breathe");

    expect(reduceBlock(dashboard)).toContain(".dashboard-backup-button .spinning");
    expect(reduceBlock(historyView)).toContain(".history-view-spinner");
  });
});
