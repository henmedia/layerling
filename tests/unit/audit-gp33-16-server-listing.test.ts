import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/shared-projects/route";

/*
 * A store with thousands of designs is listed and searched without asking the disk for what the folder's own listing
 * already says is not there, and without going through all picture names once per design. What is listed stays the same.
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

type Listing = { projects: Array<{ fileName: string; path: string; description?: string; thumbnailUrl?: string }>; allFolders?: string[]; truncated?: boolean };
const get = async (query = "") => (await GET(new Request(`http://localhost/api/shared-projects${query}`))).json() as Promise<Listing>;

/** A design with, if wanted, a picture and a description whose time differs from the file's (as after a sync). */
async function design(folder: string, name: string, extra: { picture?: boolean; description?: string } = {}) {
  await fs.mkdir(path.join(root, folder, ".thumbnails"), { recursive: true });
  await fs.writeFile(path.join(root, folder, name), "0123456789");
  if (extra.picture) await fs.writeFile(path.join(root, folder, ".thumbnails", `${name}.a-1.png`), "picture");
  if (extra.description) await fs.writeFile(path.join(root, folder, ".thumbnails", `${name}.a-1.txt`), extra.description);
}

function asked() {
  const lstat = fs.lstat.bind(fs) as (...args: unknown[]) => Promise<unknown>;
  const names: string[] = [];
  vi.spyOn(fs, "lstat").mockImplementation((async (...args: unknown[]) => {
    names.push(path.basename(String(args[0])));
    return lstat(...args);
  }) as unknown as typeof fs.lstat);
  return names;
}

