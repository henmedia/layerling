import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(__dirname, "../../apps/web/src/app/globals.css"), "utf8");

const zIndexOf = (selector: string) => {
  const escaped = selector.replace(/[.]/g, "\\.");
  const rule = new RegExp(`(?:^|\\n)${escaped} \\{[^}]*?z-index:\\s*(\\d+)`).exec(css);
  return rule ? Number(rule[1]) : NaN;
};

describe("the window for one's own fonts (#3276)", () => {
  it("lies above the tool window whose font list opened it", () => {
    expect(zIndexOf(".edge-modifier-panel.font-manager-panel")).toBeGreaterThan(zIndexOf(".edge-modifier-panel"));
  });
});
