import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const view = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8").replace(/\s+/g, " ");
const part = (from: string, to: string) => {
  const start = view.indexOf(from);
  expect(start).toBeGreaterThan(0);
  return view.slice(start, view.indexOf(to, start));
};

// Driven in the browser: field opened at 10°, the body turned to 50° by an assistant, Enter: it stood at 10° again.
describe("the angle field left as it opened (gp35-07)", () => {
  it("remembers the text it opened with", () => {
    expect(part("const beginRotationEdit = useCallback(", "const commitRotationEdit")).toContain("value, original: value,");
  });

  it("turns nothing then, while a clicked mark of the wheel still does", () => {
    const commit = part("const commitRotationEdit = useCallback(", "useEffect(");
    expect(commit).toContain("const untouched = tickTurn === undefined && edit.value.trim() === edit.original?.trim();");
    expect(commit).toContain("if (Number.isFinite(value) && !untouched) {");
    // The field closes either way.
    expect(commit.indexOf("setEditingRotation(null)")).toBeGreaterThan(commit.indexOf("onInteractionActiveChange?.(false)"));
  });
});
