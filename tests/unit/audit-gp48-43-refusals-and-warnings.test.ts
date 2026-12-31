import { describe, expect, it } from "vitest";
import { eggOpenWallPlan } from "@/lib/eggOpenWall";
import { eggPlan } from "@/lib/eggPlan";
import { hollowedAlreadyRefusal } from "@/lib/hollowRoom";
import { threadShapePlayWarning } from "@/lib/threadGeometry";
import { assertMcpBentTubeBellResult, assertMcpTubeBellResult, bentTubeBellPlanFromSettings } from "@/lib/tubeBell";
import { localizedErrorDetail } from "@/lib/userErrors";
import type { WorkplaneShape } from "@/lib/workplaneShapes";
import { catalogueOf } from "./everyLanguage.fixtures";

function tube(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id: "tube-1",
    name: "Tube",
    kind: "tube",
    color: "#38bdf8",
    x: 0,
    z: 0,
    elevation: 0,
    width: 30,
    depth: 30,
    height: 40,
    size: 30,
    bevel: 3,
    rotation: 0,
    ...overrides,
  };
}

describe("audit gp48-43: truthful refusals, warnings, and translations", () => {
  it("status.cutNotClean in fi/he/hu/ja/nb/th says {tool} identifies the open body, not that the body is named {tool}", () => {
    const fi = catalogueOf("fi");
    const he = catalogueOf("he");
    const hu = catalogueOf("hu");
    const ja = catalogueOf("ja");
    const nb = catalogueOf("nb");
    const th = catalogueOf("th");

    expect(fi["status.cutNotClean"]).not.toContain("Avoimen kappaleen nimi on");
    expect(fi["status.cutNotClean"]).toContain("{tool}");
    expect(he["status.cutNotClean"]).not.toContain("הוא שם הגוף הפתוח");
    expect(he["status.cutNotClean"]).toContain("{tool}");
    expect(hu["status.cutNotClean"]).not.toContain("A nyitott test neve:");
    expect(hu["status.cutNotClean"]).toContain("{tool}");
    expect(ja["status.cutNotClean"]).not.toContain("閉じていないボディは「{tool}」です");
    expect(ja["status.cutNotClean"]).toContain("{tool}");
    expect(nb["status.cutNotClean"]).not.toContain("«{tool}» er det åpne legemet");
    expect(nb["status.cutNotClean"]).toContain("{tool}");
    expect(th["status.cutNotClean"]).not.toContain("คือชื่อชิ้นงานที่เปิดอยู่");
    expect(th["status.cutNotClean"]).toContain("{tool}");
  });

  it("thread.playUsesUpThread uses formal vous in French and formal siz in Turkish", () => {
    const fr = catalogueOf("fr");
    const tr = catalogueOf("tr");

    expect(fr["thread.playUsesUpThread"]).toContain("réduisez");
    expect(fr["thread.playUsesUpThread"]).toContain("choisissez");
    expect(fr["thread.playUsesUpThread"]).not.toMatch(/\bréduis\b|\bchoisis\b/);
    expect(tr["thread.playUsesUpThread"]).toContain("seçin.");
    expect(tr["thread.playUsesUpThread"]).not.toMatch(/\bseç\./);
  });

  it("bellEnd MCP refusal messages use plain English causes instead of raw enum tokens", () => {
    const tapered = tube({ taperTopScale: 0.7, bellEnd: "top" });
    expect(() => assertMcpTubeBellResult(null, tapered, { bellEnd: "top" })).toThrow(/taper, slope, or twist/);

    const oval = tube({ width: 40, depth: 25, bellEnd: "top" });
    expect(() => assertMcpTubeBellResult(null, oval, { bellEnd: "top" })).toThrow(/an oval tube/);

    const square = tube({ bentTubeProfile: "square", bellEnd: "top" });
    expect(() => assertMcpTubeBellResult(null, square, { bellEnd: "top" })).toThrow(/a non-round outer or inner profile/);

    const uPlan = bentTubeBellPlanFromSettings({
      size: 30,
      wall: 3,
      profile: "uChannel",
      innerProfile: "round",
      lidPlay: null,
      segments: [{ length: 40, bendAngle: 0, bendRadius: 20, turnAngle: 0 }],
      bellEnd: "start",
      bellDepth: 10,
      bellClearance: 0.2,
    });
    expect(() => assertMcpBentTubeBellResult(null, uPlan, { bellEnd: "start" })).toThrow(/a U-channel profile/);
  });

  it("provokes hollow, egg open-wall, thread play, and SVG/DXF import refusals accurately", () => {
    const eggHalves: WorkplaneShape = {
      id: "egg-1",
      name: "Egg",
      kind: "egg",
      color: "#f59e0b",
      x: 0,
      z: 0,
      elevation: 0,
      width: 50,
      depth: 50,
      height: 70,
      size: 50,
      rotation: 0,
      eggParts: "screw",
      eggWall: 2,
    };
    const eggRefusal = hollowedAlreadyRefusal(eggHalves, 2, "top");
    expect(eggRefusal).not.toBeNull();
    const eggUiMsg = localizedErrorDetail(eggRefusal!);
    expect(eggUiMsg).toContain("Wall");
    expect(eggUiMsg).toContain("Open wall");

    const tinyEggOpen = eggOpenWallPlan(eggPlan({ ...eggHalves, width: 20, depth: 20, height: 24, eggOpenWall: true, eggOpenWallCell: 30, eggOpenWallWeb: 18 }));
    expect(tinyEggOpen.status).toBe("noRoom");

    const m2Bolt = {
      id: "bolt-1",
      kind: "thread",
      threadRole: "bolt" as const,
      threadDiameter: 2,
      threadPitch: 0.4,
      threadBoltClearance: 0.4,
    };
    const playWarn = threadShapePlayWarning(m2Bolt, { units: "mm", scale: 1, accuracy: 2 });
    expect(playWarn).toBeDefined();
    expect(playWarn).toContain("mm");

    expect(localizedErrorDetail("SVG contains only text. Convert the text to paths before importing")).toContain("Convert the text to paths");
    expect(localizedErrorDetail("A binary DXF cannot be read; save it as an ASCII DXF")).toContain("ASCII DXF");
    expect(localizedErrorDetail("The DXF has too many lines and curves for a sketch")).toContain("2500");
  });
});
