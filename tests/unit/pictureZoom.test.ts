import { describe, expect, it } from "vitest";
import { MAX_PICTURE_ZOOM, movedPart, partWithin, pictureZoomOf, scaledPart, zoomedPart, type PicturePart } from "@/lib/pictureZoom";

/* Zooming into the Tool insert window's picture (Discussion #3084). */

const whole: PicturePart = { left: -10, top: -20, width: 200, height: 100 };

describe("the part of a picture that is shown", () => {
  it("zooms at a spot, which stays where it is", () => {
    const part = zoomedPart(null, whole, { x: 40, y: 0 }, 4)!;
    expect(part).toEqual({ left: 27.5, top: -5, width: 50, height: 25 });
    expect(pictureZoomOf(part, whole)).toBeCloseTo(4);
    const share = (shown: PicturePart) => [(40 - shown.left) / shown.width, (0 - shown.top) / shown.height];
    expect(share(part)[0]).toBeCloseTo(share(whole)[0]);
    expect(share(part)[1]).toBeCloseTo(share(whole)[1]);
  });

  it("goes no closer than the limit, and out to the whole picture and no further", () => {
    const closest = zoomedPart(null, whole, { x: 0, y: 0 }, 1e6)!;
    expect(pictureZoomOf(closest, whole)).toBeCloseTo(MAX_PICTURE_ZOOM);
    expect(zoomedPart(closest, whole, { x: 5, y: 5 }, 2)).toEqual(closest);
    expect(zoomedPart(closest, whole, { x: 0, y: 0 }, 1 / MAX_PICTURE_ZOOM)).toBeNull();
    expect(zoomedPart(null, whole, { x: 0, y: 0 }, 0.5)).toBeNull();
    expect(zoomedPart(closest, whole, { x: 0, y: 0 }, Number.NaN)).toBe(closest);
    expect(zoomedPart(closest, whole, { x: 0, y: 0 }, 0)).toBe(closest);
  });

  it("stays inside the picture when it is moved or zoomed out at an edge", () => {
    const part = zoomedPart(null, whole, { x: -10, y: -20 }, 4)!;
    expect(movedPart(part, whole, -30, 1000)).toEqual({ left: -10, top: 55, width: 50, height: 25 });
    expect(movedPart(null, whole, 5, 5)).toBeNull();
    const corner = movedPart(part, whole, 1000, 1000)!;
    expect(zoomedPart(corner, whole, { x: corner.left, y: corner.top }, 0.5)).toEqual({ left: 90, top: 30, width: 100, height: 50 });
  });

  it("keeps its size where the picture changes its shape under it, in the middle of the side it is longer than", () => {
    expect(partWithin({ left: 0, top: 0, width: 50, height: 25 }, { left: 0, top: 0, width: 400, height: 20 })).toEqual({ left: 0, top: -2.5, width: 50, height: 25 });
  });

  it("goes along with another scale", () => {
    expect(scaledPart({ left: 10, top: 20, width: 30, height: 40 }, 2, 0.5)).toEqual({ left: 20, top: 10, width: 60, height: 20 });
    expect(scaledPart(null, 2, 2)).toBeNull();
  });
});
