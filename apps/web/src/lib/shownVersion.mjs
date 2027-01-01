/**
 * A version as people read it. From 2.0 on a release has one number after the point: 2.0, 2.1, 2.2. Underneath it stays
 * 2.0.0 (the tag, package.json, the .lyl file, whatsNew.json), because npm wants three numbers and every installed 1.x
 * compares three: a tag "v2.0" would never be offered to it as an update. A small release in between keeps its third
 * number (2.0.1), and the releases before 2.0 stay as they were called.
 *
 * @param {string} version
 * @returns {string}
 */
export function shownVersion(version) {
  return version.replace(/^(v?(?:[2-9]|[1-9]\d+)\.\d+)\.0$/i, "$1");
}
