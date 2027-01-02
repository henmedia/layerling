import { AsyncLocalStorage } from "node:async_hooks";
import { execFileSync } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, promises as fs, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { itOfPart } from "./partOfTests";
import { DELETE, POST } from "@/app/api/shared-projects/route";
import { exportLylProject } from "@/lib/lylProject";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A folder of the store is removed, renamed or moved while somebody saves, renames or moves in it. Two real requests
 * run on one store: the first is held before one of its calls to the disk, the second then goes so many calls far, the
 * first goes on for so many calls more or to its end, then the second ends, then the first. Every place to hold them is tried, through the Node route and, where a PHP is
 * installed, through store.php.
 *
 * Whatever the turns: the store ends as if the two had come one after the other, and each answer says what happened.
 * So no design is lost, no folder comes back empty, no lock and no half file stays.
 */

const SHARED_PROJECTS_ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const BUSY = "This shared project is currently being changed by someone else";
const GONE = "That folder is not on the server";
const ENTRY_MARK = "// --------------------------------------------------------------------- entry";

/** Paths under the store and what is in them; null is a folder. */
type Files = Record<string, string | null>;
type Deed = {
  name: string;
  query: string;
  php: string;
  method: "DELETE" | "POST";
  /** The design whose revision the request sends along. */
  design?: string;
  body?: () => FormData;
  /** What the deed makes of the store, or null where it cannot be done. */
  model: (files: Files) => Files | null;
};
type Told = { status: number; error?: string };
/** Calls of the first, of the second, and of the first again before the second ends. */
type Turns = [number, number, number];
/** What turns gave, how many calls each of the two made in the last of them, and before which call the first took its lock. */
type Played = { runs: Run[]; calls: [number, number]; lock: number };
type Run = { turns: Turns; first: Told; second: Told; after: Files };

let root = "";
let previous: string | undefined;
let design = new Uint8Array();

const inStore = (name: string) => path.join(root, ...name.split("/"));
const isIn = (name: string, folder: string) => name === folder || name.startsWith(`${folder}/`);

