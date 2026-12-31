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

describe("audit gp35-26: session PATH, old Node, half-finished installs and early server exit", () => {
  it("build-static-export.mjs runs check-node-version.mjs before resolving next from node_modules", () => {
    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-export-"));
    try {
      mkdirSync(path.join(work, "scripts"), { recursive: true });
      writeFileSync(
        path.join(work, "scripts", "build-static-export.mjs"),
        readFileSync(path.join(root, "scripts/build-static-export.mjs"), "utf8"),
      );
      writeFileSync(
        path.join(work, "scripts", "share-the-machine.mjs"),
        readFileSync(path.join(root, "scripts/share-the-machine.mjs"), "utf8"),
      );
      writeFileSync(
        path.join(work, "scripts", "check-node-version.mjs"),
        'console.error("CHECK_NODE_RAN_FIRST"); process.exit(42);\n',
      );
      const res = spawnSync(process.execPath, [path.join(work, "scripts/build-static-export.mjs")], {
        cwd: work,
        encoding: "utf8",
        timeout: 15_000,
      });
      expect(res.status, res.stderr).toBe(42);
      expect(res.stderr).toContain("CHECK_NODE_RAN_FIRST");
    } finally {
      rmSync(work, { recursive: true, force: true });
    }
  });

  it("docker/compose.dev.yml checks node_modules/.package-lock.json and stops on npm ci failure", () => {
    const devCompose = readFileSync(path.join(root, "docker/compose.dev.yml"), "utf8");
    expect(devCompose).toContain("node_modules/.package-lock.json");
    expect(devCompose).not.toContain("test -d node_modules");
    expect(devCompose).not.toContain("npm ci; exec npm run dev");
    expect(devCompose).toContain("&& exec npm run dev");
  });

  it.skipIf(!isWindows)("windows-quickstart.ps1 preserves session PATH, detects broken .git, bypasses proxy on loopback, and recommends npm.cmd", () => {
    const winSource = readFileSync(path.join(root, "scripts/windows-quickstart.ps1"), "utf8");
    expect(winSource).toContain("$request.Proxy = $null");
    expect(winSource).toContain("or: npm.cmd run dev");

    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-winstate-"));
    try {
      // 1) Session PATH override (e.g. fnm/nvm providing a newer or older Node on $env:Path) must not be wiped by Update-SessionPath.
      const fakeBin = path.join(work, "fakebin");
      mkdirSync(fakeBin, { recursive: true });
      writeFileSync(path.join(fakeBin, "node.cmd"), "@echo off\r\necho v20.10.0\r\n");
      const ps1 = path.join(work, "qs.ps1");
      writeFileSync(ps1, winSource.replaceAll("3000", "59322"), "utf8");
      const resOldNode = spawnSync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1, "-InstallPath", path.join(work, "unused"), "-NoStart"],
        {
          encoding: "utf8",
          timeout: 45_000,
          env: { ...process.env, PATH: `${fakeBin};${process.env.PATH ?? process.env.Path ?? ""}` },
        },
      );
      expect(resOldNode.status).not.toBe(0);
      // Must see the session PATH's v20.10.0 rather than wiping $env:Path back to the machine's Node 24.
      expect(resOldNode.stderr + resOldNode.stdout).toContain("v20.10.0 is too old");

      // 2) Half-finished clone (corrupt/empty .git directory) reports an incomplete download rather than blaming the network.
      const brokenCheckout = path.join(work, "broken-clone");
      mkdirSync(path.join(brokenCheckout, ".git"), { recursive: true });
      const resBroken = spawnSync(
        "powershell.exe",
        ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", ps1, "-InstallPath", brokenCheckout, "-NoStart"],
        { encoding: "utf8", timeout: 45_000 },
      );
      expect(resBroken.status).not.toBe(0);
      expect(resBroken.stderr + resBroken.stdout).toContain("incomplete");
      expect(resBroken.stderr + resBroken.stdout).not.toContain("Check your internet connection");
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 90_000);

  it.skipIf(!sh)("start-layerling.sh rejects old Node early, repairs missing node_modules/.package-lock.json, and stops waiting when npm run dev exits", () => {
    const startSh = readFileSync(path.join(root, "scripts/start-layerling.sh"), "utf8");
    const checkNode = readFileSync(path.join(root, "scripts/check-node-version.mjs"), "utf8");
    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-shstate-"));
    try {
      const repo = path.join(work, "repo");
      mkdirSync(path.join(repo, "scripts"), { recursive: true });
      writeFileSync(path.join(repo, "scripts", "start-layerling.sh"), startSh);
      writeFileSync(path.join(repo, "scripts", "check-node-version.mjs"), checkNode);
      writeFileSync(path.join(repo, "no-update"), "");
      writeFileSync(path.join(repo, "package.json"), JSON.stringify({ version: "1.214.0" }));

      // 1) Old Node (< 22.18) fails fast before port probe or server start.
      const oldNodeBin = path.join(work, "old-node-bin");
      mkdirSync(oldNodeBin, { recursive: true });
      const fakeOldNode = path.join(oldNodeBin, "node");
      writeFileSync(
        fakeOldNode,
        '#!/bin/sh\nif [ "$1" = "scripts/check-node-version.mjs" ]; then echo "layerling needs Node.js 22.18 or newer; this is v20.19.0." >&2; exit 1; fi\nexit 0\n',
      );
      const fakeOldNpm = path.join(oldNodeBin, "npm");
      writeFileSync(fakeOldNpm, "#!/bin/sh\nexit 0\n");
      chmodSync(fakeOldNode, 0o755);
      chmodSync(fakeOldNpm, 0o755);

      const oldRes = spawnSync(sh!, [path.join(repo, "scripts/start-layerling.sh")], {
        encoding: "utf8",
        timeout: 30_000,
        env: {
          ...process.env,
          PORT: "59323",
          PATH: `${oldNodeBin}${path.delimiter}${process.env.PATH ?? process.env.Path ?? ""}`,
        },
      });
      expect(oldRes.status, oldRes.stderr || oldRes.stdout).toBe(1);
      expect(oldRes.stderr).toContain("22.18");

      // 2) Missing node_modules/.package-lock.json triggers `npm install --no-save`, and an immediate `npm run dev` exit finishes well before the 90 s timeout.
      const stubBin = path.join(work, "stub-bin");
      mkdirSync(stubBin, { recursive: true });
      const logFile = path.join(work, "npm-log.txt");
      const fakeNpm = path.join(stubBin, "npm");
      writeFileSync(
        fakeNpm,
        `#!/bin/sh\necho "$@" >> "${logFile.replace(/\\/g, "/")}"\nif [ "$1" = "install" ]; then mkdir -p node_modules && echo "{}" > node_modules/.package-lock.json && exit 0; fi\nexit 1\n`,
      );
      chmodSync(fakeNpm, 0o755);

      // Half-filled node_modules without .package-lock.json
      mkdirSync(path.join(repo, "node_modules/next"), { recursive: true });

      const t0 = Date.now();
      const crashRes = spawnSync(sh!, [path.join(repo, "scripts/start-layerling.sh")], {
        encoding: "utf8",
        timeout: 45_000,
        env: {
          ...process.env,
          PORT: "59324",
          PATH: `${stubBin}${path.delimiter}${path.dirname(process.execPath)}${path.delimiter}${process.env.PATH ?? process.env.Path ?? ""}`,
        },
      });
      const elapsedMs = Date.now() - t0;
      expect(elapsedMs, `hung instead of detecting immediate dev exit (${elapsedMs} ms)`).toBeLessThan(40_000);
      expect(crashRes.status, `${crashRes.stderr}\n${crashRes.stdout}`).not.toBe(0);
      expect(crashRes.stderr).toContain("stopped before it could start");
      const calls = readFileSync(logFile, "utf8").trim().split(/\r?\n/);
      expect(calls[0]).toBe("install --no-save");
      expect(calls[1]).toBe("run dev -- -p 59324");
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 90_000);

  it.skipIf(!isWindows)("start-layerling.cmd rejects old Node early, repairs missing node_modules/.package-lock.json, and bypasses proxy on loopback", () => {
    const cmdSource = readFileSync(path.join(root, "scripts/start-layerling.cmd"), "utf8");
    expect(cmdSource).toContain("$r.Proxy = $null");
    expect(cmdSource).toContain("scripts\\check-node-version.mjs");
    expect(cmdSource).toContain("node_modules\\.package-lock.json");

    const work = mkdtempSync(path.join(tmpdir(), "layerling-gp35-26-cmdstate-"));
    try {
      const repo = path.join(work, "repo");
      mkdirSync(path.join(repo, "scripts"), { recursive: true });
      // Remove `pause` for non-interactive testing and replace the final `start "layerling server"` with a marker.
      const startServerIdx = cmdSource.indexOf('start "layerling server"');
      expect(startServerIdx).toBeGreaterThan(0);
      const testCmd = (
        cmdSource.slice(0, startServerIdx) + "echo SERVER_LAUNCHED > launched.txt\r\nexit /b 0\r\n"
      )
        .replaceAll("3000", "59325")
        .replace(/^\s*pause\s*$/gm, "");
      writeFileSync(path.join(repo, "scripts", "start-layerling.cmd"), testCmd, "utf8");
      writeFileSync(path.join(repo, "scripts", "check-node-version.mjs"), 'console.error("NODE_TOO_OLD"); process.exit(1);\n');
      writeFileSync(path.join(repo, "no-update"), "");
      writeFileSync(path.join(repo, "package.json"), JSON.stringify({ version: "1.214.0" }));

      // 1) Old Node fails early before launching server.
      const resOld = spawnSync("cmd.exe", ["/d", "/c", path.join(repo, "scripts", "start-layerling.cmd")], {
        encoding: "utf8",
        timeout: 45_000,
      });
      expect(resOld.status, `${resOld.stderr}\n${resOld.stdout}`).toBe(1);
      expect(resOld.stderr + resOld.stdout).toContain("NODE_TOO_OLD");
      expect(existsSync(path.join(repo, "launched.txt"))).toBe(false);

      // 2) With valid Node check and half-filled node_modules (missing .package-lock.json), runs npm install --no-save before starting.
      writeFileSync(path.join(repo, "scripts", "check-node-version.mjs"), "process.exit(0);\n");
      mkdirSync(path.join(repo, "node_modules", "next"), { recursive: true });
      const fakeBin = path.join(work, "fakebin");
      mkdirSync(fakeBin, { recursive: true });
      const logFile = path.join(work, "npm-calls.txt");
      writeFileSync(
        path.join(fakeBin, "npm.cmd"),
        `@echo off\r\necho %* >> "${logFile}"\r\nif "%~1"=="install" (echo {} > "node_modules\\.package-lock.json" & exit /b 0)\r\nexit /b 0\r\n`,
      );
      const resInstall = spawnSync("cmd.exe", ["/d", "/c", path.join(repo, "scripts", "start-layerling.cmd")], {
        encoding: "utf8",
        timeout: 45_000,
        env: { ...process.env, PATH: `${fakeBin};${process.env.PATH ?? process.env.Path ?? ""}` },
      });
      expect(resInstall.status, resInstall.stderr + resInstall.stdout).toBe(0);
      expect(readFileSync(logFile, "utf8").trim()).toBe("install --no-save");
      expect(existsSync(path.join(repo, "launched.txt"))).toBe(true);
    } finally {
      rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  }, 90_000);
});
