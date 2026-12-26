import { describe, expect, it } from "vitest";
import { angleAtVertex, formatFaceAngles, formatProtractorAngle } from "@/lib/protractor";

describe("Audit gp35-76: protractor shows angles under 0.05° accurately instead of 0°", () => {
  it("formats non-zero angles below 0.05° with 2 or 3 decimals and keeps parallel dust at 0°", () => {
    expect(formatProtractorAngle(0.04)).toBe("0.04°");
    expect(formatProtractorAngle(0.02)).toBe("0.02°");
    expect(formatProtractorAngle(0.01)).toBe("0.01°");
    expect(formatProtractorAngle(0.005)).toBe("0.005°");
    expect(formatProtractorAngle(0.001)).toBe("0.001°");
    expect(formatFaceAngles({ angle: 0.04, other: 179.96 })).toBe("0.04°");

    // Measured corner angle of 0.04° formats as "0.04°".
    const rad = (0.04 * Math.PI) / 180;
    const measured = angleAtVertex({ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 100 * Math.cos(rad), y: 100 * Math.sin(rad), z: 0 });
    expect(measured).not.toBeNull();
    expect(formatProtractorAngle(measured!)).toBe("0.04°");

    // Zero, floating-point dust, and normal angles keep their existing formatting.
    expect(formatProtractorAngle(0)).toBe("0°");
    expect(formatProtractorAngle(1e-12)).toBe("0°");
    expect(formatProtractorAngle(0.05)).toBe("0.1°");
    expect(formatProtractorAngle(90)).toBe("90°");
    expect(formatProtractorAngle(12.04)).toBe("12°");
    expect(formatFaceAngles({ angle: 0, other: 180 })).toBe("0°");
    expect(formatFaceAngles({ angle: 89.98, other: 90.02 })).toBe("90°");
  });
});
