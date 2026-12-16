import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");

describe("audit gp5-35: ShortcutsModal print sheet filters custom keys by search query", () => {
  it("passes query to CustomKeysPrint and filters custom rows like CustomKeysSection", () => {
    const src = readFileSync(path.join(ROOT, "apps/web/src/components/workplane/ShortcutsModal.tsx"), "utf8");
    expect(src).toContain("<CustomKeysPrint query={query} />");
    const fnStart = src.indexOf("function CustomKeysPrint(");
    expect(fnStart).toBeGreaterThan(-1);
    const fnEnd = src.indexOf("\n}", fnStart);
    const fnBody = src.slice(fnStart, fnEnd);
    expect(fnBody).toContain("query");
    expect(fnBody).toContain(".filter(");
  });
});
