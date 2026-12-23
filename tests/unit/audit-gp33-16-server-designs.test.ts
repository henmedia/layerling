import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Two people, or a sync program and a request, on the same design at the same moment: none writes over or removes what
 * the other has just put there. Each of these lets somebody else act exactly in between, in the Node route and (where
 * a PHP is installed) in store.php.
 */

vi.setConfig({ testTimeout: 90_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const BUSY = "This shared project is currently being changed by someone else";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
const PICTURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3, 4]);
const ENTRY_MARK = "// --------------------------------------------------------------------- entry";

let root = "";
let previous: string | undefined;

const packageBytes = async (projectName = "Box") =>
  new Uint8Array(await exportLylProject({ projectId: "p1", projectName, createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1), shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
const url = (query: string) => `http://localhost/api/shared-projects?${query}`;
const headers = (revision?: string) => new Headers({ Origin: "http://localhost", ...(revision ? { "If-Match": `"${revision}"` } : {}) });
const post = (query: string, options: { body?: Uint8Array; revision?: string } = {}) =>
  POST(new Request(url(query), { method: "POST", headers: headers(options.revision), body: options.body ? options.body.slice().buffer as ArrayBuffer : undefined }));
type Listed = { projects: Array<{ fileName: string; revision: string; description?: string; thumbnailUrl?: string }> };
const list = async (query = "") => (await GET(new Request(url(query)))).json() as Promise<Listed>;
const errorOf = async (response: Response) => (await response.json() as { error?: string }).error;
const text = (...parts: string[]) => fs.readFile(path.join(root, ...parts), "utf8");
/** A design saved with its picture and its description, as the page does it. */
async function saveWhole(folder: string, name: string) {
  const form = new FormData();
  form.append("project", new Blob([(await packageBytes()).slice().buffer as ArrayBuffer]), "project.lyl");
  form.append("thumbnail", new Blob([PICTURE]), "picture.png");
  form.append("description", "for the workshop");
  return POST(new Request(url(`path=${folder}&fileName=${name}`), { method: "POST", headers: headers(), body: form }));
}

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

/**
 * Runs PHP behind the functions of store.php. `hooked` names functions of PHP that store.php then calls through
 * `hooked_<name>`, which the code defines: so somebody else can act in between, or the disk can answer otherwise.
 * Gives what was answered: the JSON, and the status.
 */
function php(code: string, hooked: string[] = []) {
  let source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  source = source.slice(0, source.indexOf(ENTRY_MARK));
  for (const name of hooked) source = source.replace(new RegExp(`(?<![\\w$>])@?${name}\\(`, "g"), `hooked_${name}(`);
  const work = `$root = ${JSON.stringify(root.replace(/\\/g, "/"))}; $root = realpath($root); $sep = DIRECTORY_SEPARATOR;
    register_shutdown_function(static function (): void { echo "\\n#", http_response_code() ?: 200; });\n`;
  const output = execFileSync("php", ["-d", "display_errors=1"], { input: `${source}\n${work}${code}`, encoding: "utf8", timeout: 60_000 });
  const [answer, status] = output.split("\n#");
  return { answer: JSON.parse(answer) as Record<string, unknown> & { error?: string }, status: Number(status) };
}

/** Lets `action` happen right after the listing number `which` of `folder` has been read. */
function afterListingOf(folder: string, action: () => Promise<unknown>, which = 1) {
  const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
  let seen = 0;
  const spy = vi.spyOn(fs, "readdir").mockImplementation((async (...args: unknown[]) => {
    const listed = await readdir(...args);
    if (path.resolve(String(args[0])) === path.resolve(folder)) {
      seen += 1;
      if (seen === which) await action();
    }
    return listed;
  }) as unknown as typeof fs.readdir);
  return { spy, happened: () => seen >= which };
}

/** A folder that minds case: every one on Linux, on Windows one that is told to. */
async function mindsCase(folder: string) {
  if (process.platform === "win32") {
    try {
      execFileSync("fsutil", ["file", "setCaseSensitiveInfo", folder, "enable"], { stdio: "ignore" });
    } catch {
      return false;
    }
  }
  await fs.writeFile(path.join(folder, "probe"), "");
  const minds = await fs.access(path.join(folder, "PROBE")).then(() => false, () => true);
  await fs.unlink(path.join(folder, "probe"));
  return minds;
}

beforeEach(async () => {
  previous = process.env[SHARED_PROJECTS_ENV];
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-16-designs-"));
  process.env[SHARED_PROJECTS_ENV] = root;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});
const revisionOf = async (response: Response) => (await response.json() as { project: { revision: string } }).project.revision;

/** Holds a save up between writing its hidden file and putting it in place. */
function holdSaves() {
  let letGo: () => void = () => undefined;
  let arrived: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => { letGo = resolve; });
  const reached = new Promise<void>((resolve) => { arrived = resolve; });
  const stat = fs.stat.bind(fs) as (...args: unknown[]) => Promise<unknown>;
  vi.spyOn(fs, "stat").mockImplementation((async (...args: unknown[]) => {
    const found = await stat(...args);
    if (String(args[0]).endsWith(".tmp")) {
      arrived();
      await gate;
    }
    return found;
  }) as unknown as typeof fs.stat);
  return { letGo, reached };
}

describe("gp33-16: a design that changes while another save of it is on its way", () => {
  it("is not written over: the save is asked to look again", async () => {
    const first = await revisionOf(await post("fileName=Box.lyl", { body: await packageBytes("one") }));
    const { letGo, reached } = holdSaves();
    const saving = post("fileName=Box.lyl", { body: await packageBytes("two, longer"), revision: first });
    await reached;
    // A sync program, or a request that took the lock over after a minute, puts another version there.
    await fs.writeFile(path.join(root, "Box.lyl"), "the other version");
    letGo();
    const response = await saving;
    expect(response.status).toBe(409);
    expect((await response.json() as { error: string }).error).toBe("The shared project changed after you opened it. Reload it or save under a different name.");
    expect(await fs.readFile(path.join(root, "Box.lyl"), "utf8")).toBe("the other version");
    expect((await fs.readdir(root)).sort()).toEqual(["Box.lyl"]);
  });

  it("does not write over a design of that name that appeared meanwhile", async () => {
    const { letGo, reached } = holdSaves();
    const saving = post("fileName=Neu.lyl", { body: await packageBytes() });
    await reached;
    await fs.writeFile(path.join(root, "Neu.lyl"), "the other version");
    letGo();
    expect((await saving).status).toBe(409);
    expect(await fs.readFile(path.join(root, "Neu.lyl"), "utf8")).toBe("the other version");
  });

  it("is held by the save: neither a second save nor a move, a rename or a removal of it gets in between", async () => {
    await fs.mkdir(path.join(root, "Ziel"));
    const first = await revisionOf(await post("fileName=Box.lyl", { body: await packageBytes("one") }));
    const { letGo, reached } = holdSaves();
    const saving = post("fileName=Box.lyl", { body: await packageBytes("two, longer"), revision: first });
    await reached;
    for (const query of ["fileName=Box.lyl", "fileName=Box.lyl&moveTo=Ziel", "fileName=Box.lyl&renameFileTo=Kiste"]) {
      const response = await post(query, { revision: first, ...(query.includes("&") ? {} : { body: await packageBytes("three") }) });
      expect([query, response.status, await errorOf(response)]).toEqual([query, 409, BUSY]);
    }
    letGo();
    expect((await saving).status).toBe(200);
    expect((await fs.readdir(root)).sort()).toEqual(["Box.lyl", "Ziel"]);
  });
});

describe("gp33-16: which file a name means is asked of the lock, not guessed from two looks", () => {
  it("does not write over a second design that was away for a moment", async (context) => {
    if (!(await mindsCase(root))) context.skip();
    await fs.writeFile(path.join(root, "box.lyl"), "mine");
    await fs.writeFile(path.join(root, "Box.lyl"), "theirs");
    const revision = (await list()).projects.find((project) => project.fileName === "box.lyl")!.revision;
    const other = path.join(root, "Box.lyl");
    const stat = fs.stat.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, "stat").mockImplementation((async (...args: unknown[]) => {
      const found = await stat(...args);
      if (String(args[0]) === other) await fs.unlink(other).catch(() => undefined);
      return found;
    }) as unknown as typeof fs.stat);
    afterListingOf(root, async () => {
      await fs.writeFile(other, "theirs, again");
      await fs.writeFile(`${other}.lock`, "somebody");
    });
    const response = await post("fileName=box.lyl&renameFileTo=Box", { revision });
    expect(response.status).toBe(409);
    expect(await text("Box.lyl")).toMatch(/^theirs/);
    expect(await text("box.lyl")).toBe("mine");
  });

  it.skipIf(!hasPhp)("store.php neither", async (context) => {
    if (!(await mindsCase(root))) context.skip();
    await fs.writeFile(path.join(root, "box.lyl"), "mine");
    await fs.writeFile(path.join(root, "Box.lyl"), "theirs");
    const { status } = php(`
      function hooked_file_exists($path) { $found = file_exists($path); if (basename($path) === 'Box.lyl') @unlink($path); return $found; }
      function hooked_scandir($folder) { $listed = @scandir($folder); file_put_contents("$folder/Box.lyl", 'theirs, again'); file_put_contents("$folder/Box.lyl.lock", 'somebody'); return $listed; }
      $_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = '"' . revision_for(regular_file_stat("$root{$sep}box.lyl")) . '"';
      handle_rename_file($root, $root, 'Box');`, ["file_exists", "scandir"]);
    expect(status).toBe(409);
    expect(await text("box.lyl")).toBe("mine");
  });

  it("says that a design is gone, not that somebody is at it, when it was opened as Box.LYL", async () => {
    const response = await post("fileName=Box.LYL", { body: await packageBytes(), revision: "5-1" });
    expect([response.status, await errorOf(response)]).toEqual([409, "The shared project no longer exists. Save it under a different name."]);
  });
});

