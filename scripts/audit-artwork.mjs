// Run after npm run build:api. Read-only; does not download any images.
// Counts endpoint records, not unique cards: category endpoints intentionally
// overlap legacy Guide datasets. A reference is not a verified image download.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../public/api/", import.meta.url));
const read = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const index = read("index.json");
const rows = [];
let missing = 0;
for (const endpoint of index.endpoints.filter(path => /^(hollow|silksong)\//.test(path))) {
  const entries = read(endpoint);
  if (!Array.isArray(entries)) continue;
  const counts = { specific: 0, sharedItem: 0, placeholder: 0, missing: 0, unclassified: 0 };
  const pending = [];
  for (const entry of entries) {
    const url = entry.iconUrl || entry.imageUrl;
    const status = entry.artworkStatus;
    let bucket;
    if (!url) bucket = "missing";
    else if (status === "specific" || status === "specific-reference") bucket = "specific";
    else if (status === "shared-item") bucket = "sharedItem";
    else if (status === "placeholder") bucket = "placeholder";
    else bucket = "unclassified";
    counts[bucket]++;
    if (bucket !== "specific" && bucket !== "sharedItem") pending.push(entry.name);
  }
  missing += counts.missing;
  rows.push({ endpoint, total: entries.length, ...counts, pending });
}
console.table(rows.map(({ pending, ...row }) => row));
for (const row of rows) {
  if (row.pending.length) console.log("\n" + row.endpoint + " — needs review:\n" + row.pending.join(", "));
}
console.log("\nSpecific = mapped reference, not a verified successful download. Shared-item = the same physical item type. Counts overlap between endpoints.");
if (missing) process.exitCode = 1;
if (process.argv.includes("--strict") && rows.some(row => row.pending.length)) process.exitCode = 1;
