import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = (file: string) => readFileSync(resolve(__dirname, "../../apps/web/src/app", file), "utf8").replace(/\r\n/g, "\n");
/** What stands in every `@media (max-width: 400px)` of the file. */
function narrow(text: string) {
  const found: string[] = [];
  for (let at = text.indexOf("@media (max-width: 400px) {"); at >= 0; at = text.indexOf("@media (max-width: 400px) {", at + 1)) found.push(text.slice(at, text.indexOf("\n}\n", at)));
  return found.join("\n");
}
const pixels = (text: string, rule: RegExp) => Number(rule.exec(text)?.[1]);

/*
 * A phone of 360 px. Layout itself is checked in a browser (see the package's report); here the rules it rests on.
 */
describe("Package 85: the narrowest phones", () => {
  it("the object list's title bar has room for 120/240 beside its six buttons", () => {
    const rules = narrow(css("globals.css"));
    const button = pixels(rules, /\.outliner-header \.outliner-close-button,\n {2}\.outliner-header \.outliner-help-link \{\n {4}width: (\d+)px;/);
    const gap = pixels(rules, /\.outliner-header \.outliner-header-actions \{\n {4}gap: (\d+)px;/);
    // 240 px of panel, less its border and padding; six buttons on the right, on the left the one that folds the list and two gaps of 4.
    const left = 222 - (6 * button + 5 * gap) - button - 8;
    // The widest count, 120/240 in Arial 11 px bold with its padding.
    expect(left).toBeGreaterThanOrEqual(52);
  });

  it("in the focus bar the name gives way before the settings go under the way out", () => {
    const rules = narrow(css("focusMode.css"));
    const name = rules.slice(rules.indexOf(".focus-mode-bar .focus-mode-bar-name {"));
    expect(name.slice(0, name.indexOf("}"))).toMatch(/min-width: 0;\n[^}]*margin: 0;\n[^}]*flex-shrink: 1;\n[^}]*container-type: inline-size;/);
    expect(rules).toMatch(/@container \(max-width: 56px\) \{\n {4}\.focus-mode-bar \.focus-mode-bar-name > \* \{\n {6}display: none;/);
    // As wide as the window lets it, so that nothing is left over beside a bar that is pushed.
    expect(rules).toMatch(/\.focus-mode-bar \{\n {4}width: 100%;/);
    // It stands after the rules for a phone it narrows further.
    const all = css("focusMode.css");
    expect(all.indexOf("@media (max-width: 400px)")).toBeGreaterThan(all.lastIndexOf("@media (max-width: 560px)"));
  });
});
