import { spawn, execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PUBLIC_DIR = path.resolve(process.cwd(), "apps/web/public");

function hasPhp(): boolean {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function killTree(pid: number | undefined) {
  if (!pid) return;
  try {
    if (process.platform === "win32") execFileSync("taskkill", ["/T", "/F", "/PID", String(pid)], { stdio: "ignore" });
    else process.kill(pid, "SIGKILL");
  } catch {
    // already exited
  }
}

let root = "";
let prevDir: string | undefined;

beforeEach(async () => {
  prevDir = process.env[SHARED_PROJECTS_ENV];
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp11-06-dir-"));
  process.env[SHARED_PROJECTS_ENV] = root;
});

afterEach(async () => {
  if (prevDir === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = prevDir;
  await fs.rm(root, { recursive: true, force: true });
});

describe("audit gp11-06: concurrent folder create, rename, and move return 409 instead of 500", () => {
  it("Node route: concurrent createFolder returns one 201 and 409s, never 500", async () => {
    for (let r = 0; r < 15; r += 1) {
      const name = `dir-${r}`;
      const statuses = await Promise.all(
        Array.from({ length: 4 }, () =>
          POST(new Request(`http://localhost/api/shared-projects?folder=${encodeURIComponent(name)}`, {
            method: "POST",
            headers: { Origin: "http://localhost" },
          })).then((res) => res.status),
        ),
      );
      expect(statuses.filter((s) => s === 201)).toHaveLength(1);
      expect(statuses.filter((s) => s === 409)).toHaveLength(3);
    }
  });

  it("Node route: concurrent renameFolder into the same target returns one 200 and one 409, never 500", async () => {
    for (let r = 0; r < 15; r += 1) {
      await fs.mkdir(path.join(root, `ra-${r}`));
      await fs.mkdir(path.join(root, `rb-${r}`));
      const target = `rt-${r}`;
      const statuses = await Promise.all([
        POST(new Request(`http://localhost/api/shared-projects?path=ra-${r}&renameTo=${target}`, {
          method: "POST",
          headers: { Origin: "http://localhost" },
        })).then((res) => res.status),
        POST(new Request(`http://localhost/api/shared-projects?path=rb-${r}&renameTo=${target}`, {
          method: "POST",
          headers: { Origin: "http://localhost" },
        })).then((res) => res.status),
      ]);
      expect(statuses.sort()).toEqual([200, 409]);
      // The losing folder must still exist (never overwritten or lost).
      const remaining = (await fs.readdir(root)).filter((n) => n === `ra-${r}` || n === `rb-${r}`);
      expect(remaining).toHaveLength(1);
    }
  });

  it("Node route: concurrent moveFolder into the same target returns one 200 and one 409, never 500", async () => {
    for (let r = 0; r < 15; r += 1) {
      await fs.mkdir(path.join(root, `m1-${r}`, "sub"), { recursive: true });
      await fs.mkdir(path.join(root, `m2-${r}`, "sub"), { recursive: true });
      await fs.mkdir(path.join(root, `md-${r}`));
      const statuses = await Promise.all([
        POST(new Request(`http://localhost/api/shared-projects?path=m1-${r}/sub&moveFolderTo=md-${r}`, {
          method: "POST",
          headers: { Origin: "http://localhost" },
        })).then((res) => res.status),
        POST(new Request(`http://localhost/api/shared-projects?path=m2-${r}/sub&moveFolderTo=md-${r}`, {
          method: "POST",
          headers: { Origin: "http://localhost" },
        })).then((res) => res.status),
      ]);
      expect(statuses.sort()).toEqual([200, 409]);
    }
  });

  it.skipIf(!hasPhp())("store.php: concurrent createFolder, renameFolder, and moveFolder return 409 instead of 500", async () => {
    const ports = [18107, 18108];
    const procs = ports.map((port) =>
      spawn("php", ["-S", `127.0.0.1:${port}`, "-t", PUBLIC_DIR], {
        env: { ...process.env, LAYERLING_SHARED_PROJECTS_DIR: root },
        stdio: "ignore",
      }),
    );
    try {
      for (const port of ports) {
        const deadline = Date.now() + 5000;
        while (Date.now() < deadline) {
          try {
            if ((await fetch(`http://127.0.0.1:${port}/store.php?embedHost=1`, { signal: AbortSignal.timeout(500) })).ok) break;
          } catch {
            await new Promise((r) => setTimeout(r, 50));
          }
        }
      }
      const post = (port: number, q: string) =>
        fetch(`http://127.0.0.1:${port}/store.php?${q}`, {
          method: "POST",
          headers: { Origin: `http://127.0.0.1:${port}` },
        }).then((res) => res.status);

      for (let r = 0; r < 10; r += 1) {
        const statuses = await Promise.all(ports.map((port) => post(port, `folder=c-${r}`)));
        expect(statuses.sort()).toEqual([201, 409]);
      }
      for (let r = 0; r < 10; r += 1) {
        await fs.mkdir(path.join(root, `pa-${r}`));
        await fs.mkdir(path.join(root, `pb-${r}`));
        const statuses = await Promise.all([
          post(ports[0], `path=pa-${r}&renameTo=pt-${r}`),
          post(ports[1], `path=pb-${r}&renameTo=pt-${r}`),
        ]);
        expect(statuses.sort()).toEqual([200, 409]);
      }
      for (let r = 0; r < 10; r += 1) {
        await fs.mkdir(path.join(root, `pm1-${r}`, "sub"), { recursive: true });
        await fs.mkdir(path.join(root, `pm2-${r}`, "sub"), { recursive: true });
        await fs.mkdir(path.join(root, `pmd-${r}`));
        const statuses = await Promise.all([
          post(ports[0], `path=pm1-${r}/sub&moveFolderTo=pmd-${r}`),
          post(ports[1], `path=pm2-${r}/sub&moveFolderTo=pmd-${r}`),
        ]);
        expect(statuses.sort()).toEqual([200, 409]);
      }
    } finally {
      for (const proc of procs) killTree(proc.pid);
    }
  });
});
