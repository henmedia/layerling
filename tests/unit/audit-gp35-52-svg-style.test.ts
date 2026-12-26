import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { copyFileSync, promises as fs } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";

/*
 * SVG export files saved to the shared store may hold only plain drawing elements and attributes;
 * inline style attributes are refused because CSS/XML escapes inside them can hide url(...) loads.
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
  base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp35-52-svg-")));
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

for (const server of ["the Node route", "store.php"] as const) {
  describe.skipIf(server === "store.php" && !hasPhp)(server, () => {
    let store = "";
    const saveSvg = async (exportFile: string, text: string) => {
      const address = server === "store.php" ? phpAddress : "http://localhost/api/shared-projects";
      const headers = new Headers({ Origin: new URL(address).origin });
      const url = `${address}?${new URLSearchParams({ exportFile })}`;
      const body = new TextEncoder().encode(text);
      const response = server === "store.php" ? await fetch(url, { method: "POST", headers, body }) : await POST(new Request(url, { method: "POST", headers, body }));
      await response.arrayBuffer();
      return response.status;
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

    it("refuses SVG drawings with inline style attributes while keeping plain presentation attributes", async () => {
      const refused = [
        '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:&#x75;rl(https://evil.invalid/x)"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:\\75rl(https://evil.invalid/x)"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect STYLE = "fill:red"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect x="0"style="fill:red"/></svg>',
        '<svg xmlns="http://www.w3.org/2000/svg"><rect/style="fill:red"/></svg>',
      ];
      for (const drawing of refused) {
        expect([drawing, await saveSvg("styled.svg", drawing)]).toEqual([drawing, 400]);
      }

      const plain = '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10" fill="none" stroke="#111"/><text font-style="italic">Plate</text></svg>';
      expect(await saveSvg("plain.svg", plain)).toBe(201);
      expect(await fs.readdir(store).then((names) => names.filter((name) => name.endsWith(".svg")))).toEqual(["plain.svg"]);
    });
  });
}
