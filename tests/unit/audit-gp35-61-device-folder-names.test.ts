import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { storeFolderNameProblem } from "@/lib/storeFolderName";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const RESERVED_NAMES = [
  "CON", "prn", "Aux", "NUL",
  "COM1", "com2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "com9",
  "LPT1", "lpt2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "lpt9",
  "CON.", "CON..", "CON .", "nul. .", " com1 . ", "LPT9...",
];

const ALLOWED_SIMILAR_NAMES = ["COM0", "COM10", "LPT0", "LPT10", "CON1", "CONSOLE", "CON.txt", "AUX.1", "NUL.bak"];

describe("storeFolderNameProblem: bare Windows device names", () => {
  it("refuses bare Windows device names, also with trailing dots or spaces", () => {
    for (const name of RESERVED_NAMES) {
      expect([name, storeFolderNameProblem(name, [])]).toEqual([name, "reserved"]);
    }
  });

  it("still allows similar names that are not bare Windows device names", () => {
    for (const name of ALLOWED_SIMILAR_NAMES) {
      expect([name, storeFolderNameProblem(name, [])]).toEqual([name, null]);
    }
  });

  it("maps the reserved folder problem to the existing error.folderNameNotAllowed text in the UI", async () => {
    const pageSrc = await fs.readFile(path.join(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const myShapesSrc = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/workplane/MyShapesSection.tsx"), "utf8");
    for (const anchor of ["const folderProblemMessage = folderProblem ===", "const folderProblemText = (problem:"]) {
      const start = pageSrc.indexOf(anchor);
      expect(start).toBeGreaterThan(-1);
      const snippet = pageSrc.slice(start, start + 420);
      expect(snippet).toContain('"reserved"');
      expect(snippet).toContain('t("error.folderNameNotAllowed")');
    }
    const myShapesStart = myShapesSrc.indexOf("function folderProblemMessage(");
    expect(myShapesStart).toBeGreaterThan(-1);
    const myShapesSnippet = myShapesSrc.slice(myShapesStart, myShapesStart + 420);
    expect(myShapesSnippet).toContain('"reserved"');
    expect(myShapesSnippet).toContain('t("error.folderNameNotAllowed")');
  });
});

let base = "";
let previous: string | undefined;
let php: ChildProcess | null = null;
let phpAddress = "";
let design: Uint8Array<ArrayBuffer>;

beforeAll(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-61-dev-")));
  design = new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Inside", createdAt: 1, modifiedAt: 1, shapes: [], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
  if (!hasPhp) return;
  await fs.mkdir(path.join(base, "php"));
  copyFileSync(path.join(process.cwd(), "apps/web/public/store.php"), path.join(base, "php", "store.php"));
  const port = await new Promise<number>((resolve) => {
    const probe = net.createServer().listen(0, "127.0.0.1", () => {
      const { port: free } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(free));
    });
  });
  const env = { ...process.env };
  delete env[SHARED_PROJECTS_ENV];
  const program = execFileSync("php", ["-r", "echo PHP_BINARY;"], { encoding: "utf8" });
  php = spawn(program, ["-S", `127.0.0.1:${port}`, "-t", path.join(base, "php")], { env, stdio: "ignore" });
  phpAddress = `http://127.0.0.1:${port}/store.php`;
  for (let attempt = 0; attempt < 100 && !(await fetch(phpAddress).catch(() => null)); attempt += 1) await new Promise((resolve) => setTimeout(resolve, 50));
});

afterAll(async () => {
  php?.kill();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
});

