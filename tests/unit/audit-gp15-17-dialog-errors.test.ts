import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError } from "@/lib/userErrors";

const ROOT = resolve(__dirname, "../..");

describe("audit gp15-17: dialog and settings error paths use localizedError", () => {
  it("routes DrawingDimensionsWindow load errors through localizedError", () => {
    const source = readFileSync(resolve(ROOT, "apps/web/src/components/workplane/DrawingDimensionsWindow.tsx"), "utf8");
    expect(source).toContain('import { localizedError } from "@/lib/userErrors"');
    expect(source).toContain("setLoadError(localizedError(error instanceof Error ? error.message : String(error)))");
    expect(source).not.toContain("setLoadError(error instanceof Error ? error.message : String(error))");

    setLanguage("de");
    try {
      expect(localizedError("Drawing views support up to 100,000 triangles; these views have 120,000")).toBe(
        t("error.drawingTooManyTriangles", { limit: "100.000", count: "120.000" }),
      );
      expect(localizedError("view has no solid geometry")).toBe(t("error.drawingNoGeometry"));
    } finally {
      setLanguage("en");
    }
  });

  it("routes FileBackupsDialog errors through localizedError", () => {
    const source = readFileSync(resolve(ROOT, "apps/web/src/components/FileBackupsDialog.tsx"), "utf8");
    expect(source).toContain('import { localizedError } from "@/lib/userErrors"');
    expect(source).not.toContain("setProblem(error instanceof Error ? error.message : String(error))");
    const matches = source.match(/setProblem\(localizedError\(error instanceof Error \? error\.message : String\(error\)\)\)/g) ?? [];
    expect(matches.length).toBeGreaterThanOrEqual(2);
  });

  it("routes FileBackupSettingsSection errors through localizedError", () => {
    const source = readFileSync(resolve(ROOT, "apps/web/src/components/workplane/FileBackupSettingsSection.tsx"), "utf8");
    expect(source).toContain('import { localizedError } from "@/lib/userErrors"');
    expect(source).toContain("setProblem(localizedError(error instanceof Error ? error.message : String(error)))");
    expect(source).not.toContain("setProblem(error instanceof Error ? error.message : String(error))");
  });
});
