import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import { acquireStoreLock, releaseStoreLocks } from "@/lib/storeLock";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * What a request does to the disk around a folder or a design when the disk, a program beside it or an earlier request
 * that died gets in the way: in the Node route and, where a PHP is installed, in store.php.
 */

vi.setConfig({ testTimeout: 90_000, hookTimeout: 30_000 });

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const BUSY = "This shared project is currently being changed by someone else";
const GONE = "That folder is not on the server";
const TAKEN = "A project of that name is already in that folder";
const ENTRY_MARK = "// --------------------------------------------------------------------- entry";
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;

let root = "";
let previous: string | undefined;

const packageBytes = async () =>
  new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Box", createdAt: Date.UTC(2026, 10, 1), modifiedAt: Date.UTC(2026, 10, 1), shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
const url = (query: string) => `http://localhost/api/shared-projects?${query}`;
const headers = (revision?: string) => new Headers({ Origin: "http://localhost", ...(revision ? { "If-Match": `"${revision}"` } : {}) });
const post = (query: string, options: { body?: Uint8Array; revision?: string } = {}) =>
  POST(new Request(url(query), { method: "POST", headers: headers(options.revision), body: options.body ? options.body.slice().buffer as ArrayBuffer : undefined }));
const remove = (query: string, revision?: string) => DELETE(new Request(url(query), { method: "DELETE", headers: headers(revision) }));
const answerOf = async (response: Response) => [response.status, (await response.json() as { error?: string }).error ?? null];
const at = (...parts: string[]) => path.join(root, ...parts);
const text = (...parts: string[]) => fs.readFile(at(...parts), "utf8");
const there = (...parts: string[]) => fs.lstat(at(...parts)).then(() => true, () => false);
const revisionOf = async (...parts: string[]) => {
  const stat = await fs.stat(at(...parts));
  return `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
};
const failing = (code: string) => Object.assign(new Error(code), { code });

/** Lays files into the store, the folders with them; null is an empty folder. */
async function lay(files: Record<string, string | null>) {
  for (const name of await fs.readdir(root)) await fs.rm(at(name), { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  for (const [name, content] of Object.entries(files)) {
    await fs.mkdir(content === null ? at(name) : path.dirname(at(name)), { recursive: true });
    if (content !== null) await fs.writeFile(at(name), content);
  }
}
const age = (name: string, seconds: number) => fs.utimes(at(name), new Date(Date.now() - seconds * 1000), new Date(Date.now() - seconds * 1000));

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();
const servers = hasPhp ? ["the Node route", "store.php"] as const : ["the Node route"] as const;

/**
 * Runs PHP behind the functions of store.php. `hooked` names functions of PHP that store.php then calls through
 * `hooked_<name>`, which the code defines. Gives the status and the error, and what the code printed before.
 */
function php(code: string, hooked: string[] = []) {
  let source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  source = source.slice(0, source.indexOf(ENTRY_MARK));
  for (const name of hooked) source = source.replace(new RegExp(`(?<![\\w$>])@?${name}\\(`, "g"), `hooked_${name}(`);
  const work = `$root = realpath(${JSON.stringify(root.replace(/\\/g, "/"))}); $sep = DIRECTORY_SEPARATOR; $tries = 0;
    function revision_at($path) { return '"' . revision_for(regular_file_stat($path)) . '"'; }
    register_shutdown_function(static function (): void { echo "\\n#", http_response_code() ?: 200; });\n`;
  const output = execFileSync("php", ["-d", "display_errors=1"], { input: `${source}\n${work}${code}`, encoding: "utf8", timeout: 60_000 });
  const [answer, status] = output.split("\n#");
  const read = JSON.parse(answer) as Record<string, unknown> & { error?: string };
  return { read, answer: [Number(status), read.error ?? null] };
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
  root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-16-files-"));
  process.env[SHARED_PROJECTS_ENV] = root;
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
  else process.env[SHARED_PROJECTS_ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

describe("gp33-16: a download while the design is saved again", () => {
  it("is one version from its length to its last byte", async () => {
    const file = at("Box.lyl");
    await fs.writeFile(file, "the old version, which is the longer one");
    const lstat = fs.lstat.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    let swapped = false;
    vi.spyOn(fs, "lstat").mockImplementation((async (...args: unknown[]) => {
      const found = await lstat(...args);
      if (!swapped && path.resolve(String(args[0])) === path.resolve(file)) {
        swapped = true;
        await fs.writeFile(at(".next"), "the new one");
        await fs.rename(at(".next"), file);
      }
      return found;
    }) as unknown as typeof fs.lstat);
    const response = await GET(new Request(url("fileName=Box.lyl")));
    const body = await response.text();
    expect([swapped, body, response.headers.get("content-length")]).toEqual([true, "the new one", String(body.length)]);
    const listed = await (await GET(new Request(url("")))).json() as { projects: Array<{ revision: string }> };
    expect(response.headers.get("etag")).toBe(`"${listed.projects[0].revision}"`);
  });

  it("answers a request for the headers alone and closes the file, of a design and of its picture", async () => {
    await lay({ "Box.lyl": "a design", ".thumbnails/Box.lyl.8-1.png": "picture" });
    const open = fs.open.bind(fs);
    const closed: Array<ReturnType<typeof vi.spyOn>> = [];
    vi.spyOn(fs, "open").mockImplementation(async (...args: Parameters<typeof fs.open>) => {
      const handle = await open(...args);
      closed.push(vi.spyOn(handle, "close"));
      return handle;
    });
    for (const [query, length] of [["fileName=Box.lyl", "8"], ["fileName=Box.lyl&thumbnail=1", "7"]]) {
      const response = await GET(new Request(url(query), { method: "HEAD" }));
      expect([query, response.status, response.headers.get("content-length"), response.body]).toEqual([query, 200, length, null]);
    }
    expect(closed.map((close) => close.mock.calls.length)).toEqual([1, 1]);
  });

  it.skipIf(!hasPhp)("store.php measures the file it has opened, and opens plain files only", async () => {
    await fs.writeFile(at("Box.lyl"), "the old version, which is the longer one");
    const { read } = php(`function hooked_fstat($handle) { return ($GLOBALS['mode'] ?? []) + fstat($handle); }
      [$handle, $stat] = open_regular_file("$root/Box.lyl");
      file_put_contents("$root/next", "the new one");
      @rename("$root/next", "$root/Box.lyl");
      $sent = stream_get_contents($handle);
      $mode = ['mode' => 0010644];
      echo json_encode(['size' => $stat['size'], 'sent' => strlen($sent), 'none' => [open_regular_file($root), open_regular_file("$root/none.lyl"), open_regular_file("$root/Box.lyl")]]);`, ["fstat"]);
    expect(read).toEqual({ size: read.sent, sent: read.sent, none: [null, null, null] });
  });
});

describe("gp33-16: what a request that died has left of a design", () => {
  it("goes with the next save or removal of that design once it is a day old, and nothing else does", async () => {
    const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const old = [`.Box.lyl.${id}.tmp`, ".Box.lyl.0123456789abcdef.tmp"];
    const kept = [`.Box.lyl.1${id.slice(1)}.tmp`, `.Deckel.lyl.${id}.tmp`, ".Box.lyl.notes.tmp", ".Box.lyl.bak", `.Box.lyl.x.${id}.tmp`, `Box.lyl.${id}.tmp`];
    for (const doing of hasPhp ? ["save", "remove", "store.php"] : ["save", "remove"]) {
      await lay({ "Box.lyl": "a design", ...Object.fromEntries([...old, ...kept].map((name) => [name, "half"])) });
      for (const name of [...old, ...kept.slice(1)]) await age(name, 25 * 3600);
      const revision = await revisionOf("Box.lyl");
      const status = doing === "save" ? (await post("fileName=Box.lyl", { body: await packageBytes(), revision })).status
        : doing === "remove" ? (await remove("fileName=Box.lyl", revision)).status
          : php(`$_GET['fileName'] = 'Box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/Box.lyl"); handle_delete($root, $root);`).answer[0];
      expect([doing, status, (await fs.readdir(root)).filter((name) => name !== "Box.lyl").sort()]).toEqual([doing, 200, [...kept].sort()]);
    }
  });
});

