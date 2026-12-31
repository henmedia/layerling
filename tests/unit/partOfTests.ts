import { it as every } from "vitest";

/*
 * A test file runs in one worker, its tests one after the other: one of five minutes kept a whole run waiting while the
 * other workers had nothing left. Such a file keeps its tests in a "*.cases.ts" and is run by a few small "*.partN.test.ts",
 * which say which part they are before they load it. A part is a stretch of the tests in their order, so that each still
 * comes after the one it always came after: some meet what the page of the test before had left waiting.
 */

/**
 * Vitest's `it` that takes the tests of this file's part only. `starts`: the number of the first test of each part, the
 * first being 1; a row of `it.each` counts as a test, and the last part goes to the end, so a new test is always in one.
 * The tests of the other parts are skipped, not left out: vitest takes a `describe` without any test for a mistake.
 */
export function itOfPart(starts: readonly number[]): typeof every {
  const part = (globalThis as { testPart?: number }).testPart;
  if (starts[0] !== 1 || starts.some((start, at) => at > 0 && start <= starts[at - 1])) throw new Error("The parts have to begin at test 1 and go up");
  if (!part || !(part in [0, ...starts])) throw new Error(`There is no part ${part} of ${starts.length}`);
  let count = 0;
  const mine = () => {
    count += 1;
    return count >= starts[part - 1] && count < (starts[part] ?? Infinity);
  };
  const one = (name: string, optionsOrRun: unknown, runOrTimeout?: unknown) => {
    const target = mine() ? every : every.skip;
    if (typeof optionsOrRun === "function") target(name, optionsOrRun as () => void | Promise<void>, runOrTimeout as number | undefined);
    else target(name, optionsOrRun as object, runOrTimeout as () => void | Promise<void>);
  };
  const each = (rows: readonly unknown[]) => (name: string, optionsOrRun: unknown, runOrTimeout?: unknown) => {
    // Row by row, so the number of the row ("%#" from 0, "%$" from 1) is put in here; "%%" stays the sign itself.
    rows.forEach((row, index) => {
      const title = typeof name === "string" ? name.replace(/%%|%#|%\$/g, (sign) => (sign === "%%" ? sign : String(sign === "%#" ? index : index + 1))) : name;
      const target = (mine() ? every : every.skip).each([row]);
      if (typeof optionsOrRun === "function") target(title, optionsOrRun as (...row: unknown[]) => void | Promise<void>, runOrTimeout as number | undefined);
      else target(title, optionsOrRun as object, runOrTimeout as (...row: unknown[]) => void | Promise<void>);
    });
  };
  return Object.assign(one, { each }) as unknown as typeof every;
}
