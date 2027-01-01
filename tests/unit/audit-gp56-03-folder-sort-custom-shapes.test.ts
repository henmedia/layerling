import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/shared-projects/route";
import { CUSTOM_SHAPES_FOLDER } from "@/lib/customShapesServer";

/*
 * Regression test for GP56-03:
 * Both servers skip the top-level "Custom shapes" directory in store_designs()/storeDesigns(),
 * so listing subfolders *inside* "Custom shapes" must still compute updatedAt from the latest
 * .lyl/.skf inside each subfolder recursively (just as search does), not fall back to the
 * subfolder's own mtime.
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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp56-03-cs-")));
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

type FolderEntry = { name: string; path?: string; updatedAt?: number };
type ListingAnswer = { status: number; folders?: FolderEntry[]; error?: string };

async function setMtime(target: string, seconds: number) {
  await fs.utimes(target, seconds, seconds);
}

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(`Custom shapes subfolder updatedAt on ${server}`, () => {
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

    it("uses the newest nested .lyl/.skf mtime for subfolders inside Custom shapes", async () => {
      const tFolderOld = 1_700_000_100;
      const tDesignNew = 1_700_000_600;
      const tEmptyFolder = 1_700_000_200;

      const gears = path.join(store, CUSTOM_SHAPES_FOLDER, "Gears");
      const nested = path.join(gears, "Helical");
      const empty = path.join(store, CUSTOM_SHAPES_FOLDER, "Empty");
      await fs.mkdir(nested, { recursive: true });
      await fs.mkdir(empty, { recursive: true });
      await fs.writeFile(path.join(nested, "tooth.lyl"), "x");
      await setMtime(path.join(nested, "tooth.lyl"), tDesignNew);
      await setMtime(nested, tFolderOld);
      await setMtime(gears, tFolderOld);
      await setMtime(empty, tEmptyFolder);

      const listed = await ask({ path: CUSTOM_SHAPES_FOLDER });
      expect(listed.status).toBe(200);
      const byName = new Map((listed.folders ?? []).map((f) => [f.name, f]));
      expect(byName.get("Gears")?.updatedAt).toBe(tDesignNew * 1000);
      expect(byName.get("Empty")?.updatedAt).toBe(tEmptyFolder * 1000);

      const nestedList = await ask({ path: `${CUSTOM_SHAPES_FOLDER}/Gears` });
      expect(nestedList.status).toBe(200);
      expect(nestedList.folders?.find((f) => f.name === "Helical")?.updatedAt).toBe(tDesignNew * 1000);
    });
  });
}