describe("gp33-16: a copy whose name is the design's own in another spelling", () => {
  it("is told that the name is taken, wherever the disk takes both for one", async () => {
    // The disk of a Mac takes an umlaut in one sign and in two for the same; here the lock beside the name says so.
    const [apart, together] = ["Tu\u0308r", "T\u00fcr"];
    const readFile = fs.readFile.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, "readFile").mockImplementation(((...args: unknown[]) => readFile(String(args[0]).replace(`${together}.lyl.lock`, `${apart}.lyl.lock`), ...args.slice(1))) as unknown as typeof fs.readFile);
    for (const server of servers) {
      await lay({ [`${apart}.lyl`]: "the design" });
      const answer = server === "store.php"
        ? php(`function hooked_file_get_contents($path) { return @file_get_contents(str_replace("${together}.lyl.lock", "${apart}.lyl.lock", $path)); }
            $_GET['fileName'] = "${apart}.lyl"; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/${apart}.lyl"); handle_copy($root, $root, "${together}");`, ["file_get_contents"]).answer
        : await answerOf(await post(`fileName=${encodeURIComponent(`${apart}.lyl`)}&copyTo=${encodeURIComponent(together)}`, { revision: await revisionOf(`${apart}.lyl`) }));
      expect([server, answer, await fs.readdir(root)]).toEqual([server, [409, TAKEN], [`${apart}.lyl`]]);
    }
  });

  it("is told so for capitals too, and is made where the disk minds them", async () => {
    for (const server of servers) {
      for (const folder of ["wie-er-ist", "mit-schreibweise"]) {
        await lay({ [folder]: null });
        const minds = folder === "mit-schreibweise" ? await mindsCase(at(folder)) : await fs.access(root.toUpperCase()).then(() => false, () => true);
        await fs.writeFile(at(folder, "box.lyl"), "the design");
        const answer = server === "store.php"
          ? php(`$_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/${folder}/box.lyl"); handle_copy($root, resolve_folder($root, '${folder}'), 'Box');`).answer
          : await answerOf(await post(`path=${folder}&fileName=box.lyl&copyTo=Box`, { revision: await revisionOf(folder, "box.lyl") }));
        expect([server, folder, answer, (await fs.readdir(at(folder))).sort()]).toEqual([server, folder, ...(minds ? [[201, null], ["Box.lyl", "box.lyl"]] : [[409, TAKEN], ["box.lyl"]])]);
      }
    }
  });

  it.skipIf(!hasPhp)("does not write over a design that comes in the very last moment in store.php either", async () => {
    await lay({ "box.lyl": "mine" });
    const theirs = "{ file_put_contents(dirname($to) . '/Kopie.lyl', 'theirs');";
    const { answer } = php(`function hooked_link($from, $to) ${theirs} return @link($from, $to); } function hooked_rename($from, $to) ${theirs} return @rename($from, $to); }
      $_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/box.lyl"); handle_copy($root, $root, 'Kopie');`, ["link", "rename"]);
    expect([answer, await text("Kopie.lyl"), (await fs.readdir(root)).sort()]).toEqual([[409, TAKEN], "theirs", ["Kopie.lyl", "box.lyl"]]);
  });

  it.skipIf(!hasPhp)("is made by store.php on a disk without links as well", async () => {
    await lay({ "box.lyl": "mine" });
    const { answer } = php(`function hooked_link($from, $to) { return false; } $_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/box.lyl"); handle_copy($root, $root, 'Kopie');`, ["link"]);
    expect([answer, await text("Kopie.lyl"), (await fs.readdir(root)).sort()]).toEqual([[201, null], "mine", ["Kopie.lyl", "box.lyl"]]);
  });
});

