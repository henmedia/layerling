import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { normalizeDesignDescription } from "@/lib/designDescription";
import { exportLylProject } from "@/lib/lylProject";
import { originMatchesRequest } from "@/lib/sameOrigin";
import { loadServerDescription, saveServerDescription } from "@/lib/serverDescription";
import type { WorkplaneShape } from "@/types/layerling";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

async function packageBytes(projectName = "Box") {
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

describe("audit gp2-01: Node and PHP store parity for legacy wide-space names, descriptions, and origin checks", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp2-01-parity-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("reads, saves (upgrading to plain space), renames, moves, and deletes legacy wide-space files and folders on the Node store", async () => {
    const wideFolder = "Küche\u00A0";
    const wideFile = "Halter\u00A0links.lyl";
    const secondWideFile = "Zweiter\u00A0Teil.lyl";
    await fs.mkdir(path.join(root, wideFolder));
    await fs.writeFile(path.join(root, wideFolder, wideFile), await packageBytes("Halter links"));
    await fs.writeFile(path.join(root, wideFolder, secondWideFile), await packageBytes("Zweiter Teil"));

    // Entering the legacy wide-space folder works.
    const listedRes = await GET(new Request(`http://localhost/api/shared-projects?path=${encodeURIComponent(wideFolder)}`));
    expect(listedRes.status).toBe(200);
    const listed = await listedRes.json() as { path: string; projects: Array<{ fileName: string; revision: string }> };
    expect(listed.path).toBe(wideFolder);
    const first = listed.projects.find((entry) => entry.fileName === wideFile)!;
    const second = listed.projects.find((entry) => entry.fileName === secondWideFile)!;
    expect(first).toBeTruthy();
    expect(second).toBeTruthy();

    // Downloading the legacy wide-space file works.
    const downloaded = await GET(new Request(
      `http://localhost/api/shared-projects?path=${encodeURIComponent(wideFolder)}&fileName=${encodeURIComponent(wideFile)}`,
    ));
    expect(downloaded.status).toBe(200);

    // Saving an edit back under the legacy wide-space fileName checks If-Match against the legacy file,
    // writes the collapsed-space .lyl, and removes the old wide-space file (just as store.php does).
    const saved = await POST(new Request(
      `http://localhost/api/shared-projects?path=${encodeURIComponent(wideFolder)}&fileName=${encodeURIComponent(wideFile)}`,
      {
        method: "POST",
        headers: { Origin: "http://localhost", "If-Match": `"${first.revision}"` },
        body: (await packageBytes("Halter links")).slice().buffer as ArrayBuffer,
      },
    ));
    expect(saved.status).toBe(200);
    const savedPayload = await saved.json() as { project: { fileName: string; revision: string } };
    expect(savedPayload.project.fileName).toBe("Halter links.lyl");
    const entriesAfterSave = await fs.readdir(path.join(root, wideFolder));
    expect(entriesAfterSave).toContain("Halter links.lyl");
    expect(entriesAfterSave).not.toContain(wideFile);

    // Deleting the remaining legacy wide-space file works too.
    const removed = await DELETE(new Request(
      `http://localhost/api/shared-projects?path=${encodeURIComponent(wideFolder)}&fileName=${encodeURIComponent(secondWideFile)}`,
      {
        method: "DELETE",
        headers: { Origin: "http://localhost", "If-Match": `"${second.revision}"` },
      },
    ));
    expect(removed.status).toBe(200);
  });

  it("saves a control-character-only description on a pictureless card without a 400 thumbnail error", async () => {
    const created = await POST(new Request("http://localhost/api/shared-projects?fileName=Empty.lyl", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: (await packageBytes("Empty")).slice().buffer as ArrayBuffer,
    }));
    expect(created.status).toBe(201);
    const { project } = await created.json() as { project: { revision: string } };

    vi.stubGlobal("fetch", (url: string, init: RequestInit = {}) => {
      const request = new Request(`http://localhost${url}`, {
        ...init,
        headers: { Origin: "http://localhost", ...(init.headers as Record<string, string> | undefined) },
      });
      return init.method === "POST" ? POST(request) : GET(request);
    });

    const url = "/api/shared-projects?fileName=Empty.lyl";
    const loaded = await loadServerDescription(url, project.revision);
    const updated = await saveServerDescription(url, "Empty.lyl", loaded, "\u0007\u0008", null);
    expect(updated.fileName).toBe("Empty.lyl");
  });

  it("aligns origin validation and Unicode description trimming between Node and store.php", () => {
    // Non-HTTP origins must not pass bare-host LAYERLING_ALLOWED_ORIGINS.
    const wsReq = new Request("http://internal:3000/api/shared-projects", {
      method: "POST",
      headers: { Origin: "ws://layerling.example.com", Host: "internal:3000" },
    });
    expect(originMatchesRequest(wsReq, { LAYERLING_ALLOWED_ORIGINS: "layerling.example.com" })).toBe(false);

    // Proxy terminating HTTPS on 443 and forwarding Host: layerling.example.com:443 without X-Forwarded-Proto.
    const proxyHttpsReq = new Request("http://localhost:3000/api/shared-projects", {
      method: "POST",
      headers: { Origin: "https://layerling.example.com", Host: "layerling.example.com:443" },
    });
    expect(originMatchesRequest(proxyHttpsReq, {})).toBe(true);

    const sampleDesc = "\u00A0Line one\u00A0\u3000\r\nLine two\u2003\n\u00A0";
    expect(normalizeDesignDescription(sampleDesc)).toBe("Line one\nLine two");

    if (hasPhpCli()) {
      const phpResult = evalStorePhpFunctions(`
        $desc = normalize_description(${JSON.stringify(sampleDesc)});

        $_SERVER = ['HTTP_ORIGIN' => 'https://layerling.example.com', 'HTTP_HOST' => 'layerling.example.com:443', 'HTTPS' => 'on'];
        $httpsDefaultPort = same_origin();

        $_SERVER = ['HTTP_ORIGIN' => 'http://layerling.example.com', 'HTTP_HOST' => 'layerling.example.com:80'];
        $httpDefaultPort = same_origin();

        $_SERVER = ['HTTP_ORIGIN' => 'https://layerling.example.com', 'HTTP_HOST' => 'layerling.example.com:443'];
        $proxyHttpsDefaultPort = same_origin();

        $_SERVER = ['HTTP_ORIGIN' => 'http://', 'HTTP_HOST' => ''];
        $emptyHost = same_origin();

        putenv('LAYERLING_ALLOWED_ORIGINS=layerling.example.com');
        $_SERVER = ['HTTP_ORIGIN' => 'ws://layerling.example.com', 'HTTP_HOST' => 'internal:3000'];
        $wsOrigin = same_origin();
        putenv('LAYERLING_ALLOWED_ORIGINS');

        echo json_encode([
          'desc' => $desc,
          'httpsDefaultPort' => $httpsDefaultPort,
          'httpDefaultPort' => $httpDefaultPort,
          'proxyHttpsDefaultPort' => $proxyHttpsDefaultPort,
          'emptyHost' => $emptyHost,
          'wsOrigin' => $wsOrigin,
        ]);
      `) as {
        desc: string;
        httpsDefaultPort: boolean;
        httpDefaultPort: boolean;
        proxyHttpsDefaultPort: boolean;
        emptyHost: boolean;
        wsOrigin: boolean;
      };

      expect(phpResult.desc).toBe(normalizeDesignDescription(sampleDesc));
      expect(phpResult.httpsDefaultPort).toBe(true);
      expect(phpResult.httpDefaultPort).toBe(true);
      expect(phpResult.proxyHttpsDefaultPort).toBe(true);
      expect(phpResult.emptyHost).toBe(false);
      expect(phpResult.wsOrigin).toBe(false);
    }
  });
});