type Answer = {
  status: number;
  error?: string;
  path?: string;
  projects?: Array<{ fileName: string }>;
};

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const ask = async (method: "GET" | "POST" | "DELETE", query: Record<string, string>): Promise<Answer> => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams(query)}`;
      const response = server === "store.php" ? await fetch(url, { method, headers }) : await { GET, POST, DELETE }[method](new Request(url, { method, headers }));
      const json = response.headers.get("content-type")?.includes("json") ? await response.json() as object : (await response.arrayBuffer(), {});
      return { status: response.status, ...json };
    };

    beforeEach(async () => {
      store = path.join(base, "php", "store");
      if (server === "the Node route") {
        store = path.join(base, "node");
        process.env[SHARED_PROJECTS_ENV] = store;
      }
      await fs.rm(store, { recursive: true, force: true });
      await fs.mkdir(store);
    });

    it("refuses bare Windows device names with 400 when creating or renaming a folder", async () => {
      await fs.mkdir(path.join(store, "Existing"));
      for (const bad of ["CON", "prn", "Aux", "NUL", "COM1", "com9", "LPT1", "lpt9", "CON.", "NUL .", "com3.."]) {
        const created = await ask("POST", { folder: bad });
        expect([bad, "create", created.status, created.error]).toEqual([bad, "create", 400, "That folder name is not allowed"]);

        const renamed = await ask("POST", { path: "Existing", renameTo: bad });
        expect([bad, "rename", renamed.status, renamed.error]).toEqual([bad, "rename", 400, "That folder name is not allowed"]);
      }
      expect((await fs.readdir(store)).filter((entry) => !entry.startsWith("."))).toEqual(["Existing"]);

      // Non-bare names stay allowed.
      for (const ok of ["COM0", "COM10", "CON.txt", "AUX.1"]) {
        const created = await ask("POST", { folder: ok });
        expect([ok, created.status]).toEqual([ok, 201]);
      }
    });

    it("keeps an existing folder under a reserved name reachable, renamable to a good name, and deletable", async () => {
      if (server === "store.php" && process.platform === "win32") {
        // Win32 realpath() in PHP cannot resolve a bare device path, so verify store.php's own folder_name_ok allowReserved flag directly.
        const storePhp = await fs.readFile(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
        const cut = storePhp.indexOf("$method = $_SERVER['REQUEST_METHOD']");
        expect(cut).toBeGreaterThan(0);
        const probeScript = path.join(base, "probe-folder-name.php");
        await fs.writeFile(
          probeScript,
          `${storePhp.slice(0, cut)}\necho json_encode([
            "create_con" => folder_name_ok("CON"),
            "create_con_dot" => folder_name_ok("CON."),
            "create_nul_space" => folder_name_ok("NUL ."),
            "create_com0" => folder_name_ok("COM0"),
            "create_con_txt" => folder_name_ok("CON.txt"),
            "resolve_con" => folder_name_ok("CON", true),
            "resolve_con_dot" => folder_name_ok("CON.", true),
            "resolve_dot" => folder_name_ok(".hidden", true),
          ]);\n`,
          "utf8",
        );
        const output = execFileSync("php", [probeScript], { encoding: "utf8" });
        expect(JSON.parse(output)).toEqual({
          create_con: false,
          create_con_dot: false,
          create_nul_space: false,
          create_com0: true,
          create_con_txt: true,
          resolve_con: true,
          resolve_con_dot: true,
          resolve_dot: false,
        });
        return;
      }

      await fs.mkdir(path.join(store, "CON"));
      await fs.writeFile(path.join(store, "CON", "Keep.lyl"), design);
      await fs.mkdir(path.join(store, "AUX"));

      const listed = await ask("GET", { path: "CON" });
      expect([listed.status, listed.path, listed.projects?.map((entry) => entry.fileName)]).toEqual([200, "CON", ["Keep.lyl"]]);

      const badRename = await ask("POST", { path: "CON", renameTo: "NUL" });
      expect([badRename.status, badRename.error]).toEqual([400, "That folder name is not allowed"]);

      const goodRename = await ask("POST", { path: "CON", renameTo: "Parts" });
      expect([goodRename.status, goodRename.path]).toEqual([200, "Parts"]);
      expect(await fs.readdir(path.join(store, "Parts"))).toEqual(["Keep.lyl"]);

      const deleted = await ask("DELETE", { path: "AUX", deleteFolder: "1" });
      expect(deleted.status).toBe(200);
      expect((await fs.readdir(store)).filter((entry) => !entry.startsWith("."))).toEqual(["Parts"]);
    });
  });
}
