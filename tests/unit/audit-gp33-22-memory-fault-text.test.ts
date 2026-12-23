import { afterEach, describe, expect, it } from "vitest";
import { setLanguage, t } from "@/lib/i18n";
import { localizedError, localizedErrorDetail } from "@/lib/userErrors";

afterEach(() => setLanguage("en"));

describe("Audit gp33-22: a STEP export the kernel's memory gave out on", () => {
  const raw = ["memory access out of bounds", "RuntimeError: memory access out of bounds", "write: Out of bounds memory access (evaluating 'e.write')", "index out of bounds", "std::bad_alloc", "Cannot enlarge memory arrays"];

  it("says so in the person's language instead of the browser's words", () => {
    for (const language of ["en", "de"] as const) {
      setLanguage(language);
      const sentence = t("error.outOfMemory");
      expect(raw.map(localizedError)).toEqual(raw.map(() => sentence));
      expect(localizedErrorDetail(raw[0])).toBe(sentence);
    }
  });

  it("leaves the edge tool its own sentence and other texts theirs", () => {
    expect(localizedError("The CAD kernel hit a memory fault and reset")).toBe(t("edge.errorKernelMemoryFault"));
    expect(localizedError("incomplete validation function")).toBe(t("edge.errorKernelMemoryFault"));
    expect(localizedError("STEP export failed")).toBe(t("error.stepExport"));
    expect(localizedError("unreachable")).toBe("unreachable");
  });
});
