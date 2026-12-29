import { ensureLanguageLoaded } from "@/lib/i18n";
import { ensureVasePatternMaps } from "@/lib/vasePatternMaps";

// German and the vase's pattern maps are fetched on demand; tests read them synchronously, so both are loaded before each test file starts.
await Promise.all([ensureLanguageLoaded("de"), ensureVasePatternMaps()]);
