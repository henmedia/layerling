import { afterEach, describe, expect, it } from "vitest";
import { setLanguage } from "@/lib/i18n";
import { MESSAGES_DE } from "@/lib/messages.de";
import { importFailureReason, importModelFiles } from "@/lib/modelImport";
import { localizedError, localizedThrownError } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/types/layerling";

describe("GP45-06: error localization and dropped-folder read failures", () => {
  afterEach(() => setLanguage("en"));

  it("localizes DXF errors, damaged .lyl field errors, and browser NotReadableError in German", () => {
    setLanguage("de");
    expect(localizedError("Binary DXF files are not supported")).toBe(MESSAGES_DE["status.importDxfBinary"]);
    expect(localizedError("The DXF holds no closed outline")).toBe(MESSAGES_DE["status.importDxfEmpty"]);
    expect(localizedError("The DXF file is too complex")).toBe(MESSAGES_DE["status.importDxfTooComplex"]);
    expect(localizedError("The DXF file could not be read")).toBe(MESSAGES_DE["status.importUnreadable"]);
    expect(localizedError("project.json has an invalid font list")).toBe(MESSAGES_DE["error.lylDamaged"]);
    expect(localizedError("Imported mesh contains an invalid coordinate")).toBe(MESSAGES_DE["error.lylDamaged"]);
    expect(localizedError("A derived mesh asset is truncated or malformed")).toBe(MESSAGES_DE["error.lylDamaged"]);
    expect(localizedError("The requested file could not be read, typically due to permission problems that have occurred after a reference to a file was acquired.")).toBe(MESSAGES_DE["status.importUnreadable"]);
    expect(localizedError("NotReadableError")).toBe(MESSAGES_DE["status.importUnreadable"]);
  });

  it("extracts message from plain error objects without a name in localizedThrownError", () => {
    setLanguage("de");
    expect(localizedThrownError({ message: "The walls cannot be this thick for this body." })).toBe(MESSAGES_DE["shell.errorTooThick"]);
    expect(localizedThrownError({ message: "The requested file could not be read." })).toBe(MESSAGES_DE["status.importUnreadable"]);
  });

  it("reports unreadable dropped folders cleanly in importModelFiles without raw browser DOMException English", async () => {
    setLanguage("de");
    for (const fileName of ["folder.stl", "folder.dxf", "folder.obj", "folder.svg"]) {
      const fakeFolder = new File([], fileName, { type: "" });
      Object.defineProperty(fakeFolder, "arrayBuffer", {
        value: () => Promise.reject(new DOMException(
          "The requested file could not be read, typically due to permission problems that have occurred after a reference to a file was acquired.",
          "NotReadableError",
        )),
      });
      const result = await importModelFiles([fakeFolder], {
        sketchFromProfile: async () => ({} as WorkplaneShape),
      });
      expect(result?.failures).toHaveLength(1);
      expect(importFailureReason(result!.failures[0])).toBe(MESSAGES_DE["status.importUnreadable"]);
    }
  });
});
