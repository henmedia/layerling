import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizePlateNames, MAX_PLATE_NAME_LENGTH } from "@/lib/buildPlateNames";
import { customFontName } from "@/lib/customFonts";
import { customShapeFileName } from "@/lib/customShapesServer";
import { createDesignFolder, ensureFolderPath, normalizeDesignFolders, renameDesignFolder } from "@/lib/designFolders";
import { backupNameStem } from "@/lib/fileBackupRules";
import { cleanMyShapeName, MY_SHAPE_NAME_MAX } from "@/lib/myShapes";
import { defaultSelectionDesignName, NEW_DESIGN_NAME_LIMIT } from "@/lib/newDesignFromSelection";

/** A name whose emoji lies across the cut at `limit`: one half inside, one outside. */
const across = (limit: number) => `${"H".repeat(limit - 1)}\u{1F600}rest`;
const before = (limit: number) => "H".repeat(limit - 1);

describe("a name cut at its limit keeps its emoji whole (after PR #3004)", () => {
  it("folders of the designs", () => {
    const [made] = createDesignFolder([], across(80), null, "a", 1);
    expect(made.name).toBe(before(80));
    expect(renameDesignFolder([{ ...made, name: "old" }], "a", across(80))[0].name).toBe(before(80));
    expect(normalizeDesignFolders([{ ...made, name: across(80) }])[0].name).toBe(before(80));
    let next = 0;
    const path = ensureFolderPath([], [across(80)], () => `f${next += 1}`, 1);
    expect(path.folders.map((folder) => folder.name)).toEqual([before(80)]);
  });

  it("shapes, plates, fonts, backups and a design from the selection", () => {
    expect(cleanMyShapeName(across(MY_SHAPE_NAME_MAX), "Shape")).toBe(before(MY_SHAPE_NAME_MAX));
    expect(customShapeFileName(across(100))).toContain(before(100));
    expect(customShapeFileName(across(100)).isWellFormed()).toBe(true);
    expect(normalizePlateNames([across(MAX_PLATE_NAME_LENGTH)])).toEqual([before(MAX_PLATE_NAME_LENGTH)]);
    expect(customFontName(across(80), "x.ttf")).toBe(before(80));
    expect(customFontName(undefined, `${across(80)}.ttf`)).toBe(before(80));
    expect(backupNameStem(across(120))).toBe(before(120));
    expect(defaultSelectionDesignName(across(NEW_DESIGN_NAME_LIMIT), (name) => name, "x")).toBe(before(NEW_DESIGN_NAME_LIMIT));
  });

  it("the page and the editor cut no name with a plain slice", () => {
    for (const file of ["app/page.tsx", "components/LayerlingEditor.tsx", "components/workplane/ProjectNameField.tsx", "components/workplane/NewDesignFromSelectionDialog.tsx"]) {
      const source = readFileSync(resolve(process.cwd(), "apps/web/src", file), "utf8");
      expect(source.match(/[nN]ame\??\.?(?:trim\(\))?\.slice\(0, (?:60|80|[A-Z_]*NAME_LIMIT)\)/g), file).toBeNull();
    }
  });
});
