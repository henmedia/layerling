import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { LAYER_CHECK_LIMITS } from "@/lib/layerCheck";
import { MAX_PUNCH_CLEARANCE } from "@/lib/punchTool";
import { SURFACE_TEXTURE_MAX_MASK_TRIANGLES } from "@/lib/surfaceTexture";
// @ts-expect-error -- plain JavaScript MCP tool registry
import { tools } from "../../scripts/layerling-mcp-tools.mjs";

const ROOT = path.resolve(__dirname, "../..");
const GUIDE_DIR = path.join(ROOT, "docs", "guide");

type ToolProp = { minimum?: number; maximum?: number; description?: string };
type ToolDef = { name: string; description: string; inputSchema: { properties?: Record<string, ToolProp> } };

const toolByName = (name: string) => {
  const found = (tools as ToolDef[]).find((entry) => entry.name === name);
  if (!found) throw new Error(`Missing MCP tool: ${name}`);
  return found;
};

const guideLanguages = readdirSync(GUIDE_DIR)
  .filter((entry) => entry !== "images" && !entry.endsWith(".md"))
  .sort();

const chapterFile = (lang: string, prefix: string) => {
  const dir = path.join(GUIDE_DIR, lang);
  const file = readdirSync(dir).find((entry) => entry.startsWith(`${prefix}-`) && entry.endsWith(".md"));
  if (!file) throw new Error(`Missing chapter ${prefix} in ${lang}`);
  return path.join(dir, file);
};

