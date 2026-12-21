import { promises as fs } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/codex-screenshot/route";

const VALID_PNG_DATA_URL = `data:image/png;base64,${Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]).toString("base64")}`;
const TEST_FILE = "audit-gp23-08-shot-test.png";

afterEach(async () => {
  await fs.rm(path.join(process.cwd(), ".codex", "screenshots", TEST_FILE), { force: true }).catch(() => undefined);
});

function localRequest(body: string) {
  return new Request("http://localhost:3000/api/codex-screenshot", {
    method: "POST",
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "sec-fetch-site": "same-origin",
      "content-type": "application/json",
    },
    body,
  });
}

describe("audit gp23-08: codex-screenshot route", () => {
  it("returns 400 instead of throwing on JSON null and non-object request bodies", async () => {
    for (const raw of ["null", "[]", "123", "\"hello\"", "true", "{bad-json"]) {
      const response = await POST(localRequest(raw) as unknown as Parameters<typeof POST>[0]);
      expect(response.status, raw).toBe(400);
      await expect(response.json()).resolves.toEqual({ error: "Invalid screenshot request." });
    }
  });

  it("still accepts valid local screenshot uploads", async () => {
    const response = await POST(
      localRequest(JSON.stringify({ dataUrl: VALID_PNG_DATA_URL, name: TEST_FILE })) as unknown as Parameters<typeof POST>[0],
    );
    expect(response.status).toBe(200);
    const body = await response.json() as { path: string; bytes: number };
    expect(body.bytes).toBe(12);
    expect(body.path.endsWith(TEST_FILE)).toBe(true);
  });
});
