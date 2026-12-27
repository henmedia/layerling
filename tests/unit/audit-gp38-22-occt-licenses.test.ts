import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { stageOcctWasm } from "../../scripts/copy-occt-wasm.mjs";

const repoRoot = resolve(__dirname, "../..");

function licenseFilesNamedInSourceTxt(sourceText: string): string[] {
  const sectionStart = sourceText.indexOf("Licenses");
  expect(sectionStart).toBeGreaterThan(-1);
  const matches = sourceText.slice(sectionStart).match(/[A-Z0-9_-]*(?:LICENSE|EXCEPTION)[A-Za-z0-9._-]*/g) ?? [];
  return [...new Set(matches)];
}

describe("Audit gp38-22: copy-occt-wasm stages every licence file named by occt-wasm SOURCE.txt", () => {
  it("copies all licences referenced in SOURCE.txt into the versioned /occt/<version>/ folder and prunes older versions", async () => {
    const realPkg = join(repoRoot, "node_modules", "occt-wasm");
    const pkgJson = JSON.parse(readFileSync(join(realPkg, "package.json"), "utf8")) as { version: string };
    const sourceText = readFileSync(join(realPkg, "SOURCE.txt"), "utf8");
    const namedLicenses = licenseFilesNamedInSourceTxt(sourceText);
    expect(namedLicenses).toEqual(expect.arrayContaining([
      "LICENSE_LGPL_21.txt",
      "OCCT_LGPL_EXCEPTION.txt",
      "LICENSE_RAPIDJSON.txt",
      "LICENSE-MIT",
      "LICENSE-APACHE",
    ]));

    const tempRoot = mkdtempSync(join(tmpdir(), "gp38-22-occt-"));
    try {
      const fakePkg = join(tempRoot, "node_modules", "occt-wasm");
      const fakeDist = join(fakePkg, "dist");
      mkdirSync(fakeDist, { recursive: true });
      copyFileSync(join(realPkg, "package.json"), join(fakePkg, "package.json"));
      copyFileSync(join(realPkg, "SOURCE.txt"), join(fakePkg, "SOURCE.txt"));
      for (const name of namedLicenses) {
        expect(existsSync(join(realPkg, name)), `${name} should exist in installed occt-wasm`).toBe(true);
        copyFileSync(join(realPkg, name), join(fakePkg, name));
      }
      writeFileSync(join(fakeDist, "index.js"), "export {};\n");
      writeFileSync(join(fakeDist, "occt-wasm.js"), "export default () => {};\n");
      writeFileSync(join(fakeDist, "occt-wasm.wasm"), new Uint8Array([0, 97, 115, 109]));

      // Stale previous kernel folder must be pruned when staging the current version.
      const staleDir = join(tempRoot, "apps", "web", "public", "occt", "5.28.0");
      mkdirSync(staleDir, { recursive: true });
      writeFileSync(join(staleDir, "occt-wasm.wasm"), new Uint8Array([1]));

      const result = await stageOcctWasm(tempRoot);
      expect(result.version).toBe(pkgJson.version);
      expect(existsSync(staleDir)).toBe(false);

      const stagedDir = join(tempRoot, "apps", "web", "public", "occt", pkgJson.version);
      expect(readFileSync(join(stagedDir, "SOURCE.txt"), "utf8")).toBe(sourceText);
      for (const name of namedLicenses) {
        const stagedPath = join(stagedDir, name);
        expect(existsSync(stagedPath), `${name} must be staged beside occt-wasm.wasm`).toBe(true);
        expect(readFileSync(stagedPath).equals(readFileSync(join(realPkg, name)))).toBe(true);
      }
    } finally {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });
});
