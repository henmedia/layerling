import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { writeServerBackup } from "@/lib/backupDownload";
import { MESSAGES_DE } from "@/lib/messages.de";
import { MESSAGES_EN } from "@/lib/messages.en";

describe("audit gp-21: server backup truncation notice", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns truncated: true when the server listing payload reports truncated", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("all=1")) {
        return new Response(JSON.stringify({
          enabled: true,
          truncated: true,
          emptyFolders: [],
          projects: [{ fileName: "a.lyl", name: "Alpha" }],
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }
      return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);

    const added: string[] = [];
    const writer = { add: (name: string) => added.push(name), finish: () => new Uint8Array() };
    const result = await writeServerBackup(writer as never, "design", () => undefined);
    expect(result).toEqual({ count: 1, skipped: [], truncated: true });
    expect(added).toEqual(["Alpha.lyl"]);
  });

  it("returns truncated: false when the server listing payload is complete", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({
      enabled: true,
      truncated: false,
      emptyFolders: [],
      projects: [],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const writer = { add: () => undefined, finish: () => new Uint8Array() };
    const result = await writeServerBackup(writer as never, "design", () => undefined);
    expect(result).toEqual({ count: 0, skipped: [], truncated: false });
  });

  it("wires notice.backupTruncated in page.tsx and defines German/English messages", () => {
    const pageSource = readFileSync(
      fileURLToPath(new URL("../../apps/web/src/app/page.tsx", import.meta.url)),
      "utf8",
    );
    expect(pageSource).toContain('t("notice.backupTruncated")');
    expect(MESSAGES_DE["notice.backupTruncated"]).toMatch(/^Die Sicherung ist unvollständig:/);
    expect(MESSAGES_EN["notice.backupTruncated"]).toContain("incomplete");
  });
});
