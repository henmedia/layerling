import { afterEach, describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/project-thumbnail/route";

const SAME_ORIGIN = {
  Origin: "https://projects.example.test",
  "Sec-Fetch-Site": "same-origin",
  "Content-Type": "application/json",
};

const VALID_PNG_BYTES = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
const VALID_PNG_DATA_URL = `data:image/png;base64,${VALID_PNG_BYTES.toString("base64")}`;
const TEST_PROJECT_ID = "audit-gp20-10-thumb-test";

afterEach(async () => {
  await DELETE(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
    method: "DELETE",
    headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
  }));
});

describe("audit gp20-10: project-thumbnail route", () => {
  it("returns 400 instead of 500 for JSON null and non-object request bodies", async () => {
    for (const raw of ["null", "[]", "123", "\"hello\"", "{bad-json"]) {
      const response = await POST(new Request("https://projects.example.test/api/project-thumbnail", {
        method: "POST",
        headers: SAME_ORIGIN,
        body: raw,
      }));
      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toEqual({ error: "Invalid thumbnail request" });
    }
  });

  it("handles repeated valid POST, GET, and repeated DELETE cleanly", async () => {
    const body = JSON.stringify({ projectId: TEST_PROJECT_ID, dataUrl: VALID_PNG_DATA_URL });
    const post1 = await POST(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: SAME_ORIGIN,
      body,
    }));
    expect(post1.status).toBe(200);
    const data1 = await post1.json() as { version: number };
    expect(typeof data1.version).toBe("number");

    const post2 = await POST(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: SAME_ORIGIN,
      body,
    }));
    expect(post2.status).toBe(200);

    const get1 = await GET(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(get1.status).toBe(200);
    expect(get1.headers.get("content-type")).toBe("image/png");
    expect(get1.headers.get("cache-control")).toBe("no-store");
    expect(get1.headers.get("x-content-type-options")).toBe("nosniff");
    expect(Buffer.from(await get1.arrayBuffer())).toEqual(VALID_PNG_BYTES);

    const del1 = await DELETE(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
      method: "DELETE",
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(del1.status).toBe(200);
    await expect(del1.json()).resolves.toEqual({ deleted: true });

    const del2 = await DELETE(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
      method: "DELETE",
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(del2.status).toBe(200);
    await expect(del2.json()).resolves.toEqual({ deleted: true });

    const getAfter = await GET(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
      headers: { Origin: "https://projects.example.test", "Sec-Fetch-Site": "same-origin" },
    }));
    expect(getAfter.status).toBe(404);
  });

  it("rejects cross-site requests and malformed PNG payloads", async () => {
    const crossSiteGet = await GET(new Request(`https://projects.example.test/api/project-thumbnail?projectId=${TEST_PROJECT_ID}`, {
      headers: { "Sec-Fetch-Site": "cross-site" },
    }));
    expect(crossSiteGet.status).toBe(403);

    const nonPng = await POST(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: SAME_ORIGIN,
      body: JSON.stringify({
        projectId: TEST_PROJECT_ID,
        dataUrl: `data:image/png;base64,${Buffer.from("not-a-png-file").toString("base64")}`,
      }),
    }));
    expect(nonPng.status).toBe(400);

    const oversized = await POST(new Request("https://projects.example.test/api/project-thumbnail", {
      method: "POST",
      headers: { ...SAME_ORIGIN, "Content-Length": String(20 * 1024 * 1024) },
      body: "{}",
    }));
    expect(oversized.status).toBe(413);
  });
});
