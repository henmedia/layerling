import { describe, expect, it } from "vitest";
import { editorAddress } from "@/lib/editorAddress";

describe("editorAddress (Discussion #2317, round 19)", () => {
  it("is the plain address of a design when nothing is kept", () => {
    expect(editorAddress("p1")).toBe("/?editor=1&project=p1");
    expect(editorAddress(null)).toBe("/?editor=1");
    expect(editorAddress("a b")).toBe("/?editor=1&project=a%20b");
  });

  it("keeps the rest of a bare start's address behind the design, in its order", () => {
    const address = editorAddress("p1", "?editor=1&diagnose=1&guide=de-1");
    expect(address).toBe("/?editor=1&project=p1&diagnose=1&guide=de-1");
    expect(address.endsWith("guide=de-1")).toBe(true);
    expect(new URL(address, "http://x").searchParams.get("guide")).toBe("de-1");
  });

  it("takes no old design along", () => {
    expect(editorAddress("p2", "?editor=1&project=p1&codexBooleanCase=3")).toBe("/?editor=1&project=p2&codexBooleanCase=3");
    expect(editorAddress("p2", "")).toBe("/?editor=1&project=p2");
  });
});
