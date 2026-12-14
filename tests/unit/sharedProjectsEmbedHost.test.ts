import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/shared-projects/route";

/*
 * LAYERLING_EMBED_HOST_ORIGINS (Discussion #2536): the origins whose framing page may use the embedding messages
 * `open` and `saved`. Both servers answer `?embedHost=1` with the list, before they look at the folder.
 */

const ENV = ["LAYERLING_EMBED_HOST_ORIGINS", "LAYERLING_SHARED_PROJECTS_DIR"] as const;
const previous: Partial<Record<(typeof ENV)[number], string | undefined>> = {};

function ask() {
  return GET(new Request("http://localhost/api/shared-projects?embedHost=1"));
}

describe("the server says which origins may use open and saved", () => {
  afterEach(() => {
    ENV.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  });
  const set = (values: Partial<Record<(typeof ENV)[number], string | undefined>>) => {
    ENV.forEach((name) => { previous[name] = process.env[name]; delete process.env[name]; });
    Object.assign(process.env, values);
  };

  it("answers with no origins when nothing is set, even without a shared folder", async () => {
    set({});
    const response = await ask();
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ embedHostOrigins: [] });
  });

  it("answers with the origins written in the setting, cleaned as the editor reads them", async () => {
    set({ LAYERLING_EMBED_HOST_ORIGINS: " https://Class.Example.org/ , *, null, https://class.example.org/x, http://127.0.0.1:8098" });
    expect(await (await ask()).json()).toEqual({ embedHostOrigins: ["https://class.example.org", "http://127.0.0.1:8098"] });
  });

  it("has store.php answer the same question, before the folder", async () => {
    const php = await fs.readFile(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    const answer = php.indexOf("send_json(['embedHostOrigins' => embed_host_origins()]);");
    expect(answer).toBeGreaterThan(0);
    expect(answer).toBeLessThan(php.indexOf("$root = store_root();"));
    expect(php).toContain("getenv('LAYERLING_EMBED_HOST_ORIGINS')");
  });
});
