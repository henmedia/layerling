import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

describe("boolean grouping/array failure handling (audit gp20-08)", () => {
  afterEach(() => setLanguage("en"));

  it("wraps hardcoded English boolean failure notices in non-English locales", () => {
    setLanguage("de");
    expect(localizedError("Could not cut this selection")).not.toBe("Could not cut this selection");
    expect(localizedError("Could not group this selection")).not.toBe("Could not group this selection");
  });

  it("catches worker/fallback rejections and localizes failureNotice in groupSelected and applyArrayTool", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const groupStart = source.indexOf("const groupSelected = useCallback(async () => {");
    const groupEnd = source.indexOf("const bundleSelected = useCallback", groupStart);
    expect(groupStart).toBeGreaterThan(-1);
    const groupBody = source.slice(groupStart, groupEnd);
    expect(groupBody).toContain("try {");
    expect(groupBody).toContain("withLooseHoleHint(localizedThrownError(error), ");
    expect(groupBody).toContain("const message = withLooseHoleHint(localizedError(result.failureNotice), ");
    expect(groupBody).toContain("setNotice(message, ");

    const arrayStart = source.indexOf("const applyArrayTool = useCallback(async () => {");
    const arrayEnd = source.indexOf("const setArrayFitGap = useCallback", arrayStart);
    expect(arrayStart).toBeGreaterThan(-1);
    const arrayBody = source.slice(arrayStart, arrayEnd);
    expect(arrayBody).toContain("try {");
    expect(arrayBody).toContain("localizedThrownError(error)");
    expect(arrayBody).toContain("localizedError(result.failureNotice)");
  });
});
