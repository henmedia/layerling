import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A colour read from a design file is only ever painted as a colour: `background` would also take an address and fetch it.
it.each(["swatch", "shape-swatch"])("takes --%s from a design for a colour and nothing else", (name) => {
  const css = readFileSync("apps/web/src/app/globals.css", "utf8");
  expect(css).toMatch(new RegExp(`@property --${name} \\{ syntax: "<color>"; inherits: true; initial-value: transparent; \\}`));
  expect(css).toContain(`background-color: var(--${name})`);
  expect(css).not.toContain(`background: var(--${name})`);
});
