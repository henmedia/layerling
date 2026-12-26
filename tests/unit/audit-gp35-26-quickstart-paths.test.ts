import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

const sh = findPosixSh();
const isWindows = process.platform === "win32";

/** Creates a minimal local bare git repository with v1 and v2 commits so update flows run offline. */
function makeLocalOrigin(work: string, startCmdSource: string) {
  const origin = path.join(work, "origin.git");
  const seed = path.join(work, "seed");
  expect(spawnSync("git", ["init", "--bare", origin], { encoding: "utf8" }).status).toBe(0);
  expect(spawnSync("git", ["clone", origin, seed], { encoding: "utf8" }).status).toBe(0);
  const git = (args: string[]) =>
    expect(spawnSync("git", args, { cwd: seed, encoding: "utf8" }).status, args.join(" ")).toBe(0);
  git(["config", "user.email", "test@example.com"]);
  git(["config", "user.name", "Test"]);
  writeFileSync(path.join(seed, "package.json"), JSON.stringify({ name: "layerling", version: "1.214.0" }));
  writeFileSync(path.join(seed, "package-lock.json"), JSON.stringify({ lockfileVersion: 3 }));
  mkdirSync(path.join(seed, "scripts"), { recursive: true });
  writeFileSync(path.join(seed, "scripts", "start-layerling.cmd"), startCmdSource, "utf8");
  git(["add", "-A"]);
  git(["commit", "-m", "v1"]);
  const v1 = spawnSync("git", ["rev-parse", "HEAD"], { cwd: seed, encoding: "utf8" }).stdout.trim();
  writeFileSync(path.join(seed, "package.json"), JSON.stringify({ name: "layerling", version: "1.215.0" }));
  git(["add", "package.json"]);
  git(["commit", "-m", "v2"]);
  git(["push", "-u", "origin", "HEAD"]);
  return { origin, v1 };
}

