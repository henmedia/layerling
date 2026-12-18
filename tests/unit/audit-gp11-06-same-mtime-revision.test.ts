import { spawn, execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const PUBLIC_DIR = path.resolve(process.cwd(), "apps/web/public");
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

async function lylBytes(projectName: string) {
  return exportLylProject({
    projectId: "p1",
    projectName,
    createdAt: Date.UTC(2026, 10, 1),
    modifiedAt: Date.UTC(2026, 10, 1),
    shapes: [box],
    history: [],
    historyIndex: 0,
    assets: [],
    compressionLevel: 1,
  });
}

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
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp11-06-rev-"));
  process.env[SHARED_PROJECTS_ENV] = root;
});

afterEach(async () => {
  if (prevDir === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = prevDir;
  await fs.rm(root, { recursive: true, force: true });
});

describe("audit gp11-06: same-size saves never reuse the replaced revision", () => {
  it("Node route bumps mtime when a same-size save lands on the same or earlier mtime", async () => {
    const bytesA = await lylBytes("BoxA");
    const bytesB = await lylBytes("BoxB");
    expect(bytesA.byteLength).toBe(bytesB.byteLength);

    const init = await POST(new Request("http://localhost/api/shared-projects?fileName=box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: bytesA.slice().buffer as ArrayBuffer,
    }));
    expect(init.status).toBe(201);

    // Pin the file's mtime slightly in the future so the next save lands with savedStat.mtimeMs <= currentStat.mtimeMs,
    // reproducing coarse-clock / same-millisecond saves deterministically.
    const filePath = path.join(root, "box.lyl");
    const future = new Date(Date.now() + 5000);
    await fs.utimes(filePath, future, future);
    const statBefore = await fs.stat(filePath);
    const rev0 = `${statBefore.size.toString(16)}-${Math.round(statBefore.mtimeMs * 1000).toString(16)}`;

    const saveA = await POST(new Request("http://localhost/api/shared-projects?fileName=box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${rev0}"` },
      body: bytesA.slice().buffer as ArrayBuffer,
    }));
    expect(saveA.status).toBe(200);
    const rev1 = (await saveA.json() as { project: { revision: string } }).project.revision;
    expect(rev1).not.toBe(rev0);
    const statAfter = await fs.stat(filePath);
    // Must advance past the replaced mtime so a subsequent save cannot fall back to an earlier client's revision.
    expect(statAfter.mtimeMs).toBeGreaterThan(statBefore.mtimeMs);

    // Client B still holds rev0 and must be rejected with 409 instead of silently overwriting Client A.
    const saveB = await POST(new Request("http://localhost/api/shared-projects?fileName=box.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${rev0}"` },
      body: bytesB.slice().buffer as ArrayBuffer,
    }));
    expect(saveB.status).toBe(409);
  });

  it.skipIf(!hasPhp())("store.php rejects a second client's stale If-Match after a same-size save in the same second", async () => {
    const port = 18106;
    const proc = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", PUBLIC_DIR], {
      env: { ...process.env, LAYERLING_SHARED_PROJECTS_DIR: root },
      stdio: "ignore",
    });
    try {
      const base = `http://127.0.0.1:${port}/store.php`;
      const deadline = Date.now() + 5000;
      while (Date.now() < deadline) {
        try {
          if ((await fetch(`${base}?embedHost=1`, { signal: AbortSignal.timeout(500) })).ok) break;
        } catch {
          await new Promise((r) => setTimeout(r, 50));
        }
      }
      const bytesA = await lylBytes("BoxA");
      const bytesB = await lylBytes("BoxB");
      expect(bytesA.byteLength).toBe(bytesB.byteLength);

      const headers = { Origin: `http://127.0.0.1:${port}` };
      const init = await fetch(`${base}?fileName=box.lyl`, {
        method: "POST",
        headers,
        body: bytesA.slice().buffer as ArrayBuffer,
      });
      expect(init.status).toBe(201);
      const rev0 = (await init.json() as { project: { revision: string } }).project.revision;

      // Client A saves within the same whole second with the same byte size.
      const saveA = await fetch(`${base}?fileName=box.lyl`, {
        method: "POST",
        headers: { ...headers, "If-Match": `"${rev0}"` },
        body: bytesA.slice().buffer as ArrayBuffer,
      });
      expect(saveA.status).toBe(200);
      const rev1 = (await saveA.json() as { project: { revision: string } }).project.revision;
      expect(rev1).not.toBe(rev0);

      // Client B tries to save with the stale rev0 and must get 409, not 200.
      const saveB = await fetch(`${base}?fileName=box.lyl`, {
        method: "POST",
        headers: { ...headers, "If-Match": `"${rev0}"` },
        body: bytesB.slice().buffer as ArrayBuffer,
      });
      expect(saveB.status).toBe(409);
    } finally {
      killTree(proc.pid);
    }
  });
});
