import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = (file: string) => readFileSync(`apps/web/src/components/${file}`, "utf8").replace(/\r\n/g, "\n");
const REPEAT_GUARD = /if \(event\.repeat\) return;|if \(!event\.repeat\) /;

/** The branch of a key handler, from its condition up to the next one. */
function branch(text: string, condition: string) {
  const start = text.indexOf(condition);
  expect(start, condition).toBeGreaterThan(-1);
  expect(text.indexOf(condition, start + 1), `${condition} stands once`).toBe(-1);
  return text.slice(start, text.indexOf("} else if", start + condition.length));
}

// Read from the source: the view needs a graphics context, and the sketch a whole editor, to be mounted.
describe("a held key of the view or the drawing tools (audit gp37 E1.5)", () => {
  const viewport = source("WorkplaneViewport.tsx");
  const plain = "!event.ctrlKey && !event.metaKey && !event.altKey";

  it.each([
    ["W", `key === "w" && !event.ctrlKey && !event.metaKey)`, "togglePlacementWorkplane()"],
    ["O", `key === "o" && ${plain} && !event.shiftKey)`, "toggleProjection()"],
    ["Q", `key === "q" && ${plain} && !event.shiftKey)`, "showDimensions(visible)"],
    ["Shift+Q", `key === "q" && event.shiftKey && ${plain})`, "setHandlesOff(hidden)"],
  ])("%s switches once and stays kept from the browser", (_key, condition, action) => {
    const code = branch(viewport, condition);
    const guard = code.search(REPEAT_GUARD);
    expect(guard).toBeGreaterThan(code.indexOf("event.preventDefault()"));
    expect(code.indexOf(action)).toBeGreaterThan(guard);
  });

  it("6 to 8 switch once in the sketch", () => {
    const code = branch(source("SketchWorkspace.tsx"), "onToggleDrawSwitch && !activePoint && !pointerAction && SKETCH_SWITCH_KEYS[toolDigit])");
    expect(code).toContain("event.preventDefault();");
    expect(code).toContain("if (!event.repeat) onToggleDrawSwitch(");
  });
});
