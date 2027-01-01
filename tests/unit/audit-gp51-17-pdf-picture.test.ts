import { zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import { PdfPictureError, readPdfPage, type PdfCanvas, type PdfImage } from "@/lib/pdfPicture";

const bytes = (text: string) => Uint8Array.from(text, (c) => c.charCodeAt(0));
const str = (data: Uint8Array) => Array.from(data, (b) => String.fromCharCode(b)).join("");
const stream = (dict: string, data: Uint8Array | string) =>
  `<< ${dict} /Length ${data.length} >>\nstream\n${typeof data === "string" ? data : str(data)}\nendstream`;
const pdf = (objects: Record<number, string>) =>
  bytes(
    `%PDF-1.5\n${Object.entries(objects)
      .map(([id, obj]) => `${id} 0 obj\n${obj}\nendobj\n`)
      .join("")}trailer\n<< /Root 1 0 R >>\n%%EOF`,
  );

const TREE = {
  1: "<< /Type /Catalog /Pages 2 0 R >>",
  2: "<< /Type /Pages /Kids [3 0 R] /Count 1 /MediaBox [0 0 595.276 841.89] >>",
};

const page = (content: string, more = "", objects: Record<number, string> = {}) =>
  pdf({ ...TREE, 3: `<< /Type /Page /Parent 2 0 R /Contents 4 0 R ${more} >>`, 4: stream("", content), ...objects });

function makeCanvas(): PdfCanvas {
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    save: () => {},
    restore: () => {},
    transform: () => {},
    beginPath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    bezierCurveTo: () => {},
    closePath: () => {},
    fill: () => {},
    stroke: () => {},
    clip: () => {},
    drawImage: () => {},
  } as unknown as PdfCanvas;
}

async function problemOf(doc: Uint8Array) {
  try {
    const pg = readPdfPage(doc);
    await pg.draw(makeCanvas(), 1, async (img: PdfImage) => img as unknown as CanvasImageSource);
    return null;
  } catch (err) {
    return err instanceof PdfPictureError ? err.problem : err;
  }
}

describe("audit gp51-17: pdfPicture damaged numeric fields", () => {
  it("handles non-finite Rotate (overflowing digits) without throwing TypeError", async () => {
    const huge = "9".repeat(310);
    const doc = page("0 0 50 50 re f", `/Rotate ${huge}`);
    expect(await problemOf(doc)).toBeNull();
    const negDoc = page("0 0 50 50 re f", `/Rotate -${huge}`);
    expect(await problemOf(negDoc)).toBeNull();
  });

  it("refuses PNG-predicted streams whose declared row size far exceeds the unpacked data", async () => {
    const tiny = zlibSync(Uint8Array.from([0, 10, 20, 30, 40, 50, 60]));
    const makeDoc = (parms: string) =>
      page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", {
        5: stream(
          `/Subtype /Image /Width 2 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << ${parms} >>`,
          tiny,
        ),
      });

    const t0 = performance.now();
    expect(await problemOf(makeDoc("/Predictor 12 /Colors 3 /Columns 45000000"))).toBe("broken");
    expect(await problemOf(makeDoc("/Predictor 12 /Colors 50000000 /Columns 2"))).toBe("broken");
    expect(await problemOf(makeDoc("/Predictor 12 /Colors -3 /Columns -10000000"))).toBe("broken");
    expect(performance.now() - t0).toBeLessThan(500);
  });

  it("refuses wide short images whose data is far smaller than half the declared pixel bytes", async () => {
    const doc = page("/Im Do", "/Resources << /XObject << /Im 5 0 R >> >>", {
      5: stream("/Subtype /Image /Width 50000000 /Height 2 /ColorSpace /DeviceRGB /BitsPerComponent 8", "x".repeat(14)),
    });
    const t0 = performance.now();
    expect(await problemOf(doc)).toBe("broken");
    expect(performance.now() - t0).toBeLessThan(500);
  });
});
