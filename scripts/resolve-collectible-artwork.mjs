// Resolve inventory artwork from the game-specific wiki categories.
// Run after build:api. Never overwrite the existing area artwork manifest.
// References are candidates for visual review, not redistribution permissions.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const path = join(root, "src/data/collectible-artwork.json");
const manifest = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
const endpoint = "https://hollowknight.wiki/mw/api.php";
async function query(args) {
  const response = await fetch(endpoint + "?" + new URLSearchParams({
    action: "query", format: "json", formatversion: "2", ...args,
  }), {
    headers: { "User-Agent": "HKGuideArtwork/1.0 (fan project; metadata lookup)" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Wiki HTTP " + response.status + "; manifest unchanged");
  const result = await response.json();
  if (result.error || !result.query) throw new Error("Wiki query failed; manifest unchanged");
  return result;
}
const pause = () => new Promise(resolve => setTimeout(resolve, 600));
async function categoryFiles(category) {
  let continuation = {};
  const files = [];
  do {
    const result = await query({ list: "categorymembers", cmtitle: category,
      cmtype: "file", cmlimit: "max", ...continuation });
    files.push(...(result.query.categorymembers || []).map(x => x.title.replace(/^File:/, "")));
    continuation = result.continue;
    await pause();
  } while (continuation);
  return files.filter(file => /\.(png|webp|jpe?g|gif)$/i.test(file));
}
const normalize = name => name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
function fileKey(file) {
  return normalize(file.replace(/\.[^.]+$/, "")
    .replace(/^(?:Icon\s+)?(?:HK|SS)\s+/i, "")
    .replace(/^Icon\s+/i, "")
    .replace(/\s+\((?:Hollow Knight|Silksong)\)$/i, "")
    .replace(/\s+(?:Icon|Splash(?: Clear)?|Art)$/i, ""));
}
// Prefer a clean inventory icon over an in-game capture or splash illustration.
// All candidates must already match the same normalized collectible name.
function rankFile(file, prefix) {
  const stem = file.replace(/\.[^.]+$/, "");
  let score = 0;
  if (new RegExp("^Icon " + prefix + " ", "i").test(stem)) score += 40;
  else if (/^Icon /i.test(stem) || / Icon$/i.test(stem)) score += 20;
  if (/\.png$/i.test(file)) score += 5;
  if (/ Splash(?: Clear)?$/i.test(stem)) score -= 15;
  if (/ Art$/i.test(stem)) score -= 10;
  return score;
}
function selectFile(options, prefix) {
  const ranked = [...new Set(options)].map(file => ({file, score: rankFile(file, prefix)}))
    .sort((a,b) => b.score - a.score);
  if (ranked.length === 1 || (ranked.length > 1 && ranked[0].score > ranked[1].score)) return ranked[0].file;
  return null;
}
const sharedGroups = {
  hollow: { grubs: "Grub", maskshards: "Mask Shard", vesselfragments: "Vessel Fragment",
    paleore: "Pale Ore", charmnotches: "Charm Notch" },
  silksong: { spoolfragments: "Spool Fragment", memorylockets: "Memory Locket",
    paleoil: "Pale Oil", craftmetal: "Craftmetal", silkhearts: "Silk Heart", fleas: "Flea" },
};
const pending = [];
for (const [game, prefix] of [["hollow", "HK"], ["silksong", "SS"]]) {
  const files = await categoryFiles("Category:X " + prefix + " Sprites Inventory");
  if (!files.length) throw new Error("Inventory category returned no files for " + game);
  const entries = JSON.parse(readFileSync(join(root, "public/api", game, "collectibles.json"), "utf8"));
  const matches = new Map();
  for (const file of files) {
    const key = fileKey(file);
    matches.set(key, [...(matches.get(key) || []), file]);
  }
  const found = [];
  for (const entry of entries) {
    const id = game + ":" + entry.name;
    if (["specific-reference", "specific", "shared-item"].includes(entry.artworkStatus) || manifest[id]) continue;
    let shared = sharedGroups[game][entry.group];
    // Named flea characters and story encounters need their own artwork.
    if (entry.group === "fleas" && /\(/.test(entry.name)) shared = undefined;
    if (/^Simple Key #\d+$/.test(entry.name)) shared = "Simple Key";
    const target = shared || entry.name.replace(/^Nail Upgrade \d+: /, "");
    const options = matches.get(normalize(target)) || [];
    const file = selectFile(options, prefix);
    if (!file) { pending.push(id + " (" + options.length + " matches): " + options.join(" | ")); continue; }
    found.push({ id, file, status: shared ? "shared-item" : "specific-reference" });
  }
  const unique = [...new Set(found.map(x => x.file))];
  const confirmed = new Map();
  for (let i = 0; i < unique.length; i += 30) {
    const result = await query({ prop: "imageinfo", iiprop: "url|mime",
      titles: unique.slice(i, i + 30).map(file => "File:" + file).join("|") });
    for (const page of result.query.pages || []) {
      const info = page.imageinfo?.[0];
      if (info?.mime?.startsWith("image/") && /^https:\/\//.test(info.url)) {
        confirmed.set(page.title.replace(/^File:/, ""), info.url);
      }
    }
    await pause();
  }
  for (const match of found) {
    const url = confirmed.get(match.file);
    if (!url) { pending.push(match.id + " (unconfirmed file)"); continue; }
    manifest[match.id] = { file: match.file, url, status: match.status };
  }
  console.log(game + ": " + files.length + " inventory files checked");
}
writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
console.log("Saved " + Object.keys(manifest).length + " additional artwork mappings.");
console.log("Still needs manual review:\n" + pending.join("\n"));
