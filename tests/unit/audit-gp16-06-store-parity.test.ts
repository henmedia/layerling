import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promises as fs } from "node:fs";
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
});
