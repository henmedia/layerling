import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE, GET, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A file name on Linux has 255 bytes at most, and a Chinese, Japanese or Thai character takes three. The hidden file a
 * save is first written to added up to 42 to the design's name, so from about 70 such characters no save went through.
 * There is no Linux here: the disk of the Node route is made to refuse what Linux refuses, and of store.php the names
 * it asks the disk for are measured.
 */

vi.setConfig({ testTimeout: 60_000, hookTimeout: 30_000 });

const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const ENTRY_MARK = "// --------------------------------------------------------------------- entry";
const LIMIT = 255;
const DAY = 24 * 60 * 60 * 1000;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
/** 73 characters, 219 bytes: with its ending and a picture's revision it still fits. */
const LONG = "\u9f7f\u8f6e\u7bb1".repeat(24) + "\u7532";
const COPY = `${LONG.slice(1)}\u4e59`;
const bytesOf = (name: string) => Buffer.byteLength(name, "utf8");

let root = "";
let previous: string | undefined;
/** Every name the Node route has asked the disk for. */
let asked: string[] = [];

const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

beforeEach(async () => {
  previous = process.env[ENV];
  root = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp34-63-")));
  process.env[ENV] = root;
  asked = [];
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  for (const step of ["open", "writeFile", "copyFile", "link", "rename"] as const) {
    const real = fs[step].bind(fs) as (...args: unknown[]) => Promise<unknown>;
    vi.spyOn(fs, step).mockImplementation((async (...args: unknown[]) => {
      for (const file of args.slice(0, ["copyFile", "link", "rename"].includes(step) ? 2 : 1)) {
        const name = path.basename(String(file));
        asked.push(name);
        if (bytesOf(name) > LIMIT) throw Object.assign(new Error(`ENAMETOOLONG: name too long, ${step}`), { code: "ENAMETOOLONG" });
      }
      return real(...args);
    }) as never);
  }
});
afterEach(async () => {
  vi.restoreAllMocks();
  if (previous === undefined) delete process.env[ENV];
  else process.env[ENV] = previous;
  await fs.rm(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});

const design = async () => new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Inside", createdAt: 1, modifiedAt: 1, shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
const url = (query: Record<string, string>) => `http://localhost/api/shared-projects?${new URLSearchParams(query)}`;
const headers = (revision?: string) => new Headers({ Origin: "http://localhost", ...(revision ? { "If-Match": `"${revision}"` } : {}) });
const post = async (query: Record<string, string>, body?: BodyInit, revision?: string) => {
  const response = await POST(new Request(url(query), { method: "POST", headers: headers(revision), body }));
  return { status: response.status, ...(await response.json() as { error?: string; project?: { fileName: string; revision: string; thumbnailUrl?: string | null; description?: string }; file?: { fileName: string } }) };
};
const withPicture = async (fileName: string) => {
  const form = new FormData();
  form.append("project", new Blob([await design()]), "design.lyl");
  form.append("thumbnail", new Blob([PNG], { type: "image/png" }), "design.png");
  form.append("description", "two parts");
  return post({ fileName }, form);
};
const temporaries = () => [...new Set(asked.filter((name) => name.endsWith(".tmp")))];

/** Runs PHP behind the functions of store.php, `hooked` calling `hooked_<name>` instead (as in audit-gp33-16-server-files). */
function php(code: string, hooked: string[] = []) {
  let source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  source = source.slice(0, source.indexOf(ENTRY_MARK));
  for (const name of hooked) source = source.replace(new RegExp(`(?<![\\w$>])@?${name}\\(`, "g"), `hooked_${name}(`);
  return JSON.parse(execFileSync("php", ["-d", "display_errors=1"], { input: `${source}\n$root = realpath(${JSON.stringify(root.replace(/\\/g, "/"))});\n${code}`, encoding: "utf8", timeout: 60_000 }));
}

describe("gp34-63: a long name in signs of three bytes on a disk with 255 bytes for a name", () => {
  it("is saved with its picture and description, saved again, copied and exported under the name it always had", async () => {
    expect([LONG.length, bytesOf(`${LONG}.lyl`), bytesOf(`.${LONG}.lyl.`) + 40 > LIMIT]).toEqual([73, 223, true]);
    const first = await withPicture(LONG);
    expect([first.status, first.error, first.project?.fileName, first.project?.description]).toEqual([201, undefined, `${LONG}.lyl`, "two parts"]);
    expect(first.project?.thumbnailUrl).toBeTruthy();
    const again = await post({ fileName: `${LONG}.lyl` }, await design(), first.project!.revision);
    expect([again.status, again.project?.fileName]).toEqual([200, `${LONG}.lyl`]);
    const copy = await post({ fileName: `${LONG}.lyl`, copyTo: COPY }, undefined, again.project!.revision);
    expect([copy.status, copy.project?.fileName]).toEqual([201, `${COPY}.lyl`]);
    const png = await post({ exportFile: `${LONG}.png` }, PNG);
    expect([png.status, png.file?.fileName]).toEqual([201, `${LONG}.png`]);
    // One for each of the three saves, the picture and the copy, all of them their own, and none left behind.
    expect(temporaries()).toHaveLength(5);
    expect(temporaries().every((name) => name.startsWith(".") && bytesOf(name) <= LIMIT)).toBe(true);
    expect((await fs.readdir(root)).sort()).toEqual([".thumbnails", `${LONG}.lyl`, `${LONG}.png`, `${COPY}.lyl`].sort());
    const listed = await (await GET(new Request(url({})))).json() as { projects: Array<{ fileName: string }> };
    expect(listed.projects.map((project) => project.fileName).sort()).toEqual([`${LONG}.lyl`, `${COPY}.lyl`].sort());
  });

  it("two saves at once do not meet in one hidden file", async () => {
    const answers = await Promise.all([post({ fileName: LONG }, await design()), post({ fileName: COPY }, await design())]);
    expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
    expect(temporaries()).toHaveLength(2);
    expect(new Set(temporaries().map((name) => name.split(".")[1])).size).toBe(2);
  });

  it("a short name keeps the hidden name it had, up to the last byte that fits", async () => {
    // 209 bytes and ".lyl": with the dots and the longest id exactly 255.
    const fits = `${"\u9f7f".repeat(69)}ab`;
    for (const [name, kept] of [["Box", true], [fits, true], [`${fits}c`, false]] as const) {
      asked = [];
      expect((await post({ fileName: name }, await design())).status).toBe(201);
      const [hidden] = temporaries();
      expect([name, hidden.startsWith(`.${name}.lyl.`), bytesOf(hidden) <= LIMIT]).toEqual([name, kept, true]);
      if (name === fits) expect(bytesOf(hidden)).toBe(LIMIT);
    }
  });

  it("what a request that died has left goes after a day, by either server, and nobody else's does", async () => {
    await post({ fileName: LONG }, await design());
    const start = temporaries()[0].replace(/[^.]+\.tmp$/, "");
    await post({ fileName: COPY }, await design());
    const other = temporaries()[1];
    const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
    const dead = [`${start}${uuid}.tmp`, `${start}0123456789abcdef.tmp`, `.${LONG}.lyl.0123456789abcdef.tmp`];
    const kept = [other, `${start}1${uuid.slice(1)}.tmp`, `${start}notes.tmp`, `${start}${uuid}.lyl`];
    for (const server of hasPhp ? ["node", "php"] : ["node"]) {
      for (const name of [...dead, ...kept]) {
        await fs.writeFile(path.join(root, name), "half");
        if (name !== kept[1]) await fs.utimes(path.join(root, name), new Date(Date.now() - DAY - 3_600_000), new Date(Date.now() - DAY - 3_600_000));
      }
      if (server === "php") php(`remove_dead_uploads($root, ${JSON.stringify(`${LONG}.lyl`)}); echo 'true';`);
      else {
        const stat = await fs.stat(path.join(root, `${LONG}.lyl`));
        const revision = `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}`;
        expect((await DELETE(new Request(url({ fileName: `${LONG}.lyl` }), { method: "DELETE", headers: headers(revision) }))).status).toBe(200);
      }
      expect([server, (await fs.readdir(root)).filter((name) => name.startsWith(".") && name !== ".thumbnails").sort()]).toEqual([server, [...kept].sort()]);
    }
  });

  it.skipIf(!hasPhp)("store.php asks the disk for no longer name either, and for the same as the Node route", async () => {
    // Its id is shorter: four characters more until a save was too long there. A picture, with its revision, no longer
    // fits at that length under any hidden name, so this one is saved without.
    const longer = `${LONG}${LONG.slice(0, 4)}`;
    expect(bytesOf(`.${longer}.lyl.`) + 16 + 4).toBeGreaterThan(LIMIT);
    await fs.writeFile(path.join(root, "received"), await design());
    await fs.writeFile(path.join(root, "picture"), PNG);
    // Runs one request and tells every name it wanted from the disk.
    const run = (code: string) => php(`$names = [];
      function hooked_rename($from, $to) { array_push($GLOBALS['names'], basename($from), basename($to)); return @rename($from, $to); }
      function hooked_copy($from, $to) { $GLOBALS['names'][] = basename($to); return @copy($from, $to); }
      function hooked_file_put_contents($to, $bytes) { $GLOBALS['names'][] = basename($to); return @file_put_contents($to, $bytes); }
      function hooked_is_uploaded_file($path) { return true; }
      function hooked_move_uploaded_file($from, $to) { $GLOBALS['names'][] = basename($to); return @copy($from, $to); }
      $_SERVER['HTTP_HOST'] = 'localhost'; $_SERVER['HTTP_ORIGIN'] = 'http://localhost';
      register_shutdown_function(static function (): void { $answer = json_decode(ob_get_clean(), true); echo json_encode(['status' => http_response_code() ?: 200, 'answer' => $answer, 'names' => $GLOBALS['names']]); });
      ob_start();
      ${code}`, ["rename", "copy", "file_put_contents", "is_uploaded_file", "move_uploaded_file"]) as { status: number; answer: { error?: string; project?: { fileName: string }; file?: { fileName: string } }; names: string[] };
    const fileName = JSON.stringify(`${LONG}.lyl`);
    const saved = run(`$_GET['fileName'] = ${fileName};
      $_POST['description'] = 'two parts';
      $_FILES = ['project' => ['error' => 0, 'tmp_name' => "$root/received"], 'thumbnail' => ['error' => 0, 'tmp_name' => "$root/picture"]];
      handle_save($root, $root);`);
    expect([saved.answer.error, saved.answer.project?.fileName]).toEqual([undefined, `${LONG}.lyl`]);
    const copied = run(`$_GET['fileName'] = ${fileName}; $_SERVER['HTTP_IF_MATCH'] = '"' . revision_for(regular_file_stat($root . '/' . $_GET['fileName'])) . '"';
      handle_copy($root, $root, ${JSON.stringify(COPY)});`);
    expect([copied.answer.error, copied.answer.project?.fileName]).toEqual([undefined, `${COPY}.lyl`]);
    // Without a picture an upload in parts needs a description, whose own name does not fit either: it is left out.
    const bare = run(`$_GET['fileName'] = ${JSON.stringify(longer)}; $_FILES = ['project' => ['error' => 0, 'tmp_name' => "$root/received"]]; $_POST['description'] = 'x';
      handle_save($root, $root);`);
    expect([bare.answer.error, bare.answer.project?.fileName]).toEqual([undefined, `${longer}.lyl`]);
    const names = [...saved.names, ...copied.names, ...bare.names.filter((name) => !name.endsWith(".txt"))];
    const hidden = [...new Set(names.filter((name) => name.endsWith(".tmp")))];
    expect(hidden).toHaveLength(4);
    expect(names.filter((name) => bytesOf(name) > LIMIT)).toEqual([]);
    await fs.rm(path.join(root, `${LONG}.lyl`));
    await post({ fileName: LONG }, await design());
    expect(hidden[0].split(".")[1]).toBe(temporaries()[0].split(".")[1]);
  });
});
