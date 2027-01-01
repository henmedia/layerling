import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

function makePrng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

async function makeDirLink(linkPath: string, targetPath: string): Promise<boolean> {
  if (process.platform === "win32") {
    try {
      execFileSync("cmd", ["/c", "mklink", "/J", linkPath, targetPath], { stdio: "ignore" });
      return true;
    } catch {
      return false;
    }
  }
  try {
    await fs.symlink(targetPath, linkPath, "dir");
    return true;
  } catch {
    return false;
  }
}

async function removeDirLink(linkPath: string) {
  await fs.rmdir(linkPath).catch(() => fs.unlink(linkPath).catch(() => undefined));
}

function runPhpStore(storeDir: string, query: Record<string, string> = {}) {
  const script = `
    putenv('LAYERLING_SHARED_PROJECTS_DIR=' . $argv[1]);
    $_SERVER['REQUEST_METHOD'] = 'GET';
    $_SERVER['HTTP_HOST'] = '127.0.0.1';
    $_SERVER['SCRIPT_NAME'] = '/store.php';
    $_GET = json_decode($argv[2], true);
    require $argv[3];
  `;
  const out = execFileSync("php", ["-n", "-d", "display_errors=Off", "-r", script, storeDir, JSON.stringify(query), path.join(process.cwd(), "apps/web/public/store.php")], {
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  return JSON.parse(out) as {
    enabled: boolean;
    total?: number;
    folders?: Array<{ name: string; projects: number; folders: number; files: number }>;
    allFolders?: string[];
    projects: Array<{ fileName: string; path: string; thumbnailUrl?: string; description?: string }>;
  };
}

describe("audit gp38-09: store.php indexed listing and search parity", () => {
  let root = "";
  let external = "";

  beforeEach(async () => {
    const base = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp38-09-store-")));
    root = path.join(base, "store");
    external = path.join(base, "external");
    await fs.mkdir(root, { recursive: true });
    await fs.mkdir(external, { recursive: true });
    await fs.writeFile(path.join(external, "Outside.lyl"), "external");
  });

  afterEach(async () => {
    const base = path.dirname(root);
    await fs.rm(base, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }).catch(() => undefined);
  });

  it("matches exact thumbnails, synced thumbnails, descriptions, and folder counts while skipping linked folders", async () => {
    if (!hasPhp) return;

    const rand = makePrng(20261227);
    await fs.mkdir(path.join(root, ".thumbnails"), { recursive: true });
    const expectedRoot: Record<string, { thumb: boolean; desc?: string }> = {};

    for (let i = 0; i < 40; i += 1) {
      const name = `Part_${String(i).padStart(2, "0")}.lyl`;
      const payload = `payload-${i}-${"x".repeat(i % 7)}`;
      const full = path.join(root, name);
      await fs.writeFile(full, payload);
      const st = await fs.stat(full);
      const rev = `${st.size.toString(16)}-${Math.round(Math.floor(st.mtimeMs / 1000) * 1000000).toString(16)}`;
      const r = rand();
      let thumb = false;
      let desc: string | undefined;
      if (r < 0.3) {
        await fs.writeFile(path.join(root, ".thumbnails", `${name}.${rev}.png`), "png");
        thumb = true;
      } else if (r < 0.5) {
        // Synced thumbnail with same byte size, different timestamp
        await fs.writeFile(path.join(root, ".thumbnails", `${name}.${st.size.toString(16)}-1.png`), "png");
        thumb = true;
      }
      if (rand() < 0.25) {
        desc = `tag_${i % 5} note`;
        await fs.writeFile(path.join(root, ".thumbnails", `${name}.${rev}.txt`), desc);
      }
      expectedRoot[name] = { thumb, desc };
    }

    // Subfolder with designs and a non-project file
    await fs.mkdir(path.join(root, "Boxed", ".thumbnails"), { recursive: true });
    await fs.writeFile(path.join(root, "Boxed", "Inner.lyl"), "inner-body");
    await fs.writeFile(path.join(root, "Boxed", "notes.bin"), "misc");
    await fs.writeFile(path.join(root, "Boxed", ".thumbnails", `Inner.lyl.${"inner-body".length.toString(16)}-2.txt`), "findme-token");

    // Linked folder must be skipped in list, search, and counts
    const linkPath = path.join(root, "LinkedDir");
    const linked = await makeDirLink(linkPath, external);
    try {
      const listed = runPhpStore(root);
      expect(listed.enabled).toBe(true);
      expect(listed.total).toBe(41);
      expect(listed.allFolders).toEqual(["Boxed"]);
      expect(listed.folders).toEqual([{ name: "Boxed", projects: 1, folders: 0, files: 1, updatedAt: expect.any(Number) }]);
      expect(listed.projects.length).toBe(40);
      for (const proj of listed.projects) {
        const want = expectedRoot[proj.fileName];
        expect(Boolean(proj.thumbnailUrl), proj.fileName).toBe(want.thumb);
        expect(proj.description, proj.fileName).toBe(want.desc);
      }

      const searched = runPhpStore(root, { search: "findme-token" });
      expect(searched.projects.map((p) => `${p.path}/${p.fileName}`)).toEqual(["Boxed/Inner.lyl"]);

      const outsideSearch = runPhpStore(root, { search: "Outside" });
      expect(outsideSearch.projects).toEqual([]);

      const all = runPhpStore(root, { all: "1" });
      expect(all.projects.length).toBe(41);
      expect(all.projects.some((p) => p.fileName === "Outside.lyl")).toBe(false);
    } finally {
      if (linked) await removeDirLink(linkPath);
    }
  });
});
