import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

describe("Audit gp7-04: IndexedDB open/read hang prevention", () => {
  it("openProjectShapesConnection in page.tsx waits for a blocked database, then gives up and closes a late connection", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/app/page.tsx"), "utf8");
    const start = source.indexOf("function openProjectShapesConnection()");
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, start + 2200);
    expect(body).toContain("request.onblocked");
    expect(body).toContain("PROJECT_SHAPES_BLOCKED_WAIT_MS");
    expect(body).toContain("if (gaveUp) request.result.close()");
  });

  it("storedProjectPackage in SafeModeErrorBoundary.tsx handles onblocked and transaction.onabort", () => {
    const source = readFileSync(resolve(process.cwd(), "apps/web/src/components/SafeModeErrorBoundary.tsx"), "utf8");
    const start = source.indexOf("async function storedProjectPackage(");
    expect(start).toBeGreaterThan(-1);
    const end = source.indexOf("function saveBytes", start);
    const body = source.slice(start, end);
    expect(body).toContain("request.onblocked");
    expect(body).toContain("transaction.onabort");
  });
});
