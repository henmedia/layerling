import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../apps/web/src/app/focusMode.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
/** The selectors of every rule that sets `property`. */
const selectorsSetting = (property: string) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .filter(([, , body]) => new RegExp(`(?:^|[;\\s])${property}\\s*:`).test(body))
  .flatMap(([, selectors]) => selectors.split(/,\s*\n/).map((selector) => selector.trim()));

describe("the large tool insert window (PR #3349)", () => {
  it("is not pushed down below the focus bar or the way back, as the docked panels are", () => {
    const pushed = selectorsSetting("top").filter((selector) => selector.includes(".top-action-panel"));
    expect(pushed).toHaveLength(2);
    for (const selector of pushed) expect(selector).toContain(":not(:where(.tool-insert-large))");
  });

  it("keeps its settings as tall as its row", () => {
    const capped = selectorsSetting("max-height").filter((selector) => selector.includes(".import-action-panel"));
    expect(capped).toHaveLength(2);
    for (const selector of capped) expect(selector).toContain(".tool-insert-large");
  });
});
