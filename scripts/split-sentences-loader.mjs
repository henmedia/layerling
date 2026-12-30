import { fileURLToPath } from "node:url";
import { partOfCatalogue, startPageSentences } from "./start-page-sentences.mjs";

/** webpack loader of the production build: a language's sentences for the start page, or the rest (start-page-sentences.mjs). */
export default function splitSentences(source) {
  const { keys, files } = startPageSentences();
  // Which sentences the start page needs follows from these files: with one changed, the part kept from the last build is out of date.
  for (const file of [...files, fileURLToPath(import.meta.url), fileURLToPath(new URL("./start-page-sentences.mjs", import.meta.url))]) this.addDependency(file);
  return partOfCatalogue(source, this.getOptions().part, keys);
}
