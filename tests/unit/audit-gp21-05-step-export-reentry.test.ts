import { promises as fs } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Audit gp21-05: exportStepDesign guards rapid re-entry and post-read abort", () => {
  it("uses a ref guard against a second STEP export before state flushes and checks abort before delivery", async () => {
    const source = await fs.readFile(path.join(process.cwd(), "apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    const start = source.indexOf("const stepExportRunningRef = useRef(false);");
    const end = source.indexOf("const exportLylDesignRef = useRef", start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);
    expect(body).toContain("if (stepExporting || stepExportRunningRef.current)");
    expect(body).toContain("stepExportRunningRef.current = true;");
    expect(body).toContain("stepExportRunningRef.current = false;");
    expect(body).toContain("if (geometryAbortRef.current?.signal.aborted) return;");
  });
});
