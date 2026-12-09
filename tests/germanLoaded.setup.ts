import { ensureLanguageLoaded } from "@/lib/i18n";

// German is fetched like the other languages since Antigravity round 31; the tests switch to it and read its sentences
// at once, as before, so its file is there before each test file starts.
await ensureLanguageLoaded("de");