describe("audit gp35-26: quickstart and start scripts handle special paths and unwritable Desktop", () => {
  it.skipIf(!isWindows)("windows-quickstart.ps1 uses -LiteralPath and writes a shortcut that handles %, ^, &, spaces, Umlaute and []", () => {
    const winSource = readFileSync(path.join(root, "scripts/windows-quickstart.ps1"), "utf8");
    const cmdSource = readFileSync(path.join(root, "scripts/start-layerling.cmd"), "utf8");
    const startIdx = cmdSource.indexOf(":start");
    expect(startIdx).toBeGreaterThan(0);
    // Replace only the final :start server launch with a marker file and use a free port for the probe.
    const testCmd = (
      cmdSource.slice(0, startIdx)
      + ":start\r\necho REACHED_START > reached_start.txt\r\nexit /b 0\r\n"
    ).replaceAll("3000", "59321");

    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-win-"));
    try {
      const { origin, v1 } = makeLocalOrigin(work, testCmd);
      const fakeBin = path.join(work, "bin");
      mkdirSync(fakeBin, { recursive: true });
      writeFileSync(
        path.join(fakeBin, "npm.cmd"),
        "@echo off\r\nif \"%~1\"==\"install\" exit /b 0\r\nexit /b 0\r\n",
      );

      // Extract the launcher snippet generation by running windows-quickstart.ps1 with -NoStart against a local clone
      // in paths containing %, ^, &, spaces, Umlaute, and PowerShell wildcard brackets [].
      const patchedPs1 = path.join(work, "windows-quickstart-test.ps1");
      const desktopDir = path.join(work, "Desktop");
      mkdirSync(desktopDir, { recursive: true });
      const psBody = winSource
        .replaceAll("3000", "59321")
        .replace(
          "[Environment]::GetFolderPath(\"Desktop\")",
          JSON.stringify(desktopDir),
        );
      writeFileSync(patchedPs1, psBody, "utf8");

      // One combined folder name exercises spaces, Umlaute, &, standalone %, %TEMP%, ^, and PowerShell wildcard brackets [].
      const nastyFolder = "OneDrive - Jürgen & Co 100% ^ [3D] %TEMP%";
      const checkout = path.join(work, nastyFolder);
      expect(spawnSync("git", ["clone", origin, checkout], { encoding: "utf8" }).status).toBe(0);
      expect(spawnSync("git", ["reset", "--hard", v1], { cwd: checkout, encoding: "utf8" }).status).toBe(0);
      // Untracked user design must survive an update.
      mkdirSync(path.join(checkout, "shared-projects"), { recursive: true });
      writeFileSync(path.join(checkout, "shared-projects", "keep.lyl"), "KEEP_DESIGN");

      // 1) Run windows-quickstart.ps1 -NoStart against the existing checkout (exercises Test-Path -LiteralPath, Push-Location -LiteralPath, git update, launcher creation).
      const qs = spawnSync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", patchedPs1, "-InstallPath", checkout, "-NoStart"],
        {
          encoding: "utf8",
          timeout: 60_000,
          env: { ...process.env, PATH: `${fakeBin};${process.env.PATH ?? process.env.Path ?? ""}` },
        },
      );
      expect(qs.status, `quickstart [${nastyFolder}]: ${qs.stderr}\n${qs.stdout}`).toBe(0);
      expect(readFileSync(path.join(checkout, "shared-projects", "keep.lyl"), "utf8")).toBe("KEEP_DESIGN");

      // 2) Reset back to v1 and execute the generated Desktop shortcut to verify full update + --updated self-restart.
      expect(spawnSync("git", ["reset", "--hard", v1], { cwd: checkout, encoding: "utf8" }).status).toBe(0);
      const launcher = path.join(desktopDir, "Start layerling.cmd");
      expect(existsSync(launcher), `launcher for ${nastyFolder}`).toBe(true);
      const run = spawnSync("cmd.exe", ["/d", "/c", launcher], {
        encoding: "utf8",
        timeout: 60_000,
        env: { ...process.env, PATH: `${fakeBin};${process.env.PATH ?? process.env.Path ?? ""}` },
      });
      expect(run.status, `launcher [${nastyFolder}]: ${run.stderr}\n${run.stdout}`).toBe(0);
      expect(existsSync(path.join(checkout, "reached_start.txt")), `reached_start [${nastyFolder}]`).toBe(true);
      expect(JSON.parse(readFileSync(path.join(checkout, "package.json"), "utf8")).version).toBe("1.215.0");
      expect(readFileSync(path.join(checkout, "shared-projects", "keep.lyl"), "utf8")).toBe("KEEP_DESIGN");

      // 3) Missing Desktop directory (e.g. OneDrive Desktop not created / empty GetFolderPath) must not abort quickstart.
      const missingDesktopPs1 = path.join(work, "windows-quickstart-nodesk.ps1");
      writeFileSync(
        missingDesktopPs1,
        winSource.replaceAll("3000", "59321").replace("[Environment]::GetFolderPath(\"Desktop\")", '""'),
        "utf8",
      );
      const plainCheckout = path.join(work, "plain-nodesk");
      expect(spawnSync("git", ["clone", origin, plainCheckout], { encoding: "utf8" }).status).toBe(0);
      const qsNoDesk = spawnSync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", missingDesktopPs1, "-InstallPath", plainCheckout, "-NoStart"],
        {
          encoding: "utf8",
          timeout: 60_000,
          env: { ...process.env, PATH: `${fakeBin};${process.env.PATH ?? process.env.Path ?? ""}` },
        },
      );
      expect(qsNoDesk.status, `missing desktop: ${qsNoDesk.stderr}\n${qsNoDesk.stdout}`).toBe(0);
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 120_000);

  it.skipIf(!sh)("mac-quickstart.sh escapes $, backticks, quotes and backslashes in the desktop launcher and handles unwritable Desktop", () => {
    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-mac-"));
    try {
      for (const folder of ["dir_$TESTVAR_end", "dir`touch pwned`end", "CAD & 3D", "Jürgen ÄÖÜ"]) {
        const fakeHome = path.join(work, `home-${Math.random().toString(36).slice(2, 8)}`);
        const checkout = path.join(fakeHome, folder);
        mkdirSync(path.join(checkout, ".git"), { recursive: true });
        mkdirSync(path.join(checkout, "node_modules"), { recursive: true });
        writeFileSync(path.join(checkout, "node_modules", ".package-lock.json"), "{}");
        mkdirSync(path.join(checkout, "scripts"), { recursive: true });
        mkdirSync(path.join(fakeHome, "Desktop"), { recursive: true });
        const fakeStart = path.join(checkout, "scripts", "start-layerling.sh");
        writeFileSync(fakeStart, '#!/bin/sh\necho LAUNCHED > "$(dirname "$0")/../launched.txt"\n');
        chmodSync(fakeStart, 0o755);

        const setup = spawnSync(sh!, [path.join(root, "scripts/mac-quickstart.sh")], {
          cwd: fakeHome,
          encoding: "utf8",
          timeout: 20_000,
          env: {
            ...process.env,
            HOME: fakeHome.replace(/\\/g, "/"),
            LAYERLING_DIR: checkout.replace(/\\/g, "/"),
            LAYERLING_NO_START: "1",
            TESTVAR: "WRONG_EXPANSION",
          },
        });
        expect(setup.status, `mac setup [${folder}]: ${setup.stderr}\n${setup.stdout}`).toBe(0);

        const launcher = path.join(fakeHome, "Desktop", "Start layerling.command");
        const run = spawnSync(sh!, [launcher], {
          cwd: fakeHome,
          encoding: "utf8",
          timeout: 20_000,
          env: { ...process.env, TESTVAR: "WRONG_EXPANSION" },
        });
        expect(run.status, `mac launcher [${folder}]: ${run.stderr}\n${run.stdout}`).toBe(0);
        expect(existsSync(path.join(checkout, "launched.txt")), `launched [${folder}]`).toBe(true);
        expect(existsSync(path.join(fakeHome, "pwned")), `command injection [${folder}]`).toBe(false);
      }

      // Unwritable Desktop target (e.g. a directory occupying the launcher path) must not claim the shortcut succeeded.
      const roHome = path.join(work, "ro-home");
      const roCheckout = path.join(roHome, "layerling");
      mkdirSync(path.join(roCheckout, ".git"), { recursive: true });
      mkdirSync(path.join(roCheckout, "node_modules"), { recursive: true });
      writeFileSync(path.join(roCheckout, "node_modules", ".package-lock.json"), "{}");
      // Creating a directory at the exact launcher path guarantees `> "$launcher"` fails reliably on both Windows and POSIX.
      mkdirSync(path.join(roHome, "Desktop", "Start layerling.command"), { recursive: true });

      const roSetup = spawnSync(sh!, [path.join(root, "scripts/mac-quickstart.sh")], {
        cwd: roHome,
        encoding: "utf8",
        timeout: 20_000,
        env: {
          ...process.env,
          HOME: roHome.replace(/\\/g, "/"),
          LAYERLING_DIR: roCheckout.replace(/\\/g, "/"),
          LAYERLING_NO_START: "1",
        },
      });
      expect(roSetup.status, roSetup.stderr || roSetup.stdout).toBe(0);
      expect(roSetup.stdout).not.toContain("Double-click 'Start layerling' on your desktop");
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 60_000);
});
