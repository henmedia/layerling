import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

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

describe("audit gp38-06: store folder walks and user roots require real directories", () => {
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
      projectId: "link-test",
      projectName: "Sample",
      createdAt: 1,
      modifiedAt: 1,
      shapes: [],
      history: [],
      historyIndex: 0,
      assets: [],
      compressionLevel: 1,
    }));

    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp38-06-links-")));
    phpDir = path.join(base, "php");
    phpStore = path.join(phpDir, "store");
    nodeStore = path.join(base, "node");
    externalDir = path.join(base, "external");

    await fs.mkdir(path.join(phpStore, ".users", "alice", "Sub"), { recursive: true });
    await fs.mkdir(path.join(nodeStore, ".users", "alice", "Sub"), { recursive: true });
    await fs.mkdir(externalDir, { recursive: true });

    await fs.writeFile(path.join(phpStore, ".users", "alice", "Sub", "Own.lyl"), design);
    await fs.writeFile(path.join(nodeStore, ".users", "alice", "Sub", "Own.lyl"), design);
    await fs.writeFile(path.join(externalDir, "Outside.lyl"), design);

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

  it("omits linked folders from listings, searches, and full backups while keeping real folders", async () => {
    const nodeLink = path.join(nodeStore, ".users", "alice", "Linked");
    const phpLink = path.join(phpStore, ".users", "alice", "Linked");
    const createdNode = await makeDirLink(nodeLink, externalDir);
    const createdPhp = hasPhp ? await makeDirLink(phpLink, externalDir) : false;
    try {
      if (createdNode) {
        const nodeList = await (await GET(new Request("http://127.0.0.1/api/shared-projects", { headers: { "x-user": "alice" } }))).json() as {
          folders: Array<{ name: string }>;
          allFolders: string[];
        };
        expect(nodeList.folders.map((f) => f.name)).toEqual(["Sub"]);
        expect(nodeList.allFolders).toEqual(["Sub"]);

        const nodeSearch = await (await GET(new Request("http://127.0.0.1/api/shared-projects?search=Outside", { headers: { "x-user": "alice" } }))).json() as {
          projects: unknown[];
        };
        expect(nodeSearch.projects).toEqual([]);
      }

      if (hasPhp && createdPhp) {
        const phpList = await (await fetch(`http://127.0.0.1:${phpPort}/store.php`, { headers: { "X-User": "alice" } })).json() as {
          folders: Array<{ name: string }>;
          allFolders: string[];
        };
        expect(phpList.folders.map((f) => f.name)).toEqual(["Sub"]);
        expect(phpList.allFolders).toEqual(["Sub"]);

        const phpSearch = await (await fetch(`http://127.0.0.1:${phpPort}/store.php?search=Outside`, { headers: { "X-User": "alice" } })).json() as {
          projects: unknown[];
        };
        expect(phpSearch.projects).toEqual([]);

        const phpOwnSearch = await (await fetch(`http://127.0.0.1:${phpPort}/store.php?search=Own`, { headers: { "X-User": "alice" } })).json() as {
          projects: Array<{ name: string }>;
        };
        expect(phpOwnSearch.projects.map((p) => p.name)).toEqual(["Own"]);
      }
    } finally {
      await removeDirLink(nodeLink);
      await removeDirLink(phpLink);
    }
  });

  it("refuses a linked user folder under .users in both Node and store.php", async () => {
    const nodeUserLink = path.join(nodeStore, ".users", "linkeduser");
    const phpUserLink = path.join(phpStore, ".users", "linkeduser");
    const createdNode = await makeDirLink(nodeUserLink, externalDir);
    const createdPhp = hasPhp ? await makeDirLink(phpUserLink, externalDir) : false;
    try {
      if (createdNode) {
        const nodeRes = await GET(new Request("http://127.0.0.1/api/shared-projects", { headers: { "x-user": "linkeduser" } }));
        expect(nodeRes.status).toBe(500);
      }
      if (hasPhp && createdPhp) {
        const phpRes = await fetch(`http://127.0.0.1:${phpPort}/store.php`, { headers: { "X-User": "linkeduser" } });
        expect(phpRes.status).toBe(500);
        const body = await phpRes.json() as { projects?: unknown[] };
        expect(body.projects ?? []).toEqual([]);
      }
    } finally {
      await removeDirLink(nodeUserLink);
      await removeDirLink(phpUserLink);
    }
  });
});
