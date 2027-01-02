import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { exportNameAsksForNewFile, exportNameWithoutEnding, projectExportFileName, shortenPickerFileName } from "@/lib/exportNames";

describe("audit gp57-07: STL and 3MF export strips a typed format ending", () => {
  it.each(["stl", "3mf"] as const)("avoids double .%s.%s endings and keeps long linked names matching", (format) => {
    const typed = `Bracket.${format.toUpperCase()}`;
    const fileName = projectExportFileName(exportNameWithoutEnding(typed, format), format);
    expect(fileName).toBe(`Bracket.${format}`);

    const longTyped = `${"Modular Gridfinity Organizer Left Half With Cable Channels And Dividers"}.${format}`;
    const requested = projectExportFileName(exportNameWithoutEnding(longTyped, format), format);
    const shortened = shortenPickerFileName(requested);
    expect(requested.endsWith(`.${format}.${format}`)).toBe(false);
    expect(exportNameAsksForNewFile(longTyped, "OtherProject", shortened, format, requested)).toBe(false);
  });

  it("uses exportNameWithoutEnding in LayerlingEditor for STL and 3MF picker and write names", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source).toContain("projectExportFileName(exportNameWithoutEnding(exportName, format), format)");
    expect(source).toContain('projectExportFileName(exportNameWithoutEnding(exportName, "stl"), "stl")');
    expect(source).toContain('projectExportFileName(exportNameWithoutEnding(exportName, "3mf"), "3mf")');
  });
});
