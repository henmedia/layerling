import { readFileSync } from "node:fs";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";

/* The start page makes the folders of a backup on the server one below the other. "Box" may be there as "box". */
const page = readFileSync("apps/web/src/app/page.tsx", "utf8").replaceAll("\r\n", "\n");
const source = /const storeFolderPath = useCallback\((async [\s\S]*?\n {2}\}), \[\]\);/.exec(page)![1];
const code = ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText.trim().replace(/;$/, "");
const storeFolderPath = new Function("SHARED_PROJECTS_ENDPOINT", `return ${code}`)("/store") as (base: string, names: string[]) => Promise<string>;

/** A server that has these folders, and names them in its answer or, as an older one, does not. */
function server(there: string[], names = true) {
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (address: string) => {
    const query = new URLSearchParams(address.split("?")[1]);
    const path = [query.get("path"), query.get("folder")].filter(Boolean).join("/");
    asked.push(path);
    const found = there.find((folder) => folder.toLowerCase() === path.toLowerCase());
    if (path.includes("forbidden")) return Response.json({ error: "That folder name is not allowed" }, { status: 400 });
    return found ? Response.json({ error: "A folder of that name is already there", ...(names ? { path: found } : {}) }, { status: 409 }) : Response.json({ created: true, path }, { status: 201 });
  });
  return asked;
}
afterEach(() => vi.unstubAllGlobals());

describe("the folder path made on the server", () => {
  it("goes on in the folder that is there, as it is written there", async () => {
    const asked = server(["box", "box/Lids"]);
    expect(await storeFolderPath("", ["Box", "lids", "New"])).toBe("box/Lids/New");
    expect(asked).toEqual(["Box", "box/lids", "box/Lids/New"]);
  });

  it("is as before with a server that names nothing, and stops above a name that is not allowed", async () => {
    server(["base/Box"], false);
    expect(await storeFolderPath("base", ["Box", "In"])).toBe("base/Box/In");
    expect(await storeFolderPath("base", ["Box", "forbidden", "In"])).toBe("base/Box");
  });
});