describe("gp33-16: a design from before the rename that changes while it is being saved back", () => {
  it("is not removed with what it holds now", async () => {
    await fs.writeFile(path.join(root, "Old.skf"), "the old one");
    const revision = (await list()).projects[0].revision;
    const rename = fs.rename.bind(fs);
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      await rename(from, to);
      if (String(to) === path.join(root, "Old.lyl")) await fs.writeFile(path.join(root, "Old.skf"), "changed on another computer");
    });
    const response = await post("fileName=Old.skf", { body: await packageBytes(), revision });
    expect(response.status).toBe(200);
    expect(await text("Old.skf")).toBe("changed on another computer");
    vi.mocked(fs.rename).mockRestore();
  });

  it("still goes when nothing changed it", async () => {
    await fs.writeFile(path.join(root, "Old.skf"), "the old one");
    const response = await post("fileName=Old.skf", { body: await packageBytes(), revision: (await list()).projects[0].revision });
    expect(response.status).toBe(200);
    expect((await fs.readdir(root)).filter((name) => !name.startsWith("."))).toEqual(["Old.lyl"]);
  });

  it("keeps its picture and its description when it cannot be removed itself", async () => {
    for (const server of hasPhp ? ["node", "php"] : ["node"]) {
      for (const name of ["Old.lyl", ".thumbnails"]) await fs.rm(path.join(root, name), { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
      await fs.writeFile(path.join(root, "Old.skf"), "the old one");
      await fs.mkdir(path.join(root, ".thumbnails"), { recursive: true });
      const revision = (await list()).projects[0].revision;
      for (const ending of ["png", "txt"]) await fs.writeFile(path.join(root, ".thumbnails", `Old.skf.${revision}.${ending}`), "its own");
      if (server === "node") {
        const unlink = fs.unlink.bind(fs);
        vi.spyOn(fs, "unlink").mockImplementation(async (target) => {
          if (String(target).endsWith("Old.skf")) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
          return unlink(target);
        });
        expect((await post("fileName=Old.skf", { body: await packageBytes(), revision })).status).toBe(200);
        vi.mocked(fs.unlink).mockRestore();
      } else {
        php(`function hooked_unlink($path) { return basename($path) !== 'Old.skf' && @unlink($path); }
          remove_replaced_file($root, 'Old.skf', regular_file_stat("$root{$sep}Old.skf")); echo '{}';`, ["unlink"]);
      }
      expect([server, (await fs.readdir(path.join(root, ".thumbnails"))).sort()]).toEqual([server, [`Old.skf.${revision}.png`, `Old.skf.${revision}.txt`]]);
    }
  });

  it.skipIf(!hasPhp)("nor by store.php", async () => {
    await fs.writeFile(path.join(root, "Old.skf"), "changed");
    await fs.writeFile(path.join(root, "Same.skf"), "the same");
    php(`remove_replaced_file($root, 'Old.skf', ['size' => 3, 'mtime' => 5]);
      remove_replaced_file($root, 'Same.skf', regular_file_stat("$root{$sep}Same.skf")); echo '{}';`);
    expect(await fs.readdir(root)).toEqual(["Old.skf"]);
  });
});

