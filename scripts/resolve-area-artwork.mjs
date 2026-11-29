// Optional network-assisted lookup. The normal API build remains offline.
// Only add files confirmed by MediaWiki imageinfo; preserve curated entries.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), "hk-area-art-"));
const modulePath = join(tmp, "areas.mjs");
writeFileSync(modulePath, readFileSync(join(root, "src/data/areas.js")));
const { hollowAreas, silksongAreas } = await import(pathToFileURL(modulePath));
const path = join(root, "src/data/area-artwork.json");
const manifest = JSON.parse(readFileSync(path, "utf8"));
const areas = [...hollowAreas, ...silksongAreas];
const pending = areas.filter(area => !area.assetPath && !manifest[area.id]);
const candidates = new Map();
for (const area of pending) {
  const prefix = area.game === "hollow" ? "HK" : "SS";
  for (const name of new Set([area.name, area.name.replace(/^The /, "")])) {
    candidates.set("File:Screenshot " + prefix + " " + name + " 01.png", area.id);
  }
}
const titles = [...candidates.keys()];
for (let i = 0; i < titles.length; i += 30) {
  const params = new URLSearchParams({
    action: "query", prop: "imageinfo", iiprop: "url|mime",
    format: "json", formatversion: "2", redirects: "1",
    titles: titles.slice(i, i + 30).join("|"),
  });
  const response = await fetch("https://hollowknight.wiki/mw/api.php?" + params, {
    headers: { "User-Agent": "HKGuideAreaArtwork/1.0 (fan project; metadata lookup)" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Wiki returned HTTP " + response.status + "; manifest unchanged.");
  const result = await response.json();
  if (result.error || !result.query?.pages) throw new Error("Wiki query failed; manifest unchanged.");
  const redirects = new Map([...(result.query.normalized || []), ...(result.query.redirects || [])].map(x => [x.from, x.to]));
  for (const title of titles.slice(i, i + 30)) {
    let canonical = title;
    const seen = new Set();
    while (redirects.has(canonical) && !seen.has(canonical)) {
      seen.add(canonical); canonical = redirects.get(canonical);
    }
    const page = result.query.pages.find(p => p.title === canonical);
    if (!page?.imageinfo?.[0]?.mime?.startsWith("image/") || !page.imageinfo[0].url) continue;
    const id = candidates.get(title);
    if (!manifest[id]) manifest[id] = page.title.replace(/^File:/, "");
  }
  await new Promise(resolve => setTimeout(resolve, 500));
}
// Second pass: look at screenshots actually listed on each area's wiki page.
// Accept only game-matched screenshots whose names identify that exact area.
const normalizeName = name => name.normalize("NFKD").toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9]/g, "");
async function query(args) {
  const response = await fetch("https://hollowknight.wiki/mw/api.php?" + new URLSearchParams({
    action: "query", format: "json", formatversion: "2", ...args,
  }), {
    headers: { "User-Agent": "HKGuideAreaArtwork/1.0 (fan project; metadata lookup)" },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Wiki HTTP " + response.status + "; manifest unchanged");
  const result = await response.json();
  if (result.error || !result.query) throw new Error("Wiki query failed; manifest unchanged");
  return result;
}
const pause = () => new Promise(resolve => setTimeout(resolve, 600));
for (const area of areas.filter(a => !a.assetPath && !manifest[a.id])) {
  const title = decodeURIComponent(new URL(area.wikiUrl).pathname.split("/w/")[1]).replace(/_/g, " ");
  const prefix = area.game === "hollow" ? "HK" : "SS";
  const files = new Set();
  let continuation = {};
  do {
    const result = await query({ titles: title, prop: "images", imlimit: "max", redirects: "1", ...continuation });
    for (const page of result.query.pages || []) {
      for (const image of page.images || []) files.add(image.title.replace(/^File:/, ""));
    }
    continuation = result.continue;
    await pause();
  } while (continuation);
  const target = normalizeName(area.name);
  const pattern = new RegExp("^Screenshot " + prefix + " (.+?)\\s+([0-9]+)\\.(png|jpe?g|webp)$", "i");
  const matches = [...files].map(file => ({file, match: file.match(pattern)}))
    .filter(x => x.match && normalizeName(x.match[1]) === target)
    .sort((a,b) => Number(a.match[2]) - Number(b.match[2]));
  if (!matches.length) continue;
  const file = matches[0].file;
  const result = await query({ titles: "File:" + file, prop: "imageinfo", iiprop: "url|mime" });
  if (result.query.pages?.some(p => p.imageinfo?.[0]?.mime?.startsWith("image/") && p.imageinfo[0].url)) {
    manifest[area.id] = file;
    console.log("Matched " + area.name + ": " + file);
  }
  await pause();
}
writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
const missing = areas.filter(area => !area.assetPath && !manifest[area.id]);
console.log("Specific area artwork: " + (areas.length - missing.length) + "/" + areas.length);
console.log("Still needs manual review:", missing.map(area => area.id).join(", ") || "none");