describe("gp33-16: picture and description of a design that moves", () => {
  it("stay where they are when they cannot follow", async () => {
    for (const server of servers) {
      // A file where the picture folder should be: nothing can be put beside the design there.
      await lay({ "Von/Box.lyl": "the design!", "Von/.thumbnails/Box.lyl.b-1.png": "its picture", "Von/.thumbnails/Box.lyl.b-1.txt": "its description", "Nach/.thumbnails": "in the way" });
      const answer = server === "store.php"
        ? php(`$_GET['fileName'] = 'Box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/Von/Box.lyl"); handle_move($root, resolve_folder($root, 'Von'), 'Nach');`).answer
        : await answerOf(await post("path=Von&fileName=Box.lyl&moveTo=Nach", { revision: await revisionOf("Von", "Box.lyl") }));
      expect([server, answer, await text("Nach", "Box.lyl"), (await fs.readdir(at("Von", ".thumbnails"))).sort()]).toEqual([server, [200, null], "the design!", ["Box.lyl.b-1.png", "Box.lyl.b-1.txt"]]);
    }
  });
});

describe("gp33-16: a lock is let go", () => {
  it("also when Windows refuses for a moment, and never somebody else's", async () => {
    const lock = await acquireStoreLock(at("Box.lyl"));
    const [unlink, readFile] = [fs.unlink.bind(fs), fs.readFile.bind(fs) as (...args: unknown[]) => Promise<unknown>];
    let tries = 0;
    const refuse = <T>(call: () => Promise<T>) => ((tries += 1) <= 4 ? Promise.reject(failing(tries % 2 ? "EBUSY" : "EPERM")) : call());
    vi.spyOn(fs, "readFile").mockImplementation(((...args: unknown[]) => refuse(() => readFile(...args))) as unknown as typeof fs.readFile);
    vi.spyOn(fs, "unlink").mockImplementation((target) => refuse(() => unlink(target)));
    await releaseStoreLocks(lock);
    expect([tries > 4, await fs.readdir(root)]).toEqual([true, []]);
    const other = await acquireStoreLock(at("Box.lyl"));
    await fs.writeFile(at("Box.lyl.lock"), "somebody else");
    await releaseStoreLocks(other);
    expect(await text("Box.lyl.lock")).toBe("somebody else");
  });

  it.skipIf(!hasPhp)("in store.php as well", async () => {
    const { read } = php(`function hooked_unlink($path) { return ++$GLOBALS['tries'] % 3 === 0 && @unlink($path); } function hooked_file_get_contents($path) { return ++$GLOBALS['tries'] < 3 ? false : @file_get_contents($path); }
      release_lock(acquire_lock("$root/Box.lyl")); $left = array_diff(scandir($root), ['.', '..']);
      $other = acquire_lock("$root/Box.lyl"); file_put_contents($other, 'somebody else'); release_lock($other);
      echo json_encode(['left' => $left, 'other' => file_get_contents("$root/Box.lyl.lock")]);`, ["unlink", "file_get_contents"]);
    expect(read).toEqual({ left: [], other: "somebody else" });
  });
});

