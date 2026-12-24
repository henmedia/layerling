import { execFileSync } from "node:child_process";
import { promises as fs, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET } from "@/app/api/shared-projects/route";
import { designMatchesQuery, designQuery, nameMatchesQuery } from "@/lib/designSearch";

/*
 * An umlaut or accent is one sign, or a letter and its mark: file names from a Mac can hold the second, a keyboard types
 * the first. Both look the same, but a design called one way was not found when it was typed the other way.
 */

const ENV = "LAYERLING_SHARED_PROJECTS_DIR";
const ONE = "Gehäuse für Café".normalize("NFC");
const TWO = ONE.normalize("NFD");
let root = "";
let previous: string | undefined;

/** The way to a PHP that can bring both to one form (the extension intl), built in or beside it; null without one. */
const phpWithIntl = [[], ["-d", "extension=intl"]].find((options) => {
  try {
    return execFileSync("php", [...options, "-r", "echo class_exists('Normalizer') ? 'yes' : 'no';"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }) === "yes";
  } catch {
    return false;
  }
}) ?? null;

function searchInPhp(options: string[], term: string) {
  const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8").replace(/\r\n/g, "\n");
  const functions = source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"));
  return JSON.parse(execFileSync("php", options, { input: `${functions}\nsearch_store(${JSON.stringify(root)}, ${JSON.stringify(term)});`, encoding: "utf8" }));
}

type Found = { projects: Array<{ name: string }>; folders: Array<{ name: string }> };
const names = (found: Found) => [...found.folders, ...found.projects].map((entry) => entry.name).sort();

describe("gp34-63: the search finds a name however its umlauts are written", () => {
  beforeEach(async () => {
    previous = process.env[ENV];
    root = (await fs.mkdtemp(path.join(os.tmpdir(), "layerling-gp34-63-"))).replace(/\\/g, "/");
    process.env[ENV] = root;
    await fs.mkdir(path.join(root, `${TWO} 1`));
    await fs.writeFile(path.join(root, `${TWO} 2.lyl`), "x");
    await fs.writeFile(path.join(root, `${ONE} 3.lyl`), "x");
    await fs.writeFile(path.join(root, "Gehause.lyl"), "x");
  });
  afterEach(async () => {
    if (previous === undefined) delete process.env[ENV];
    else process.env[ENV] = previous;
    await fs.rm(root, { recursive: true, force: true });
  });

  it("on the start page, in names and descriptions", () => {
    expect(TWO).not.toBe(ONE);
    for (const [name, typed] of [[ONE, TWO], [TWO, ONE], [ONE, ONE], [TWO, TWO]]) {
      expect(nameMatchesQuery(name, designQuery(typed.split(" ")[0]))).toBe(true);
      expect(designMatchesQuery({ name: "Box", description: `print: ${name}` }, designQuery(typed.toUpperCase()))).toBe(true);
    }
    expect(nameMatchesQuery("Gehause", designQuery(ONE.slice(0, 7)))).toBe(false);
  });

  it("in the Node route", async () => {
    for (const typed of [ONE, TWO]) {
      const response = await GET(new Request(`http://localhost/api/shared-projects?search=${encodeURIComponent(typed)}`));
      expect(names(await response.json() as Found)).toEqual([`${TWO} 1`, `${TWO} 2`, `${ONE} 3`].sort());
    }
  });

  it.skipIf(!phpWithIntl)("in store.php where PHP can tell", () => {
    for (const typed of [ONE, TWO]) expect(names(searchInPhp(phpWithIntl!, typed) as Found)).toEqual([`${TWO} 1`, `${TWO} 2`, `${ONE} 3`].sort());
  }, 30_000);
});
