import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";

let root = "";
let previous: string | undefined;

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function evalStorePhpFunctions(phpCode: string) {
  const storePhpPath = path.join(process.cwd(), "apps/web/public/store.php");
  const src = readFileSync(storePhpPath, "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  return JSON.parse(execFileSync("php", [], { input: `${src.slice(0, cut)}\n${phpCode}`, encoding: "utf8" }));
}

async function withPhpStoreServer<T>(envExtra: Record<string, string>, run: (port: number) => Promise<T>): Promise<T> {
  const port = await new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => (addr && typeof addr === "object" ? resolve(addr.port) : reject(new Error("no port"))));
    });
    srv.on("error", reject);
  });
  const publicDir = path.join(process.cwd(), "apps/web/public");
  const proc: ChildProcess = spawn("php", [
    "-S", `127.0.0.1:${port}`,
    "-t", publicDir,
    "-d", "display_errors=Off",
    "-d", "post_max_size=64M",
  ], {
    env: { ...process.env, [SHARED_PROJECTS_ENV]: root, ...envExtra },
    stdio: "ignore",
  });
  try {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      try {
        const probe = await fetch(`http://127.0.0.1:${port}/store.php`);
        if (probe.status > 0) break;
      } catch {
        await new Promise((r) => setTimeout(r, 40));
      }
    }
    return await run(port);
  } finally {
    if (proc.pid) {
      try {
        if (process.platform === "win32") execFileSync("taskkill", ["/T", "/F", "/PID", String(proc.pid)], { stdio: "ignore" });
        else proc.kill("SIGKILL");
      } catch {
        // ignore
      }
    }
  }
}

describe("audit gp23-08: store.php and Node shared-projects parity", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp23-08-store-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("rejects long-run SVG event handlers and keeps valid large SVGs working in store.php and Node", async () => {
    const paddedOnload = `<svg xmlns="http://www.w3.org/2000/svg" id=" on${"a".repeat(1_100_000)}" onload="alert(1)"></svg>`;
    const paddedValid = `<svg xmlns="http://www.w3.org/2000/svg" id=" on${"a".repeat(1_100_000)}"><rect width="10" height="10"/></svg>`;

    const nodeHostile = await POST(new Request("http://localhost/api/shared-projects?exportFile=hostile.svg", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: paddedOnload,
    }));
    expect(nodeHostile.status).toBe(400);

    const nodeValid = await POST(new Request("http://localhost/api/shared-projects?exportFile=valid.svg", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: paddedValid,
    }));
    expect(nodeValid.status).toBe(201);

    if (hasPhpCli()) {
      const phpRes = evalStorePhpFunctions(`
        $paddedOnload = '<svg xmlns="http://www.w3.org/2000/svg" id=" on' . str_repeat('a', 1100000) . '" onload="alert(1)"></svg>';
        $paddedJs = '<svg xmlns="http://www.w3.org/2000/svg" id="javascript' . str_repeat(' ', 1100000) . '" onload="alert(1)"></svg>';
        $paddedValid = '<svg xmlns="http://www.w3.org/2000/svg" id=" on' . str_repeat('a', 1100000) . '"><rect width="10" height="10"/></svg>';
        echo json_encode([
          'paddedOnload' => svg_is_plain_drawing($paddedOnload),
          'paddedJs' => svg_is_plain_drawing($paddedJs),
          'paddedValid' => svg_is_plain_drawing($paddedValid),
        ]);
      `) as { paddedOnload: boolean; paddedJs: boolean; paddedValid: boolean };

      expect(phpRes.paddedOnload).toBe(false);
      expect(phpRes.paddedJs).toBe(false);
      expect(phpRes.paddedValid).toBe(true);
    }
  });

  it("does not return 500 after moving a project with a description when target .thumbnails cannot be created", async () => {
    const validZip = await exportLylProject({
      projectName: "Alpha",
      createdAt: 1700000000000,
      modifiedAt: 1700000000000,
      shapes: [{
        id: "b0", name: "Box", kind: "box", color: "#0098c7",
        x: 0, z: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, locked: false, hidden: false,
      }],
      history: [],
      historyIndex: 0,
      assets: [],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "1.0 mm",
      placementElevation: 0,
    });
    const form = new FormData();
    form.set("project", new Blob([validZip]));
    form.set("description", "Carry me safely");
    const savedRes = await POST(new Request("http://localhost/api/shared-projects?fileName=Alpha.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: form,
    }));
    expect(savedRes.status).toBe(201);
    const saved = await savedRes.json() as { project: { revision: string; description?: string } };
    expect(saved.project.description).toBe("Carry me safely");

    await fs.mkdir(path.join(root, "dest"));
    // Block creating dest/.thumbnails with a regular file.
    await fs.writeFile(path.join(root, "dest", ".thumbnails"), "not-a-directory");

    const moveRes = await POST(new Request("http://localhost/api/shared-projects?fileName=Alpha.lyl&moveTo=dest", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${saved.project.revision}"` },
    }));
    expect(moveRes.status).toBe(200);
    const moved = await moveRes.json() as { project: { fileName: string; path: string; description?: string } };
    expect(moved.project.fileName).toBe("Alpha.lyl");
    expect(moved.project.path).toBe("dest");
    expect(moved.project.description).toBeUndefined();
    await expect(fs.stat(path.join(root, "dest", "Alpha.lyl"))).resolves.toBeTruthy();
  });

  it("checks same-origin before resolving folders for cross-origin writes in store.php (matching Node)", async () => {
    const nodeRes = await POST(new Request("http://localhost/api/shared-projects?path=nonexistent-folder&folder=New", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
    }));
    expect(nodeRes.status).toBe(403);

    if (!hasPhpCli()) return;
    await withPhpStoreServer({}, async (port) => {
      const phpPost = await fetch(`http://127.0.0.1:${port}/store.php?path=nonexistent-folder&folder=New`, {
        method: "POST",
        headers: { Origin: "https://evil.example" },
      });
      expect(phpPost.status).toBe(403);

      const phpDelete = await fetch(`http://127.0.0.1:${port}/store.php?path=nonexistent-folder&fileName=x.lyl`, {
        method: "DELETE",
        headers: { Origin: "https://evil.example" },
      });
      expect(phpDelete.status).toBe(403);

      const phpOptions = await fetch(`http://127.0.0.1:${port}/store.php?path=nonexistent-folder`, {
        method: "OPTIONS",
      });
      expect(phpOptions.status).toBe(204);

      const phpPut = await fetch(`http://127.0.0.1:${port}/store.php?path=nonexistent-folder`, {
        method: "PUT",
      });
      expect(phpPut.status).toBe(405);
    });
  });
});
