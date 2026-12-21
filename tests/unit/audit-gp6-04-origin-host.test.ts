import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { POST as postScreenshot } from "@/app/api/codex-screenshot/route";
import { originMatchesRequest } from "@/lib/sameOrigin";

function hasPhpCli() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function evalStorePhpSameOrigin(server: Record<string, string>): boolean {
  const storePhpPath = path.join(process.cwd(), "apps/web/public/store.php");
  const src = readFileSync(storePhpPath, "utf8");
  const cut = src.indexOf("// --------------------------------------------------------------------- entry");
  const setup = Object.entries(server)
    .map(([k, v]) => `$_SERVER[${JSON.stringify(k)}] = ${JSON.stringify(v)};`)
    .join("\n");
  const php = `${src.slice(0, cut)}\n${setup}\necho json_encode(same_origin());\n`;
  return JSON.parse(execFileSync("php", [], { input: php, encoding: "utf8" }));
}

describe("audit gp6-04: origin, Sec-Fetch-Site, and Host checks", () => {
  it("rejects requests without Origin when Sec-Fetch-Site is cross-site in Node and PHP", () => {
    const crossSite = new Request("http://localhost:3000/api/shared-projects", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    });
    expect(originMatchesRequest(crossSite, {})).toBe(false);

    const sameOrigin = new Request("http://localhost:3000/api/shared-projects", {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    expect(originMatchesRequest(sameOrigin, {})).toBe(true);

    const directNav = new Request("http://localhost:3000/api/shared-projects", {
      method: "POST",
      headers: { "sec-fetch-site": "none" },
    });
    expect(originMatchesRequest(directNav, {})).toBe(true);

    if (hasPhpCli()) {
      expect(evalStorePhpSameOrigin({ HTTP_HOST: "localhost:3000", HTTP_SEC_FETCH_SITE: "cross-site" })).toBe(false);
      expect(evalStorePhpSameOrigin({ HTTP_HOST: "localhost:3000", HTTP_SEC_FETCH_SITE: "same-origin" })).toBe(true);
      expect(evalStorePhpSameOrigin({ HTTP_HOST: "localhost:3000", HTTP_SEC_FETCH_SITE: "none" })).toBe(true);
    }
  });

  it("rejects non-local Host headers on the dev screenshot route", async () => {
    const req = new Request("http://localhost:3000/api/codex-screenshot", {
      method: "POST",
      headers: {
        host: "rebind.example.test:3000",
        "sec-fetch-site": "same-origin",
        "content-type": "application/json",
      },
      body: JSON.stringify({ dataUrl: "data:image/png;base64,AA==" }),
    });
    const res = await postScreenshot(req as unknown as Parameters<typeof postScreenshot>[0]);
    expect(res.status).toBe(403);
  });
});
