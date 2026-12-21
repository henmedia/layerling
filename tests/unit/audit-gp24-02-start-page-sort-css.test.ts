import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("audit gp24-02: start page sort field does not clip select options on narrow viewports", () => {
  it("keeps .dashboard-select select from shrinking below its option width and gives wrapped labels vertical padding", () => {
    const css = readFileSync("apps/web/src/app/globals.css", "utf8");

    const blockStart = css.indexOf(".dashboard-select {\n  display: inline-flex;");
    expect(blockStart).toBeGreaterThan(-1);
    const blockEnd = css.indexOf("}", blockStart);
    const selectContainerRule = css.slice(blockStart, blockEnd + 1);
    expect(selectContainerRule).toContain("min-height: 36px;");
    expect(selectContainerRule).toContain("padding: 4px 9px;");

    const selectStart = css.indexOf(".dashboard-select select {", blockEnd);
    expect(selectStart).toBeGreaterThan(-1);
    const selectEnd = css.indexOf("}", selectStart);
    const selectRule = css.slice(selectStart, selectEnd + 1);
    expect(selectRule).toContain("flex-shrink: 0;");
    expect(selectRule).toContain("max-width: 100%;");
  });
});
