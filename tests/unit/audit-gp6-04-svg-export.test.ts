import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/shared-projects/route";

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function evalStorePhpSvg(bytes: Uint8Array): boolean {
  const storePhpPath = path.join(process.cwd(), "apps/web/public/store.php");
  const src = readFileSync(storePhpPath, "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  const b64 = Buffer.from(bytes).toString("base64");
  const php = `${src.slice(0, cut)}\necho json_encode(svg_is_plain_drawing(base64_decode('${b64}')));\n`;
  return JSON.parse(execFileSync("php", [], { input: php, encoding: "utf8" }));
}

function utf16LeWithBom(text: string): Uint8Array {
  const body = Buffer.from(text, "utf16le");
  const out = new Uint8Array(2 + body.byteLength);
  out[0] = 0xff;
  out[1] = 0xfe;
  out.set(body, 2);
  return out;
}

describe("audit gp6-04: SVG export validation", () => {
  let root = "";
  let previous: string | undefined;

  beforeEach(async () => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-audit-gp6-04-svg-"));
    process.env[SHARED_PROJECTS_ENV] = root;
  });

  afterEach(async () => {
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("rejects non-UTF-8 and NUL-byte SVG uploads in Node and PHP", async () => {
    // UTF-16LE BOM with non-drawing element and characters whose raw bytes include "<svg".
    const payload = utf16LeWithBom(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>1</script><title>\u733c\u6776</title></svg>',
    );

    const res = await POST(new Request("http://localhost/api/shared-projects?exportFile=drawing.svg", {
      method: "POST",
      headers: { "Content-Type": "image/svg+xml" },
      body: payload as BodyInit,
    }));
    expect(res.status).toBe(400);

    if (hasPhpCli()) {
      expect(evalStorePhpSvg(payload)).toBe(false);
    }
  });

  it("rejects event attributes separated by slash or quote in Node and PHP", async () => {
    const slashPayload = Buffer.from('<svg/onload=1 xmlns="http://www.w3.org/2000/svg"/>', "utf8");
    const quotePayload = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"onload="1"/>', "utf8");

    for (const [name, payload] of [["slash.svg", slashPayload], ["quote.svg", quotePayload]] as const) {
      const res = await POST(new Request(`http://localhost/api/shared-projects?exportFile=${name}`, {
        method: "POST",
        headers: { "Content-Type": "image/svg+xml" },
        body: payload as BodyInit,
      }));
      expect(res.status).toBe(400);

      if (hasPhpCli()) {
        expect(evalStorePhpSvg(payload)).toBe(false);
      }
    }
  });

  it("accepts plain UTF-8 SVG drawings in Node and PHP", async () => {
    const plain = Buffer.from(
      '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 10 10"><title>Würfel</title><polygon points="0,0 10,0 10,10" stroke-linejoin="round"/></svg>',
      "utf8",
    );

    const res = await POST(new Request("http://localhost/api/shared-projects?exportFile=valid.svg", {
      method: "POST",
      headers: { "Content-Type": "image/svg+xml" },
      body: plain as BodyInit,
    }));
    expect(res.status).toBe(201);

    if (hasPhpCli()) {
      expect(evalStorePhpSvg(plain)).toBe(true);
    }
  });
});
