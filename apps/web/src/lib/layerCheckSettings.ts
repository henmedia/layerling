import { layerCheckPlateCenters } from "@/lib/buildPlates";
import { LAYER_CHECK_DEFAULTS, normalizeLayerCheckOptions, type LayerCheckOptions } from "@/lib/layerCheck";
import { readRawStoredObject, unknownStoredObjectKeys } from "@/lib/storedObjectExtras";
import type { WorkplaneWorkspaceSettings } from "@/types/layerling";

const LAYER_CHECK_SETTINGS_KEY = "layerling.layerCheck";

type Stored = Omit<LayerCheckOptions, "buildVolume" | "plateCenters">;

/**
 * The layer check's settings as last used in this browser; the nozzle of the print check when none were kept yet. Blocked
 * storage gives the defaults.
 */
export function readLayerCheckSettings(nozzle = LAYER_CHECK_DEFAULTS.nozzle): Stored {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(LAYER_CHECK_SETTINGS_KEY) ?? "null");
    const stored = raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Partial<Stored> : null;
    const hasNozzle = typeof stored?.nozzle === "number" && Number.isFinite(stored.nozzle);
    const given = stored ? { ...stored, nozzle: hasNozzle ? stored.nozzle : nozzle } : { nozzle };
    const { buildVolume: _volume, plateCenters: _plates, ...settings } = normalizeLayerCheckOptions(given);
    return settings;
  } catch {
    const { buildVolume: _volume, plateCenters: _plates, ...settings } = normalizeLayerCheckOptions({ nozzle });
    return settings;
  }
}

const KNOWN_LAYER_CHECK_KEYS = new Set([...Object.keys(LAYER_CHECK_DEFAULTS), "plateCenters", "round"]);

export function writeLayerCheckSettings(settings: Stored) {
  try {
    const extras = unknownStoredObjectKeys(readRawStoredObject(window.localStorage, LAYER_CHECK_SETTINGS_KEY), KNOWN_LAYER_CHECK_KEYS);
    window.localStorage.setItem(LAYER_CHECK_SETTINGS_KEY, JSON.stringify({ ...extras, ...settings }));
  } catch {
    // Blocked storage: the settings hold until the page is closed.
  }
}

/** Fingerprint of the workspace settings that affect layer checks (printer volume/shape and build plates). */
export function layerCheckWorkspaceKey(workspace: Pick<WorkplaneWorkspaceSettings, "printer" | "width" | "depth" | "plates" | "platesPerRow">): string {
  return JSON.stringify([workspace.printer ?? null, layerCheckPlateCenters(workspace)]);
}