describe("gp33-16: a request that comes while a folder is being changed", () => {
  it("waits for it, and goes on or says that the folder is gone", async () => {
    await lay({ "Projekte/Teile": null, ".Projekte.dir.lock": "somebody" });
    const saving = post("path=Projekte/Teile&fileName=Box.lyl", { body: await packageBytes() });
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(await fs.readdir(at("Projekte", "Teile"))).toEqual([]);
    await fs.unlink(at(".Projekte.dir.lock"));
    expect((await saving).status).toBe(201);
    await fs.writeFile(at(".Projekte.dir.lock"), "somebody");
    const late = post("path=Projekte/Teile&fileName=Deckel.lyl", { body: await packageBytes() });
    await new Promise((resolve) => setTimeout(resolve, 300));
    await fs.rm(at("Projekte"), { recursive: true, maxRetries: 10, retryDelay: 50 });
    await fs.unlink(at(".Projekte.dir.lock"));
    expect(await answerOf(await late)).toEqual([404, GONE]);
    expect(await fs.readdir(root)).toEqual([]);
  });

  it("gives up after two seconds with nothing written, and does not mind the lock of a request that died", async () => {
    for (const server of servers) {
      await lay({ "Voll/Teile/Box.lyl": "a design", ".Voll.dir.lock": "somebody" });
      const make = async (name: string) => (server === "store.php" ? php(`handle_create_folder($root, resolve_folder($root, 'Voll/Teile'), '${name}');`).answer : answerOf(await post(`path=Voll/Teile&folder=${name}`)));
      const from = Date.now();
      expect([server, await make("Neu")]).toEqual([server, [409, BUSY]]);
      expect(Date.now() - from).toBeGreaterThan(1900);
      expect(await fs.readdir(at("Voll", "Teile"))).toEqual(["Box.lyl"]);
      await age(".Voll.dir.lock", 120);
      expect([server, await make("Neu")]).toEqual([server, [201, null]]);
    }
  });

  it("is not on the server, rather than an error or an empty list, when the folder goes in that moment", async () => {
    await lay({ Leer: null });
    const realpath = fs.realpath.bind(fs) as (...args: unknown[]) => Promise<string>;
    // Windows names a folder that is being removed like this while somebody still has it open.
    vi.spyOn(fs, "realpath").mockImplementation((async (...args: unknown[]) => {
      const found = await realpath(...args);
      return path.basename(found) === "Leer" ? "C:\\$Extend\\$Deleted\\00130000000A5C2B6D1F" : found;
    }) as unknown as typeof fs.realpath);
    expect(await answerOf(await remove("path=Leer&deleteFolder=1"))).toEqual([404, GONE]);
    vi.mocked(fs.realpath).mockRestore();
    const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, "readdir").mockImplementation((async (...args: unknown[]) => {
      if (path.basename(String(args[0])) === "Leer") await fs.rmdir(String(args[0]));
      return readdir(...args);
    }) as unknown as typeof fs.readdir);
    expect(await answerOf(await GET(new Request(url("path=Leer"))))).toEqual([404, GONE]);
    vi.mocked(fs.readdir).mockRestore();
    if (!hasPhp) return;
    await lay({ Leer: null });
    expect(php(`function hooked_scandir($folder) { if (basename($folder) === 'Leer') @rmdir($folder); return @scandir($folder); } handle_list($root, resolve_folder($root, 'Leer'));`, ["scandir"]).answer).toEqual([404, GONE]);
  });
});

