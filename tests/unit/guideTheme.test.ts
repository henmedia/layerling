import { describe, expect, it } from "vitest";
import { graphiteGrey } from "../../scripts/generate-graphite-theme.mjs";
import { STYLE, THEME_SCRIPT } from "../../scripts/build-guide.mjs";

/*
 * The guide follows the program's colour theme, Graphite too (#278): the dark theme with the warm
 * browns turned grey. Its greys must be the ones the program's own Graphite works out. Reads the
 * guide's stylesheet and script as the builder holds them, so it needs no built guide.
 */
function tokens(block: string) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map((match) => [match[1], match[2].toLowerCase()]));
}

const dark = tokens(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/.exec(STYLE)?.[1] ?? "");
const graphite = tokens(/:root\[data-theme="dark"\]\[data-palette="graphite"\]\s*\{([^}]*)\}/.exec(STYLE)?.[1] ?? "");

describe("the guide in Graphite", () => {
  it("sets the palette when Graphite is the stored theme", () => {
    expect(THEME_SCRIPT).toContain('t==="graphite"');
    expect(THEME_SCRIPT).toContain('dataset.palette="graphite"');
  });

  it("has a grey for every brown of the dark theme", () => {
    expect(Object.keys(graphite).sort()).toEqual(["accent-ink", "card", "code", "edge", "ground", "ink", "muted", "tint"]);
  });

  it("uses the greys the program's Graphite works out", () => {
    for (const [name, value] of Object.entries(graphite)) {
      const source = dark[name];
      expect(source, name).toBeTruthy();
      const number = parseInt(source.slice(1), 16);
      const grey = graphiteGrey((number >> 16) & 255, (number >> 8) & 255, number & 255) as number[];
      expect(value, name).toBe(`#${grey.map((part) => part.toString(16).padStart(2, "0")).join("")}`);
    }
  });
});

const silver = tokens(/:root\[data-theme="light"\]\[data-palette="silver"\]\s*\{([^}]*)\}/.exec(STYLE)?.[1] ?? "");

describe("the guide in Silver", () => {
  it("sets the palette when Silver is the stored theme", () => {
    expect(THEME_SCRIPT).toContain('t==="silver"');
    expect(THEME_SCRIPT).toContain('dataset.palette="silver"');
  });

  it("defines neutral grey tokens for the light theme", () => {
    expect(Object.keys(silver).sort()).toEqual(["accent-ink", "card", "code", "edge", "ground", "ink", "muted", "tint"]);
    for (const [name, value] of Object.entries(silver)) {
      const r = parseInt(value.slice(1, 3), 16);
      const g = parseInt(value.slice(3, 5), 16);
      const b = parseInt(value.slice(5, 7), 16);
      expect(r === g && g === b, `${name}: ${value} should be neutral grey`).toBe(true);
    }
  });
});
