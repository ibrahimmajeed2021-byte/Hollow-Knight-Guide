// Resolve artwork once per unique gacha card, independently of Guide records.
import {readFileSync, writeFileSync, existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const path = join(root, "src/data/gacha-artwork.json");
const manifest = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
const cards = JSON.parse(readFileSync(join(root, "public/api/gacha/catalog.json"), "utf8"));
const endpoint = "https://hollowknight.wiki/mw/api.php";
const pause = () => new Promise(r => setTimeout(r, 650));
async function query(args) {
  const response = await fetch(endpoint + "?" + new URLSearchParams({
    action: "query", format: "json", formatversion: "2", ...args,
  }), {headers: {"User-Agent": "HKGuideGachaArtwork/1.0 (fan project; metadata lookup)"},
    signal: AbortSignal.timeout(30000)});
  if (!response.ok) throw Error("Wiki HTTP " + response.status);
  const data = await response.json();
  if (data.error || !data.query) throw Error("Wiki query failed: " + JSON.stringify(data.error));
  await pause();
  return data.query;
}
const normalize = s => s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "");
const titleKey = s => normalize(s.replace(/\s*\((Hollow Knight|Silksong)\)$/i, "").replace(/^The /i, ""));
const fileKey = s => normalize(s.replace(/\.[^.]+$/, "")
  .replace(/^(?:Screenshot|Icon|Sprite|Quest|Wish)\s+/i, "")
  .replace(/^(?:HK|SS)\s+/i, "")
  .replace(/\s+(?:Idle|Icon|Sprite|Art|Splash(?: Clear)?|[0-9]+)$/i, "")
  .replace(/^The /i, ""));
const imageFile = /\.(png|webp|jpe?g|gif)$/i;
const badFile = /(?:^|[\s_-])(mapshot|map|logo|banner|button|unused|cut content|placeholder|wiki)(?:[\s_.-]|$)/i;
const mapped = c => ["specific", "specific-reference", "shared-item"].includes(c.artworkStatus);
const exactFiles = {
  "hollow-item-grub": ["Grub Greenpath Location 1.png"],
  "hollow-upgrade-sharpened-nail": ["Nail 2 Sharpened Nail.png"],
  "hollow-upgrade-channelled-nail": ["Nail 3 Channelled Nail.png"],
  "hollow-upgrade-coiled-nail": ["Nail 4 Coiled Nail.png"],
  "hollow-upgrade-pure-nail": ["Nail 5 Pure Nail.png"],
};
function targetTitle(card) {
  // Objectives often redirect to unrelated pages. Only exact names are eligible.
  const name = card.name.replace(/^(SEEK|SAVE|OPEN|ASCEND|LEARN|DEFEAT|DESTROY|CLAIM|DESCEND|SPRINT|WITNESS|STEEL):\s*/,"");
  if (card.wikiUrl && card.category === "area") {
    const tail = new URL(card.wikiUrl).pathname.split("/w/")[1];
    if (tail) return decodeURIComponent(tail).replace(/_/g," ");
  }
  return name;
}
function infoboxFiles(wikitext) {
  // Read only explicit image fields from a matching infobox, not arbitrary article images.
  const start = wikitext.search(/\{\{\s*(?:HK\s+|SS\s+)?Infobox\b/i);
  if (start < 0) return [];
  const block = wikitext.slice(start).split(/\n\}\}/)[0];
  return [...block.matchAll(/^\s*\|\s*(?:image|image1|image2|header|headerimage)\s*=\s*(?:\[\[(?:File|Image):)?([^|\]\n{}]+?\.(?:png|gif|webp|jpe?g))(?=\s*(?:\||\]\]|$))/gim)]
    .map(m => m[1].trim().replace(/_/g," "));
}
const report = [];
const before = Object.keys(manifest).length;
const owners = new Map();
for (const card of cards) {
  const url = card.imageUrl;
  if (url && mapped(card)) owners.set(url, card.id);
}
for (const [id, value] of Object.entries(manifest)) {
  if (value.url) owners.set(value.url, id);
}
const pending = cards.filter(c => !manifest[c.id] && (!mapped(c) || exactFiles[c.id]));
for (const card of pending) {
  const title = targetTitle(card);
  const explicit = exactFiles[card.id] || [];
  let files = explicit;
  let article = title;
  let candidates = [];
  if (!files.length) {
    const q = await query({titles:title, redirects:"1", prop:"revisions|images|pageimages",
      rvprop:"content", rvslots:"main", imlimit:"max", piprop:"name", pilicense:"any"});
    const page = q.pages?.[0];
    if (!page || page.missing || titleKey(page.title) !== titleKey(title)) {
      report.push({id:card.id,name:card.name,reason:"No matching dedicated article",article:page?.title || title});
      continue;
    }
    article = page.title;
    const listed = (page.images || []).map(i => i.title.replace(/^File:/,""));
    const wikitext = page.revisions?.[0]?.slots?.main?.content || "";
    const box = infoboxFiles(wikitext);
    candidates = [...new Set([...box, page.pageimage, ...listed].filter(f => f && imageFile.test(f) && !badFile.test(f)))];
    const name = titleKey(card.name);
    const target = titleKey(title);
    // A named match is strongest. For a dedicated wish/NPC/area article, an
    // explicit unique infobox image may also be relevant, but remains a review candidate.
    files = candidates.filter(f => [name,target].includes(fileKey(f)));
    if (files.length !== 1) {
      const boxMatches = candidates.filter(f => box.includes(f) && files.includes(f));
      if (boxMatches.length === 1) files = boxMatches;
    }
    if (files.length !== 1) {
      report.push({id:card.id,name:card.name,article,reason:"Needs visual selection",candidates:candidates.slice(0,30)});
      continue;
    }
  }
  const q = await query({titles:"File:"+files[0],prop:"imageinfo",iiprop:"url|mime"});
  const page = q.pages?.[0];
  const info = page?.imageinfo?.[0];
  if (!info?.mime?.startsWith("image/") || !/^https:\/\//.test(info.url)) {
    report.push({id:card.id,name:card.name,reason:"File not confirmed",candidates:files});
    continue;
  }
  const owner = owners.get(info.url);
  if (owner && owner !== card.id) {
    report.push({id:card.id,name:card.name,reason:"Image also used by "+owner,candidates:files});
    continue;
  }
  owners.set(info.url,card.id);
  manifest[card.id] = {file:page.title.replace(/^File:/,""),url:info.url,
    source:"https://hollowknight.wiki/w/"+encodeURIComponent(article.replace(/ /g,"_")),
    status:"specific-reference"};
  console.log("Matched "+card.id+" -> "+manifest[card.id].file);
  // Checkpoint successful matches, so a later network error doesn't lose progress.
  writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
}
writeFileSync(path,JSON.stringify(manifest,null,2)+"\n");
writeFileSync(join(root,"public/api/gacha/artwork-candidates.json"),JSON.stringify(report,null,2));
console.log("New unique-card mappings: "+(Object.keys(manifest).length-before));
console.log("Still requires review: "+report.length);
console.log("Candidate report: public/api/gacha/artwork-candidates.json");