beforeEach(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-16-list-"));
  process.env[SHARED_PROJECTS_ENV] = root;
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

describe("gp33-16: listing and searching a large store", () => {
  it("still finds picture and description of a folder whose pictures cannot be listed, only read", async () => {
    await design("", "box.lyl");
    const { size, mtimeMs } = await fs.stat(path.join(root, "box.lyl"));
    const revision = `${size.toString(16)}-${Math.round(mtimeMs * 1000).toString(16)}`;
    await fs.writeFile(path.join(root, ".thumbnails", `box.lyl.${revision}.png`), "picture");
    await fs.writeFile(path.join(root, ".thumbnails", `box.lyl.${revision}.txt`), "for the workshop");
    const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, "readdir").mockImplementation((async (...args: unknown[]) => {
      if (path.basename(String(args[0])) === ".thumbnails") throw Object.assign(new Error("not allowed"), { code: "EACCES" });
      return readdir(...args);
    }) as unknown as typeof fs.readdir);
    const expected = [["box.lyl", "for the workshop", true]];
    for (const query of ["", "?search=workshop"]) {
      expect((await get(query)).projects.map((project) => [project.fileName, project.description, Boolean(project.thumbnailUrl)])).toEqual(expected);
    }
  });

  it("asks for no picture and no description the folder does not hold", async () => {
    await design("", "plain.lyl");
    await design("", "pictured.lyl", { picture: true });
    await design("", "described.lyl", { picture: true, description: "for the workshop" });
    const names = asked();
    const listed = await get();
    expect(listed.projects.map((project) => [project.fileName, project.description, Boolean(project.thumbnailUrl)]).sort()).toEqual([
      ["described.lyl", "for the workshop", true], ["pictured.lyl", undefined, true], ["plain.lyl", undefined, false],
    ]);
    expect(names.filter((name) => name.startsWith("plain.lyl."))).toEqual([]);
    expect(names.filter((name) => name.startsWith("pictured.lyl.") && name.endsWith(".txt"))).toEqual([]);
  });

  it("searches names and descriptions without asking for designs that cannot match", async () => {
    await design("A", "bracket.lyl", { picture: true });
    await design("A/B", "lid.lyl", { picture: true, description: "Bracket for the lamp" });
    await design("C", "wheel.lyl", { picture: true });
    const names = asked();
    const found = await get("?search=BRACKET");
    expect(found.projects.map((project) => `${project.path}/${project.fileName}`).sort()).toEqual(["A/B/lid.lyl", "A/bracket.lyl"]);
    expect(names.filter((name) => name.startsWith("wheel.lyl"))).toEqual([]);
  });

  it("finds a picture whose name is spelled otherwise wherever the disk does", async () => {
    await design("", "box.lyl");
    const stat = await fs.stat(path.join(root, "box.lyl"));
    const revision = `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
    await fs.writeFile(path.join(root, ".thumbnails", `Box.lyl.${revision}.png`), "picture");
    const blindToCase = await fs.access(path.join(root, "BOX.LYL")).then(() => true, () => false);
    expect(Boolean((await get()).projects[0].thumbnailUrl)).toBe(blindToCase);
  });

  it("keeps the order of the folders although it reads them ahead", async () => {
    const wanted: string[] = [];
    for (const top of ["Anna", "Berta", "Carl"]) {
      wanted.push(top);
      for (let index = 10; index < 25; index += 1) {
        wanted.push(`${top}/Teil ${index}`);
        await design(`${top}/Teil ${index}`, `${top} ${index}.lyl`);
      }
    }
    // The later a folder is asked for, the sooner it answers.
    const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    let calls = 0;
    vi.spyOn(fs, "readdir").mockImplementation((async (...args: unknown[]) => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, 6 - (calls % 7))));
      return readdir(...args);
    }) as unknown as typeof fs.readdir);
    expect((await get()).allFolders).toEqual(wanted);
    expect((await get("?all=1")).projects.map((project) => project.path)).toEqual(wanted.filter((folder) => folder.includes("/")));
  });

  it.skipIf(!hasPhp)("store.php reads a folder's picture names once for all its designs", async () => {
    await fs.mkdir(path.join(root, ".thumbnails"));
    // 4,000 designs and as many pictures: going through every name for every design was 32 million comparisons.
    const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
    const code = `
      $folder = ${JSON.stringify(root.replace(/\\/g, "/"))}; $names = [];
      for ($i = 0; $i < 4000; $i++) { $names[] = "Part $i.lyl"; touch("$folder/.thumbnails/Part $i.lyl.a-$i.png"); }
      file_put_contents("$folder/.thumbnails/Part 7.lyl.a-7.txt", 'x');
      $listings = []; $found = 0; $start = hrtime(true);
      foreach (['png', 'txt'] as $kind) foreach ($names as $name) $found += count(thumbnails_of($folder, $name, $listings, $kind));
      echo json_encode([$found, (hrtime(true) - $start) / 1e6, thumbnails_of($folder, 'Part 7.lyl', $listings, 'txt'), count(thumbnails_of($folder, 'Part 7'))]);`;
    const [found, milliseconds, one, none] = JSON.parse(execFileSync("php", [], { input: `${source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"))}\n${code}`, encoding: "utf8", timeout: 60_000 })) as [number, number, unknown, number];
    expect(found).toBe(4001);
    expect(one).toEqual([{ name: "Part 7.lyl.a-7.txt", sizeHex: "a", timeMicros: 7 }]);
    expect(none).toBe(0);
    // About 20 ms; it was 5 s and more. Wide enough for a machine under full load.
    expect(milliseconds).toBeLessThan(1500);
  }, 90_000);
});

/** Runs PHP behind the functions of store.php; `hooked` names functions of PHP that the code defines as `hooked_<name>`. */
function php(code: string, hooked: string[] = []) {
  let source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  source = source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"));
  for (const name of hooked) source = source.replace(new RegExp(`(?<![\\w$>])@?${name}\\(`, "g"), `hooked_${name}(`);
  return JSON.parse(execFileSync("php", ["-d", "display_errors=1"], { input: `${source}\n$root = realpath(${JSON.stringify(root.replace(/\\/g, "/"))});\n${code}`, encoding: "utf8", timeout: 60_000 })) as Listing & { total?: number };
}

describe("gp33-16: a synced store, and one that changes while it is read", () => {
  it("shows a picture and a description whose ending is written in capitals wherever the disk finds them", async () => {
    await fs.writeFile(path.join(root, "box.lyl"), "0123456789");
    await fs.utimes(path.join(root, "box.lyl"), 1_760_000_000, 1_760_000_000);
    const revision = ((await get()).projects[0] as unknown as { revision: string }).revision;
    await fs.mkdir(path.join(root, ".thumbnails"));
    await fs.writeFile(path.join(root, ".thumbnails", `box.lyl.${revision.toUpperCase()}.PNG`), "picture");
    await fs.writeFile(path.join(root, ".thumbnails", `box.lyl.${revision.toUpperCase()}.TXT`), "workshop");
    expect(revision.toUpperCase()).not.toBe(revision);
    const finds = await fs.access(path.join(root, ".thumbnails", `box.lyl.${revision}.png`)).then(() => true, () => false);
    expect((await get()).projects.map((project) => [Boolean(project.thumbnailUrl), project.description])).toEqual([[finds, finds ? "workshop" : undefined]]);
    expect(Boolean((await get("?all=1")).projects[0].thumbnailUrl)).toBe(finds);
    expect((await get("?search=workshop")).projects).toHaveLength(finds ? 1 : 0);
  });

  it("reads no more folders ahead than the search has use for", async () => {
    await fs.mkdir(path.join(root, "a"));
    for (let index = 0; index < 201; index += 1) await fs.writeFile(path.join(root, "a", `hit ${index}.lyl`), "x");
    for (let index = 0; index < 150; index += 1) await fs.mkdir(path.join(root, `b${index}`));
    const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    let read = 0;
    vi.spyOn(fs, "readdir").mockImplementation((async (...args: unknown[]) => {
      if (path.basename(String(args[0])) !== ".thumbnails") read += 1;
      return readdir(...args);
    }) as unknown as typeof fs.readdir);
    const found = await get("?search=hit");
    expect([found.projects.length, found.truncated]).toEqual([200, true]);
    // Two folders were searched; eight ahead of each is what may be read for nothing.
    expect(read).toBeLessThan(20);
  });

  it.skipIf(!hasPhp)("does not put a warning of PHP into the list when a folder goes meanwhile", async () => {
    await design("bleibt", "box.lyl");
    await fs.mkdir(path.join(root, "geht"));
    // is_dir still says yes for a folder that is removed right after it was asked for.
    const listed = php(`function hooked_is_dir($path) { $is = is_dir($path); if (basename($path) === 'geht') @rmdir($path); return $is; }
      handle_list($root, $root);`, ["is_dir"]);
    expect(listed.total).toBe(1);
  });
});

describe("gp33-16: the quick search leaves out no design that is typed otherwise than it is called", () => {
  // Without a description: such a design is left out before the disk is asked for it, by its name alone.
  const NAMES = ["\u0490\u0430\u043d\u043e\u043a.lyl", "\u041f\u0456\u0434\u02bc\u0457\u0437\u0434.lyl", "Tom\u2019s box.lyl", "wheel.lyl"];
  const TYPED = [["\u0433\u0430\u043d\u043e\u043a", 0], ["\u041f\u0406\u0414\u0407\u0417\u0414", 1], ["\u043f\u0456\u0434'\u0457\u0437\u0434", 1], ["tom's", 2]] as const;

  it("in the Node route", async () => {
    for (const name of NAMES) await design("\u0414\u0456\u043c", name, name === "wheel.lyl" ? { description: "a tag" } : {});
    for (const [typed, index] of TYPED) {
      expect([typed, (await get(`?search=${encodeURIComponent(typed)}`)).projects.map((project) => project.fileName)]).toEqual([typed, [NAMES[index]]]);
    }
  });

  it.skipIf(!hasPhp)("in store.php", async () => {
    for (const name of NAMES) await design("\u0414\u0456\u043c", name, name === "wheel.lyl" ? { description: "a tag" } : {});
    // A PHP without mbstring finds capitals of A to Z only: there it is asked as the name is written.
    const wide = execFileSync("php", ["-r", "echo function_exists('mb_strtolower') ? 'yes' : 'no';"], { encoding: "utf8" }) === "yes";
    for (const [typed, index] of wide ? TYPED : [["\u0413\u0430\u043d\u043e\u043a", 0], ["\u041f\u0456\u0434'\u0457\u0437\u0434", 1], ["tom's", 2]] as const) {
      expect([typed, php(`search_store($root, ${JSON.stringify(typed)});`).projects.map((project) => project.fileName)]).toEqual([typed, [NAMES[index]]]);
    }
  });
});
