import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp21-05: rebuildGroupFromParts catches boolean rejections and localizes failureNotice", () => {
  it("wraps boolean rebuild calls in try/catch and localizes failureNotice", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const rebuildGroupFromParts = useCallback(");
    const end = start + source.slice(start).search(/return \{ group: \w+, mergeWarning \};/);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);
    expect(body).toContain("try {");
    expect(body).toContain("localizedThrownError(error, t(\"status.groupChanged\"))");
    expect(body).toContain("localizedError(result.failureNotice)");
  });
});