function lay(files: Files, stale: string[] = []) {
  for (const name of readdirSync(root)) rmSync(path.join(root, name), { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(content === null ? inStore(name) : path.dirname(inStore(name)), { recursive: true });
    if (content !== null) writeFileSync(inStore(name), content);
  }
  for (const name of stale) utimesSync(inStore(name), new Date(Date.now() - 120_000), new Date(Date.now() - 120_000));
}

function snapshot(folder = root, prefix = ""): Files {
  const found: Files = {};
  for (const name of readdirSync(folder)) {
    const full = path.join(folder, name);
    if (lstatSync(full).isDirectory()) Object.assign(found, { [prefix + name]: null }, snapshot(full, `${prefix}${name}/`));
    else found[prefix + name] = readFileSync(full, "latin1");
  }
  return found;
}

/** Every folder and file, a picture without the revision in its name, a saved design and its picture by a word. */
function plain(files: Files, aside: string[] = []) {
  const found: Files = {};
  for (const [name, content] of Object.entries(files)) {
    if ((name.endsWith(".thumbnails") && content === null) || aside.includes(name)) continue;
    for (let at = path.posix.dirname(name); at !== "."; at = path.posix.dirname(at)) if (!at.endsWith(".thumbnails")) found[at] = null;
    found[name.replace(/\.[0-9a-f]+-[0-9a-f]+\.(png|txt)$/, ".#.$1")] = content === null ? null : content.startsWith("PK") ? "saved" : content.startsWith("\x89PNG") ? "saved picture" : content;
  }
  return Object.fromEntries(Object.entries(found).sort(([one], [other]) => (one < other ? -1 : 1)));
}

// ---------------------------------------------------------------- the deeds

const moved = (files: Files, from: string, to: string) => {
  const names = Object.keys(files);
  if (!names.includes(from) || names.includes(to) || (to.includes("/") && !names.includes(path.posix.dirname(to)))) return null;
  return Object.fromEntries(Object.entries(files).map(([name, content]) => [isIn(name, from) ? to + name.slice(from.length) : name, content]));
};
const movedDesign = (files: Files, from: string, to: string) => {
  const after = moved(files, from, to);
  const pictures = (name: string) => `${path.posix.dirname(name)}/.thumbnails/${path.posix.basename(name)}.#.`;
  return after && Object.fromEntries(Object.entries(after).map(([name, content]) => [name.startsWith(pictures(from)) ? pictures(to) + name.slice(pictures(from).length) : name, content]));
};
const without = (files: Files, folder: string) => Object.fromEntries(Object.entries(files).filter(([name]) => !isIn(name, folder)));

const removeAll = (folder: string): Deed => ({
  name: `remove ${folder}`, method: "DELETE", query: `path=${folder}&deleteFolder=1&recursive=1`, php: `handle_delete_folder($root, resolve_folder($root, '${folder}'), true);`,
  model: (files) => (folder in files ? without(files, folder) : null),
});
const removeEmpty = (folder: string): Deed => ({
  name: `remove the empty ${folder}`, method: "DELETE", query: `path=${folder}&deleteFolder=1`, php: `handle_delete_folder($root, resolve_folder($root, '${folder}'), false);`,
  model: (files) => (folder in files && !Object.keys(files).some((name) => name.startsWith(`${folder}/`) && name[folder.length + 1] !== ".") ? without(files, folder) : null),
});
const renameFolder = (folder: string, name: string): Deed => ({
  name: `rename ${folder} to ${name}`, method: "POST", query: `path=${folder}&renameTo=${name}`, php: `handle_rename_folder($root, resolve_folder($root, '${folder}'), '${name}');`,
  model: (files) => moved(files, folder, path.posix.join(path.posix.dirname(folder), name)),
});
const moveFolder = (folder: string, target: string): Deed => ({
  name: `move ${folder} into ${target}`, method: "POST", query: `path=${folder}&moveFolderTo=${target}`, php: `handle_move_folder($root, resolve_folder($root, '${folder}'), '${target}');`,
  model: (files) => moved(files, folder, `${target}/${path.posix.basename(folder)}`),
});
/** The folder something lies in, as a request names it: "" is the store itself. */
const parentOf = (name: string) => name.slice(0, Math.max(0, name.lastIndexOf("/")));
const makeFolder = (name: string): Deed => ({
  name: `make ${name}`, method: "POST", query: `path=${parentOf(name)}&folder=${path.posix.basename(name)}`,
  php: `handle_create_folder($root, resolve_folder($root, '${parentOf(name)}'), '${path.posix.basename(name)}');`,
  model: (files) => ((parentOf(name) === "" || parentOf(name) in files) && !(name in files) ? { ...files, [name]: null } : null),
});
const renameDesign = (name: string, to: string): Deed => ({
  name: `rename the design ${name}`, method: "POST", design: name, query: `path=${path.posix.dirname(name)}&fileName=${path.posix.basename(name)}&renameFileTo=${to}`,
  php: `handle_rename_file($root, resolve_folder($root, '${path.posix.dirname(name)}'), '${to}');`,
  model: (files) => movedDesign(files, name, `${path.posix.dirname(name)}/${to}.lyl`),
});
const moveDesign = (name: string, target: string): Deed => ({
  name: `move the design ${name} into ${target}`, method: "POST", design: name, query: `path=${path.posix.dirname(name)}&fileName=${path.posix.basename(name)}&moveTo=${target}`,
  php: `handle_move($root, resolve_folder($root, '${path.posix.dirname(name)}'), '${target}');`,
  model: (files) => movedDesign(files, name, `${target}/${path.posix.basename(name)}`),
});
const save = (name: string): Deed => ({
  name: `save ${name}`, method: "POST", query: `path=${path.posix.dirname(name)}&fileName=${path.posix.basename(name)}`, php: "",
  body: () => {
    const form = new FormData();
    form.append("project", new Blob([design.slice().buffer as ArrayBuffer]), "project.lyl");
    form.append("thumbnail", new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1])]), "picture.png");
    form.append("description", "for the workshop");
    return form;
  },
  model: (files) => {
    if (!(path.posix.dirname(name) in files) || name in files) return null;
    const picture = `${path.posix.dirname(name)}/.thumbnails/${path.posix.basename(name)}.#.`;
    return { ...files, [name]: "saved", [`${picture}png`]: "saved picture", [`${picture}txt`]: "for the workshop" };
  },
});

