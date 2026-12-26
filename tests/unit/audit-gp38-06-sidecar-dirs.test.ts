import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const PNG = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

async function makeDirLink(linkPath: string, targetPath: string): Promise<boolean> {
  if (process.platform === "win32") {
    try {
      execFileSync("cmd", ["/c", "mklink", "/J", linkPath, targetPath], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  }
  try {
    await fs.symlink(targetPath, linkPath, "dir");
    return true;
  } catch {
    return false;
  }
}

async function removeDirLink(linkPath: string) {
  await fs.rmdir(linkPath).catch(() => fs.unlink(linkPath).catch(() => undefined));
}

function findFreePort(): Promise<number> {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

function killTree(proc: ChildProcess | null) {
  if (!proc?.pid) return;
  try {
    if (process.platform === "win32") execFileSync("taskkill", ["/T", "/F", "/PID", String(proc.pid)], { stdio: "ignore" });
    else proc.kill("SIGKILL");
  } catch {
    // ignore
  }
}

describe("audit gp38-06: .thumbnails and .settings require real directories", () => {
  const ENV_KEYS = ["LAYERLING_SHARED_PROJECTS_DIR", "LAYERLING_USER_HEADER"] as const;
  const previousEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let base = "";
  let phpDir = "";
  let phpStore = "";
  let nodeStore = "";
  let externalDir = "";
  let phpProc: ChildProcess | null = null;
  let phpPort = 0;
  let design: Uint8Array;

  beforeAll(async () => {
    ENV_KEYS.forEach((key) => { previousEnv[key] = process.env[key]; });
    design = new Uint8Array(await exportLylProject({
      projectId: "sidecar-test",
      projectName: "Box",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      compressionLevel: 1,
    }));

    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp38-06-sidecar-")));
    phpDir = path.join(base, "php");
    phpStore = path.join(phpDir, "store");
    nodeStore = path.join(base, "node");
    externalDir = path.join(base, "external");

    await fs.mkdir(path.join(phpStore, ".users", "alice"), { recursive: true });
    await fs.mkdir(path.join(nodeStore, ".users", "alice"), { recursive: true });
    await fs.mkdir(externalDir, { recursive: true });
    await fs.writeFile(path.join(externalDir, "default.json"), JSON.stringify({ external: true }));

    process.env.LAYERLING_SHARED_PROJECTS_DIR = nodeStore;
    process.env.LAYERLING_USER_HEADER = "X-User";

    if (!hasPhp) return;
    copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(phpDir, "store.php"));
    phpPort = await findFreePort();
    const phpEnv = { ...process.env, LAYERLING_USER_HEADER: "X-User" };
    delete phpEnv.LAYERLING_SHARED_PROJECTS_DIR;
    const phpBin = execFileSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
    phpProc = spawn(phpBin, ["-n", "-d", "display_errors=Off", "-S", `127.0.0.1:${phpPort}`, "-t", phpDir], { env: phpEnv, stdio: "ignore" });
    for (let i = 0; i < 100; i += 1) {
      if (await fetch(`http://127.0.0.1:${phpPort}/store.php`).then(() => true, () => false)) break;
      await new Promise((r) => setTimeout(r, 50));
    }
  });

  afterAll(async () => {
    killTree(phpProc);
    ENV_KEYS.forEach((key) => {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    });
    await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
  });

  it("does not read or write settings through a linked .settings directory", async () => {
    const nodeSettings = path.join(nodeStore, ".users", "alice", ".settings");
    const phpSettings = path.join(phpStore, ".users", "alice", ".settings");
    const madeNode = await makeDirLink(nodeSettings, externalDir);
    const madePhp = hasPhp ? await makeDirLink(phpSettings, externalDir) : false;
    try {
      if (madeNode) {
        const readRes = await GET(new Request("http://127.0.0.1/api/shared-projects?settings=default", {
          headers: { "x-user": "alice" },
        }));
        expect(readRes.status).toBe(200);
        expect(await readRes.json()).toEqual({ enabled: true, settings: null });

        const writeRes = await POST(new Request("http://127.0.0.1/api/shared-projects?settings=default", {
          method: "POST",
          headers: { "x-user": "alice", Origin: "http://127.0.0.1" },
          body: JSON.stringify({ overwritten: true }),
        }));
        expect(writeRes.status).toBe(500);
        expect(JSON.parse(await fs.readFile(path.join(externalDir, "default.json"), "utf8"))).toEqual({ external: true });
      }
      if (hasPhp && madePhp) {
        const readRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?settings=default`, {
          headers: { "X-User": "alice" },
        });
        expect(readRes.status).toBe(200);
        expect(await readRes.json()).toEqual({ enabled: true, settings: null });

        const writeRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?settings=default`, {
          method: "POST",
          headers: { "X-User": "alice", Origin: `http://127.0.0.1:${phpPort}` },
          body: JSON.stringify({ overwritten: true }),
        });
        expect(writeRes.status).toBe(500);
        expect(JSON.parse(await fs.readFile(path.join(externalDir, "default.json"), "utf8"))).toEqual({ external: true });
      }
    } finally {
      await removeDirLink(nodeSettings);
      await removeDirLink(phpSettings);
    }

    // Normal real .settings folder still works in both servers.
    const okNode = await POST(new Request("http://127.0.0.1/api/shared-projects?settings=default", {
      method: "POST",
      headers: { "x-user": "alice", Origin: "http://127.0.0.1" },
      body: JSON.stringify({ grid: 1 }),
    }));
    expect(okNode.status).toBe(200);
    if (hasPhp) {
      const okPhp = await fetch(`http://127.0.0.1:${phpPort}/store.php?settings=default`, {
        method: "POST",
        headers: { "X-User": "alice", Origin: `http://127.0.0.1:${phpPort}` },
        body: JSON.stringify({ grid: 1 }),
      });
      expect(okPhp.status).toBe(200);
    }
  });

  it("does not read or write thumbnails through a linked .thumbnails directory", async () => {
    const nodeThumbs = path.join(nodeStore, ".users", "alice", ".thumbnails");
    const phpThumbs = path.join(phpStore, ".users", "alice", ".thumbnails");
    await fs.writeFile(path.join(nodeStore, ".users", "alice", "Box.lyl"), design);
    await fs.writeFile(path.join(phpStore, ".users", "alice", "Box.lyl"), design);

    const nStat = await fs.stat(path.join(nodeStore, ".users", "alice", "Box.lyl"));
    const pStat = await fs.stat(path.join(phpStore, ".users", "alice", "Box.lyl"));
    const nRev = `${nStat.size.toString(16)}-${Math.round(nStat.mtimeMs * 1000).toString(16)}`;
    const pRev = `${pStat.size.toString(16)}-${Math.round(Math.floor(pStat.mtimeMs / 1000) * 1000000).toString(16)}`;
    await fs.writeFile(path.join(externalDir, `Box.lyl.${nRev}.png`), PNG);
    await fs.writeFile(path.join(externalDir, `Box.lyl.${pRev}.png`), PNG);

    const madeNode = await makeDirLink(nodeThumbs, externalDir);
    const madePhp = hasPhp ? await makeDirLink(phpThumbs, externalDir) : false;
    try {
      if (madeNode) {
        const getRes = await GET(new Request("http://127.0.0.1/api/shared-projects?fileName=Box.lyl&thumbnail=1", {
          headers: { "x-user": "alice" },
        }));
        expect(getRes.status).toBe(404);

        const form = new FormData();
        form.set("project", new Blob([design.slice().buffer as ArrayBuffer]), "New.lyl");
        form.set("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), "New.png");
        form.set("description", "desc");
        const saveRes = await POST(new Request("http://127.0.0.1/api/shared-projects?fileName=New.lyl", {
          method: "POST",
          headers: { "x-user": "alice", Origin: "http://127.0.0.1" },
          body: form,
        }));
        expect(saveRes.status).toBe(201);
        const body = await saveRes.json() as { project: { thumbnailUrl?: string; description?: string } };
        expect(body.project.thumbnailUrl).toBeUndefined();
        expect(body.project.description).toBeUndefined();
        const extEntries = await fs.readdir(externalDir);
        expect(extEntries.some((name) => name.startsWith("New.lyl."))).toBe(false);
      }

      if (hasPhp && madePhp) {
        const getRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?fileName=Box.lyl&thumbnail=1`, {
          headers: { "X-User": "alice" },
        });
        expect(getRes.status).toBe(404);

        const form = new FormData();
        form.set("project", new Blob([design.slice().buffer as ArrayBuffer]), "NewPhp.lyl");
        form.set("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), "NewPhp.png");
        form.set("description", "desc");
        const saveRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?fileName=NewPhp.lyl`, {
          method: "POST",
          headers: { "X-User": "alice", Origin: `http://127.0.0.1:${phpPort}` },
          body: form,
        });
        expect(saveRes.status).toBe(201);
        const body = await saveRes.json() as { project: { thumbnailUrl?: string; description?: string } };
        expect(body.project.thumbnailUrl).toBeUndefined();
        expect(body.project.description).toBeUndefined();
        const extEntries = await fs.readdir(externalDir);
        expect(extEntries.some((name) => name.startsWith("NewPhp.lyl."))).toBe(false);
      }
    } finally {
      await removeDirLink(nodeThumbs);
      await removeDirLink(phpThumbs);
    }
  });
});
