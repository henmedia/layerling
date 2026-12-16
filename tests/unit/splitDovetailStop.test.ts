import { describe, expect, it } from "vitest";
import {
  MAX_DOVETAIL_STOP,
  MIN_DOVETAIL_STOP,
  SPLIT_CONNECTOR_DEFAULTS,
  closeSplitTongues,
  normalizeSplitConnectorOptions,
  splitPlaneFrame,
  tongueStopSide,
  type SplitTongue,
} from "@/lib/splitConnectors";

/*
 * A stopped dovetail (Discussion #2695): one end of the tongues closed, so the groove stops short of the face's edge and
 * the joint cannot be seen from that side. The setting's range, which end plus and minus mean in the world, and how the
 * tongues are cut back.
 */
describe("the dovetail's closed end", () => {
  it("is off to begin with and keeps to its range", () => {
    expect(SPLIT_CONNECTOR_DEFAULTS.dovetailStop).toBe(0);
    expect(SPLIT_CONNECTOR_DEFAULTS.dovetailStopEnd).toBe("plus");
    expect(normalizeSplitConnectorOptions({ dovetailStop: 6 }).dovetailStop).toBe(6);
    expect(normalizeSplitConnectorOptions({ dovetailStop: 0.4 }).dovetailStop).toBe(MIN_DOVETAIL_STOP);
    expect(normalizeSplitConnectorOptions({ dovetailStop: 500 }).dovetailStop).toBe(MAX_DOVETAIL_STOP);
    expect(normalizeSplitConnectorOptions({ dovetailStop: -3 }).dovetailStop).toBe(0);
    expect(normalizeSplitConnectorOptions({ dovetailStop: "no" }).dovetailStop).toBe(0);
    expect(normalizeSplitConnectorOptions({ dovetailStopEnd: "minus" }).dovetailStopEnd).toBe("minus");
    expect(normalizeSplitConnectorOptions({ dovetailStopEnd: "left" }).dovetailStopEnd).toBe("plus");
  });

  it("names the end by the world axis the tongues run most along, whichever way the plane's frame runs", () => {
    const frame = splitPlaneFrame([0, 1, 0]);
    // Tongues along the frame's u and along its v: plus is the end towards the larger world coordinate either way.
    for (const angle of [0, 90, -90, 30]) {
      const plus = tongueStopSide(frame, angle, "plus");
      const minus = tongueStopSide(frame, angle, "minus");
      expect(plus).not.toBe(minus);
      const s = plus === "end" ? 1 : -1;
      const radians = (angle * Math.PI) / 180;
      const way = [0, 1, 2].map((axis) => s * (frame.u[axis] * Math.cos(radians) + frame.v[axis] * Math.sin(radians)));
      const most = way.reduce((best, value, axis) => (Math.abs(value) > Math.abs(way[best]) + 1e-9 ? axis : best), 0);
      expect(way[most]).toBeGreaterThan(0);
    }
    // The plane turned round (its v and normal reversed, tongues negated) keeps the same end in the world.
    const turned = { u: frame.u, v: frame.v.map((value) => -value) as typeof frame.v, n: frame.n.map((value) => -value) as typeof frame.n };
    expect(tongueStopSide(turned, -90, "plus")).toBe(tongueStopSide(frame, 90, "plus"));
  });

  it("cuts the tongues back on that end and leaves them as they are without a stop", () => {
    const frame = splitPlaneFrame([0, 0, 1]);
    const tongue: SplitTongue = { angle: 0, offset: 0, segments: [[-30, -5], [5, 30]], hold: [5, 30] };
    expect(closeSplitTongues([tongue], frame, { dovetailStop: 0, dovetailStopEnd: "plus" })).toEqual([tongue]);
    const side = tongueStopSide(frame, 0, "plus");
    const [closed] = closeSplitTongues([tongue], frame, { dovetailStop: 6, dovetailStopEnd: "plus" });
    if (side === "end") {
      expect(closed.segments).toEqual([[-30, -5], [5, 24]]);
      expect(closed.closed).toEqual({ side: "end", at: 24 });
      expect(closed.hold).toEqual([5, 24]);
    } else {
      expect(closed.segments).toEqual([[-24, -5], [5, 30]]);
      expect(closed.closed).toEqual({ side: "start", at: -24 });
    }
  });

  it("drops a stretch left too short, and a tongue with none left", () => {
    const frame = splitPlaneFrame([0, 0, 1]);
    const side = tongueStopSide(frame, 0, "plus");
    const outer: [number, number] = side === "end" ? [20, 30] : [-30, -20];
    const tongue: SplitTongue = { angle: 0, offset: 0, segments: [[-10, 10], outer], hold: [-10, 10] };
    // Closed 9.5 mm in from the outer edge: the outer stretch keeps half a millimetre and goes, the inner one stays.
    const [closed] = closeSplitTongues([tongue], frame, { dovetailStop: 9.5, dovetailStopEnd: "plus" });
    expect(closed.segments).toEqual([[-10, 10]]);
    const short: SplitTongue = { angle: 0, offset: 0, segments: [[-4, 4]], hold: [-4, 4] };
    expect(closeSplitTongues([short], frame, { dovetailStop: 7, dovetailStopEnd: "plus" })).toEqual([]);
  });
});
