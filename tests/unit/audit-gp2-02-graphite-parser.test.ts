import { describe, expect, it } from "vitest";
import { graphiteThemeCss, silverThemeCss } from "../../scripts/generate-graphite-theme.mjs";

describe("audit gp2-02: generate-graphite-theme CSS block parser", () => {
  it("ignores braces inside top-level comments and quoted strings and terminates on unclosed comments", () => {
    const css = [
      '/* Example rule: .ignored { color: #2b2116; } */',
      '.card::before { content: "}"; background: #2b2116; /* unclosed comment',
    ].join("\n");

    const out = graphiteThemeCss(css);
    expect(out).not.toContain(".ignored");
    expect(out).toContain(':where(html[data-theme="dark"][data-palette="graphite"]) .card::before{background:#262626}');
  });

  it("recurses into @container blocks so warm neutrals inside container queries are converted", () => {
    const css = '@container workplane (max-height: 600px) { .bar { background: #2b2116; color: #5a3917; } }';
    expect(graphiteThemeCss(css)).toContain(
      '@container workplane (max-height: 600px){:where(html[data-theme="dark"][data-palette="graphite"]) .bar{background:#262626;color:#5a3917}}',
    );
    expect(silverThemeCss(css)).toContain(
      '@container workplane (max-height: 600px){:where(html[data-theme="light"][data-palette="silver"]) .bar{background:#212121;color:#393939}}',
    );
  });
});