describe("gp33-16: putting a finished design in place on a slow machine", () => {
  it("is tried a few times however long each try takes", async () => {
    await fs.writeFile(path.join(root, "box.lyl"), "before");
    const revision = (await list()).projects[0].revision;
    const rename = fs.rename.bind(fs);
    const now = Date.now.bind(Date);
    let tries = 0;
    vi.spyOn(Date, "now").mockImplementation(() => now() + tries * 2000);
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (String(to) === path.join(root, "box.lyl") && (tries += 1) <= 2) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
      return rename(from, to);
    });
    expect((await post("fileName=box.lyl", { body: await packageBytes(), revision })).status).toBe(200);
    expect(tries).toBe(3);
  });

  it.skipIf(!hasPhp)("in store.php as well", async () => {
    await fs.writeFile(path.join(root, "box.lyl"), "before");
    await fs.writeFile(path.join(root, "new"), "after");
    const { answer } = php(`$GLOBALS['tries'] = 0;
      function hooked_microtime($float) { return 1000.0 + 2 * $GLOBALS['tries']; }
      function hooked_rename($from, $to) { return ++$GLOBALS['tries'] > 2 && rename($from, $to); }
      put_in_place("$root{$sep}new", "$root{$sep}box.lyl", revision_for(regular_file_stat("$root{$sep}box.lyl"))); echo json_encode(['tries' => $GLOBALS['tries']]);`, ["microtime", "rename"]);
    expect(answer).toEqual({ tries: 3 });
    expect(await text("box.lyl")).toBe("after");
  });
});

