import { addEnglishSentences } from "@/lib/i18n";
import { MESSAGES_EN } from "@/lib/messages.en?part=rest";

/**
 * Imported first by every worker whose code speaks (t of lib/i18n.ts): the production build gives lib/messages.en.ts
 * only the start page's sentences, and a worker needs the others at once. The page fetches them with the editor instead.
 */
addEnglishSentences(MESSAGES_EN);
