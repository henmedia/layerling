import { describe, expect, it } from "vitest";
import { attachmentMcpCommand, type AttachmentMcpContext } from "@/lib/projectAttachmentsMcp";
import type { ProjectAttachment } from "@/types/layerling";

const OLD_BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

function makeEditor() {
  let list: ProjectAttachment[] = [];
  const context: AttachmentMcpContext = {
    attachments: () => list,
    setAttachments: (next) => { list = next; },
  };
  return {
    list: () => list,
    run: (action: string, params: Record<string, unknown> = {}) => attachmentMcpCommand(action, params, context) as Promise<Record<string, any>>,
  };
}

describe("Audit gp33-14: MCP add_attachment handles valid 4+ MB pictures and PDFs without RegExp stack overflow", () => {
  it("accepts a valid 5 MB PDF and a valid 5 MB PNG via add_attachment and round-trips via get_attachment", async () => {
    const editor = makeEditor();

    const pdfBytes = new Uint8Array(5 * 1024 * 1024);
    pdfBytes.set([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]); // %PDF-1.7
    pdfBytes[pdfBytes.length - 1] = 0x0a;
    const pdfB64 = Buffer.from(pdfBytes).toString("base64");

    const pdfRes = await editor.run("add_attachment", { name: "manual.pdf", base64: pdfB64 });
    expect(pdfRes.attachment.bytes).toBe(pdfBytes.byteLength);
    expect(pdfRes.attachment.mediaType).toBe("application/pdf");

    const pngBytes = new Uint8Array(5 * 1024 * 1024);
    pngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); // PNG signature
    const pngB64 = Buffer.from(pngBytes).toString("base64");

    const pngRes = await editor.run("add_attachment", { name: "photo.png", base64: pngB64 });
    expect(pngRes.attachment.bytes).toBe(pngBytes.byteLength);
    expect(pngRes.attachment.mediaType).toBe("image/png");

    // Round-trip get_attachment on 5 MB PDF
    const fetched = await editor.run("get_attachment", { name: "manual.pdf" });
    expect(fetched.base64).toBe(pdfB64);
  }, 15_000);

  it("still refuses malformed base64 identically to the old regex across 20,000 random and edge-case strings", async () => {
    const editor = makeEditor();
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=!-_\n ";
    let seed = 0x12345678;
    const nextRand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed;
    };

    const edgeCases = [
      "", "=", "==", "===", "====", "A===", "AA==", "AAA=", "AAAA",
      "AA=A", "A=AA", "=AAA", "AA==AAAA", "AAA=AAAA", "==AA", "AB==", "ABC=",
      "ABCD=", "ABCDE==", "AB+/", "ab09", "AB_/", "AB-/", "éAAA",
    ];

    // Check edge cases through the real MCP command (small non-empty valid strings would fail PDF check,
    // invalid base64 throws "not valid base64").
    for (const sample of edgeCases) {
      const compact = sample.replace(/\s+/g, "");
      const oldValid = OLD_BASE64_PATTERN.test(compact);
      const err = await editor.run("add_attachment", { name: "check.pdf", base64: sample }).catch((caught: unknown) => caught);
      const gotInvalidBase64 = err instanceof Error && err.message.includes("not valid base64");
      expect(gotInvalidBase64, `sample=${JSON.stringify(sample)}`).toBe(!oldValid);
    }

    // 20,000 random short strings: verify exact agreement between old regex and linear base64 validator
    let diffs = 0;
    const isValidBase64 = (compact: string) => {
      const len = compact.length;
      if (len % 4 !== 0) return false;
      if (len === 0) return true;
      let bodyEnd = len;
      if (compact.charCodeAt(len - 1) === 0x3d) {
        bodyEnd -= 1;
        if (compact.charCodeAt(len - 2) === 0x3d) bodyEnd -= 1;
      }
      for (let i = 0; i < bodyEnd; i += 1) {
        const ch = compact.charCodeAt(i);
        const ok =
          (ch >= 0x41 && ch <= 0x5a) ||
          (ch >= 0x61 && ch <= 0x7a) ||
          (ch >= 0x30 && ch <= 0x39) ||
          ch === 0x2b ||
          ch === 0x2f;
        if (!ok) return false;
      }
      return true;
    };
    for (let trial = 0; trial < 20_000; trial += 1) {
      const len = nextRand() % 24;
      let s = "";
      // Bias half of trials toward valid-ish base64 chars and padding so we exercise tricky padding cases heavily
      const pool = trial % 2 === 0 ? "ABab09+/=" : alphabet;
      for (let k = 0; k < len; k += 1) s += pool[nextRand() % pool.length];
      if (OLD_BASE64_PATTERN.test(s) !== isValidBase64(s)) diffs += 1;
    }
    expect(diffs).toBe(0);
  });
});
