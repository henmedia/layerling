import { afterEach, describe, expect, it, vi } from "vitest";
import { ATTACHMENT_LIMITS, AttachmentError, projectAttachmentFromBytes } from "@/lib/projectAttachments";
import { attachmentMcpCommand, type AttachmentMcpContext } from "@/lib/projectAttachmentsMcp";
import type { ProjectAttachment } from "@/types/layerling";

const text = (content: string) => new TextEncoder().encode(content);
const toBase64 = (content: string | Uint8Array) => Buffer.from(typeof content === "string" ? text(content) : content).toString("base64");

async function editorWith(...files: Array<[string, string]>) {
  let list: ProjectAttachment[] = [];
  for (const [name, content] of files) list.push(await projectAttachmentFromBytes(name, text(content)));
  let saves = 0;
  const context: AttachmentMcpContext = {
    attachments: () => list,
    setAttachments: (next) => {
      list = next;
      saves += 1;
    },
  };
  return {
    saves: () => saves,
    list: () => list,
    run: (action: string, params: Record<string, unknown> = {}) => attachmentMcpCommand(action, params, context) as Promise<Record<string, any>>,
  };
}

describe("Audit gp33-14: MCP add_attachment enforces per-type base64 cap before decoding", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("refuses an oversized text file (3 MB) before calling atob", async () => {
    const atobSpy = vi.spyOn(globalThis, "atob");
    const { run, saves } = await editorWith();
    // 3 MB of base64 text: well below the 32 MB PDF cap, but over the 2 MB text limit.
    const overText = "AAAA".repeat(Math.ceil((3 * 1024 * 1024) / 3));
    const err = await run("add_attachment", { name: "notes.txt", base64: overText }).catch((caught: unknown) => caught);
    expect(err).toBeInstanceOf(AttachmentError);
    expect((err as AttachmentError).problem).toBe("tooBig");
    expect((err as AttachmentError).message).toContain("2 MB");
    expect(atobSpy).not.toHaveBeenCalled();
    expect(saves()).toBe(0);
  });

  it("refuses a text file of exactly textBytes + 1 (same base64 length as textBytes, no '=' padding) before calling atob", async () => {
    const atobSpy = vi.spyOn(globalThis, "atob");
    const { run, saves } = await editorWith();
    // 2 * 1024 * 1024 = 2,097,152 bytes (mod 3 == 2 -> ends with '=').
    // 2,097,153 bytes (mod 3 == 0 -> no '=') has the exact same base64 length (2,796,204).
    const exactPlusOne = toBase64(new Uint8Array(ATTACHMENT_LIMITS.textBytes + 1).fill(0x61));
    expect(exactPlusOne.length).toBe(Math.ceil(ATTACHMENT_LIMITS.textBytes / 3) * 4);
    const err = await run("add_attachment", { name: "exact-over.md", base64: exactPlusOne }).catch((caught: unknown) => caught);
    expect(err).toBeInstanceOf(AttachmentError);
    expect((err as AttachmentError).problem).toBe("tooBig");
    expect(atobSpy).not.toHaveBeenCalled();
    expect(saves()).toBe(0);
  });

  it("refuses an oversized wrapped base64 text payload and an oversized picture before calling atob", async () => {
    const atobSpy = vi.spyOn(globalThis, "atob");
    const { run } = await editorWith();
    // Wrapped at 76 chars with newlines, over 2 MB text cap
    const line = `${"A".repeat(76)}\n`;
    const wrappedOverText = line.repeat(Math.ceil((Math.ceil(ATTACHMENT_LIMITS.textBytes / 3) * 4) / 76) + 2);
    await expect(run("add_attachment", { name: "wrapped.txt", base64: wrappedOverText })).rejects.toThrow(/larger than 2 MB/);

    // 17 MB PNG: below 32 MB PDF cap, above 16 MB picture cap
    const overPicture = "AAAA".repeat(Math.ceil((17 * 1024 * 1024) / 3));
    await expect(run("add_attachment", { name: "photo.png", base64: overPicture })).rejects.toThrow(/larger than 16 MB/);
    expect(atobSpy).not.toHaveBeenCalled();
  });

  it("refuses a taken name without replace: true before decoding base64", async () => {
    const atobSpy = vi.spyOn(globalThis, "atob");
    const { run, saves } = await editorWith(["notes.md", "existing"]);
    await expect(run("add_attachment", { name: "notes.md", base64: toBase64("new content") })).rejects.toThrow(/already attached; pass replace: true/);
    expect(atobSpy).not.toHaveBeenCalled();
    expect(saves()).toBe(0);
  });

  it("still accepts valid text at exactly textBytes (with and without line wrapping)", async () => {
    const { run, list } = await editorWith();
    const exactBytes = new Uint8Array(ATTACHMENT_LIMITS.textBytes).fill(0x61);
    const exactB64 = toBase64(exactBytes);
    const res = await run("add_attachment", { name: "max.txt", base64: exactB64 });
    expect(res.attachment.bytes).toBe(ATTACHMENT_LIMITS.textBytes);
    expect(list()[0].byteLength).toBe(ATTACHMENT_LIMITS.textBytes);

    // Same exact-size payload wrapped with whitespace newlines (total string length > maxBase64Length)
    const wrapped = exactB64.replace(/(.{76})/g, "$1\n");
    expect(wrapped.length).toBeGreaterThan(exactB64.length);
    const res2 = await run("add_attachment", { name: "max-wrapped.txt", base64: wrapped });
    expect(res2.attachment.bytes).toBe(ATTACHMENT_LIMITS.textBytes);
  });

  it("matches /\\s/ across all 65,536 UTF-16 code units for ASCII fast-path whitespace classification", () => {
    let diffs = 0;
    for (let code = 0; code <= 0xffff; code += 1) {
      const isAsciiWs = code === 0x20 || code === 0x0a || code === 0x0d || code === 0x09 || code === 0x0c || code === 0x0b;
      const fastNonWs = !isAsciiWs && (code < 0x80 || !/\s/.test(String.fromCharCode(code)));
      const regexNonWs = !/\s/.test(String.fromCharCode(code));
      if (fastNonWs !== regexNonWs) diffs += 1;
    }
    expect(diffs).toBe(0);
  });
});
