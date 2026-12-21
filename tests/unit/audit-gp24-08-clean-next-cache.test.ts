import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const scriptSource = resolve(process.cwd(), "scripts/clean-next-cache.mjs");
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function makeSandbox() {
  const root = mkdtempSync(join(tmpdir(), "layerling-clean-cache-"));
  tempDirs.push(root);
  mkdirSync(join(root, "scripts"), { recursive: true });
  const scriptPath = join(root, "scripts", "clean-next-cache.mjs");
  copyFileSync(scriptSource, scriptPath);
  return { root, scriptPath };
}

describe("Audit gp24-08: scripts/clean-next-cache.mjs resilience", () => {
  it("removes caches even when a cache contains a broken symlink instead of crashing before rm()", () => {
    const { root, scriptPath } = makeSandbox();
    const prodCache = join(root, "apps/web/.next/cache");
    const devCache = join(root, "apps/web/.next-dev/cache");
    const exportCache = join(root, "apps/web/.next-export/cache");

    mkdirSync(prodCache, { recursive: true });
    mkdirSync(devCache, { recursive: true });
    mkdirSync(exportCache, { recursive: true });

    writeFileSync(join(prodCache, "chunk.bin"), Buffer.alloc(4096, 1));
    writeFileSync(join(devCache, "dev.bin"), Buffer.alloc(4096, 2));
    writeFileSync(join(exportCache, "exp.bin"), Buffer.alloc(4096, 3));

    // Create a broken symlink (or directory junction on Windows if file symlink lacks privilege).
    const brokenLink = join(prodCache, "dangling-link");
    let linkCreated = false;
    try {
      symlinkSync(join(root, "does-not-exist-target"), brokenLink, "file");
      linkCreated = true;
    } catch {
      // Windows without Developer Mode still allows directory junctions.
      const tempTarget = join(root, "temp-junction-target");
      mkdirSync(tempTarget, { recursive: true });
      symlinkSync(tempTarget, brokenLink, "junction");
      rmSync(tempTarget, { recursive: true, force: true });
      linkCreated = true;
    }
    expect(linkCreated).toBe(true);

    const run = spawnSync(process.execPath, [scriptPath], {
      cwd: root,
      encoding: "utf8",
      timeout: 10_000,
    });

    expect(run.status).toBe(0);
    expect(existsSync(prodCache)).toBe(false);
    expect(existsSync(devCache)).toBe(false);
    expect(existsSync(exportCache)).toBe(false);
    expect(run.stdout).toContain("[clean-cache] freed");
  });

  it("handles a symlink cycle inside cache without infinite recursion and removes normal caches", () => {
    const { root, scriptPath } = makeSandbox();
    const prodCache = join(root, "apps/web/.next/cache");
    const nested = join(prodCache, "sub");
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, "data.bin"), Buffer.alloc(2048, 7));

    // Directory junction loop pointing back to prodCache.
    const loop = join(nested, "loop");
    symlinkSync(prodCache, loop, process.platform === "win32" ? "junction" : "dir");

    const run = spawnSync(process.execPath, [scriptPath], {
      cwd: root,
      encoding: "utf8",
      timeout: 10_000,
    });

    expect(run.status).toBe(0);
    expect(existsSync(prodCache)).toBe(false);
  });
});
