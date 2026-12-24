// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { loadRepairing } from "@/lib/programFileRepair";

/*
 * Issue #3036: a design is opened, copied and read from a file with the history's rules and the package code, which the start page loads
 * itself, before the editor and its own loading. A damaged copy of those was not replaced: the design went back to the
 * start page, and "Duplicate" and "Open a copy" did nothing.
 */
const page = readFileSync("apps/web/src/app/page.tsx", "utf8");
const CHUNK = "/_next/static/chunks/4184.d215663b56a109f8.js";

/** A loader of the start page as it stands there, its `import("...")` handed in. */
function loaderFromPage(name: string, load: (path: string) => Promise<unknown>) {
  const from = (start: string) => {
    const at = page.indexOf(`\n${start}`);
    expect(at, start).toBeGreaterThan(-1);
    return at + 1;
  };
  const whole = (start: string) => page.slice(from(start), page.indexOf("\n}\n", from(start)) + 2);
  const source = name === "loadBackupZip"
    ? page.slice(from("const loadBackupZip"), page.indexOf("\n", from("const loadBackupZip")))
    : `let editorHistoryLoading = null, editorHistoryLoaded = null, lylProjectModulePromise = null, lylProjectModuleLoaded = null;\n${whole("function loadEditorHistory()")}\n${whole("function loadLylProject()")}`;
  const script = ts.transpile(source.replace(/\bimport\(/g, "bring("), { target: ts.ScriptTarget.ES2022 });
  return new Function("bring", "loadRepairing", `${script}\nreturn ${name};`)(load, loadRepairing) as () => Promise<unknown>;
}

afterEach(() => vi.unstubAllGlobals());

describe("a damaged program file is replaced where the start page loads its code (#3036)", () => {
  for (const [name, damaged] of [["loadEditorHistory", "@/lib/editorHistory"], ["loadLylProject", "@/lib/lylProject"], ["loadLylProject", "@/lib/editorHistory"], ["loadBackupZip", "@/lib/projectBackup"]]) {
    it(`${name}, ${damaged} damaged`, async () => {
      let whole = false;
      vi.stubGlobal("fetch", async () => {
        whole = true;
        return new Response("ok", { headers: { "content-type": "text/javascript" } });
      });
      const load = loaderFromPage(name, async (path) => {
        if (path === damaged && !whole) throw Object.assign(new Error(`Loading chunk 4184 failed.\n(missing: ${window.location.origin}${CHUNK})`), { name: "ChunkLoadError" });
        return { path };
      });
      await expect(load()).resolves.toMatchObject({ path: expect.any(String) });
    });
  }

  it("the editor brought ahead of time replaces it too, and reading model files", () => {
    expect(page).toContain("loadRepairing(loadEditorModule)");
    expect(page).toContain('loadRepairing(() => import("@/lib/modelImport"))');
  });
});
