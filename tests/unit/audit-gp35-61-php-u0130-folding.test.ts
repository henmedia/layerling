import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";

const hasPhpNoMbstring = (() => {
  try {
    const hasMb = execFileSync("php", ["-n", "-r", "echo function_exists('mb_strtolower') ? '1' : '0';"], { encoding: "utf8" }).trim();
    return hasMb === "0";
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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-61-u0130-")));
  if (!hasPhpNoMbstring) return;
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
  php = spawn(program, ["-n", "-S", `127.0.0.1:${port}`, "-t", path.join(base, "php")], { env, stdio: "ignore" });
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
  folders?: Array<{ name: string; path: string }>;
};

for (const server of ["the Node route", "store.php without mbstring"] as const) {
  describe.skipIf(server === "store.php without mbstring" && !hasPhpNoMbstring)(server, () => {
    let store = "";
    const ask = async (method: "GET" | "POST", query: Record<string, string>): Promise<Answer> => {
      const address = server === "store.php without mbstring" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams(query)}`;
      const response = server === "store.php without mbstring" ? await fetch(url, { method, headers }) : await { GET, POST }[method](new Request(url, { method, headers }));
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

    it("folds U+0130 to i + U+0307 when checking folder name collisions on create and rename", async () => {
      expect((await ask("POST", { folder: "\u0130stanbul" })).status).toBe(201);

      const lowerDotted = await ask("POST", { folder: "i\u0307stanbul" });
      expect([lowerDotted.status, lowerDotted.path]).toEqual([409, "\u0130stanbul"]);

      const upperDotted = await ask("POST", { folder: "I\u0307STANBUL" });
      expect([upperDotted.status, upperDotted.path]).toEqual([409, "\u0130stanbul"]);

      // Bare ASCII i does not fold to U+0130 in Node, so it stays distinct.
      expect((await ask("POST", { folder: "istanbul" })).status).toBe(201);
      expect((await ask("POST", { path: "istanbul", renameTo: "i\u0307stanbul" })).status).toBe(409);

      // Reverse direction: existing i + U+0307 blocks U+0130.
      expect((await ask("POST", { folder: "i\u0307zmir" })).status).toBe(201);
      const dottedCap = await ask("POST", { folder: "\u0130zmir" });
      expect([dottedCap.status, dottedCap.path]).toEqual([409, "i\u0307zmir"]);
    });

    it("folds U+0130 to i + U+0307 in store search", async () => {
      expect((await ask("POST", { folder: "\u0130stanbul" })).status).toBe(201);
      expect((await ask("POST", { folder: "i\u0307zmir" })).status).toBe(201);

      const byLowerDotted = await ask("GET", { search: "i\u0307stanbul" });
      expect(byLowerDotted.status).toBe(200);
      expect(byLowerDotted.folders?.map((entry) => entry.name)).toEqual(["\u0130stanbul"]);

      const byUpperDotted = await ask("GET", { search: "I\u0307stanbul" });
      expect(byUpperDotted.status).toBe(200);
      expect(byUpperDotted.folders?.map((entry) => entry.name)).toEqual(["\u0130stanbul"]);

      const byCapDotted = await ask("GET", { search: "\u0130zmir" });
      expect(byCapDotted.status).toBe(200);
      expect(byCapDotted.folders?.map((entry) => entry.name)).toEqual(["i\u0307zmir"]);

      const byAsciiI = await ask("GET", { search: "istanbul" });
      expect(byAsciiI.status).toBe(200);
      expect(byAsciiI.folders?.map((entry) => entry.name)).toEqual([]);
    });
  });
}
