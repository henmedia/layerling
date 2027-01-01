import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/*
 * A folder's name has to be readable text: one whose bytes are not UTF-8 would be listed with other letters than it has
 * on the disk, and could not be opened from the page. It gets the answer of every name that is not allowed.
 */

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe.runIf(hasPhp)("audit gp55-27: folder names of the PHP store", () => {
  let root = "";
  let port = 0;
  let server: ChildProcess;

  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp55-27-"));
    port = await new Promise<number>((resolve, reject) => {
      const probe = net.createServer();
      probe.on("error", reject);
      probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        probe.close(() => (address && typeof address === "object" ? resolve(address.port) : reject(new Error("no port"))));
      });
    });
    server = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", path.join(process.cwd(), "apps/web/public"), "-d", "display_errors=Off"], {
      env: { ...process.env, LAYERLING_SHARED_PROJECTS_DIR: root },
      stdio: "ignore",
    });
    for (let tries = 0; tries < 125; tries += 1) {
      try {
        await fetch(`http://127.0.0.1:${port}/store.php`);
        break;
      } catch {
        await new Promise((resolve) => { setTimeout(resolve, 40); });
      }
    }
  });

  afterAll(async () => {
    if (server?.pid) {
      if (process.platform === "win32") execFileSync("taskkill", ["/T", "/F", "/PID", String(server.pid)], { stdio: "ignore" });
      else server.kill("SIGKILL");
    }
    await fs.rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  async function ask(query: string, method = "POST") {
    const response = await fetch(`http://127.0.0.1:${port}/store.php?${query}`, { method, headers: { Origin: `http://127.0.0.1:${port}` } });
    return { status: response.status, error: ((await response.json()) as { error?: string }).error };
  }

  it("refuses a name that is not valid UTF-8, for a new folder, a new name and a place to open", async () => {
    const refused = { status: 400, error: "That folder name is not allowed" };
    expect((await ask("folder=Plain")).status).toBe(201);
    for (const name of ["Bro%FFken", "%E4pfel", "half%C3", "%ED%A0%80"]) {
      expect(await ask(`folder=${name}`), name).toEqual(refused);
      expect(await ask(`path=Plain&renameTo=${name}`), name).toEqual(refused);
      expect(await ask(`path=${name}`, "GET"), name).toEqual(refused);
    }
    expect(await fs.readdir(root)).toContain("Plain");
  });

  it("takes names in any script as before", async () => {
    for (const name of ["Äpfel", "箱子", "Ящик", "קופסה", "🙂 parts"]) {
      expect((await ask(`folder=${encodeURIComponent(name)}`)).status, name).toBe(201);
      expect((await ask(`path=${encodeURIComponent(name)}`, "GET")).status, name).toBe(200);
    }
  });
});