describe("Audit gp35-81: user-facing docs, READMEs, and MCP schemas match merged changes", () => {
  it("carries all gp35-26 PowerShell and Docker Compose fixes across README.md and all 27 translated READMEs", () => {
    const readmes = readdirSync(ROOT)
      .filter((entry) => entry === "README.md" || (/^README\.[a-z-]+\.md$/.test(entry)))
      .sort();
    expect(readmes.length).toBe(28);

    for (const file of readmes) {
      const text = readFileSync(path.join(ROOT, file), "utf8");
      expect(text, `${file}: manual PowerShell start`).toContain('cd -LiteralPath "$env:USERPROFILE\\layerling"');
      expect(text, `${file}: npm.cmd run dev`).toContain("npm.cmd run dev");
      expect(text, `${file}: docker inspect format`).toContain(
        "docker inspect -f '{{index .Config.Labels \"org.opencontainers.image.version\"}}' layerling",
      );
      expect(text, `${file}: docker/shared-projects chown`).toContain("sudo chown 999:999 docker/shared-projects");
      expect(text, `${file}: no stale ./shared-projects chown`).not.toContain("sudo chown 999:999 ./shared-projects");
      expect(text, `${file}: docker compose -f up`).toContain("docker compose -f docker/compose.yml up -d");
      expect(text, `${file}: docker compose -f restart`).toContain("docker compose -f docker/compose.yml restart");
      expect(text, `${file}: no bare docker compose restart`).not.toContain("`docker compose restart`");
      expect(text, `${file}: Windows AI setup ExecutionPolicy Bypass`).toContain(
        "powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart",
      );
      expect(text, `${file}: no bare windows-quickstart.ps1 -NoStart`).not.toContain("`scripts/windows-quickstart.ps1 -NoStart`");
    }
  });

  it("exposes enforced gp35-63 numeric bounds on layerling_check_layers, layerling_cut_out, and layerling_punch", () => {
    const checkLayersProps = toolByName("layerling_check_layers").inputSchema.properties ?? {};
    for (const key of ["layerHeight", "nozzle", "overhangHint", "overhangProblem", "bridgeSpan", "minWall"] as const) {
      const [min, max] = LAYER_CHECK_LIMITS[key];
      expect(checkLayersProps[key]?.minimum, `check_layers.${key}.minimum`).toBe(min);
      expect(checkLayersProps[key]?.maximum, `check_layers.${key}.maximum`).toBe(max);
    }

    for (const name of ["layerling_cut_out", "layerling_punch"] as const) {
      const clearance = toolByName(name).inputSchema.properties?.clearance;
      expect(clearance?.minimum, `${name}.clearance.minimum`).toBe(0);
      expect(clearance?.maximum, `${name}.clearance.maximum`).toBe(MAX_PUNCH_CLEARANCE);
    }
  });

  it("documents gp35-01 mask triangle limit and gp35-12/gp35-55 text offset exclusions in MCP tools", () => {
    const masksDesc = toolByName("layerling_texture_surface").inputSchema.properties?.masks?.description ?? "";
    expect(masksDesc).toContain(SURFACE_TEXTURE_MAX_MASK_TRIANGLES.toLocaleString("en-US"));

    for (const name of ["layerling_offset_object", "layerling_cut_out"] as const) {
      const desc = toolByName(name).description;
      expect(desc, name).toContain("cable channel");
      expect(desc, name).toContain("back text");
      expect(desc, name).toContain("flush inlay pocket");
    }
  });

  it("documents the 20,000-triangle mask limit in chapter 03 across all 28 guide languages", () => {
    expect(guideLanguages.length).toBe(28);
    for (const lang of guideLanguages) {
      const lines = readFileSync(chapterFile(lang, "03"), "utf8").split(/\r?\n/);
      const maskLine = lines.find((line) => line.includes("{{ui:inspector.surfaceMask}}") && line.includes("{{ui:surfaceTexture.maskOnly}}"));
      expect(maskLine, `${lang}: mask paragraph`).toBeTruthy();
      expect(maskLine, `${lang}: 20,000 limit`).toMatch(/20[., ]?000/);
    }
  });

  it("documents cable channel / back text / flat inlay kernel path in chapter 06 and kept server copy in chapter 12 across all 28 languages", () => {
    expect(guideLanguages.length).toBe(28);
    // Exact semantic keywords present in every language's updated ch06 closing sentence and ch12 take-into-browser note.
    const ch06Terms: Record<string, string> = {
      ar: "مجرى كابل", cs: "kabelovým kanálem", da: "kabelkanal", de: "Kabelkanal", en: "cable channel",
      es: "canal para cable", fi: "kaapelikouru", fr: "passe-câble", he: "תעלת כבל", hu: "kábelcsatornával",
      it: "canale per cavo", ja: "ケーブル溝", ko: "케이블 홈", ms: "saluran kabel", nb: "kabelkanal",
      nl: "kabelgoot", pl: "kanałem na kabel", "pt-br": "canal para cabo", "pt-pt": "canal para cabo",
      ro: "canal pentru cablu", ru: "каналом для кабеля", sl: "kanalom za kabel", sv: "kabelkanal",
      th: "ร่องสายเคเบิล", tr: "kablo kanalı", uk: "кабельним каналом", "zh-cn": "线缆槽", "zh-tw": "纜線槽",
    };
    const ch12Terms: Record<string, string> = {
      ar: "خطوات السجل", cs: "kroky historie", da: "historiktrin", de: "Verlaufsschritten", en: "fewer history steps",
      es: "pasos del historial", fi: "historia-askelia", fr: "étapes d'historique", he: "שלבי היסטוריה", hu: "előzménylépéssel",
      it: "passaggi della cronologia", ja: "履歴のステップ", ko: "작업 내역 단계", ms: "langkah sejarah", nb: "historikktrinn",
      nl: "geschiedenisstappen", pl: "kroków historii", "pt-br": "passos do histórico", "pt-pt": "passos do histórico",
      ro: "pași de istoric", ru: "шагов истории", sl: "koraki zgodovine", sv: "historiksteg",
      th: "ขั้นตอนประวัติ", tr: "geçmiş adımıyla", uk: "кроків історії", "zh-cn": "历史步骤", "zh-tw": "歷史步驟",
    };

    for (const lang of guideLanguages) {
      const ch06 = readFileSync(chapterFile(lang, "06"), "utf8").split(/\r?\n/);
      const offsetLine = ch06.find((line) => line.includes("{{ui:prop.sketchFill.grow}}"));
      expect(offsetLine, `${lang}: ch06 offset paragraph`).toBeTruthy();
      expect(offsetLine, `${lang}: ch06 cable channel exclusion`).toContain(ch06Terms[lang]);

      const ch12 = readFileSync(chapterFile(lang, "12"), "utf8").split(/\r?\n/);
      const takeLine = ch12.find((line) => line.includes("{{ui:dashboard.takeIntoBrowser}}"));
      expect(takeLine, `${lang}: ch12 server paragraph`).toBeTruthy();
      expect(takeLine, `${lang}: ch12 kept server copy on trimmed history`).toContain(ch12Terms[lang]);
    }
  });
});
