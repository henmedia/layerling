import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GRAPHITE_SOURCES, graphiteThemeCss, readGraphiteSources } from "../../scripts/generate-graphite-theme.mjs";

const root = path.resolve(__dirname, "../..");

describe("audit gp-02: Graphite theme sources", () => {
  it("lists every stylesheet imported by layout.tsx in the same order", () => {
    const layout = readFileSync(path.join(root, "apps/web/src/app/layout.tsx"), "utf8");
    const imported = [...layout.matchAll(/^import\s+["']\.\/([^"']+\.css)["'];/gm)].map(
      (match) => `apps/web/src/app/${match[1]}`,
    );
    expect(imported.length).toBeGreaterThan(0);
    expect(GRAPHITE_SOURCES).toEqual(imported);
  });

  it("generates Graphite overrides for drawingDimensions.css warm neutrals", () => {
    const generated = graphiteThemeCss(readGraphiteSources(root));
    expect(generated).toContain(".drawing-dimensions-message");
  });
});
