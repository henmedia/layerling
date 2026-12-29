import { ensureVasePatternMaps } from "@/lib/vasePatternMaps";

// Vase pattern maps are fetched on demand; e2e tests render panels and vases synchronously, so load them before each file.
await ensureVasePatternMaps();
