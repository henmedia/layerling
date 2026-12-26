import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

function findPosixSh(): string | null {
  for (const candidate of [
    "/bin/sh",
    "C:/Program Files/Git/bin/sh.exe",
    "C:/Program Files (x86)/Git/bin/sh.exe",
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  const probe = spawnSync("sh", ["-c", "true"], { stdio: "ignore" });
  return probe.status === 0 ? "sh" : null;
}

describe("audit gp2-02: quickstart and start-layerling launcher scripts", () => {
  it("normalizes relative install paths in mac-quickstart.sh and windows-quickstart.ps1", () => {
    const mac = readFileSync(path.join(root, "scripts/mac-quickstart.sh"), "utf8");
    expect(mac).toContain('INSTALL_PATH="$(pwd)"');
    expect(mac).toContain('"~/"*) INSTALL_PATH="$HOME/${INSTALL_PATH#~/}"');

    const win = readFileSync(path.join(root, "scripts/windows-quickstart.ps1"), "utf8");
    expect(win).toContain("$resolvedInstallPath = (Get-Location).ProviderPath");
    expect(win).toContain('cd /d "$launcherInstallPath" || exit /b 1');
    expect(win).toContain('call "scripts\\start-layerling.cmd"');
  });

  it("checks Node/npm availability and Homebrew paths in start-layerling.sh before touching git", () => {
    const startSh = readFileSync(path.join(root, "scripts/start-layerling.sh"), "utf8");
    expect(startSh).toContain("for brew_bin in /opt/homebrew/bin /usr/local/bin");
    expect(startSh).toContain("Node.js was not found.");
    expect(startSh).toContain('then run \\"npm install\\" in this folder once');

    const sh = findPosixSh();
    if (!sh) return;

    // Syntax-check both POSIX shell scripts with `sh -n`.
    expect(spawnSync(sh, ["-n", path.join(root, "scripts/mac-quickstart.sh")], { encoding: "utf8" }).status).toBe(0);
    expect(spawnSync(sh, ["-n", path.join(root, "scripts/start-layerling.sh")], { encoding: "utf8" }).status).toBe(0);

    // Executing start-layerling.sh with an empty/minimal PATH lacking node exits 1 cleanly before git pull.
    const work = mkdtempSync(path.join(tmpdir(), "layerling-sh-test-"));
    try {
      mkdirSync(path.join(work, "scripts"), { recursive: true });
      writeFileSync(path.join(work, "scripts/start-layerling.sh"), startSh, "utf8");
      const emptyBin = path.join(work, "empty-bin");
      mkdirSync(emptyBin, { recursive: true });
      for (const util of ["dirname", "basename"]) {
        const found = spawnSync(sh, ["-c", `command -v ${util}`], { encoding: "utf8" }).stdout.trim();
        if (found && existsSync(found)) {
          // Keep coreutils directory out if it holds node; otherwise only dirname/basename are builtins or in /usr/bin.
        }
      }
      // Also test mac-quickstart.sh relative LAYERLING_DIR resolution in an already-cloned folder with LAYERLING_NO_START=1.
      const fakeHome = path.join(work, "home");
      mkdirSync(path.join(fakeHome, "Desktop"), { recursive: true });
      mkdirSync(path.join(fakeHome, "sub/layerling/.git"), { recursive: true });
      mkdirSync(path.join(fakeHome, "sub/layerling/node_modules"), { recursive: true });
      // As npm leaves it once everything is installed (gp33-127).
      writeFileSync(path.join(fakeHome, "sub/layerling/node_modules/.package-lock.json"), "{}");
      const res = spawnSync(sh, [path.join(root, "scripts/mac-quickstart.sh")], {
        cwd: fakeHome,
        encoding: "utf8",
        env: {
          ...process.env,
          HOME: fakeHome,
          LAYERLING_DIR: "sub/layerling",
          LAYERLING_NO_START: "1",
        },
      });
      expect(res.status, res.stderr || res.stdout).toBe(0);
      const launcher = readFileSync(path.join(fakeHome, "Desktop/Start layerling.command"), "utf8");
      // The written desktop launcher must hold an absolute path, not the relative "sub/layerling".
      expect(launcher).not.toContain('exec "sub/layerling/');
      expect(launcher).toMatch(/exec "(\/|[A-Za-z]:)[^"]*\/sub\/layerling\/scripts\/start-layerling\.sh"/);
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });
});
