import type { WhatsNewEntry } from "@/lib/whatsNew";
import whatsNewData from "./whatsNew.json";

/**
 * The highlights of every release, newest first. An entry shows from the moment
 * the program reaches its version. They live in whatsNew.json next to this file. That
 * file is also what an installation fetches from GitHub, in the version of the
 * release tag, to preview an update before it is installed - so it is a plain
 * data file and is updated with every release. Only loadWhatsNew imports this, so
 * the data stays out of the first load.
 */
export const WHATS_NEW: readonly WhatsNewEntry[] = whatsNewData as WhatsNewEntry[];
