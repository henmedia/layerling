/** Eight tables, so eight bytes go in one step: a backup of many megabytes is added up in a fraction of a second. */
let tables: Uint32Array[] | null = null;

function crcTables() {
  if (tables) return tables;
  const first = new Uint32Array(256);
  for (let value = 0; value < 256; value += 1) {
    let sum = value;
    for (let bit = 0; bit < 8; bit += 1) sum = sum & 1 ? (sum >>> 1) ^ 0xedb88320 : sum >>> 1;
    first[value] = sum;
  }
  const made = [first];
  for (let step = 1; step < 8; step += 1) {
    const before = made[step - 1];
    made.push(before.map((sum) => (sum >>> 8) ^ first[sum & 255]));
  }
  tables = made;
  return made;
}

/** The checksum a ZIP keeps of each of its files (CRC-32). */
export function crc32(bytes: Uint8Array): number {
  const [t0, t1, t2, t3, t4, t5, t6, t7] = crcTables();
  const end = bytes.byteLength;
  let sum = 0xffffffff;
  let at = 0;
  for (; at + 8 <= end; at += 8) {
    const low = sum ^ (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24));
    sum = t7[low & 255] ^ t6[(low >>> 8) & 255] ^ t5[(low >>> 16) & 255] ^ t4[low >>> 24]
      ^ t3[bytes[at + 4]] ^ t2[bytes[at + 5]] ^ t1[bytes[at + 6]] ^ t0[bytes[at + 7]];
  }
  for (; at < end; at += 1) sum = (sum >>> 8) ^ t0[(sum ^ bytes[at]) & 255];
  return (sum ^ 0xffffffff) >>> 0;
}
