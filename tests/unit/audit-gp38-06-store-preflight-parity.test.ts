import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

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

describe("audit gp38-06: store.php preflight order and wide-space teacher path parity", () => {
  const ENV_KEYS = ["LAYERLING_SHARED_PROJECTS_DIR", "LAYERLING_USER_HEADER", "LAYERLING_TEACHERS"] as const;
  const previousEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let base = "";
  let phpDir = "";
  let phpStore = "";
  let nodeStore = "";
  let phpProc: ChildProcess | null = null;
  let phpPort = 0;

  beforeAll(async () => {
    ENV_KEYS.forEach((key) => { previousEnv[key] = process.env[key]; });
    base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp38-06-preflight-")));
    phpDir = path.join(base, "php");
    phpStore = path.join(phpDir, "store");
    nodeStore = path.join(base, "node");

    await fs.mkdir(path.join(phpStore, ".users", "alice"), { recursive: true });
    await fs.mkdir(path.join(nodeStore, ".users", "alice"), { recursive: true });

    process.env.LAYERLING_SHARED_PROJECTS_DIR = nodeStore;
    process.env.LAYERLING_USER_HEADER = "X-User";
    process.env.LAYERLING_TEACHERS = "teacher@school.org";

    if (!hasPhp) return;
    copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(phpDir, "store.php"));
    phpPort = await findFreePort();
    const phpEnv = {
      ...process.env,
      LAYERLING_USER_HEADER: "X-User",
      LAYERLING_TEACHERS: "teacher@school.org",
    };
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

  it("rejects cross-origin writes and unsupported methods without creating .users folders", async () => {
    const nodePost = await POST(new Request("http://127.0.0.1/api/shared-projects?folder=New", {
      method: "POST",
      headers: { Origin: "https://other.example", "x-user": "newuser-post" },
    }));
    expect(nodePost.status).toBe(403);
    const nodeDel = await DELETE(new Request("http://127.0.0.1/api/shared-projects?fileName=Box.lyl", {
      method: "DELETE",
      headers: { Origin: "https://other.example", "x-user": "newuser-del" },
    }));
    expect(nodeDel.status).toBe(403);
    expect(await fs.readdir(path.join(nodeStore, ".users"))).toEqual(["alice"]);

    if (!hasPhp) return;
    const phpPost = await fetch(`http://127.0.0.1:${phpPort}/store.php?folder=New`, {
      method: "POST",
      headers: { Origin: "https://other.example", "X-User": "newuser-post" },
    });
    expect(phpPost.status).toBe(403);

    const phpDel = await fetch(`http://127.0.0.1:${phpPort}/store.php?fileName=Box.lyl`, {
      method: "DELETE",
      headers: { Origin: "https://other.example", "X-User": "newuser-del" },
    });
    expect(phpDel.status).toBe(403);

    const phpPut = await fetch(`http://127.0.0.1:${phpPort}/store.php`, {
      method: "PUT",
      headers: { "X-User": "newuser-put" },
    });
    expect(phpPut.status).toBe(405);

    const phpOpt = await fetch(`http://127.0.0.1:${phpPort}/store.php`, {
      method: "OPTIONS",
      headers: { "X-User": "newuser-opt" },
    });
    expect(phpOpt.status).toBe(204);

    expect(await fs.readdir(path.join(phpStore, ".users"))).toEqual(["alice"]);
  });

  it("matches Node status for wide-space padded teacher .users paths", async () => {
    for (const encodedPath of ["%C2%A0.users/alice", ".users%C2%A0/alice"]) {
      const nodeGet = await GET(new Request(`http://127.0.0.1/api/shared-projects?path=${encodedPath}`, {
        headers: { "x-user": "teacher@school.org" },
      }));
      const nodePost = await POST(new Request(`http://127.0.0.1/api/shared-projects?path=${encodedPath}&folder=New`, {
        method: "POST",
        headers: { Origin: "http://127.0.0.1", "x-user": "teacher@school.org" },
      }));
      expect(nodeGet.status).toBe(200);
      expect(nodePost.status).toBe(403);

      if (!hasPhp) continue;
      const phpGet = await fetch(`http://127.0.0.1:${phpPort}/store.php?path=${encodedPath}`, {
        headers: { "X-User": "teacher@school.org" },
      });
      const phpPost = await fetch(`http://127.0.0.1:${phpPort}/store.php?path=${encodedPath}&folder=New`, {
        method: "POST",
        headers: { Origin: `http://127.0.0.1:${phpPort}`, "X-User": "teacher@school.org" },
      });
      expect(phpGet.status).toBe(200);
      expect(phpPost.status).toBe(403);
    }
  });
});
