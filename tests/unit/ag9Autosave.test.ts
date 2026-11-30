import { describe, expect, it } from "vitest";
import { isDesignPreview, ownDesignPreview, serverSavePreview } from "@/lib/serverSavePreview";

/*
 * The picture a save to the server takes. Behind the start page the view gives none, and after the editor is taken
 * down the view on screen is another design's: the last picture the editor took of its own design stands in, and an
 * editor that is gone stops asking instead of trying again every 900 ms for ever.
 */

const picture = (fill: string) => `data:image/png;base64,${fill.repeat(200)}`;

describe("serverSavePreview", () => {
  it("knows a picture that can be sent", () => {
    expect(isDesignPreview(picture("A"))).toBe(true);
    expect(isDesignPreview("")).toBe(false);
    expect(isDesignPreview(null)).toBe(false);
    expect(isDesignPreview(undefined)).toBe(false);
    // The empty picture of a canvas without a size, and a picture that is no PNG.
    expect(isDesignPreview("data:,")).toBe(false);
    expect(isDesignPreview("data:image/png;base64,AAAA")).toBe(false);
    expect(isDesignPreview(`data:image/jpeg;base64,${"A".repeat(200)}`)).toBe(false);
  });

  it("takes the picture of the view when there is one", () => {
    expect(serverSavePreview(picture("A"), picture("B"), false)).toEqual({ picture: picture("A"), retry: false });
    expect(serverSavePreview(picture("A"), null, false)).toEqual({ picture: picture("A"), retry: false });
  });

  it("saves with the picture kept of the design while the view is hidden", () => {
    // Behind the start page: the change went nowhere before, it was only tried again.
    expect(serverSavePreview("", picture("B"), false)).toEqual({ picture: picture("B"), retry: false });
  });

  it("waits for the next round without any picture while the editor lives", () => {
    expect(serverSavePreview("", null, false)).toEqual({ picture: null, retry: true });
    expect(serverSavePreview("data:,", "", false)).toEqual({ picture: null, retry: true });
  });

  it("saves an editor that is gone with its own picture, and never asks again without one", () => {
    expect(serverSavePreview("", picture("B"), true)).toEqual({ picture: picture("B"), retry: false });
    expect(serverSavePreview(picture("A"), picture("B"), true)).toEqual({ picture: picture("A"), retry: false });
    expect(serverSavePreview("", null, true)).toEqual({ picture: null, retry: false });
  });

  it("never uses a picture kept for another design", () => {
    const kept = { projectId: "one", picture: picture("B") };
    expect(ownDesignPreview(kept, "one")).toBe(picture("B"));
    expect(ownDesignPreview(kept, "two")).toBeNull();
    expect(ownDesignPreview(kept, null)).toBeNull();
    expect(ownDesignPreview(null, "one")).toBeNull();
    expect(ownDesignPreview({ projectId: "one", picture: "" }, "one")).toBeNull();
  });
});
