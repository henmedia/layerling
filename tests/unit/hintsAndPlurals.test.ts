import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { getShapeProperties } from "@/components/workplane/ShapeInspector";
import { hingeLeavesCollide, hingePlan, hingeTriangles, type HingeShapeFields } from "@/lib/hingeGeometry";
import { ensureLanguageLoaded, setLanguage, t, tPlural, translate } from "@/lib/i18n";
import { noticeHelpSection } from "@/lib/noticeHelp";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { snapFitCatchFor, snapFitDoesNotCatch, snapFitHookOutline, snapFitPlan } from "@/lib/snapFit";
import { loadJapaneseTypeface, loadTextFonts, registerCustomFont, resetCustomFontsForTests, resetJapaneseTypefaceForTests, setJapaneseTypefaceFetcherForTests } from "@/lib/textFonts";
import { MAX_MISSING_GLYPHS_SHOWN, missingFontCharacters } from "@/lib/textGeometry";
import { DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { WorkplaneShape } from "@/types/layerling";
import { SEVERAL_PLURALS_LANGUAGES } from "./everyLanguage.fixtures";

type V3 = [number, number, number];
type Tri = [V3, V3, V3];

function sub(a: V3, b: V3): V3 { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function cross(a: V3, b: V3): V3 { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a: V3, b: V3): number { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

function segmentHitsTriangle(p0: V3, p1: V3, tri: Tri, eps = 1e-4): boolean {
  const dir = sub(p1, p0);
  const e1 = sub(tri[1], tri[0]);
  const e2 = sub(tri[2], tri[0]);
  const h = cross(dir, e2);
  const a = dot(e1, h);
  if (Math.abs(a) < 1e-10) return false;
  const f = 1 / a;
  const s = sub(p0, tri[0]);
  const u = f * dot(s, h);
  if (u < -1e-7 || u > 1 + 1e-7) return false;
  const q = cross(s, e1);
  const v = f * dot(dir, q);
  if (v < -1e-7 || u + v > 1 + 1e-7) return false;
  const k = f * dot(e2, q);
  return k > eps && k < 1 - eps;
}

function triAabb(t: Tri) {
  return [
    Math.min(t[0][0], t[1][0], t[2][0]), Math.max(t[0][0], t[1][0], t[2][0]),
    Math.min(t[0][1], t[1][1], t[2][1]), Math.max(t[0][1], t[1][1], t[2][1]),
    Math.min(t[0][2], t[1][2], t[2][2]), Math.max(t[0][2], t[1][2], t[2][2]),
  ];
}

function splitHingePartsAB(shape: HingeShapeFields): { a: Tri[]; b: Tri[] } {
  const all = hingeTriangles(shape) as Tri[];
  const at0 = hingeTriangles({ ...shape, hingeAngle: 0 }) as Tri[];
  const ids = new Map<string, number>();
  const id = (v: V3) => {
    const key = v.map((n) => Math.round(n * 1e4)).join(",");
    let got = ids.get(key);
    if (got === undefined) { got = ids.size; ids.set(key, got); }
    return got;
  };
  const faces = at0.map((tri) => tri.map(id));
  const parent = new Map<number, number>();
  const find = (x: number): number => {
    let r = x;
    while ((parent.get(r) ?? r) !== r) r = parent.get(r)!;
    while (x !== r) { const p = parent.get(x) ?? x; parent.set(x, r); x = p; }
    return r;
  };
  for (const [i, j, k] of faces) {
    parent.set(find(j), find(i));
    parent.set(find(k), find(i));
  }
  const compMinZ = new Map<number, number>();
  const compMaxZ = new Map<number, number>();
  at0.forEach((tri, idx) => {
    const root = find(faces[idx][0]);
    for (const v of tri) {
      compMinZ.set(root, Math.min(compMinZ.get(root) ?? Infinity, v[2]));
      compMaxZ.set(root, Math.max(compMaxZ.get(root) ?? -Infinity, v[2]));
    }
  });
  const a: Tri[] = [];
  const b: Tri[] = [];
  all.forEach((tri, idx) => {
    const root = find(faces[idx][0]);
    if (Math.abs(compMinZ.get(root)!) >= Math.abs(compMaxZ.get(root)!)) a.push(tri);
    else b.push(tri);
  });
  return { a, b };
}

function meshesIntersect3D(a: Tri[], b: Tri[]): boolean {
  const boxA = a.map(triAabb);
  const boxB = b.map(triAabb);
  const eps = 1e-4;
  for (let i = 0; i < a.length; i += 1) {
    const ba = boxA[i];
    const ta = a[i];
    for (let j = 0; j < b.length; j += 1) {
      const bb = boxB[j];
      if (ba[1] <= bb[0] + eps || bb[1] <= ba[0] + eps || ba[3] <= bb[2] + eps || bb[3] <= ba[2] + eps || ba[5] <= bb[4] + eps || bb[5] <= ba[4] + eps) continue;
      const tb = b[j];
      if (
        segmentHitsTriangle(ta[0], ta[1], tb) ||
        segmentHitsTriangle(ta[1], ta[2], tb) ||
        segmentHitsTriangle(ta[2], ta[0], tb) ||
        segmentHitsTriangle(tb[0], tb[1], ta) ||
        segmentHitsTriangle(tb[1], tb[2], ta) ||
        segmentHitsTriangle(tb[2], tb[0], ta)
      ) return true;
    }
  }
  return false;
}

function makeShape(kind: WorkplaneShape["kind"], overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === kind);
  if (!asset) throw new Error(`Missing shape asset for ${kind}`);
  return { ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...overrides };
}

describe("A: missing font character hint", () => {
  beforeAll(async () => {
    await loadTextFonts();
  });

  afterEach(async () => {
    resetCustomFontsForTests();
    resetJapaneseTypefaceForTests();
    await setLanguage("en", false);
  });

  it("reports missing characters capped at five with ellipsis, without false alarms on ?, spaces, line breaks or accents", () => {
    expect(missingFontCharacters("Hello? World! ÄÖÜß € Ω", "Multilanguage")).toEqual({ characters: [], more: false });
    expect(missingFontCharacters("Line 1?\r\nLine 2\n  ", "Multilanguage", { multiline: true })).toEqual({ characters: [], more: false });
    // Decomposed e + combining acute is composed to é by textAsDrawn
    expect(missingFontCharacters("Cafe\u0301", "Multilanguage")).toEqual({ characters: [], more: false });
    // Real missing symbols
    expect(missingFontCharacters("Hi ♥ ★ ♥", "Multilanguage")).toEqual({ characters: ["♥", "★"], more: false });
    // More than 5 unique missing characters
    const many = missingFontCharacters("♥★♦♣♠☀☂", "Multilanguage");
    expect(many.characters).toHaveLength(MAX_MISSING_GLYPHS_SHOWN);
    expect(many.characters).toEqual(["♥", "★", "♦", "♣", "♠"]);
    expect(many.more).toBe(true);
  });

  it("does not false-alarm on custom-font emojis, Thai/combining marks, Arabic shaping, Hebrew, or loaded CJK", async () => {
    const stub = { ha: 600, x_min: 0, x_max: 500, o: "m 0 0 l 500 0 l 500 500 l 0 500 l 0 0" };
    const zeroMark = { ha: 0, x_min: 0, x_max: 200, o: "m 0 600 l 200 600 l 200 700 l 0 700 l 0 600" };
    registerCustomFont({
      id: "custom:0123456789abcdef",
      name: "EmojiAndScripts",
      data: {
        familyName: "EmojiAndScripts",
        resolution: 1000,
        boundingBox: { yMin: -200, yMax: 800 },
        glyphs: {
          " ": { ha: 300, x_min: 0, x_max: 0, o: "" },
          "?": stub,
          // Astral emoji with its own outline
          "😀": stub,
          // Thai base + combining vowel mark
          "ก": stub,
          "\u0e31": zeroMark,
          // Hebrew + niqqud
          "ש": stub,
          "\u05b8": zeroMark,
          // Arabic presentation forms for عربي
          "\ufecb": stub, // ع initial
          "\ufeae": stub, // ر final
          "\ufe91": stub, // ب initial
          "\ufef2": stub, // ي final
        },
      } as never,
    }, true);

    expect(missingFontCharacters("😀", "custom:0123456789abcdef")).toEqual({ characters: [], more: false });
    expect(missingFontCharacters("ก\u0e31", "custom:0123456789abcdef")).toEqual({ characters: [], more: false });
    expect(missingFontCharacters("ש\u05b8\u200f", "custom:0123456789abcdef")).toEqual({ characters: [], more: false });
    expect(missingFontCharacters("عربي", "custom:0123456789abcdef")).toEqual({ characters: [], more: false });
    // A symbol the custom font truly lacks is still caught
    expect(missingFontCharacters("😀 ♥", "custom:0123456789abcdef")).toEqual({ characters: ["♥"], more: false });

    // Loaded Japanese CJK font
    setJapaneseTypefaceFetcherForTests(async () => ({
      familyName: "Japanese",
      resolution: 1000,
      boundingBox: { yMin: -200, yMax: 800 },
      glyphs: { "東": stub, "京": stub, "あ": stub },
    }) as never);
    await loadJapaneseTypeface();
    expect(missingFontCharacters("東京あ", "Multilanguage")).toEqual({ characters: [], more: false });
  });

  it("shows the warning row in ShapeInspector properties for raised, curved, and Gridfinity label text", () => {
    const raised = makeShape("text", { text: "Love ♥", font: "Multilanguage" });
    const raisedFont = getShapeProperties(raised, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "font");
    expect(raisedFont && "warning" in raisedFont ? raisedFont.warning : undefined).toBe(t("prop.textMissingChar", { chars: "♥" }));

    const okText = makeShape("text", { text: "Hello?", font: "Multilanguage" });
    const okFont = getShapeProperties(okText, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "font");
    expect(okFont && "warning" in okFont ? okFont.warning : undefined).toBeUndefined();

    const curved = makeShape("text", { text: "♥ ★", font: "Multilanguage", textCurved: true });
    const curvedFont = getShapeProperties(curved, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "font");
    expect(curvedFont && "warning" in curvedFont ? curvedFont.warning : undefined).toBe(t("prop.textMissingChars", { chars: "♥, ★" }));

    const gridfinity = makeShape("gridfinity", { gridfinityLabelFront: true, gridfinityLabelFrontText: "M3 ★", gridfinityLabelFont: "Multilanguage" });
    const gfFont = getShapeProperties(gridfinity, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "gridfinityLabelFont");
    expect(gfFont && "warning" in gfFont ? gfFont.warning : undefined).toBe(t("prop.textMissingChar", { chars: "★" }));
  });
});

describe("B: snap hook that does not hold", () => {
  it("matches exact pull-out geometry across undercut and play values", () => {
    for (const undercut of [0.3, 0.5, 1, 1.5, 2]) {
      for (const clearance of [0, 0.2, 0.3, 0.5, 1, 1.5, 2]) {
        const plan = snapFitPlan({ width: 10, depth: 12, height: 18, snapFitPart: "both", snapFitUndercut: undercut, snapFitClearance: clearance });
        const hook = snapFitHookOutline(plan);
        const catchPoly = snapFitCatchFor(plan);
        expect(catchPoly).not.toBeNull();
        const hookMaxU = Math.max(...hook.map((p) => p.u));
        const catchMinU = Math.min(...catchPoly!.map((p) => p.u));
        // Pulled straight out along -v, hook clears the catch iff hookMaxU <= catchMinU
        const clearsStraightOut = hookMaxU <= catchMinU + 1e-6;
        expect(snapFitDoesNotCatch(plan)).toBe(clearsStraightOut);
      }
    }
    // Single parts have no counterpart clearance warning
    expect(snapFitDoesNotCatch(snapFitPlan({ width: 10, depth: 12, height: 18, snapFitPart: "hook", snapFitUndercut: 0.4, snapFitClearance: 1 }))).toBe(false);
    expect(snapFitDoesNotCatch(snapFitPlan({ width: 10, depth: 12, height: 18, snapFitPart: "catch", snapFitUndercut: 0.4, snapFitClearance: 1 }))).toBe(false);
  });

  it("shows the warning on snapFitClearance only when play >= undercut", () => {
    const holds = makeShape("snapFit", { snapFitPart: "both", snapFitUndercut: 1, snapFitClearance: 0.2 });
    const holdsProp = getShapeProperties(holds, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "snapFitClearance");
    expect(holdsProp && "warning" in holdsProp ? holdsProp.warning : undefined).toBeUndefined();

    const slips = makeShape("snapFit", { snapFitPart: "both", snapFitUndercut: 0.5, snapFitClearance: 0.5 });
    const slipsProp = getShapeProperties(slips, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "snapFitClearance");
    expect(slipsProp && "warning" in slipsProp ? slipsProp.warning : undefined).toBe(t("snapFit.noCatch"));
  });
});

describe("C: hinge angle leaf intersection hint", () => {
  it("flags colliding angles by size and leaf style without changing the body", () => {
    // Standard plate hinge: clear at 0, +180, -80; collides past ~ -89
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeAngle: 0 }))).toBe(false);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeAngle: 180 }))).toBe(false);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeAngle: -80 }))).toBe(false);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeAngle: -100 }))).toBe(true);

    // Raised hinge folds further down before colliding
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeLeafStyle: "raised", hingeAngle: -100 }))).toBe(false);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeLeafStyle: "raised", hingeAngle: -140 }))).toBe(true);

    // Thick cone hinge collides on both sides (leaf = 6 mm on 8 mm knuckle clears +110°, hits by +140° and -110°)
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeStyle: "cone", hingeLeafThickness: 6, hingeAngle: 60 }))).toBe(false);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeStyle: "cone", hingeLeafThickness: 6, hingeAngle: 140 }))).toBe(true);
    expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeStyle: "cone", hingeLeafThickness: 6, hingeAngle: -110 }))).toBe(true);

    // Fingers alternate along x and never collide
    for (const angle of [-180, -120, -90, 90, 120, 180]) {
      expect(hingeLeavesCollide(hingePlan({ width: 40, depth: 40, height: 8, hingeLeafStyle: "fingers", hingeAngle: angle }))).toBe(false);
    }

    // Inspector warning appears at colliding angle
    const hinge = makeShape("hinge", { width: 40, depth: 40, height: 8, hingeAngle: -110 });
    const angleProp = getShapeProperties(hinge, () => {}, DEFAULT_WORKPLANE_WORKSPACE).find((p) => p.id === "hingeAngle");
    expect(angleProp && "warning" in angleProp ? angleProp.warning : undefined).toBe(t("prop.hingeAngleCollide"));
  });

  it("matches real 3D mesh intersections across 220 random size/angle sets with no miss or false alarm beyond 0.5 deg", () => {
    let seed = 13372026;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
    const styles = ["pin", "pinless", "cone", "liftOff", "snap"] as const;
    const leafStyles = ["plate", "raised", "fingers"] as const;

    let misses = 0;
    let falseAlarms = 0;

    for (let n = 0; n < 220; n += 1) {
      const style = pick(styles);
      const leafStyle = pick(leafStyles);
      const height = 4 + rand() * 14;
      const width = 15 + rand() * 65;
      const depth = Math.max(height * 2 + 4, 15 + rand() * 65);
      const shape: HingeShapeFields = {
        width,
        depth,
        height,
        hingeStyle: style,
        hingeLeafStyle: leafStyle,
        hingeClearance: 0.1 + rand() * 0.7,
        hingePinDiameter: 1 + rand() * (height * 0.5),
        hingeLeafThickness: 0.6 + rand() * (style === "cone" ? height * 0.9 : height * 0.4),
        hingeCornerRadius: rand() < 0.4 ? rand() * 10 : 0,
        hingeAngle: Math.round(-180 + rand() * 360),
        sides: 16,
      };
      const pred = hingeLeavesCollide(hingePlan(shape));
      const { a, b } = splitHingePartsAB(shape);
      const real = meshesIntersect3D(a, b);
      if (pred !== real) {
        const lo = Math.max(-180, (shape.hingeAngle ?? 0) - 0.5);
        const hi = Math.min(180, (shape.hingeAngle ?? 0) + 0.5);
        const rLo = meshesIntersect3D(...Object.values(splitHingePartsAB({ ...shape, hingeAngle: lo })) as [Tri[], Tri[]]);
        const rHi = meshesIntersect3D(...Object.values(splitHingePartsAB({ ...shape, hingeAngle: hi })) as [Tri[], Tri[]]);
        if (rLo === real && rHi === real) {
          if (real && !pred) misses += 1;
          else falseAlarms += 1;
        }
      }
    }
    expect(misses).toBe(0);
    expect(falseAlarms).toBe(0);
  });
});

