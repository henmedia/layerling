import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const script = path.resolve("scripts/mac-quickstart.sh");
const sh = ["/bin/sh", "C:/Program Files/Git/bin/sh.exe"].find((candidate) => existsSync(candidate));

/** Runs the one-line setup over a folder that is there already, and says what it asked of npm. */
function npmCalls(prepare: (checkout: string) => void) {
  const work = mkdtempSync(path.join(tmpdir(), "layerling-mac-"));
  try {
    const checkout = path.join(work, "layerling");
    mkdirSync(path.join(checkout, ".git"), { recursive: true });
    mkdirSync(path.join(work, "Desktop"));
    mkdirSync(path.join(work, "bin"));
    prepare(checkout);
    const npm = path.join(work, "bin", "npm");
    writeFileSync(npm, '#!/bin/sh\necho "$@" >> "$HOME/npm-calls.txt"\n');
    chmodSync(npm, 0o755);
    const run = spawnSync(sh!, [script], {
      cwd: work,
      encoding: "utf8",
      timeout: 30_000,
      env: { ...process.env, PATH: `${path.join(work, "bin")}${path.delimiter}${process.env.PATH ?? process.env.Path}`, HOME: work.replace(/\\/g, "/"), LAYERLING_DIR: "layerling", LAYERLING_NO_START: "1" },
    });
    expect(run.status, run.stderr || run.stdout).toBe(0);
    const calls = path.join(work, "npm-calls.txt");
    return existsSync(calls) ? readFileSync(calls, "utf8").trim() : "";
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

describe.skipIf(!sh)("the setup line for the Mac run again", () => {
  it("installs what a run broken off in the middle has left out", () => {
    expect(npmCalls((checkout) => mkdirSync(path.join(checkout, "node_modules/next"), { recursive: true }))).toBe("install --no-save");
  }, 40_000);

  it("installs nothing once npm was through", () => {
    expect(npmCalls((checkout) => {
      mkdirSync(path.join(checkout, "node_modules"), { recursive: true });
      writeFileSync(path.join(checkout, "node_modules/.package-lock.json"), "{}");
    })).toBe("");
  }, 40_000);
});