describe("gp33-16: a folder that cannot go at once, or not at all", () => {
  const FULL = { "Voll/a.lyl": "the first", "Voll/b.lyl": "the second", "Voll/.thumbnails/a.lyl.9-1.png": "of the first", "Voll/.thumbnails/b.lyl.a-1.png": "of the second", "Voll/z/c.lyl": "the third" };

  it("goes at the next try when Windows holds something in it for a moment, also when it is renamed", async () => {
    for (const server of servers) {
      for (const doing of ["remove", "rename"]) {
        await lay(FULL);
        let tries = 0;
        if (server === "store.php") {
          const hold = "{ return ++$GLOBALS['tries'] % 3 === 0 &&";
          const { answer } = php(`function hooked_unlink($path) ${hold} @unlink($path); } function hooked_rmdir($path) ${hold} @rmdir($path); } function hooked_rename($from, $to) ${hold} @rename($from, $to); }
            ${doing === "remove" ? "handle_delete_folder($root, resolve_folder($root, 'Voll'), true);" : "handle_rename_folder($root, resolve_folder($root, 'Voll'), 'Neu');"}`, ["unlink", "rmdir", "rename"]);
          expect([server, doing, answer]).toEqual([server, doing, [200, null]]);
        } else {
          for (const name of ["unlink", "rmdir", "rename"] as const) {
            const original = (fs[name] as (...args: unknown[]) => Promise<void>).bind(fs);
            vi.spyOn(fs, name).mockImplementation(((...args: unknown[]) => ((tries += 1) % 3 === 0 ? original(...args) : Promise.reject(failing(tries % 3 === 1 ? "EPERM" : "EBUSY")))) as never);
          }
          expect([server, doing, await answerOf(await (doing === "remove" ? remove("path=Voll&deleteFolder=1&recursive=1") : post("path=Voll&renameTo=Neu")))]).toEqual([server, doing, [200, null]]);
          for (const name of ["unlink", "rmdir", "rename"] as const) vi.mocked(fs[name]).mockRestore();
        }
        expect([server, doing, await fs.readdir(root)]).toEqual([server, doing, doing === "remove" ? [] : ["Neu"]]);
      }
    }
  });

  it("keeps the pictures of the designs that are left, and nothing of it is hidden", async () => {
    for (const server of servers) {
      await lay(FULL);
      if (server === "store.php") {
        expect(php("function hooked_unlink($path) { return basename($path) !== 'b.lyl' && @unlink($path); } handle_delete_folder($root, resolve_folder($root, 'Voll'), true);", ["unlink"]).answer).toEqual([500, "The folder could not be removed"]);
      } else {
        const unlink = fs.unlink.bind(fs);
        vi.spyOn(fs, "unlink").mockImplementation((target) => (path.basename(String(target)) === "b.lyl" ? Promise.reject(failing("EPERM")) : unlink(target)));
        expect(await answerOf(await remove("path=Voll&deleteFolder=1&recursive=1"))).toEqual([500, "The folder could not be removed"]);
        vi.mocked(fs.unlink).mockRestore();
      }
      expect([server, await fs.readdir(root), await text("Voll", "b.lyl"), await text("Voll", ".thumbnails", "b.lyl.a-1.png")]).toEqual([server, ["Voll"], "the second", "of the second"]);
    }
  });

  it("says that it is renamed when the disk did it and reported a failure, as some network drives do", async () => {
    for (const server of servers) {
      await lay(FULL);
      if (server === "store.php") {
        expect(php("function hooked_rename($from, $to) { @rename($from, $to); return false; } handle_rename_folder($root, resolve_folder($root, 'Voll'), 'Neu');", ["rename"]).answer).toEqual([200, null]);
      } else {
        const rename = fs.rename.bind(fs);
        vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
          await rename(from, to);
          throw failing("EIO");
        });
        expect(await answerOf(await post("path=Voll&renameTo=Neu"))).toEqual([200, null]);
        vi.mocked(fs.rename).mockRestore();
      }
      expect([server, await fs.readdir(root), await text("Neu", "a.lyl")]).toEqual([server, ["Neu"], "the first"]);
    }
  });

  it("does not take a design along that somebody has put into an empty folder by hand", async () => {
    for (const server of servers) {
      await lay({ "Leer/.thumbnails/old.lyl.1-1.png": "old" });
      if (server === "store.php") {
        expect(php("function hooked_rmdir($path) { if (basename($path) === 'Leer') file_put_contents(\"$path/Neu.lyl\", 'by hand'); return @rmdir($path); } handle_delete_folder($root, resolve_folder($root, 'Leer'), false);", ["rmdir"]).answer).toEqual([409, "That folder is not empty"]);
      } else {
        const rmdir = fs.rmdir.bind(fs);
        vi.spyOn(fs, "rmdir").mockImplementation(async (folder) => {
          if (path.basename(String(folder)) === "Leer") await fs.writeFile(path.join(String(folder), "Neu.lyl"), "by hand");
          return rmdir(folder);
        });
        expect(await answerOf(await remove("path=Leer&deleteFolder=1"))).toEqual([409, "That folder is not empty"]);
        vi.mocked(fs.rmdir).mockRestore();
      }
      expect([server, await text("Leer", "Neu.lyl")]).toEqual([server, "by hand"]);
    }
  });

  it("removes a link in it without touching what it leads to", async () => {
    for (const server of servers) {
      // A lock behind the link is none of this folder's either.
      await lay({ "woanders/keep.png": "keep", "woanders/Box.lyl.lock": "somebody", "Leer/.weiter": null });
      await fs.symlink(at("woanders"), at("Leer", ".thumbnails"), "junction");
      await fs.symlink(at("woanders"), at("Leer", ".weiter", "link"), "junction");
      const answer = server === "store.php" ? php("handle_delete_folder($root, resolve_folder($root, 'Leer'), false);").answer : await answerOf(await remove("path=Leer&deleteFolder=1"));
      expect([server, answer, await there("Leer"), await text("woanders", "keep.png")]).toEqual([server, [200, null], false, "keep"]);
    }
  });
});

