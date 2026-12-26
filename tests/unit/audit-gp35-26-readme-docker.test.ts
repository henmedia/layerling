import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "../..");

describe("audit gp35-26: README.md install lines and docker/compose.yml shared-projects guidance", () => {
  const readme = readFileSync(path.join(root, "README.md"), "utf8");
  const compose = readFileSync(path.join(root, "docker/compose.yml"), "utf8");

  it("Windows Quickstart PowerShell manual-start lines use -LiteralPath and npm.cmd (safe under default Restricted policy)", () => {
    const start = readme.indexOf("Prefer doing it by hand? Open PowerShell and run:");
    expect(start).toBeGreaterThan(-1);
    const block = readme.slice(start, start + 260);
    expect(block).toContain('cd -LiteralPath "$env:USERPROFILE\\layerling"');
    expect(block).toContain("npm.cmd run dev");
    expect(block).not.toMatch(/\nnpm run dev\r?\n/);
  });

  it("Windows AI setup line invokes windows-quickstart.ps1 with -ExecutionPolicy Bypass", () => {
    const start = readme.indexOf("### For AI assistants setting this up");
    expect(start).toBeGreaterThan(-1);
    const block = readme.slice(start, start + 700);
    expect(block).toContain("powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart");
  });

  it("Docker version inspect command works without Unix grep (PowerShell, macOS, Linux)", () => {
    const start = readme.indexOf("### Docker");
    const end = readme.indexOf("### Static Hosting", start);
    const section = readme.slice(start, end);
    expect(section).not.toContain("docker inspect layerling | grep image.version");
    expect(section).toContain("docker inspect -f '{{index .Config.Labels \"org.opencontainers.image.version\"}}' layerling");
  });

  it("Docker shared-projects instructions name -f docker/compose.yml and note relative path resolves next to compose.yml", () => {
    const start = readme.indexOf("To offer a shared project folder");
    expect(start).toBeGreaterThan(-1);
    const para = readme.slice(start, readme.indexOf("\n\n", start));
    expect(para).toContain("docker compose -f docker/compose.yml up -d");
    expect(para).toContain("docker/shared-projects");
    expect(para).not.toMatch(/run `docker compose up -d`/);

    // docker/compose.yml comments match the same relative-to-compose.yml path clarification.
    expect(compose).toContain("docker/shared-projects");
  });
});
