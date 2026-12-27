import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/shared-projects/route";
import { normalizeHostOrigin, parseHostOrigins } from "@/lib/embedHost";

const ENV_NAME = "LAYERLING_EMBED_HOST_ORIGINS";
let previous: string | undefined;

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function phpEmbedHostOrigins(raw: string): string[] {
  const storePhpPath = path.join(process.cwd(), "apps/web/public/store.php");
  const src = readFileSync(storePhpPath, "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  const script = `
    putenv('LAYERLING_EMBED_HOST_ORIGINS=' . ${JSON.stringify(raw)});
    echo json_encode(embed_host_origins());
  `;
  return JSON.parse(execFileSync("php", [], { input: `${src.slice(0, cut)}\n${script}`, encoding: "utf8" })) as string[];
}

describe("audit gp2-01: embedHost origin parity and layerling:open serialization", () => {
  afterEach(() => {
    if (previous === undefined) delete process.env[ENV_NAME];
    else process.env[ENV_NAME] = previous;
  });

  it("rejects backslash paths, double trailing slashes, and invalid ports in normalizeHostOrigin", () => {
    expect(normalizeHostOrigin("https://class.example.org\\subpath")).toBeNull();
    expect(normalizeHostOrigin("https://class.example.org//")).toBeNull();
    expect(normalizeHostOrigin("https://class.example.org:65536")).toBeNull();
    expect(normalizeHostOrigin("https://class.example.org:99999")).toBeNull();
    expect(normalizeHostOrigin("https://class.example.org:00443")).toBe("https://class.example.org");
    expect(normalizeHostOrigin("http://class.example.org:0080/")).toBe("http://class.example.org");
    expect(normalizeHostOrigin("http://[::1]:8098/")).toBe("http://[::1]:8098");
    expect(normalizeHostOrigin("http://[0:0::1]:0080/")).toBe("http://[::1]");
  });

  it("answers ?embedHost=1 identically across Node route, parseHostOrigins, and store.php", async () => {
    previous = process.env[ENV_NAME];
    const setting = [
      " https://Class.Example.org/ ",
      "https://class.example.org//",
      "https://evil.example.org\\path",
      "https://port.example.org:00443",
      "http://port.example.org:0080",
      "http://port.example.org:08098",
      "http://badport.example.org:65536",
      "http://[::1]:8098/",
      "http://[0:0::1]:80/",
      "http://[::g]:8098",
      "*",
      "null",
    ].join(", ");
    process.env[ENV_NAME] = setting;

    const expected = [
      "https://class.example.org",
      "https://port.example.org",
      "http://port.example.org",
      "http://port.example.org:8098",
      "http://[::1]:8098",
      "http://[::1]",
    ];
    expect(parseHostOrigins(setting)).toEqual(expected);

    const response = await GET(new Request("http://localhost/api/shared-projects?embedHost=1"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ embedHostOrigins: expected });

    if (hasPhpCli()) {
      expect(phpEmbedHostOrigins(setting)).toEqual(expected);
    }
  });

  it("serializes openForEmbedHostRef and openSharedProject via a synchronous ref", () => {
    const pageSource = readFileSync(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    expect(pageSource).toMatch(/openForEmbedHostRef\.current = \(request\) => \{\s*if \(openingSharedRef\.current\) \{\s*pendingEmbedOpenRef\.current = request;\s*return;\s*\}\s*openingSharedRef\.current = true;/);
    expect(pageSource).toContain('if (viewRef.current === "editor") openDashboard();');
  });
});