describe("gp33-16: what the disk refuses for a moment while a folder is being changed", () => {
  it("does not hide a save that is at work in the folder", async () => {
    for (const server of servers) {
      await lay({ "Voll/Box.lyl.lock": "somebody" });
      let tries = 0;
      if (server === "store.php") {
        expect(php("function hooked_scandir($folder, $order = 0) { return basename($folder) === 'Voll' && ++$GLOBALS['tries'] <= 2 ? false : @scandir($folder, $order); } handle_delete_folder($root, resolve_folder($root, 'Voll'), true);", ["scandir"]).answer).toEqual([409, BUSY]);
      } else {
        const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
        vi.spyOn(fs, "readdir").mockImplementation(((...args: unknown[]) => (path.basename(String(args[0])) === "Voll" && (tries += 1) <= 2 ? Promise.reject(failing("EPERM")) : readdir(...args))) as unknown as typeof fs.readdir);
        expect(await answerOf(await remove("path=Voll&deleteFolder=1&recursive=1"))).toEqual([409, BUSY]);
        vi.mocked(fs.readdir).mockRestore();
      }
      expect([server, await text("Voll", "Box.lyl.lock")]).toEqual([server, "somebody"]);
    }
  });

  it("leaves no lock behind that went along with the folder", async () => {
    for (const server of servers) {
      await lay({ "Voll/Box.lyl": "a design" });
      let tries = 0;
      // Somebody's lock comes in the last moment before the folder is renamed, and cannot be removed at the first try.
      if (server === "store.php") {
        const { answer } = php(`function hooked_rename($from, $to) { file_put_contents("$from/Box.lyl.lock", 'late'); return @rename($from, $to); }
          function hooked_unlink($path) { return (basename($path) !== 'Box.lyl.lock' || ++$GLOBALS['tries'] > 2) && @unlink($path); }
          handle_rename_folder($root, resolve_folder($root, 'Voll'), 'Neu');`, ["rename", "unlink"]);
        expect(answer).toEqual([200, null]);
      } else {
        const [rename, unlink] = [fs.rename.bind(fs), fs.unlink.bind(fs)];
        vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
          await fs.writeFile(path.join(String(from), "Box.lyl.lock"), "late");
          return rename(from, to);
        });
        vi.spyOn(fs, "unlink").mockImplementation((target) => (path.basename(String(target)) === "Box.lyl.lock" && (tries += 1) <= 2 ? Promise.reject(failing("EBUSY")) : unlink(target)));
        expect(await answerOf(await post("path=Voll&renameTo=Neu"))).toEqual([200, null]);
        vi.mocked(fs.rename).mockRestore();
        vi.mocked(fs.unlink).mockRestore();
      }
      expect([server, await fs.readdir(at("Neu"))]).toEqual([server, ["Box.lyl"]]);
    }
  });

  it("is not said to be missing when a design is there and cannot be read", async () => {
    await lay({ "Box.lyl": "a design" });
    vi.spyOn(fs, "open").mockRejectedValue(failing("EACCES"));
    expect(await answerOf(await GET(new Request(url("fileName=Box.lyl"))))).toEqual([500, "Could not read shared projects"]);
    if (hasPhp) expect(php("function hooked_fopen($path, $mode) { return false; } handle_download($root, $root, 'Box.lyl');", ["fopen"]).answer).toEqual([500, "Could not read shared projects"]);
  });
});

describe("gp33-16: only the capitals in a folder's name change", () => {
  it("works on a disk that minds them and on one that does not, and never puts it over a second folder", async () => {
    for (const server of servers) {
      const rename = async (folder: string) => (server === "store.php"
        ? php(`handle_rename_folder($root, resolve_folder($root, '${folder}/teile'), 'Teile');`).answer
        : answerOf(await post(`path=${folder}/teile&renameTo=Teile`)));
      for (const folder of ["wie-er-ist", "mit-schreibweise"]) {
        await lay({ [folder]: null });
        if (folder === "mit-schreibweise" && !(await mindsCase(at(folder)))) continue;
        await fs.mkdir(at(folder, "teile"));
        await fs.writeFile(at(folder, "teile", "Box.lyl"), "a design");
        expect([server, folder, await rename(folder), await fs.readdir(at(folder))]).toEqual([server, folder, [200, null], ["Teile"]]);
        expect(await text(folder, "Teile", "Box.lyl")).toBe("a design");
        if (folder === "wie-er-ist") continue;
        await fs.mkdir(at(folder, "teile"));
        expect([server, await rename(folder), (await fs.readdir(at(folder))).sort()]).toEqual([server, [409, "A folder of that name is already there"], ["Teile", "teile"]]);
      }
    }
  });
});

describe("gp33-16: a folder so large that the work outlasts a lock", () => {
  it("keeps its lock alive meanwhile", async () => {
    await lay({ "Voll/Box.lyl": "a design" });
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const rename = fs.rename.bind(fs);
    let seen: number[] = [];
    vi.spyOn(fs, "rename").mockImplementation(async (from, to) => {
      const lockAge = async () => Date.now() - (await fs.stat(at(".Voll.dir.lock"))).mtimeMs;
      await age(".Voll.dir.lock", 50);
      seen = [await lockAge()];
      vi.advanceTimersByTime(10_000);
      await vi.waitFor(async () => expect(await lockAge()).toBeLessThan(40_000), { timeout: 5000 });
      seen.push(await lockAge());
      return rename(from, to);
    });
    expect((await post("path=Voll&renameTo=Neu")).status).toBe(200);
    expect(seen[0]).toBeGreaterThan(40_000);
    expect(seen[1]).toBeLessThan(40_000);
    expect(vi.getTimerCount()).toBe(0);
    expect((await fs.readdir(root)).sort()).toEqual(["Neu"]);
  });

  it.skipIf(!hasPhp)("in store.php as well", async () => {
    await lay({ "Voll/a/Box.lyl": "a design", "Voll/b/Box.lyl": "a design" });
    // Every look at the clock is six seconds later than the last one.
    const { read } = php(`$late = 0; $touched = 0;
      function hooked_time() { return time() + ($GLOBALS['late'] += 6); }
      function hooked_touch($path) { $GLOBALS['touched'] += basename($path) === '.Voll.dir.lock' ? 1 : 0; return touch($path, time() + $GLOBALS['late']); }
      register_shutdown_function(static function () use ($root) { file_put_contents("$root/touched", (string) $GLOBALS['touched']); });
      handle_delete_folder($root, resolve_folder($root, 'Voll'), true);`, ["time", "touch"]);
    expect(read.deleted).toBe(true);
    expect(Number(await text("touched"))).toBeGreaterThan(0);
  });
});