/** "the design!" is 11 bytes long, b in the name of its picture. */
const STORE: Files = {
  "Voll/a/Box.lyl": "the design!", "Voll/a/.thumbnails/Box.lyl.b-1.png": "its picture", "Voll/a/.thumbnails/Box.lyl.b-1.txt": "its description",
  "Ziel/x.lyl": "there before", "Leer/.hidden": "hidden",
};

// ---------------------------------------------------------------- two requests taking turns, in Node

const DISK = ["readdir", "lstat", "stat", "realpath", "rename", "unlink", "rmdir", "mkdir", "copyFile", "readFile", "writeFile", "open", "link", "rm"] as const;

class Player {
  count = 0;
  lock = 0;
  limit = Infinity;
  running = 0;
  waiting: Array<() => void> = [];
  told: Told | null = null;
  private reached: () => void = () => undefined;

  async turn<T>(call: () => Promise<T>): Promise<T> {
    this.count += 1;
    if (this.count > this.limit) await new Promise<void>((resolve) => { this.waiting.push(resolve); this.look(); });
    this.running += 1;
    try {
      return await call();
    } finally {
      this.running -= 1;
      this.look();
    }
  }

  /** Held before every call it still has: nothing of it is under way any more. */
  look() {
    setImmediate(() => { if (this.told || (this.waiting.length > 0 && this.running === 0)) this.reached(); });
  }

  /** Goes on until the call after number `limit`, or the end. */
  async go(limit: number) {
    if (this.told) return;
    this.limit = limit;
    const held = new Promise<void>((resolve) => { this.reached = resolve; });
    const waiting = this.count <= limit ? this.waiting.splice(0) : [];
    for (const goOn of waiting) goOn();
    this.look();
    await held;
  }
}

const player = new AsyncLocalStorage<Player>();

async function throughNode(files: Files, stale: string[], one: Deed, other: Deed, turns: Turns[]): Promise<Played> {
  let late = 0;
  const now = Date.now.bind(Date);
  const wait = globalThis.setTimeout;
  vi.spyOn(Date, "now").mockImplementation(() => now() + late);
  // Waiting costs no time here: the clock goes on instead, and ten times as far, so that it is asked less often.
  vi.spyOn(globalThis, "setTimeout").mockImplementation(((action: () => void, time?: number, ...rest: unknown[]) => {
    if (!player.getStore()) return wait(action, time, ...rest);
    late += 10 * (time ?? 0);
    return setImmediate(action);
  }) as unknown as typeof setTimeout);
  for (const name of DISK) {
    const original = (fs[name] as (...args: unknown[]) => Promise<unknown>).bind(fs);
    vi.spyOn(fs, name).mockImplementation(((...args: unknown[]) => {
      const who = player.getStore();
      if (who && !who.lock && name === "open" && args[1] === "wx") who.lock = who.count + 1;
      return who ? who.turn(() => original(...args)) : original(...args);
    }) as never);
  }
  const start = (deed: Deed) => {
    const who = new Player();
    const stat = deed.design ? statSync(inStore(deed.design)) : null;
    const revision = stat ? `${stat.size.toString(16)}-${Math.round(stat.mtimeMs * 1000).toString(16)}` : "";
    const request = new Request(`http://localhost/api/shared-projects?${deed.query}`, { method: deed.method, headers: { Origin: "http://localhost", ...(revision ? { "If-Match": `"${revision}"` } : {}) }, body: deed.body?.() });
    who.limit = 0;
    void player.run(who, async () => {
      const response = await { DELETE, POST }[deed.method](request);
      who.told = { status: response.status, error: (await response.json() as { error?: string }).error };
      who.look();
    });
    return who;
  };
  const runs: Run[] = [];
  let calls: [number, number] = [0, 0];
  let lock = 0;
  for (const [n, k, m] of turns) {
    lay(files, stale);
    late = 0;
    const [first, second] = [start(one), start(other)];
    await first.go(n);
    await second.go(k);
    await first.go(n + m);
    await second.go(Infinity);
    await first.go(Infinity);
    calls = [first.count, second.count];
    lock = first.lock;
    runs.push({ turns: [n, k, m], first: first.told!, second: second.told!, after: snapshot() });
  }
  vi.restoreAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  return { runs, calls, lock };
}

