import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/*
 * A design saved to the server with its picture comes as a form. Where it is larger than PHP's post_max_size, PHP does
 * not take the form apart, and the answer has to name that setting, not call the design broken.
 */

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

describe.runIf(hasPhp)("audit gp55-15: an upload larger than post_max_size", () => {
  let root = "";
  let port = 0;
  let server: ChildProcess;

  beforeAll(async () => {
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp55-15-"));
    port = await new Promise<number>((resolve, reject) => {
      const probe = net.createServer();
      probe.on("error", reject);
      probe.listen(0, "127.0.0.1", () => {
        const address = probe.address();
        probe.close(() => (address && typeof address === "object" ? resolve(address.port) : reject(new Error("no port"))));
      });
    });
    server = spawn("php", ["-S", `127.0.0.1:${port}`, "-t", path.join(process.cwd(), "apps/web/public"), "-d", "display_errors=Off", "-d", "post_max_size=64K", "-d", "upload_max_filesize=48K"], {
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

  async function save(size: number, asForm: boolean) {
    const bytes = new Uint8Array(size).fill(65);
    let body: BodyInit = bytes;
    if (asForm) {
      const form = new FormData();
      form.append("project", new Blob([bytes]), "big.lyl");
      form.append("thumbnail", new Blob([bytes.slice(0, 10)]), "big.png");
      body = form;
    }
    const response = await fetch(`http://127.0.0.1:${port}/store.php?fileName=big.lyl`, { method: "POST", headers: { Origin: `http://127.0.0.1:${port}` }, body });
    return { status: response.status, error: String(((await response.json()) as { error?: string }).error) };
  }

  it("names post_max_size for a form over it", async () => {
    const answer = await save(200 * 1024, true);
    expect(answer.error).toContain("post_max_size is 64K");
    expect(answer.status).toBe(413);
  });

  it("still names upload_max_filesize for a file over that alone", async () => {
    const answer = await save(56 * 1024, true);
    expect(answer.error).toContain("upload_max_filesize");
    expect(answer.status).toBe(413);
  });

  it("still takes a bare body past it, which PHP hands over whole", async () => {
    const answer = await save(200 * 1024, false);
    expect(answer).toEqual({ status: 400, error: "That is not a .lyl project package" });
  });
});