describe("gp33-16: what the disk refuses for longer than a moment (Antigravity round 4)", () => {
  /** Renames Voll while the folder Voll/sub, with a lock in it, cannot be listed; `closed`: and never could be. */
  const renameUnlisted = async (server: string, closed: boolean) => {
    if (server === "store.php") {
      return php(`function hooked_scandir($folder, $order = 0) { return basename($folder) === 'sub' ? false : @scandir($folder, $order); }
        function hooked_is_readable($path) { return ${closed ? "false" : "true"}; }
        handle_rename_folder($root, resolve_folder($root, 'Voll'), 'Neu');`, ["scandir", "is_readable"]).answer;
    }
    const readdir = fs.readdir.bind(fs) as (...args: unknown[]) => Promise<unknown>;
    const access = fs.access.bind(fs);
    vi.spyOn(fs, "readdir").mockImplementation(((...args: unknown[]) => (path.basename(String(args[0])) === "sub" ? Promise.reject(failing(closed ? "EACCES" : "EPERM")) : readdir(...args))) as unknown as typeof fs.readdir);
    vi.spyOn(fs, "access").mockImplementation((target, mode) => (closed && path.basename(String(target)) === "sub" ? Promise.reject(failing("EACCES")) : access(target, mode)));
    const answer = await answerOf(await post("path=Voll&renameTo=Neu"));
    vi.mocked(fs.readdir).mockRestore();
    vi.mocked(fs.access).mockRestore();
    return answer;
  };

  it("a folder below that cannot be listed may hold a save, so the folder stays; one closed for good does not stop it", async () => {
    for (const server of servers) {
      await lay({ "Voll/sub/Box.lyl.lock": "somebody" });
      expect([server, await renameUnlisted(server, false), await there("Voll", "sub", "Box.lyl.lock")]).toEqual([server, [409, BUSY], true]);
      await lay({ "Voll/sub/x.txt": "of another program" });
      expect([server, await renameUnlisted(server, true), await fs.readdir(root)]).toEqual([server, [200, null], ["Neu"]]);
    }
  });

  it.skipIf(!hasPhp)("a lock store.php cannot look at counts as one, as in the Node route", async () => {
    const blind = (name: string) => `function hooked_lstat($path) { return basename($path) === '${name}' ? false : @lstat($path); }`;
    await lay({ "Voll/Box.lyl": "a design", "Voll/Box.lyl.lock": "somebody" });
    expect(php(`${blind("Box.lyl.lock")} handle_rename_folder($root, resolve_folder($root, 'Voll'), 'Neu');`, ["lstat"]).answer).toEqual([409, BUSY]);
    await lay({ "Voll/Box.lyl": "a design", ".Voll.dir.lock": "somebody" });
    expect(php(`${blind(".Voll.dir.lock")} handle_create_folder($root, resolve_folder($root, 'Voll'), 'Neu');`, ["lstat"]).answer).toEqual([409, BUSY]);
    expect((await fs.readdir(at("Voll"))).sort()).toEqual(["Box.lyl"]);
  });

  it.skipIf(!hasPhp)("store.php sends a design that comes, or can be opened again, in the very moment it is asked for", async () => {
    await lay({ "Box.lyl": '{"a":"design"}' });
    for (const [name, code] of [["is_file", "function hooked_is_file($path) { return ++$GLOBALS['tries'] > 1 && is_file($path); }"], ["fopen", "function hooked_fopen($path, $mode) { return ++$GLOBALS['tries'] > 2 ? @fopen($path, $mode) : false; }"]]) {
      const { read, answer } = php(`${code} handle_download($root, $root, 'Box.lyl');`, [name]);
      expect([name, answer, read.a ?? null]).toEqual([name, [200, null], "design"]);
    }
  });

  it.skipIf(!hasPhp)("store.php keeps the lock of a folder alive between the designs of one folder too", async () => {
    await lay(Object.fromEntries(Array.from({ length: 20 }, (_, index) => [`Voll/Box ${index}.lyl`, "a design"])));
    // Each design takes five seconds to go.
    const { read } = php(`$late = 0; $oldest = 0;
      function hooked_time() { return time() + $GLOBALS['late']; }
      function hooked_touch($path) { return touch($path, time() + $GLOBALS['late']); }
      function hooked_unlink($path) { global $late, $oldest, $root; if (str_ends_with($path, '.lyl')) { $late += 5; clearstatcache(true); $oldest = max($oldest, time() + $late - filemtime("$root/.Voll.dir.lock")); } return @unlink($path); }
      register_shutdown_function(static function () use ($root) { file_put_contents("$root/oldest", (string) $GLOBALS['oldest']); });
      handle_delete_folder($root, resolve_folder($root, 'Voll'), true);`, ["time", "touch", "unlink"]);
    expect(read.deleted).toBe(true);
    expect(Number(await text("oldest"))).toBeGreaterThan(0);
    expect(Number(await text("oldest"))).toBeLessThan(30);
  });

  it("lets go of the file it takes a dead lock over with, also when Windows refuses for a moment", async () => {
    for (const server of servers) {
      await lay({ "Box.lyl.lock": "died" });
      await age("Box.lyl.lock", 120);
      if (server === "store.php") {
        php(`function hooked_unlink($path) { return (!str_ends_with($path, '.takeover') || ++$GLOBALS['tries'] > 2) && @unlink($path); } release_lock(acquire_lock("$root/Box.lyl")); echo '{}';`, ["unlink"]);
      } else {
        const unlink = fs.unlink.bind(fs);
        let tries = 0;
        vi.spyOn(fs, "unlink").mockImplementation((target) => (String(target).endsWith(".takeover") && (tries += 1) <= 2 ? Promise.reject(failing("EBUSY")) : unlink(target)));
        await releaseStoreLocks(await acquireStoreLock(at("Box.lyl")));
        vi.mocked(fs.unlink).mockRestore();
      }
      expect([server, await fs.readdir(root)]).toEqual([server, []]);
    }
  });

  it.skipIf(!hasPhp)("store.php has cleared the hidden file of a copy before it answers", async () => {
    await lay({ "box.lyl": "mine" });
    const { answer } = php(`function hooked_http_response_code($status) { $GLOBALS['seen'] = array_values(array_diff(scandir($GLOBALS['root']), ['.', '..'])); return http_response_code($status); }
      register_shutdown_function(static function () use ($root) { file_put_contents("$root/seen", json_encode($GLOBALS['seen'])); });
      $_GET['fileName'] = 'box.lyl'; $_SERVER['HTTP_IF_MATCH'] = revision_at("$root/box.lyl"); handle_copy($root, $root, 'Kopie');`, ["http_response_code"]);
    expect(answer).toEqual([201, null]);
    expect((JSON.parse(await text("seen")) as string[]).filter((name) => name.endsWith(".tmp"))).toEqual([]);
  });
});

