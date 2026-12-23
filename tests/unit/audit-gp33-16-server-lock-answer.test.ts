import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

/*
 * store.php said "being changed by someone else" as well when it could not create the lock at all, because the folder
 * is not writable. Whoever set the server up looked for another person instead of the folder's rights.
 */

let root = "";
const hasPhp = (() => {
  try {
    execFileSync("php", ["-v"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

/** What acquire_lock of store.php answers for this file: its error, or "taken". */
function lockAnswer(file: string) {
  const source = readFileSync(path.join(process.cwd(), "apps/web/public/store.php"), "utf8");
  const code = `acquire_lock(${JSON.stringify(file.replace(/\\/g, "/"))}); echo json_encode(['error' => 'taken']);`;
  const input = `${source.slice(0, source.indexOf("// --------------------------------------------------------------------- entry"))}\n${code}`;
  const output = execFileSync("php", [], { input, encoding: "utf8", timeout: 60_000 });
  return (JSON.parse(output.slice(output.indexOf("{"))) as { error: string }).error;
}

beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "layerling-gp33-16-lock-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 }));

describe.skipIf(!hasPhp)("gp33-16: what store.php answers when it gets no lock", () => {
  it("names the folder when no lock can be created in it", () => {
    // A name longer than any disk takes stands in for a folder without the right to write, which a test cannot make everywhere.
    expect(lockAnswer(path.join(root, `${"x".repeat(300)}.lyl`))).toBe("The store folder is not writable by the web server");
  }, 90_000);

  it("does so for the place of a folder too: every change in a folder asks for that lock now", () => {
    expect(lockAnswer(path.join(root, `.${"x".repeat(300)}.dir`))).toBe("The store folder is not writable by the web server");
  }, 90_000);

  it("does not blame the rights when somebody has just removed the folder, nor somebody who is at the design", () => {
    expect(lockAnswer(path.join(root, "gone", "box.lyl"))).toBe("That folder is not on the server");
  }, 90_000);

  it("still names somebody else while there is a lock, and takes a free one", () => {
    writeFileSync(path.join(root, "box.lyl.lock"), "somebody");
    expect(lockAnswer(path.join(root, "box.lyl"))).toBe("This shared project is currently being changed by someone else");
    expect(readFileSync(path.join(root, "box.lyl.lock"), "utf8")).toBe("somebody");
    expect(lockAnswer(path.join(root, "lid.lyl"))).toBe("taken");
    expect(existsSync(path.join(root, "box.lyl.lock"))).toBe(true);
  }, 90_000);
});
