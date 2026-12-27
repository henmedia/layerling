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

describe("audit gp38-06: linked .settings and .thumbnails directories and parallel creation", () => {
  const ENV_KEYS = ["LAYERLING_SHARED_PROJECTS_DIR", "LAYERLING_USER_HEADER"] as const;
  const previousEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let base = "";
  let phpDir = "";
  let phpStore = "";
  let nodeStore = "";
  let nodeExternalDir = "";
  let phpExternalDir = "";
  const phpProcs: ChildProcess[] = [];
  const phpPorts: number[] = [];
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
    nodeExternalDir = path.join(base, "external-node");
    phpExternalDir = path.join(base, "external-php");

    await fs.mkdir(path.join(phpStore, ".users", "alice"), { recursive: true });
    await fs.mkdir(path.join(nodeStore, ".users", "alice"), { recursive: true });
    await fs.mkdir(nodeExternalDir, { recursive: true });
    await fs.mkdir(phpExternalDir, { recursive: true });
    await fs.writeFile(path.join(nodeExternalDir, "default.json"), JSON.stringify({ grid: 2 }));
    await fs.writeFile(path.join(phpExternalDir, "default.json"), JSON.stringify({ grid: 2 }));

    process.env.LAYERLING_SHARED_PROJECTS_DIR = nodeStore;
    process.env.LAYERLING_USER_HEADER = "X-User";

    if (!hasPhp) return;
    copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(phpDir, "store.php"));
    const phpEnv = { ...process.env, LAYERLING_USER_HEADER: "X-User" };
    delete phpEnv.LAYERLING_SHARED_PROJECTS_DIR;
    const phpBin = execFileSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
    for (let w = 0; w < 3; w += 1) {
      const port = await findFreePort();
      phpPorts.push(port);
      const proc = spawn(phpBin, ["-n", "-d", "display_errors=Off", "-S", `127.0.0.1:${port}`, "-t", phpDir], { env: phpEnv, stdio: "ignore" });
      phpProcs.push(proc);
    }
    await Promise.all(phpPorts.map(async (port) => {
      for (let i = 0; i < 100; i += 1) {
        if (await fetch(`http://127.0.0.1:${port}/store.php`).then(() => true, () => false)) break;
        await new Promise((r) => setTimeout(r, 50));
      }
    }));
  });

  afterAll(async () => {
    for (const proc of phpProcs) killTree(proc);
    ENV_KEYS.forEach((key) => {
      if (previousEnv[key] === undefined) delete process.env[key];
      else process.env[key] = previousEnv[key];
    });
    await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
  });

  it("keeps linked .settings directories working on both Node and store.php", async () => {
    const nodeSettings = path.join(nodeStore, ".users", "alice", ".settings");
    const phpSettings = path.join(phpStore, ".users", "alice", ".settings");
    const madeNode = await makeDirLink(nodeSettings, nodeExternalDir);
    const madePhp = hasPhp ? await makeDirLink(phpSettings, phpExternalDir) : false;
    try {
      if (madeNode) {
        const readRes = await GET(new Request("http://127.0.0.1/api/shared-projects?settings=default", {
          headers: { "x-user": "alice" },
        }));
        expect(readRes.status).toBe(200);
        expect(await readRes.json()).toEqual({ enabled: true, settings: { grid: 2 } });

        const writeRes = await POST(new Request("http://127.0.0.1/api/shared-projects?settings=default", {
          method: "POST",
          headers: { "x-user": "alice", Origin: "http://127.0.0.1" },
          body: JSON.stringify({ grid: 5 }),
        }));
        expect(writeRes.status).toBe(200);
        expect(JSON.parse(await fs.readFile(path.join(nodeExternalDir, "default.json"), "utf8"))).toEqual({ grid: 5 });
      }
      if (hasPhp && madePhp) {
        const phpPort = phpPorts[0];
        const readRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?settings=default`, {
          headers: { "X-User": "alice" },
        });
        expect(readRes.status).toBe(200);
        expect(await readRes.json()).toEqual({ enabled: true, settings: { grid: 2 } });

        const writeRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?settings=default`, {
          method: "POST",
          headers: { "X-User": "alice", Origin: `http://127.0.0.1:${phpPort}` },
          body: JSON.stringify({ grid: 5 }),
        });
        expect(writeRes.status).toBe(200);
        expect(JSON.parse(await fs.readFile(path.join(phpExternalDir, "default.json"), "utf8"))).toEqual({ grid: 5 });
      }
    } finally {
      await removeDirLink(nodeSettings);
      await removeDirLink(phpSettings);
    }
  });

  it("keeps linked .thumbnails directories working for reads and saves on both Node and store.php", async () => {
    const nodeThumbs = path.join(nodeStore, ".users", "alice", ".thumbnails");
    const phpThumbs = path.join(phpStore, ".users", "alice", ".thumbnails");
    await fs.writeFile(path.join(nodeStore, ".users", "alice", "Box.lyl"), design);
    await fs.writeFile(path.join(phpStore, ".users", "alice", "Box.lyl"), design);

    const nStat = await fs.stat(path.join(nodeStore, ".users", "alice", "Box.lyl"));
    const pStat = await fs.stat(path.join(phpStore, ".users", "alice", "Box.lyl"));
    const nRev = `${nStat.size.toString(16)}-${Math.round(nStat.mtimeMs * 1000).toString(16)}`;
    const pRev = `${pStat.size.toString(16)}-${Math.round(Math.floor(pStat.mtimeMs / 1000) * 1000000).toString(16)}`;
    await fs.writeFile(path.join(nodeExternalDir, `Box.lyl.${nRev}.png`), PNG);
    await fs.writeFile(path.join(phpExternalDir, `Box.lyl.${pRev}.png`), PNG);

    const madeNode = await makeDirLink(nodeThumbs, nodeExternalDir);
    const madePhp = hasPhp ? await makeDirLink(phpThumbs, phpExternalDir) : false;
    try {
      if (madeNode) {
        const getRes = await GET(new Request("http://127.0.0.1/api/shared-projects?fileName=Box.lyl&thumbnail=1", {
          headers: { "x-user": "alice" },
        }));
        expect(getRes.status).toBe(200);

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
        expect(body.project.thumbnailUrl).toBeDefined();
        expect(body.project.description).toBe("desc");
        const extEntries = await fs.readdir(nodeExternalDir);
        expect(extEntries.some((name) => name.startsWith("New.lyl.") && name.endsWith(".png"))).toBe(true);
        expect(extEntries.some((name) => name.startsWith("New.lyl.") && name.endsWith(".txt"))).toBe(true);
      }

      if (hasPhp && madePhp) {
        const phpPort = phpPorts[0];
        const getRes = await fetch(`http://127.0.0.1:${phpPort}/store.php?fileName=Box.lyl&thumbnail=1`, {
          headers: { "X-User": "alice" },
        });
        expect(getRes.status).toBe(200);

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
        expect(body.project.thumbnailUrl).toBeDefined();
        expect(body.project.description).toBe("desc");
        const extEntries = await fs.readdir(phpExternalDir);
        expect(extEntries.some((name) => name.startsWith("NewPhp.lyl.") && name.endsWith(".png"))).toBe(true);
        expect(extEntries.some((name) => name.startsWith("NewPhp.lyl.") && name.endsWith(".txt"))).toBe(true);
      }
    } finally {
      await removeDirLink(nodeThumbs);
      await removeDirLink(phpThumbs);
    }
  });

  it("handles parallel first-time HTTP requests for new users, settings, and thumbnails across PHP processes", async () => {
    if (!hasPhp) return;
    for (let i = 0; i < 15; i += 1) {
      const user = `concurrent-user-${i}`;
      const [listA, settingsSave, designSave] = await Promise.all([
        fetch(`http://127.0.0.1:${phpPorts[0]}/store.php`, { headers: { "X-User": user } }),
        fetch(`http://127.0.0.1:${phpPorts[1]}/store.php?settings=default`, {
          method: "POST",
          headers: { "X-User": user, Origin: `http://127.0.0.1:${phpPorts[1]}` },
          body: JSON.stringify({ grid: i }),
        }),
        (() => {
          const form = new FormData();
          form.set("project", new Blob([design.slice().buffer as ArrayBuffer]), `Part${i}.lyl`);
          form.set("thumbnail", new Blob([PNG.slice().buffer as ArrayBuffer]), `Part${i}.png`);
          form.set("description", `desc-${i}`);
          return fetch(`http://127.0.0.1:${phpPorts[2]}/store.php?fileName=Part${i}.lyl`, {
            method: "POST",
            headers: { "X-User": user, Origin: `http://127.0.0.1:${phpPorts[2]}` },
            body: form,
          });
        })(),
      ]);
      expect(listA.status).toBe(200);
      expect(settingsSave.status).toBe(200);
      expect(designSave.status).toBe(201);
      const saved = await designSave.json() as { project: { thumbnailUrl?: string; description?: string } };
      expect(saved.project.thumbnailUrl).toBeDefined();
      expect(saved.project.description).toBe(`desc-${i}`);
    }
  });
});