describe("D: singular forms", () => {
  afterEach(async () => {
    await setLanguage("en", false);
  });

  it("renders grammatical singulars for 1 in English and German", async () => {
    await setLanguage("en", false);
    expect(tPlural(1, "dashboard.shapeCountOne", "dashboard.shapeCount")).toBe("1 shape");
    expect(tPlural(2, "dashboard.shapeCountOne", "dashboard.shapeCount")).toBe("2 shapes");
    expect(tPlural(1, "status.pointsAddedOne", "status.pointsAdded")).toBe("1 reference point placed");
    expect(tPlural(1, "status.arrayCreatedOne", "status.arrayCreated")).toBe("Pattern created: 1 copy");
    expect(tPlural(1, "finding.value.openEdgesOne", "finding.value.openEdges")).toBe("1 open edge");
    expect(tPlural(1, "status.cutLeftOpenOne", "status.cutLeftOpen")).toContain("(1 open edge)");
    expect(tPlural(1, "status.supportRibCreatedOne", "status.supportRibCreated")).toBe("Support rib created with 1 bridge");
    expect(tPlural(1, "storageNotice.urgentNeverOne", "storageNotice.urgentNever")).toContain("1 design and not one backup yet.");

    await setLanguage("de", false);
    expect(tPlural(1, "dashboard.shapeCountOne", "dashboard.shapeCount")).toBe("1 Form");
    expect(tPlural(1, "status.pointsAddedOne", "status.pointsAdded")).toBe("1 Bezugspunkt gesetzt");
    expect(tPlural(1, "status.arrayCreatedOne", "status.arrayCreated")).toBe("Muster erzeugt: 1 Kopie");
    expect(tPlural(1, "finding.value.openEdgesOne", "finding.value.openEdges")).toBe("1 offene Kante");
    expect(tPlural(1, "status.cutLeftOpenOne", "status.cutLeftOpen")).toContain("(1 offene Kante)");
    expect(tPlural(1, "status.supportRibCreatedOne", "status.supportRibCreated")).toBe("Stützrippe mit 1 Brücke erzeugt");
    expect(tPlural(1, "storageNotice.urgentNeverOne", "storageNotice.urgentNever")).toContain("1 Entwurf und noch keine einzige Sicherung.");
  });

  it("preserves Slavic, Arabic, French, and Romanian plural categories and FAQ help links", async () => {
    for (const lang of SEVERAL_PLURALS_LANGUAGES) {
      await ensureLanguageLoaded(lang);
      await setLanguage(lang, false);
      for (const n of [1, 2, 5, 21]) {
        const shapes = tPlural(n, "dashboard.shapeCountOne", "dashboard.shapeCount");
        const copies = tPlural(n, "status.arrayCreatedOne", "status.arrayCreated");
        const edges = tPlural(n, "finding.value.openEdgesOne", "finding.value.openEdges");
        expect(shapes, `${lang} shapes ${n}`).not.toContain("{count}");
        expect(copies, `${lang} copies ${n}`).not.toContain("{count}");
        expect(edges, `${lang} edges ${n}`).not.toContain("{count}");
      }
      if (lang === "ru") {
        expect(tPlural(1, "dashboard.shapeCountOne", "dashboard.shapeCount")).toBe("1 фигура");
        expect(tPlural(21, "dashboard.shapeCountOne", "dashboard.shapeCount")).toBe("21 фигура");
      }
    }
    expect(noticeHelpSection(translate("en", "status.cutLeftOpenOne"), "en")).toBe("faqCutFails");
    expect(noticeHelpSection(translate("de", "status.cutOpenPartOne", { name: "Box" }), "de")).toBe("faqCutFails");
    expect(noticeHelpSection(translate("en", "status.edgeWouldOpenOne"), "en")).toBe("faqFilletFails");
    expect(noticeHelpSection(translate("en", "status.groupCutOpenOne"), "en")).toBe("faqGroupingFails");
  });
});
