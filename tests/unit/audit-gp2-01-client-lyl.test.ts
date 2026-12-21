import { readFileSync } from "node:fs";
import path from "node:path";
import { zipSync, unzipSync } from "fflate";
import { afterEach, describe, expect, it } from "vitest";
import { APP_THEME_OPTIONS } from "@/lib/appTheme";
import { setLanguage, t } from "@/lib/i18n";
import {
  LYL_LIMITS,
  LYL_THUMBNAIL_FILE,
  exportLylProject,
  inspectLylProjectPackage,
  withLylThumbnail,
} from "@/lib/lylProject";
import { localizedError } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
const PNG_ALT = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 5, 6, 7, 8]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

describe("audit gp2-01: lylProject rewrite limits, start page restore cache, localized store conflict, and Docker theme doc", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("leaves a 4096-entry .lyl package openable when adding a new thumbnail would exceed LYL_LIMITS.entries", async () => {
    const base = await exportLylProject({
      projectId: "p1",
      projectName: "FullPackage",
      createdAt: Date.UTC(2026, 10, 1),
      modifiedAt: Date.UTC(2026, 10, 1),
      shapes: [box],
      history: [],
      historyIndex: 0,
      assets: [],
      compressionLevel: 0,
    });
    const unpacked = unzipSync(base);
    const needed = LYL_LIMITS.entries - Object.keys(unpacked).length;
    for (let index = 0; index < needed; index += 1) {
      unpacked[`extra/f${index}.bin`] = new Uint8Array([1]);
    }
    const atLimit = zipSync(unpacked, { level: 0 });
    expect(Object.keys(unzipSync(atLimit))).toHaveLength(LYL_LIMITS.entries);

    // Adding a brand-new thumbnail.png would push the archive to 4097 entries, making it unopenable.
    const untouched = await withLylThumbnail(atLimit, PNG);
    expect(untouched).toBe(atLimit);
    const summary = await inspectLylProjectPackage(untouched, { bounded: true });
    expect(summary.projectName).toBe("FullPackage");

    // Replacing an existing thumbnail.png inside a 4096-entry archive stays at 4096 entries and succeeds.
    delete unpacked["extra/f0.bin"];
    unpacked[LYL_THUMBNAIL_FILE] = PNG;
    const withExistingThumb = zipSync(unpacked, { level: 0 });
    expect(Object.keys(unzipSync(withExistingThumb))).toHaveLength(LYL_LIMITS.entries);

    const replaced = await withLylThumbnail(withExistingThumb, PNG_ALT);
    const replacedFiles = unzipSync(replaced);
    expect(Object.keys(replacedFiles)).toHaveLength(LYL_LIMITS.entries);
    expect(Array.from(replacedFiles[LYL_THUMBNAIL_FILE])).toEqual(Array.from(PNG_ALT));
    expect((await inspectLylProjectPackage(replaced, { bounded: true })).projectName).toBe("FullPackage");
  });

  it("localizes 'already in this folder' store conflicts using error.sharedNameTaken", async () => {
    await setLanguage("de", false);
    const expected = t("error.sharedNameTaken");
    expect(localizedError("A project of that name is already in this folder")).toBe(expected);
    expect(localizedError("A project of that name is already in this folder. Save it under a different name.")).toBe(expected);
    expect(localizedError("A project of that name is already in that folder")).toBe(expected);
  });

  it("clears in-memory projectShapesById when restoreBackup refills an emptied card, and documents all theme options in docker/compose.yml", () => {
    const pageSource = readFileSync(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(pageSource).toMatch(/await saveProjectShapes\(refilled\.id, entry, projectShapeSaveContext\(refilled\)(?:, restoreSaveOptions\(\))?\);\s*if \(activeProjectId === refilled\.id\) setActiveProjectId\(null\);\s*setProjectShapesById\(\(current\) => \{\s*const next = \{ \.\.\.current \};\s*delete next\[refilled\.id\];\s*return next;\s*\}\);/);

    const compose = readFileSync(path.join(process.cwd(), "docker/compose.yml"), "utf8");
    const themeComment = compose.split("\n").find((line) => line.includes("colour theme people get on their first visit")) ?? "";
    for (const option of APP_THEME_OPTIONS) {
      expect(themeComment).toContain(option.value);
    }
  });
});
