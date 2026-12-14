import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

describe("start scripts (Antigravity round 20)", () => {
  it("keeps the version on Linux and macOS too when no-update.txt or no-update is in the folder, before any git pull", () => {
    const script = read("scripts/start-layerling.sh");
    const check = script.indexOf('if [ -f no-update.txt ] || [ -f no-update ]; then');
    expect(check).toBeGreaterThan(0);
    expect(check).toBeLessThan(script.indexOf("git pull"));
  });

  it("asks for winget only when Git or Node.js has to be installed", () => {
    const script = read("scripts/windows-quickstart.ps1");
    const installer = script.indexOf("function Install-WithWinget");
    const firstWingetCheck = script.indexOf('Test-CommandExists "winget"');
    expect(installer).toBeGreaterThan(0);
    expect(firstWingetCheck).toBeGreaterThan(installer);
    expect(script.indexOf('Test-CommandExists "winget"', firstWingetCheck + 1)).toBe(-1);
  });

  it("writes the desktop shortcut as UTF-8 without a byte order mark, switched to UTF-8 before the path", () => {
    const script = read("scripts/windows-quickstart.ps1");
    expect(script).not.toContain("-Encoding ASCII");
    expect(script).toContain("New-Object System.Text.UTF8Encoding $false");
    expect(script.indexOf("chcp 65001 >nul")).toBeLessThan(script.indexOf('call "$resolvedInstallPath\\scripts\\start-layerling.cmd"'));
  });
});
