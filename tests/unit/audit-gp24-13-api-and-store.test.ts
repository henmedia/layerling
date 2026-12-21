import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { promises as fs } from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { authorizeRemoteRequest, mcpRemoteSettings } from "@/lib/layerlingMcpRemote";
import { DELETE as thumbDelete, GET as thumbGet, POST as thumbPost } from "@/app/api/project-thumbnail/route";
import { POST as sharedPost } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const SAME_ORIGIN = {
  Origin: "https://projects.example.test",
  "Sec-Fetch-Site": "same-origin",
  "Content-Type": "application/json",
};
const VALID_PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
const VALID_PNG_DATA_URL = `data:image/png;base64,${VALID_PNG.toString("base64")}`;

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

async function withPhpStoreServer<T>(root: string, run: (port: number) => Promise<T>): Promise<T> {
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
  ], {
    env: { ...process.env, [SHARED_PROJECTS_ENV]: root },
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

function sendRawMultipart(port: number, query: string, fieldName: string, payload: Buffer): Promise<{ status: number; body: string }> {
  const boundary = "----LayerlingAuditGp2413Boundary";
  const parts = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="a.lyl"\r\nContent-Type: application/octet-stream\r\n\r\n`),
    payload,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ]);
  return new Promise((resolve, reject) => {
    const req = http.request({
      host: "127.0.0.1",
      port,
      method: "POST",
      path: `/store.php?${query}`,
      headers: {
        Origin: `http://127.0.0.1:${port}`,
        "Content-Type": `multipart/form-data; boundary=${boundary}`,
        "Content-Length": String(parts.byteLength),
      },
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") }));
    });
    req.on("error", reject);
    req.end(parts);
  });
}

describe("Audit gp24-13: MCP remote origin scheme validation", () => {
  const settings = mcpRemoteSettings({
    LAYERLING_MCP_REMOTE: "true",
    LAYERLING_MCP_TOKEN: "0123456789abcdef",
  });

  it("rejects non-http(s) Origin schemes even when the host matches", () => {
    for (const origin of ["ftp://nas.local:3000", "ws://nas.local:3000", "file://nas.local:3000"]) {
      const req = new Request("http://nas.local:3000/api/layerling-mcp", {
        method: "POST",
        headers: { host: "nas.local:3000", origin },
      });
      const access = authorizeRemoteRequest(req, "editor", settings);
      expect(access.ok, origin).toBe(false);
      if (!access.ok) expect(access.status).toBe(403);
    }
  });

  it("still accepts valid http and https editor origins on a private host", () => {
    const httpReq = new Request("http://nas.local:3000/api/layerling-mcp", {
      method: "POST",
      headers: { host: "nas.local:3000", origin: "http://nas.local:3000" },
    });
    expect(authorizeRemoteRequest(httpReq, "editor", settings)).toEqual({ ok: true });

    const httpsReq = new Request("https://nas.local/api/layerling-mcp", {
      method: "POST",
      headers: { host: "nas.local:443", origin: "https://nas.local", "sec-fetch-site": "same-origin" },
    });
    expect(authorizeRemoteRequest(httpsReq, "editor", settings)).toEqual({ ok: true });
  });
});

describe("Audit gp24-13: project-thumbnail bounds and symlink safety", () => {
  const thumbDir = path.join(process.cwd(), ".codex", "project-thumbnails");
  const validId = "audit-gp24-13-valid-thumb";

  afterEach(async () => {
    await thumbDelete(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${validId}`, {
      method: "DELETE",
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
  });

  it("rejects overlong projectId with 400 on GET, POST, and DELETE instead of ENAMETOOLONG", async () => {
    const longId = "a".repeat(300);
    const getRes = await thumbGet(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${longId}`, {
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(getRes.status).toBe(400);

    const postRes = await thumbPost(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: SAME_ORIGIN,
      body: JSON.stringify({ projectId: longId, dataUrl: VALID_PNG_DATA_URL }),
    }));
    expect(postRes.status).toBe(400);

    const delRes = await thumbDelete(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${longId}`, {
      method: "DELETE",
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(delRes.status).toBe(400);
  });

  it("keeps normal project-thumbnail POST/GET/DELETE working and rejects symlink reads", async () => {
    const postRes = await thumbPost(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: SAME_ORIGIN,
      body: JSON.stringify({ projectId: validId, dataUrl: VALID_PNG_DATA_URL }),
    }));
    expect(postRes.status).toBe(200);

    const getRes = await thumbGet(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${validId}`, {
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(getRes.status).toBe(200);

    // Symlink safety check (skipped if OS denies symlink creation without privilege).
    const secretFile = path.join(os.tmpdir(), `layerling-gp24-13-secret-${Date.now()}.txt`);
    const linkId = `audit-gp24-13-link-${Date.now()}`;
    const linkPath = path.join(thumbDir, `${linkId}.png`);
    await fs.writeFile(secretFile, "top-secret-bytes");
    let linked = false;
    try {
      await fs.mkdir(thumbDir, { recursive: true });
      await fs.symlink(secretFile, linkPath);
      linked = true;
    } catch {
      linked = false;
    }
    try {
      if (linked) {
        const res = await thumbGet(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${linkId}`, {
          headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
        }));
        expect(res.status).toBe(404);
      }
    } finally {
      await fs.rm(linkPath, { force: true }).catch(() => undefined);
      await fs.rm(secretFile, { force: true }).catch(() => undefined);
    }
  });
});

describe("Audit gp24-13: store.php array file upload and oversized description carry", () => {
  let root = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp24-13-store-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("rejects multipart array upload project[] with 400 instead of 413 UPLOAD_ERR_INI_SIZE in store.php", async () => {
    if (!hasPhpCli()) return;
    await withPhpStoreServer(root, async (port) => {
      const res = await sendRawMultipart(port, "fileName=a.lyl", "project[]", Buffer.from("tiny-payload"));
      expect(res.status).toBe(400);
      expect(JSON.parse(res.body)).toEqual({ error: "Invalid request parameter" });
    });
  });

  it("ignores oversized >16 KB description sidecars when moving a project in shared-projects", async () => {
    const validZip = await exportLylProject({
      projectName: "OversizedDesc",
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
    const savedRes = await sharedPost(new Request("http://localhost/api/shared-projects?fileName=OversizedDesc.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: new Blob([validZip]),
    }));
    expect(savedRes.status).toBe(201);
    const { project } = await savedRes.json() as { project: { revision: string } };

    // Plant an oversized sidecar (> MAX_DESCRIPTION_BYTES = 16 KB) beside the project.
    const thumbsDir = path.join(root, ".thumbnails");
    await fs.mkdir(thumbsDir, { recursive: true });
    await fs.writeFile(path.join(thumbsDir, `OversizedDesc.lyl.${project.revision}.txt`), "x".repeat(32 * 1024));
    await fs.mkdir(path.join(root, "dest"));

    const moveRes = await sharedPost(new Request("http://localhost/api/shared-projects?fileName=OversizedDesc.lyl&moveTo=dest", {
      method: "POST",
      headers: { Origin: "http://localhost", "If-Match": `"${project.revision}"` },
    }));
    expect(moveRes.status).toBe(200);
    const moved = await moveRes.json() as { project: { description?: string } };
    expect(moved.project.description).toBeUndefined();
    const destThumbs = await fs.readdir(path.join(root, "dest", ".thumbnails")).catch(() => []);
    expect(destThumbs).toEqual([]);
  });
});
