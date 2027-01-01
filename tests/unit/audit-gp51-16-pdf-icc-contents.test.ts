import { describe, expect, it } from "vitest";
import { PdfPictureError, readPdfPage, type PdfCanvas } from "@/lib/pdfPicture";

const pdf = (body: string) => new TextEncoder().encode(`%PDF-1.4\n${body}\n%%EOF`);

const noopCanvas: PdfCanvas = {
  save() {}, restore() {}, transform() {}, beginPath() {}, moveTo() {}, lineTo() {},
  bezierCurveTo() {}, closePath() {}, fill() {}, stroke() {}, clip() {}, drawImage() {},
  fillStyle: "", strokeStyle: "", lineWidth: 1,
};

async function problemOf(bytes: Uint8Array) {
  try {
    const page = readPdfPage(bytes);
    await page.draw(noopCanvas, 1, async () => ({} as CanvasImageSource));
    return null;
  } catch (error) {
    return error instanceof PdfPictureError ? error.problem : error;
  }
}

describe("pdfPicture ICCBased /N validation", () => {
  it("refuses invalid ICCBased /N values (0, negative, fractional, huge) immediately as format error", async () => {
    for (const badN of [0, -1, 2, 2.5, 5, 100_000_000]) {
      const file = pdf(`
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 6 0 R >> endobj
4 0 obj << /Type /XObject /Subtype /Image /Width 2 /Height 2 /BitsPerComponent 8 /ColorSpace [/ICCBased 5 0 R] /Length 12 >>
stream
123456789012
endstream endobj
5 0 obj << /N ${badN} /Length 1 >>
stream
x
endstream endobj
6 0 obj << /Length 18 >>
stream
10 0 0 10 0 0 cm /Im1 Do
endstream endobj`);
      expect(await problemOf(file)).toBe("format");
    }
  });

  it("still accepts valid ICCBased /N values (1, 3, 4)", async () => {
    for (const [n, len] of [[1, 4], [3, 12], [4, 16]] as const) {
      const payload = "x".repeat(len);
      const file = pdf(`
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 6 0 R >> endobj
4 0 obj << /Type /XObject /Subtype /Image /Width 2 /Height 2 /BitsPerComponent 8 /ColorSpace [/ICCBased 5 0 R] /Length ${len} >>
stream
${payload}
endstream endobj
5 0 obj << /N ${n} /Length 1 >>
stream
x
endstream endobj
6 0 obj << /Length 18 >>
stream
10 0 0 10 0 0 cm /Im1 Do
endstream endobj`);
      expect(await problemOf(file)).toBeNull();
    }
  });
});