// ---------------------------------------------------------------- and in store.php

const hasPhp = (() => {
  try {
    return execFileSync("php", ["-r", "echo class_exists('Fiber') ? 'yes' : 'no';"], { encoding: "utf8" }).trim() === "yes";
  } catch {
    return false;
  }
})();

/** The functions of store.php with some of PHP's own replaced by `step_<name>`, without what runs at once. */
function storePhp(calls: string[]) {
  let source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  source = source.slice(0, source.indexOf(ENTRY_MARK));
  for (const name of calls) source = source.replace(new RegExp(`(?<![\\w$>])@?${name}\\(`, "g"), `step_${name}(`);
  return source;
}

/** The same in one PHP: each request is a fiber, its calls to the disk go through `step`, and its answer ends it. */
async function throughPhp(files: Files, stale: string[], one: Deed, other: Deed, turns: Turns[]): Promise<Played> {
  const calls = ["scandir", "lstat", "stat", "realpath", "rename", "unlink", "rmdir", "mkdir", "copy", "link", "is_dir", "is_file", "is_link", "file_exists", "filemtime", "filesize", "file_get_contents", "file_put_contents", "fopen"];
  const source = storePhp([...calls, "usleep", "microtime"]).replace("function send_json(", "function original_send_json(");
  const given = JSON.stringify({ files, stale, turns, deeds: [one, other].map(({ query, php, design: name }) => ({ query, php, design: name })) });
  const code = `
    ${calls.map((name) => `function step_${name}(...$given) { ${name === "fopen" ? "lock_seen($given[1]); " : ""}step(); return @${name}(...$given); }`).join("\n")}
    function lock_seen(string $mode): void { global $playing; if ($playing !== null && !$playing->lock && $mode === 'x') $playing->lock = $playing->count + 1; }
    function step_usleep($time) { $GLOBALS['late'] += $time / 1e5; } function step_microtime($float) { return microtime(true) + $GLOBALS['late']; }
    class Answered extends Exception { public $answer; }
    function send_json(array $payload, int $status = 200, array $headers = []): void { $done = new Answered('', $status); $done->answer = $payload; throw $done; }
    class Player { public $count = 0; public $lock = 0; public $limit = 0; public $told; public $own; public $fiber;
      function __construct(array $deed, string $root) {
        parse_str($deed['query'], $get); $revision = isset($deed['design']) ? revision_for(regular_file_stat("$root/" . $deed['design'])) : '';
        $this->own = [[], [], $get, '"' . $revision . '"'];
        $this->fiber = new Fiber(function () use ($deed, $root) {
          try { eval($deed['php']); } catch (Answered $done) { $this->told = ['status' => $done->getCode(), 'error' => $done->answer['error'] ?? null]; }
          foreach ($GLOBALS['store_cleanup'] as $path) step_unlink($path); // what a request does when it ends
          foreach (array_keys($GLOBALS['store_locks']) as $lock) release_lock($lock);
        });
      }
      function go(int $limit): void { global $playing; $this->limit = $limit; $playing = $this;
        [$GLOBALS['store_locks'], $GLOBALS['store_cleanup'], $_GET, $_SERVER['HTTP_IF_MATCH']] = $this->own; clearstatcache(true);
        while (!$this->fiber->isTerminated() && $this->count <= $limit) $this->fiber->isStarted() ? $this->fiber->resume() : $this->fiber->start();
        $this->own = [$GLOBALS['store_locks'], $GLOBALS['store_cleanup'], $_GET, $_SERVER['HTTP_IF_MATCH']]; $playing = null; }
    }
    $playing = null; $late = 0;
    function step(): void { global $playing; if ($playing !== null && ++$playing->count > $playing->limit) Fiber::suspend(); }
    function clear(string $folder): void { foreach (array_diff(scandir($folder), ['.', '..']) as $name) { $full = "$folder/$name"; if (is_dir($full)) { clear($full); rmdir($full); } else unlink($full); } }
    function snap(string $folder, string $prefix = ''): array { $found = []; foreach (array_diff(scandir($folder), ['.', '..']) as $name) { $full = "$folder/$name";
      if (is_dir($full)) $found = $found + [$prefix . $name => null] + snap($full, "$prefix$name/"); else $found[$prefix . $name] = file_get_contents($full); } return $found; }
    $given = json_decode(stream_get_contents(STDIN), true);
    $root = realpath(${JSON.stringify(root.replace(/\\/g, "/"))}); $runs = []; $calls = [0, 0]; $lock = 0;
    foreach ($given['turns'] as [$n, $k, $m]) {
      clearstatcache(true); clear($root); $late = 0;
      foreach ($given['files'] as $name => $content) { $made = $content === null ? "$root/$name" : dirname("$root/$name"); if (!is_dir($made)) mkdir($made, 0777, true); if ($content !== null) file_put_contents("$root/$name", $content); }
      foreach ($given['stale'] as $name) touch("$root/$name", time() - 120);
      clearstatcache(true);
      $first = new Player($given['deeds'][0], $root); $second = new Player($given['deeds'][1], $root);
      $first->go($n); $second->go($k); $first->go($n + $m); $second->go(1000000); $first->go(1000000);
      $calls = [$first->count, $second->count]; $lock = $first->lock; clearstatcache(true);
      $runs[] = ['turns' => [$n, $k, $m], 'first' => $first->told, 'second' => $second->told, 'after' => (object) snap($root)];
    }
    echo json_encode(['runs' => $runs, 'calls' => $calls, 'lock' => $lock]);`;
  const script = path.join(root, "..", `${path.basename(root)}.php`);
  writeFileSync(script, `${source}\n${code}`);
  try {
    return JSON.parse(execFileSync("php", ["-d", "display_errors=1", script], { input: given, encoding: "utf8", timeout: 150_000, maxBuffer: 256 * 1024 * 1024 })) as Played;
  } finally {
    rmSync(script, { force: true });
  }
}

