// Draft gacha catalog: preserve the Guide's per-location records.
import { cardDescription } from "./gacha-descriptions.mjs";
const sharedNames = {
  grubs: "Grub", maskshards: "Mask Shard", vesselfragments: "Vessel Fragment",
  paleore: "Pale Ore", charmnotches: "Charm Notch", spoolfragments: "Spool Fragment",
  memorylockets: "Memory Locket", silkhearts: "Silk Heart", paleoil: "Pale Oil",
  craftmetal: "Craftmetal", fleas: "Flea",
};
const bossAliases = {
  "Lace (Deep Docks)": "Lace", "Lace (The Cradle)": "Lace",
  "Moss Mother (Ruined Chapel)": "Moss Mother", "Moss Mother (Weavenest Atla)": "Moss Mother",
  "Savage Beastfly (Chapel of the Beast)": "Savage Beastfly", "Savage Beastfly (Far Fields)": "Savage Beastfly",
  "Skull Tyrant (The Marrow & Bone Bottom)": "Skull Tyrant",
  "Skull Tyrant (Bone Bottom rematch)": "Skull Tyrant",
};
const skillNames = new Set(["Silkspear", "Thread Storm", "Cross Stitch", "Sharpdart", "Rune Rage", "Pale Nails"]);
const slug = value => value.normalize("NFKD").toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const good = entry => Boolean(entry.iconUrl || entry.imageUrl) &&
  ["specific-reference", "specific", "shared-item"].includes(entry.artworkStatus);
function identity(entry, game, type) {
  let name = entry.name;
  let category = type;
  if (type === "boss" && game === "silksong") name = bossAliases[name] || name;
  if (type === "equipment") category = game === "hollow" ? "charm" : entry.kind === "Crest" ? "crest" : "tool";
  if (type === "collectible") {
    category = ({abilities:"ability", spells:"spell", nailarts:"nail-art", keys:"key-item", keyitems:"key-item",
      dreamers:"npc", wishes:"wish", objectives:"objective", trials:"challenge", godhome:"challenge",
      milestones:"upgrade", mementos:"memento", bellhome:"upgrade"})[entry.group] || "item";
    if (entry.group === "fleas") {
      name = entry.name.match(/\(([^)]+)\)$/)?.[1] || "Flea";
      category = "npc";
    } else if (sharedNames[entry.group]) name = sharedNames[entry.group];
    if (/^Simple Key #\d+$/.test(name)) name = "Simple Key";
    if (/^Nail Upgrade \d+: /.test(name)) name = name.replace(/^Nail Upgrade \d+: /, "");
    if (name === "Silk Heart") category = "item";
    if (name === "Godtuner") category = "key-item";
    if (game === "silksong" && skillNames.has(name)) category = "silk-skill";
  }
  // The Hall of Gods is a place, not a second card for unlocking the same place.
  if (game === "hollow" && category === "challenge" && name === "Hall of Gods") category = "area";
  return { name, category };
}
export function buildDraftCatalog(sources) {
  const groups = new Map();
  for (const {game, type, entries} of sources) {
    for (const entry of entries) {
      if (!entry.name) throw new Error("Unnamed entry in " + game + "/" + type);
      const {name, category} = identity(entry, game, type);
      const id = game + "-" + category + "-" + slug(name);
      const group = groups.get(id) || {id, name, game, category, entries: []};
      group.entries.push(entry);
      groups.set(id, group);
    }
  }
  return [...groups.values()].map(({entries, ...card}) => {
    // Input order is a candidate, not a verified progression route.
    const first = entries[0];
    const artwork = good(first) ? first : entries.find(good) || first;
    return {
      ...card,
      description: cardDescription(card, entries),
      imageUrl: artwork.iconUrl || artwork.imageUrl || null,
      iconFallbackUrl: artwork.iconFallbackUrl || null,
      artworkStatus: artwork.artworkStatus || "missing",
      artworkSource: artwork.artworkSource || null,
      wikiUrl: first.wikiUrl || null,
      firstEncounter: {location: first.location || first.locations?.[0]?.name || null,
        act: first.act ?? null, requires: first.requires || null,
        health: first.health ?? null, status: "needs-review"},
      sourceEntries: entries.map(entry => entry.name),
      locations: [...new Set(entries.flatMap(entry => [
        ...(entry.location ? [entry.location] : []),
        ...(entry.locations || []).map(loc => loc.name).filter(Boolean)
      ]))],
      rarity: null,
    };
  }).sort((a,b) => a.id.localeCompare(b.id));
}
