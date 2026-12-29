// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { helpNameOf, resolveHelpTarget } from "@/lib/guideHelp";
import { setLanguage, t } from "@/lib/i18n";
import { matchSetting } from "@/lib/settingsSearch";

const REPO_ROOT = path.resolve(__dirname, "../..");
const SRC_ROOT = path.join(REPO_ROOT, "apps/web/src");

function collectTsFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

describe("audit gp44-06: interactive help data-help names stay within MAX_NAME_LENGTH", () => {
  it("never passes a sentence longer than 60 chars into data-help={t(...)} in apps/web/src", () => {
    setLanguage("en");
    const offenders: string[] = [];
    for (const file of collectTsFiles(SRC_ROOT)) {
      const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
      lines.forEach((line, index) => {
        for (const match of line.matchAll(/data-help=\{t\("([^"]+)"/g)) {
          const key = match[1];
          const text = t(key as never);
          if (!text || text.length > 60) {
            offenders.push(`${path.relative(REPO_ROOT, file)}:${index + 1} (${key}, ${text.length} chars)`);
          }
        }
      });
    }
    expect(offenders).toEqual([]);
  });

  it("resolves interactive help names on workspace settings controls and build-plates bar", () => {
    setLanguage("en");
    const settingKeys = [
      "workspace.surfaceOpacityBelow",
      "workspace.holeOpacity",
      "workspace.holeColor",
      "workspace.flushFaces",
      "workspace.startView",
      "workspace.panSpeed",
      "workspace.customSnapGridSort",
      "workspace.spaceMouseSpeed",
    ] as const;

    for (const key of settingKeys) {
      const name = t(key);
      document.body.innerHTML = `<label class="workspace-range" data-help="${name}"><input id="ctrl" type="range"></label>`;
      const input = document.getElementById("ctrl")!;
      expect(helpNameOf(input)).toBe(name);
      expect(resolveHelpTarget(input)?.name).toBe(name);
    }

    // Build plates bar resolves directly to the buildPlates guide section with its translated label.
    document.body.innerHTML = `<div id="bar" class="plate-bar" data-help-section="buildPlates"><span id="inner"></span></div>`;
    const target = resolveHelpTarget(document.getElementById("inner"));
    expect(target?.sectionOnly).toBe(true);
    expect(target?.guideHref).toContain("#build-plates");
    expect(target?.name).toBe(t("plates.bar"));

    // Settings search still matches words from the hint when moved to title.
    expect(matchSetting("from below", `${t("workspace.surfaceOpacityBelow")} ${t("workspace.surfaceOpacityBelowHint")}`, [])).not.toBeNull();
    expect(matchSetting("small to large", `${t("workspace.customSnapGridSort")} ${t("workspace.customSnapGridSortHint")}`, [])).not.toBeNull();
  });
});