// ---------------------------------------------------------------- what has to hold

/** One after the other, in either order: the ends the store may have when just these answers say "done". */
function ends(files: Files, stale: string[], one: Deed, other: Deed, first: boolean, second: boolean) {
  const start = plain(files, stale);
  const orders = first && second ? [[one, other], [other, one]] : [[...(first ? [one] : []), ...(second ? [other] : [])]];
  return orders.map((deeds) => deeds.reduce<Files | null>((at, deed) => at && deed.model(at), start)).filter((end) => end !== null).map((end) => JSON.stringify(plain(end)));
}

async function takeTurns(through: typeof throughNode, files: Files, stale: string[], one: Deed, other: Deed) {
  const all = 1_000_000;
  // How many calls each of them makes alone, before the other one starts.
  const { calls: [alone], lock } = await through(files, stale, one, other, [[all, 0, 0]]);
  expect(lock).toBeGreaterThan(1);
  const others = (await through(files, stale, other, one, [[all, 0, 0]])).calls[0];
  const turns: Turns[] = [];
  if (ALL_TURNS) {
    for (let n = 0; n <= alone; n += 1) for (const k of [...Array(others).keys(), all]) turns.push(...[1, 2, 3, 5, 8, all].map((m): Turns => [n, k, m]));
  } else {
    // Five calls further each time, and in between somewhere else in the second one.
    for (let n = 0; n <= alone; n += 5) turns.push([n, all, all], [n, 1 + ((n * 5) % others), all]);
    // Just after its lock, where some have only a few calls left.
    for (let n = lock; n <= lock + 8; n += 1) turns.push([n, all, all]);
    // The narrowest place: the first has looked and is about to lock, the second may be anywhere, the first locks.
    for (let k = 1; k < others; k += 1) turns.push([lock - 1, k, 1 + (k % 2)]);
  }
  const { runs } = await through(files, stale, one, other, turns);
  const seen = new Set<string>();
  for (const { turns: [n, k, m], first, second, after } of runs) {
    const at = `${one.name} held before call ${n + 1} and after ${m} more, ${other.name} before call ${k + 1}: ${first.status} ${first.error ?? ""}, ${second.status} ${second.error ?? ""}`;
    for (const told of [first, second]) if (told.status >= 300) expect([at, [404, 409].includes(told.status)]).toEqual([at, true]);
    // The lock of a dead request may be there at the end or not.
    const [allowed, found] = [ends(files, stale, one, other, first.status < 300, second.status < 300), plain(after, stale)];
    if (!allowed.includes(JSON.stringify(found))) expect([at, found]).toEqual([at, allowed.map((end) => JSON.parse(end) as Files)]);
    seen.add(`${first.status}/${second.status}`);
  }
  expect(runs.length).toBeGreaterThan(4);
  return seen;
}

