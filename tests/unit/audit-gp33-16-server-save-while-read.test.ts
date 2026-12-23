import { execFileSync, spawn } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Windows does not put a file in the place of one somebody is reading: a save failed with 500 whenever the same design
 * was being downloaded in that moment. It is tried again for a short while, looking each time whether the design is
 * still the one this save was made for. The lock's answers are the same in both servers as well.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
let root = "";
let previous: string | undefined;
const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
const packed = async (projectName: string) => new Uint8Array(await exportLylProject({
  projectId: "p1", projectName, createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1), shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1,
}));
let before: Uint8Array, mine: Uint8Array, other: Uint8Array;
const target = () => path.join(root, "box.lyl");
const revision = async () => {
  const stat = await fs.stat(target());
  return `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
};
async function save(fileName = "box.lyl", folder = "") {
  const headers: Record<string, string> = { "Content-Type": "application/octet-stream", Origin: "http://localhost" };
  if (fileName === "box.lyl" && !folder) headers["If-Match"] = `"${await revision()}"`;
  const query = new URLSearchParams({ fileName, ...(folder ? { path: folder } : {}) });
  const response = await POST(new Request(`http://localhost/api/shared-projects?${query}`, { method: "POST", headers, body: mine.slice().buffer as ArrayBuffer }));
  return { status: response.status, body: (await response.json()) as { error?: string; currentRevision?: string } };
}

/** The design's file is being read for the first `times` attempts to replace it. */
function beingRead(times: number, meanwhile?: () => Promise<void>) {
  const rename = fs.rename.bind(fs);
  let attempts = 0;
  vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
    if (String(to) !== target()) return rename(from, to);
    attempts += 1;
    if (attempts > times) return rename(from, to);
    await meanwhile?.();
    throw Object.assign(new Error("EPERM: operation not permitted, rename"), { code: "EPERM" });
  });
  return () => attempts;
}

beforeEach(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-16-read-"));
  process.env[SHARED_PROJECTS_ENV] = root;
  [before, mine, other] = [await packed("Before"), await packed("Mine"), await packed("Somebody else's, meanwhile")];
  await fs.writeFile(target(), before);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(async () => {
  vi.restoreAllMocks();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

describe("gp33-16: saving a design somebody is downloading", () => {
  it("saves once the reader is done", async () => {
    beingRead(2);
    expect((await save()).status).toBe(200);
    expect(new Uint8Array(await fs.readFile(target()))).toEqual(mine);
    expect((await fs.readdir(root)).filter((name) => /\.(tmp|lock)$/.test(name))).toEqual([]);
  });

  it("does not write over a version that arrives while it waits", async () => {
    beingRead(2, () => fs.writeFile(target(), other));
    const answer = await save();
    expect(answer.status).toBe(409);
    expect(answer.body.currentRevision).toBe(await revision());
    expect(new Uint8Array(await fs.readFile(target()))).toEqual(other);
  });

  it("gives up after a moment and leaves nothing behind", async () => {
    const attempts = beingRead(Infinity);
    const start = Date.now();
    expect(await save()).toMatchObject({ status: 500, body: { error: "The finished project could not be moved into place" } });
    expect(attempts()).toBeGreaterThan(1);
    expect(Date.now() - start).toBeLessThan(8000);
    expect(new Uint8Array(await fs.readFile(target()))).toEqual(before);
    expect((await fs.readdir(root)).filter((name) => /\.(tmp|lock)$/.test(name))).toEqual([]);
  }, 10_000);

  it.skipIf(!hasPhp)("store.php does the same with a file that is really open", async () => {
    const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    const file = JSON.stringify(target().replace(/\\/g, "/"));
    const code = `file_put_contents(${file} . '.new', 'mine'); $revision = revision_for(regular_file_stat(${file})); echo "ready\\n"; flush();
      put_in_place(${file} . '.new', ${file}, $revision); echo 'done';`;
    const reader = await fs.open(target(), "r");
    const php = spawn("php", [], { timeout: 60_000 });
    let output = "";
    let closing: Promise<void> | undefined;
    php.stdout.on("data", (chunk) => {
      output += String(chunk);
      closing ??= output.includes("ready") ? new Promise<void>((resolve) => setTimeout(resolve, 120)).then(() => reader.close()) : undefined;
    });
    php.stdin.end(`${source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"))}\n${code}`);
    await new Promise((resolve) => php.on("close", resolve));
    await (closing ?? reader.close());
    expect(output).toBe("ready\ndone");
    expect(await fs.readFile(target(), "utf8")).toBe("mine");
  }, 90_000);
});

describe("gp33-16: what the Node route answers when it gets no lock, as store.php", () => {
  it("names the folder when no lock can be created in it", async () => {
    const open = fs.open.bind(fs);
    vi.spyOn(fs, "open").mockImplementation(async (file, ...rest) => {
      if (String(file).endsWith(".lock")) throw Object.assign(new Error("EACCES: permission denied, open"), { code: "EACCES" });
      return open(file, ...rest);
    });
    expect(await save("lid.lyl")).toEqual({ status: 500, body: { error: "The store folder is not writable by the web server" } });
  });

  it("takes a lock that could not be created only in that moment", async () => {
    const open = fs.open.bind(fs);
    let failures = 0;
    vi.spyOn(fs, "open").mockImplementation(async (file, ...rest) => {
      if (String(file).endsWith(".lock") && (failures += 1) <= 2) throw Object.assign(new Error("EPERM: operation not permitted, open"), { code: "EPERM" });
      return open(file, ...rest);
    });
    expect((await save("lid.lyl")).status).toBe(201);
  });
});
