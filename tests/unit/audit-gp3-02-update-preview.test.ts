import { describe, expect, it } from "vitest";
import { whatsNewFileUrl } from "@/lib/updatePreview";

describe("audit gp3-02: whatsNewFileUrl strips .git before validating repo name", () => {
  it("rejects a bare .git repo segment instead of emitting an empty path segment", () => {
    expect(whatsNewFileUrl("v1.202.0", "https://github.com/henmedia/.git")).toBeNull();
    expect(whatsNewFileUrl("v1.202.0", "https://github.com/henmedia/layerling.git")).toBe(
      "https://raw.githubusercontent.com/henmedia/layerling/v1.202.0/apps/web/src/lib/whatsNew.json",
    );
  });
});