describe("gp33-16: an umlaut in one sign or in two on a disk that keeps the old spelling, as a Mac's does", () => {
  const [one, two] = ["T\u00fcr", "Tu\u0308r"];
  it("leaves the design its picture and its description when only that changes in its name", async () => {
    for (const server of servers) {
      await lay({ [`${two}.lyl`]: "the design!" });
      // A whole second, which is as fine as store.php reads it.
      await fs.utimes(at(`${two}.lyl`), 1_790_000_000, 1_790_000_000);
      const revision = await revisionOf(`${two}.lyl`);
      await fs.mkdir(at(".thumbnails"));
      const kept = ["png", "txt"].map((extension) => `${two}.lyl.${revision}.${extension}`);
      for (const name of kept) await fs.writeFile(at(".thumbnails", name), "for the workshop");
      // Whatever name is given, the disk takes the spelling it has.
      let description: unknown;
      if (server === "store.php") {
        const calls = ["file_get_contents", "fopen", "rename", "unlink", "lstat", "stat", "is_file", "is_link", "file_exists", "filemtime", "filesize"];
        const { read } = php(`${calls.map((name) => `function hooked_${name}(...$given) { return @${name}(...array_map(fn($one) => is_string($one) ? str_replace("${one}", "${two}", $one) : $one, $given)); }`).join("\n")}
          $_GET['fileName'] = "${two}.lyl"; $_SERVER['HTTP_IF_MATCH'] = '"${revision}"'; handle_rename_file($root, $root, "${one}");`, calls);
        description = (read.project as { description?: string } | undefined)?.description;
      } else {
        for (const name of ["open", "readFile", "rename", "unlink", "lstat", "stat", "access"] as const) {
          const original = (fs[name] as (...args: unknown[]) => Promise<unknown>).bind(fs);
          vi.spyOn(fs, name).mockImplementation(((...args: unknown[]) => original(...args.map((given) => (typeof given === "string" ? given.replaceAll(one, two) : given)))) as never);
        }
        const response = await post(`fileName=${encodeURIComponent(two)}.lyl&renameFileTo=${encodeURIComponent(one)}`, { revision });
        description = (await response.json() as { project?: { description?: string } }).project?.description;
        vi.restoreAllMocks();
        vi.spyOn(console, "error").mockImplementation(() => undefined);
      }
      expect([server, description, (await fs.readdir(at(".thumbnails"))).sort()]).toEqual([server, "for the workshop", kept]);
    }
  });
});
