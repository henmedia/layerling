import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { readFileSync } from "node:fs";
import { promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";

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

describe("audit gp16-06: store.php and Node shared-projects parity", () => {
  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp16-06-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("refuses Unicode whitespace before event handlers in SVG exports in both Node and store.php", async () => {
    const nbspOnload = `<svg xmlns="http://www.w3.org/2000/svg"\u00A0onload="alert(1)"/>`;
    const ideographicOnload = `<svg xmlns="http://www.w3.org/2000/svg"\u3000onclick="alert(1)"/>`;
    const plainValid = `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>`;

    const nodeNbsp = await POST(new Request("http://localhost/api/shared-projects?exportFile=nbsp.svg", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: nbspOnload,
    }));
    expect(nodeNbsp.status).toBe(400);

    const nodeIdeo = await POST(new Request("http://localhost/api/shared-projects?exportFile=ideo.svg", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: ideographicOnload,
    }));
    expect(nodeIdeo.status).toBe(400);

    const nodeValid = await POST(new Request("http://localhost/api/shared-projects?exportFile=ok.svg", {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body: plainValid,
    }));
    expect(nodeValid.status).toBe(201);

    if (hasPhpCli()) {
      const phpRes = evalStorePhpFunctions(`
        echo json_encode([
          'nbsp' => svg_is_plain_drawing(${JSON.stringify(nbspOnload)}),
          'ideo' => svg_is_plain_drawing(${JSON.stringify(ideographicOnload)}),
          'valid' => svg_is_plain_drawing(${JSON.stringify(plainValid)}),
        ]);
      `) as { nbsp: boolean; ideo: boolean; valid: boolean };

      expect(phpRes.nbsp).toBe(false);
      expect(phpRes.ideo).toBe(false);
      expect(phpRes.valid).toBe(true);
    }
  });

  it("refuses processing instructions other than the XML declaration in SVG exports in both Node and store.php", async () => {
    const pi = `<svg xmlns="http://www.w3.org/2000/svg"><?php echo 1; ?><rect width="1" height="1"/></svg>`;
    const declared = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg"><rect width="1" height="1"/></svg>`;
    const send = (name: string, body: string) => POST(new Request(`http://localhost/api/shared-projects?exportFile=${name}`, {
      method: "POST",
      headers: { Origin: "http://localhost" },
      body,
    }));
    expect((await send("pi.svg", pi)).status).toBe(400);
    expect((await send("declared.svg", declared)).status).toBe(201);
    if (hasPhpCli()) {
      const phpRes = evalStorePhpFunctions(`
        echo json_encode([
          'pi' => svg_is_plain_drawing(${JSON.stringify(pi)}),
          'declared' => svg_is_plain_drawing(${JSON.stringify(declared)}),
        ]);
      `) as { pi: boolean; declared: boolean };
      expect(phpRes.pi).toBe(false);
      expect(phpRes.declared).toBe(true);
    }
  });

  it("returns 400 rather than 413 for a small malformed multipart upload in both Node and store.php", async () => {
    const headers = {
      Origin: "http://localhost",
      "Content-Type": "multipart/form-data; boundary=---missing",
    };
    const body = "not a valid multipart body";

    const nodeRes = await POST(new Request("http://localhost/api/shared-projects?fileName=bad.lyl", {
      method: "POST",
      headers,
      body,
    }));
    expect(nodeRes.status).toBe(400);

    if (!hasPhpCli()) return;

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
      "-d", "post_max_size=8M",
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
      const phpRes = await fetch(`http://127.0.0.1:${port}/store.php?fileName=bad.lyl`, {
        method: "POST",
        headers: {
          Origin: `http://127.0.0.1:${port}`,
          "Content-Type": "multipart/form-data; boundary=---missing",
        },
        body,
      });
      expect(phpRes.status).toBe(400);

      // A body that genuinely exceeds post_max_size must still answer 413.
      const limitCheck = evalStorePhpFunctions(`
        echo json_encode([
          'k' => ini_size_bytes('128K'),
          'm' => ini_size_bytes('8M'),
          'g' => ini_size_bytes('1G'),
          'zero' => ini_size_bytes('0'),
        ]);
      `) as { k: number; m: number; g: number; zero: number };
      expect(limitCheck).toEqual({
        k: 128 * 1024,
        m: 8 * 1024 * 1024,
        g: 1024 * 1024 * 1024,
        zero: 0,
      });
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
  });
});