/** GP33_ALL_TURNS=1 tries every call of the one with every call of the other: a good while. */
const ALL_TURNS = Boolean(process.env.GP33_ALL_TURNS);

/** The tests of one of the two servers. Each has a file of its own, so that the two run side by side. */
export function testFolderTurns(server: "the Node route" | "store.php", starts?: readonly number[]) {
  vi.setConfig({ testTimeout: 180_000, hookTimeout: 30_000 });
  beforeAll(async () => {
    const box = { id: "box-1", name: "Box", kind: "box", x: 0, y: 0, z: 0, size: 20, width: 20, depth: 10, height: 5, rotation: 0, color: "#d84a3a" } as WorkplaneShape;
    design = new Uint8Array(await exportLylProject({ projectId: "p1", projectName: "Box", createdAt: 1, modifiedAt: 1, shapes: [box], history: [], historyIndex: 0, assets: [], compressionLevel: 1 }));
  });

  beforeEach(() => {
    previous = process.env[SHARED_PROJECTS_ENV];
    root = mkdtempSync(path.join(os.tmpdir(), "layerling-gp33-16-turns-"));
    process.env[SHARED_PROJECTS_ENV] = root;
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (previous === undefined) delete process.env[SHARED_PROJECTS_ENV];
    else process.env[SHARED_PROJECTS_ENV] = previous;
    rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
  });

  describe(`gp33-16: a folder and somebody at work in it, turn by turn in ${server}`, () => {
    const [through, installed] = server === "store.php" ? [throughPhp, hasPhp] : [throughNode, true];
    const runIt = starts ? itOfPart(starts) : it;
    const run = installed ? runIt : it.skip;
    const node = server === "the Node route" ? runIt : it.skip;

    const pairs: Array<[Deed, Deed, Files?, string[]?]> = [
      [removeAll("Voll"), renameDesign("Voll/a/Box.lyl", "Kiste")],
      [renameFolder("Voll", "Neu"), renameDesign("Voll/a/Box.lyl", "Kiste")],
      [moveFolder("Voll/a", "Ziel"), moveDesign("Voll/a/Box.lyl", "Ziel")],
      [renameFolder("Voll", "Neu"), moveDesign("Ziel/x.lyl", "Voll/a")],
      [removeEmpty("Leer"), makeFolder("Leer/Neu")],
      [removeEmpty("Leer"), moveFolder("Voll/a", "Leer")],
      [renameFolder("Voll", "Neu"), makeFolder("Voll/Neu")],
      [renameFolder("Voll", "Neu"), makeFolder("Neu"), { "Voll/x.lyl": "there before" }],
      [renameFolder("Voll", "Neu"), removeAll("Voll")],
      [moveFolder("Voll", "Ziel"), moveFolder("Ziel", "Voll")],
      [moveFolder("Voll", "Ziel"), removeAll("Ziel")],
      // The locks of two requests that died, which both of them have to take over first.
      [removeAll("Voll"), renameDesign("Voll/a/Box.lyl", "Kiste"), { ...STORE, ".Voll.dir.lock": "died", "Voll/a/Box.lyl.lock": "died" }, [".Voll.dir.lock", "Voll/a/Box.lyl.lock"]],
    ];
    for (const [one, other, files = STORE, stale = []] of pairs) {
      run(`${one.name} / ${other.name}${stale.length ? ", with dead locks" : ""}`, async () => {
        const seen = [...await takeTurns(through, files, stale, one, other), ...await takeTurns(through, files, stale, other, one)];
        // Each of them comes first at times.
        expect(seen.some((told) => /^20[01]\/40[49]$/.test(told)) && seen.some((told) => /^40[49]\/20[01]$/.test(told))).toBe(true);
      });
    }

    for (const one of [removeAll("Voll"), renameFolder("Voll", "Neu"), moveFolder("Voll", "Ziel"), removeEmpty("Leer")]) {
      node(`${one.name} / a save into it, with its picture and its description`, async () => {
        const other = save(one.query.includes("Leer") ? "Leer/Deckel.lyl" : "Voll/a/Deckel.lyl");
        await takeTurns(through, STORE, [], one, other);
        await takeTurns(through, STORE, [], other, one);
      });
    }

    run("answers plainly when nobody else is there", async () => {
      const nobody = makeFolder("Weg/Neu");
      for (const deed of [removeAll("Voll"), renameFolder("Voll", "Neu"), moveFolder("Voll", "Ziel"), removeEmpty("Leer"), makeFolder("Leer/Neu"), renameDesign("Voll/a/Box.lyl", "Kiste"), moveDesign("Voll/a/Box.lyl", "Ziel")]) {
        const { runs: [only] } = await through(STORE, [], deed, nobody, [[1_000_000, 0, 0]]);
        expect([deed.name, only.first.status, only.second.status, plain(only.after)]).toEqual([deed.name, deed.name.startsWith("make") ? 201 : 200, 404, plain(deed.model(plain(STORE))!)]);
      }
      const { runs: [gone] } = await through(STORE, [], removeEmpty("Weg"), removeEmpty("Voll"), [[1_000_000, 0, 0]]);
      expect([gone.first, gone.second]).toEqual([{ status: 404, error: GONE }, { status: 409, error: "That folder is not empty" }]);
      expect(plain(gone.after)).toEqual(plain(STORE));
    });

    run("does not count a lock as a file of the folder, and minds no lock but its own", async () => {
      const busy = { ...STORE, "Leer/Box.lyl.lock": "somebody" };
      const minded = async (files: Files, stale: string[], deed: Deed) => {
        const { runs: [{ first, after }] } = await through(files, stale, deed, makeFolder("Weg/Neu"), [[1_000_000, 0, 0]]);
        return [first.status, first.error ?? null, Object.keys(after).some((name) => name.startsWith("Leer"))];
      };
      expect(await minded(busy, [], removeEmpty("Leer"))).toEqual([409, BUSY, true]);
      expect(await minded(busy, ["Leer/Box.lyl.lock"], removeEmpty("Leer"))).toEqual([200, null, false]);
      // Another program's: one more file of the folder, and it goes with it when the folder is to go with all it holds.
      expect(await minded({ ...STORE, "Leer/yarn.lock": "of another program" }, [], removeEmpty("Leer"))).toEqual([409, "That folder is not empty", true]);
      expect(await minded({ ...STORE, "Leer/yarn.lock": "of another program" }, [], removeAll("Leer"))).toEqual([200, null, false]);
    });
  });
}
