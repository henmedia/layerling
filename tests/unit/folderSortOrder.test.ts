import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/shared-projects/route";

/*
 * Both servers (Node route and store.php) report `updatedAt` (ms) on every listed and searched folder (#3323):
 * latest mtime of any .lyl/.skf inside it recursively, or the folder's own mtime when it has no designs.
 * Hidden entries and symlinks are ignored.
 */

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

let base = "";
let previous: string | undefined;
let php: ChildProcess | null = null;
let phpAddress = "";

beforeAll(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-folder-sort-")));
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
  for (let attempt = 0; attempt < 100 && !(await fetch(phpAddress).catch(() => null)); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
});

afterAll(async () => {
  php?.kill();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(base, { recursive: true, force: true }).catch(() => undefined);
});

type FolderEntry = { name: string; path?: string; projects?: number; folders?: number; updatedAt?: number };
type ListingAnswer = { status: number; folders?: FolderEntry[]; error?: string };

async function setMtime(target: string, seconds: number) {
  await fs.utimes(target, seconds, seconds);
}

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(`folder updatedAt on ${server}`, () => {
    let store = "";

    beforeEach(async () => {
      if (server === "store.php") {
        store = path.join(base, "php", "store");
        await fs.rm(store, { recursive: true, force: true });
        await fs.mkdir(store, { recursive: true });
      } else {
        store = await fs.mkdtemp(path.join(base, "node-store-"));
        process.env[SHARED_PROJECTS_ENV] = store;
      }
    });

    const ask = async (query: Record<string, string> = {}): Promise<ListingAnswer> => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const qs = new URLSearchParams(query).toString();
      const url = qs ? `${address}?${qs}` : address;
      const response = server === "store.php"
        ? await fetch(url, { headers: { Origin: new URL(address).origin } })
        : await GET(new Request(url, { headers: { Origin: new URL(address).origin } }));
      return { status: response.status, ...(await response.json() as object) };
    };

    it("returns recursive latest .lyl/.skf mtime in ms and falls back to folder mtime when empty", async () => {
      const tEmptyFolder = 1_700_000_100;
      const tDirectDesign = 1_700_000_200;
      const tNestedDesign = 1_700_000_500;
      const tNonDesignFile = 1_700_000_900;
      const tHiddenDesign = 1_700_001_000;

      // 1. Folder with nested .skf newer than direct .lyl
      await fs.mkdir(path.join(store, "Alpha", "Deep"), { recursive: true });
      await fs.writeFile(path.join(store, "Alpha", "old.lyl"), "x");
      await setMtime(path.join(store, "Alpha", "old.lyl"), tDirectDesign);
      await fs.writeFile(path.join(store, "Alpha", "Deep", "newer.skf"), "x");
      await setMtime(path.join(store, "Alpha", "Deep", "newer.skf"), tNestedDesign);

      // 2. Empty folder (only a non-design file and hidden design) -> must use folder's own mtime
      await fs.mkdir(path.join(store, "Empty"), { recursive: true });
      await fs.writeFile(path.join(store, "Empty", "notes.txt"), "hello");
      await setMtime(path.join(store, "Empty", "notes.txt"), tNonDesignFile);
      await fs.writeFile(path.join(store, "Empty", ".hidden.lyl"), "x");
      await setMtime(path.join(store, "Empty", ".hidden.lyl"), tHiddenDesign);
      await fs.mkdir(path.join(store, "Empty", ".hiddenDir"), { recursive: true });
      await fs.writeFile(path.join(store, "Empty", ".hiddenDir", "inside.lyl"), "x");
      await setMtime(path.join(store, "Empty", ".hiddenDir", "inside.lyl"), tHiddenDesign);
      await setMtime(path.join(store, "Empty"), tEmptyFolder);

      // 3. Direct listing
      const listed = await ask();
      expect(listed.status).toBe(200);
      const byName = new Map((listed.folders ?? []).map((f) => [f.name, f]));
      expect(byName.get("Alpha")?.updatedAt).toBe(tNestedDesign * 1000);
      expect(byName.get("Empty")?.updatedAt).toBe(tEmptyFolder * 1000);

      // 4. Search hit folders carry the same updatedAt
      const searchedAlpha = await ask({ search: "Alpha" });
      expect(searchedAlpha.status).toBe(200);
      expect(searchedAlpha.folders?.find((f) => f.name === "Alpha")?.updatedAt).toBe(tNestedDesign * 1000);

      const searchedEmpty = await ask({ search: "Empty" });
      expect(searchedEmpty.status).toBe(200);
      expect(searchedEmpty.folders?.find((f) => f.name === "Empty")?.updatedAt).toBe(tEmptyFolder * 1000);

      const searchedDeep = await ask({ search: "Deep" });
      expect(searchedDeep.status).toBe(200);
      expect(searchedDeep.folders?.find((f) => f.name === "Deep")?.updatedAt).toBe(tNestedDesign * 1000);
    });
  });
}
