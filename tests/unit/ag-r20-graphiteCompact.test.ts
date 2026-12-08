import path from "node:path";
import { describe, expect, it } from "vitest";
import { graphiteThemeCss, readGraphiteSources } from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");

describe("graphite theme, written compact (Antigravity round 20)", () => {
  it("writes one rule per line, without indents or spaces around the colon", () => {
    const generated = graphiteThemeCss(readGraphiteSources(root));
    const rules = generated.slice(generated.indexOf("*/") + 2).trim().split("\n");
    expect(rules.length).toBeGreaterThan(100);
    expect(rules.filter((line) => /^\s/.test(line))).toEqual([]);
    expect(generated).not.toMatch(/\{\n/);
    expect(generated).toContain("{border:0 solid}");
  });

  it("keeps a value written over several lines whole, on one line", () => {
    const css = `html[data-theme="dark"] .x {\n  box-shadow:\n    0 0 0 1px #2b2116,\n    0 2px 4px #2b2116;\n}`;
    expect(graphiteThemeCss(css)).toContain(':where([data-palette="graphite"]) .x{box-shadow:0 0 0 1px #262626, 0 2px 4px #262626}');
  });
});
