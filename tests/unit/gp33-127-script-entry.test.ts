import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { isMainScript } from "../../scripts/is-main-script.mjs";

const scripts = path.resolve("scripts");

describe("a script started in a folder reached through a link", () => {
  it("does its work instead of ending without a word", () => {
    const work = mkdtempSync(path.join(tmpdir(), "layerling-link-"));
    try {
      const link = path.join(work, "scripts");
      symlinkSync(scripts, link, "junction");
      // The one script that only reads.
      const run = spawnSync(process.execPath, ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", path.join(link, "i18n-status.mjs")], { encoding: "utf8", timeout: 60_000 });
      expect(run.stdout, run.stderr).toContain("Deutsch");
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  }, 60_000);

  it("knows the script by the way the disk spells it", () => {
    const script = path.join(scripts, "i18n-status.mjs");
    const url = pathToFileURL(script).href;
    expect(isMainScript(url, script)).toBe(true);
    if (process.platform === "win32") expect(isMainScript(url, script[0].toLowerCase() + script.slice(1))).toBe(true);
    expect(isMainScript(url, path.join(scripts, "sync-videos.mjs"))).toBe(false);
    expect(isMainScript(url, path.join(scripts, "not-there.mjs"))).toBe(false);
    expect(isMainScript(url, "")).toBe(false);
    expect(isMainScript(url)).toBe(false);
  });

  it("is asked for by every script that can be imported as well", () => {
    const others = readdirSync(scripts)
      .filter((name) => name.endsWith(".mjs") && name !== "is-main-script.mjs")
      .filter((name) => /process\.argv\[1\]/.test(readFileSync(path.join(scripts, name), "utf8")));
    expect(others).toEqual([]);
  });
});
