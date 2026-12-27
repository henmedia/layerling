import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/server-defaults/route";
import {
  DEFAULT_THEME_ENV,
  NEW_DESIGNS_ON_SERVER_ENV,
  SIMPLE_MODE_ENV,
  fetchServerDefaults,
  parseDefaultTheme,
  parseNewDesignsOnServer,
  parseSimpleMode,
  serverDefaultsFromEnvironment,
} from "@/lib/serverDefaults";

const pageSource = () => readFileSync(resolve(__dirname, "../../apps/web/src/app/page.tsx"), "utf8");

function sliceBetween(text: string, start: string, end: string) {
  const from = text.indexOf(start);
  expect(from, `anchor not found: ${start}`).toBeGreaterThan(-1);
  const to = text.indexOf(end, from + start.length);
  expect(to, `end not found: ${end}`).toBeGreaterThan(from);
  return text.slice(from, to);
}

function mulberry32(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("audit gp38-13: server defaults route and locked LAYERLING_NEW_DESIGNS_ON_SERVER", () => {
  const savedEnv = {
    [DEFAULT_THEME_ENV]: process.env[DEFAULT_THEME_ENV],
    [NEW_DESIGNS_ON_SERVER_ENV]: process.env[NEW_DESIGNS_ON_SERVER_ENV],
    [SIMPLE_MODE_ENV]: process.env[SIMPLE_MODE_ENV],
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(savedEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it("route POST matches serverDefaultsFromEnvironment and sends Cache-Control: no-store across seeded random env values", async () => {
    const rand = mulberry32(381302);
    const themeSamples = [undefined, "", "system", "light", "dark", "graphite", "silver", " DARK ", "purple", "auto"];
    const boolSamples = [undefined, "", "true", "TRUE", "1", "yes", "on", "always", " Always ", "false", "0", "no", "never", "on "];
    for (let trial = 0; trial < 40; trial += 1) {
      const envTheme = themeSamples[Math.floor(rand() * themeSamples.length)];
      const envNew = boolSamples[Math.floor(rand() * boolSamples.length)];
      const envSimple = boolSamples[Math.floor(rand() * boolSamples.length)];
      if (envTheme === undefined) delete process.env[DEFAULT_THEME_ENV];
      else process.env[DEFAULT_THEME_ENV] = envTheme;
      if (envNew === undefined) delete process.env[NEW_DESIGNS_ON_SERVER_ENV];
      else process.env[NEW_DESIGNS_ON_SERVER_ENV] = envNew;
      if (envSimple === undefined) delete process.env[SIMPLE_MODE_ENV];
      else process.env[SIMPLE_MODE_ENV] = envSimple;

      const response = POST();
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const body = await response.json();
      const expected = serverDefaultsFromEnvironment({
        [DEFAULT_THEME_ENV]: envTheme,
        [NEW_DESIGNS_ON_SERVER_ENV]: envNew,
        [SIMPLE_MODE_ENV]: envSimple,
      });
      expect(body).toEqual(expected);
      expect(body.theme).toBe(parseDefaultTheme(envTheme));
      expect(body.newDesignsOnServer).toBe(parseNewDesignsOnServer(envNew));
      expect(body.simpleMode).toBe(parseSimpleMode(envSimple));

      const roundTripped = await fetchServerDefaults((async () => ({
        ok: true,
        json: async () => body,
      })) as unknown as typeof fetch);
      expect(roundTripped).toEqual(expected);
    }
  });

  it("routes /?editor=1 bareEditorStart through serverAnswer.wait() and newDesignsGoToServer()", () => {
    const page = pageSource();
    const bare = sliceBetween(page, "if (!bareEditorStart || !mounted) return;", "const openLylProjectFromFile = useCallback(");
    expect(bare).toContain("await serverAnswer.wait()");
    expect(bare).toContain("if (newDesignsGoToServer())");
    expect(bare).toContain("createProjectInStoreFolderRef.current({ keepQuery: true })");
  });

  it("awaits serverAnswer.wait() before deciding folder destination in createFolder", () => {
    const page = pageSource();
    const fn = sliceBetween(page, "const createFolder =", "const changeFolders =");
    expect(fn).toContain("await serverAnswer.wait()");
    expect(fn.indexOf("await serverAnswer.wait()")).toBeLessThan(fn.indexOf("newDesignsGoToServer()"));
  });

  it("uses createNewDesign for openLatestProject and SafeModeErrorBoundary onNewEmptyProject", () => {
    const page = pageSource();
    const openLatest = sliceBetween(page, "const openLatestProject =", "const openDashboard =");
    expect(openLatest).toContain("void createNewDesign()");
    expect(openLatest).not.toContain("createAndOpenProject()");

    const safeMode = sliceBetween(page, "<SafeModeErrorBoundary", "<LayerlingEditor");
    expect(safeMode).toContain("onNewEmptyProject={() => void createNewDesign()}");
  });

  it("guards changeNewDesignsOnServer and takeSharedProjectIntoBrowser when server locks newDesignsOnServer to always", () => {
    const page = pageSource();
    const change = sliceBetween(page, "const changeNewDesignsOnServer = useCallback(", "const [themePreference");
    expect(change).toContain('if (serverNewDesignsRef.current === "always") return;');

    const take = sliceBetween(page, "const takeSharedProjectIntoBrowser = useCallback(", "const saveActiveProjectToShared = useCallback(");
    expect(take).toContain('if (serverNewDesignsRef.current === "always") return;');
  });

  it("places restored differing backup copies on the server when toServer is active", () => {
    const page = pageSource();
    const differing = sliceBetween(page, "if (choice === \"replace\") {\n            setProjectShapesById", "await showRestored(taken, choice === \"replace\"");
    expect(differing).toContain("toServer");
    expect(differing).toContain("placeNewDesign(");
  });
});