describe("gp33-16: only the spelling of a name changes", () => {
  it("keeps the picture and the description, on a disk that minds case and on one that does not", async () => {
    for (const folder of ["wie-er-ist", "mit-schreibweise"]) {
      await fs.mkdir(path.join(root, folder));
      if (folder === "mit-schreibweise" && !(await mindsCase(path.join(root, folder)))) continue;
      const saved = await saveWhole(folder, "box.lyl");
      const renamed = await post(`path=${folder}&fileName=box.lyl&renameFileTo=Box`, { revision: await revisionOf(saved) });
      expect(renamed.status).toBe(200);
      const listed = await (await GET(new Request(url(`path=${folder}`)))).json() as { projects: Array<{ fileName: string; description?: string; thumbnailUrl?: string }> };
      expect(listed.projects.map((project) => [project.fileName, project.description, Boolean(project.thumbnailUrl)])).toEqual([["Box.lyl", "for the workshop", true]]);
      expect((await fs.readdir(path.join(root, folder, ".thumbnails"))).every((name) => name.startsWith("Box.lyl."))).toBe(true);
    }
  });

  it("does not take a second design made in that moment for the same file", async (context) => {
    if (!(await mindsCase(root))) context.skip();
    await fs.writeFile(path.join(root, "box.lyl"), "mine");
    const { projects } = await (await GET(new Request(url("")))).json() as { projects: Array<{ revision: string }> };
    // It appears at the first look at what is there: the folder's listing, or the lock beside the new name.
    const makeTheirs = () => fs.writeFile(path.join(root, "Box.lyl"), "theirs");
    afterListingOf(root, makeTheirs);
    const readFile = fs.readFile.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, "readFile").mockImplementation((async (...args: unknown[]) => {
      const read = await readFile(...args).then((value) => () => value, (error) => () => { throw error; });
      if (String(args[0]) === path.join(root, "Box.lyl.lock")) await makeTheirs();
      return read();
    }) as unknown as typeof fs.readFile);
    const response = await post("fileName=box.lyl&renameFileTo=Box", { revision: projects[0].revision });
    expect(response.status).toBe(409);
    expect(await fs.readFile(path.join(root, "Box.lyl"), "utf8")).toBe("theirs");
    expect(await fs.readFile(path.join(root, "box.lyl"), "utf8")).toBe("mine");
  });
});

describe.skipIf(!hasPhp)("gp33-16: a copy made by store.php", () => {
  it("does not write over a design of its name that appeared while it was being made", async () => {
    await fs.writeFile(path.join(root, "box.lyl"), "mine");
    const { status } = php(`function hooked_copy($from, $to) { file_put_contents(dirname($to) . '/Kopie.lyl', 'theirs'); return copy($from, $to); }
      $_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = '"' . revision_for(regular_file_stat("$root{$sep}box.lyl")) . '"';
      handle_copy($root, $root, 'Kopie');`, ["copy"]);
    expect([status, await text("Kopie.lyl"), (await fs.readdir(root)).sort()]).toEqual([409, "theirs", ["Kopie.lyl", "box.lyl"]]);
  });
});
