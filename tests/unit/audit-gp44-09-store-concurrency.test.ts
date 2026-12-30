import { execFileSync, spawnSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
let root = "";
let previous: string | undefined;

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const box = {
  id: "box-1",
  name: "Box",
  kind: "box",
  x: 0,
  y: 0,
  z: 0,
  size: 20,
  width: 20,
  depth: 10,
  height: 5,
  rotation: 0,
  color: "#d84a3a",
} as WorkplaneShape;

const packed = async (projectName: string) => new Uint8Array(await exportLylProject({
  projectId: "p1",
  projectName,
  createdAt: Date.UTC(2026, 10, 1),
  modifiedAt: Date.UTC(2026, 10, 1),
  shapes: [box],
  history: [],
  historyIndex: 0,
  assets: [],
  compressionLevel: 1,
}));

function runStorePhpSnippet(code: string) {
  const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  const library = source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"));
  const result = spawnSync("php", [], {
    input: `${library}\n${code}`,
    encoding: "utf8",
    timeout: 30_000,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

beforeEach(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp44-09-store-"));
  process.env[SHARED_PROJECTS_ENV] = root;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

describe("audit gp44-09: server store putInPlace target disappearance and PHP HEAD parity", () => {
  it("route.ts rejects with 409 instead of resurrecting a project deleted while a save was being written", async () => {
    const target = path.join(root, "box.lyl");
    const before = await packed("Before");
    const mine = await packed("Mine");
    await fs.writeFile(target, before);
    const stat = await fs.stat(target);
    const rev = `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;

    // Simulate the target disappearing (deleted/moved by another request or sync) right after temporaryPath is written.
    const realStat = fs.stat.bind(fs);
    let deletedMeanwhile = false;
    vi.spyOn(fs, "stat").mockImplementation(async (filePath, ...rest) => {
      const result = await realStat(filePath, ...(rest as []));
      if (!deletedMeanwhile && String(filePath).endsWith(".tmp")) {
        deletedMeanwhile = true;
        await fs.unlink(target);
      }
      return result;
    });

    const response = await POST(new Request("http://localhost/api/shared-projects?fileName=box.lyl", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        Origin: "http://localhost",
        "If-Match": `"${rev}"`,
      },
      body: mine.slice().buffer as ArrayBuffer,
    }));

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: "The shared project no longer exists. Save it under a different name.",
    });
    // The deleted file must stay deleted, with no temporary or lock leftovers.
    await expect(fs.access(target)).rejects.toThrow();
    expect((await fs.readdir(root)).filter((name) => /\.(tmp|lock)$/.test(name))).toEqual([]);
  });

  it("route.ts still allows creating a brand-new project when target does not exist", async () => {
    const target = path.join(root, "fresh.lyl");
    const mine = await packed("Fresh");

    const response = await POST(new Request("http://localhost/api/shared-projects?fileName=fresh.lyl", {
      method: "POST",
      headers: {
        "Content-Type": "application/octet-stream",
        Origin: "http://localhost",
        "If-None-Match": "*",
      },
      body: mine.slice().buffer as ArrayBuffer,
    }));

    expect(response.status).toBe(201);
    expect(new Uint8Array(await fs.readFile(target))).toEqual(mine);
  });

  it.skipIf(!hasPhp)("store.php put_in_place rejects with 409 instead of resurrecting a project deleted while writing", async () => {
    const target = path.join(root, "box.lyl");
    await fs.writeFile(target, "before");
    const targetPhp = JSON.stringify(target.replace(/\\/g, "/"));
    const tempPhp = JSON.stringify(path.join(root, ".box.lyl.deadbeef12345678.tmp").replace(/\\/g, "/"));

    const result = runStorePhpSnippet(`
      $file = ${targetPhp};
      $tmp = ${tempPhp};
      $rev = revision_for(regular_file_stat($file));
      file_put_contents($tmp, 'mine');
      // Target is deleted before put_in_place moves $tmp over it.
      unlink($file);
      put_in_place($tmp, $file, $rev);
      echo 'RESURRECTED';
    `);

    expect(result.stdout).not.toContain("RESURRECTED");
    const body = JSON.parse(result.stdout) as { error?: string };
    expect(body).toEqual({ error: "The shared project no longer exists. Save it under a different name." });
    await expect(fs.access(target)).rejects.toThrow();
  });

  it.skipIf(!hasPhp)("store.php put_in_place still succeeds for a brand-new save (null currentRevision)", async () => {
    const target = path.join(root, "brandnew.lyl");
    const targetPhp = JSON.stringify(target.replace(/\\/g, "/"));
    const tempPhp = JSON.stringify(path.join(root, ".brandnew.lyl.deadbeef12345678.tmp").replace(/\\/g, "/"));

    const result = runStorePhpSnippet(`
      $file = ${targetPhp};
      $tmp = ${tempPhp};
      file_put_contents($tmp, 'fresh');
      put_in_place($tmp, $file, null);
      echo 'OK';
    `);

    expect(result.stdout).toBe("OK");
    expect(await fs.readFile(target, "utf8")).toBe("fresh");
  });

  it.skipIf(!hasPhp)("store.php stream_file skips reading/emitting the body on HEAD requests", async () => {
    const target = path.join(root, "head-check.lyl");
    await fs.writeFile(target, "PAYLOAD_BYTES_SHOULD_NOT_BE_SENT");
    const targetPhp = JSON.stringify(target.replace(/\\/g, "/"));

    const headResult = runStorePhpSnippet(`
      $_SERVER['REQUEST_METHOD'] = 'HEAD';
      $h = fopen(${targetPhp}, 'rb');
      stream_file($h);
    `);
    expect(headResult.stdout).toBe("");

    const getResult = runStorePhpSnippet(`
      $_SERVER['REQUEST_METHOD'] = 'GET';
      $h = fopen(${targetPhp}, 'rb');
      stream_file($h);
    `);
    expect(getResult.stdout).toBe("PAYLOAD_BYTES_SHOULD_NOT_BE_SENT");
  });
});
