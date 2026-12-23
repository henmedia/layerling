import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/shared-projects/route";
import { foldTyped } from "@/lib/commandSearch";

/* The search through the whole store folds what is typed as the start page does, in the Node route and in store.php. */
const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
let root = "";
let previous: string | undefined;

function phpHere() {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

/** Runs code after store.php's functions, without the part that answers a request. */
function php(code: string) {
  const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8").replace(/\r\n/g, "\n");
  const cut = source.indexOf("// --------------------------------------------------------------------- entry");
  expect(cut).toBeGreaterThan(0);
  return JSON.parse(execFileSync("php", [], { input: `${source.slice(0, cut)}\n${code}`, encoding: "utf8" }));
}

type Found = { projects: Array<{ name: string }>; folders: Array<{ name: string }> };
const names = (found: Found) => [...found.folders, ...found.projects].map((entry) => entry.name).sort();
const node = async (term: string) => names((await (await GET(new Request(`http://localhost/api/shared-projects?search=${encodeURIComponent(term)}`))).json()) as Found);

// Small letters only: a PHP without mbstring, as on some computers, lowers no Cyrillic letter.
const EXPECTED: Array<[string, string[]]> = [
  ["обєкт", ["об’єкт 1", "об'єкт 2"]],
  ["об'єкт", ["об’єкт 1", "об'єкт 2"]],
  ["обʼєкт", ["об’єкт 1", "об'єкт 2"]],
  ["гратки", ["ґратки"]],
  ["l'angle", ["boîte d’angle, l’angle"]],
  ["langle", []],
];

describe("gp33-06: the store's search folds what is typed", () => {
  beforeEach(async () => {
    previous = process.env[ENV];
    root = await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp33-06-"));
    process.env[ENV] = root;
    await fs.mkdir(path.join(root, "ґратки"));
    for (const name of ["об’єкт 1", "об'єкт 2", "boîte d’angle, l’angle", "Box"]) await fs.writeFile(path.join(root, `${name}.lyl`), "x");
  });
  afterEach(async () => {
    if (previous === undefined) delete process.env[ENV];
    else process.env[ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("in the Node route", async () => {
    for (const [term, wanted] of EXPECTED) expect(await node(term), term).toEqual([...wanted].sort());
    expect(await node(" ОБ’ЄКТ ")).toEqual(await node("обєкт"));
    expect(await node("Ґратки")).toEqual(["ґратки"]);
  });

  it.runIf(phpHere())("in store.php, letter for letter the same folding", () => {
    for (const [term, wanted] of EXPECTED) expect(names(php(`search_store(${JSON.stringify(root).replace(/\$/g, "\\$")}, ${JSON.stringify(term)});`) as Found), term).toEqual([...wanted].sort());
    const texts = ["Об’єкт", "об'єкт", "звʼязка", "зв'", "зв' x", "Ґанок ґ", "'Куб'", "l’arête", "rock'n'roll", "‘Größe’", "円柱", "أسطوانة", "", "'", "зв'\u00a0x", "зв’\ufeff"];
    expect(php(`echo json_encode(array_map('fold_typed', json_decode(${JSON.stringify(JSON.stringify(texts))}, true)), JSON_UNESCAPED_UNICODE);`)).toEqual(texts.map(foldTyped));
    // A name that is not valid UTF-8 stays as it is instead of becoming empty.
    expect(php(`echo json_encode(bin2hex(fold_typed("a\\xff'")));`)).toBe("61ff27");
    // Eight starts of PHP: seconds on a busy machine.
  }, 30_000);
});
