import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const focusCss = () => readFileSync(resolve("apps/web/src/app/focusMode.css"), "utf8").replace(/\r\n/g, "\n");

describe("Audit gp35-80: floating status notice stays below the Focus Mode bar on narrow viewports", () => {
  it("shifts .editor-status down to +56px when data-focus-bar='over-panels' is set", () => {
    const css = focusCss();
    expect(css).toMatch(/html\[data-focus-bar="over-panels"\][^{]*\.editor-status[^{]*\{\n {2}top: calc\(var\(--editor-toolbar-height\) \+ 56px\);/);
  });
});
