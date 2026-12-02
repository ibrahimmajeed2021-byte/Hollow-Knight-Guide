// Candidate regional collections from the actual obtainable card pool.
// Keep game identity in every lookup: the two Abyss regions are distinct.
const normalize = value => String(value ?? "").normalize("NFKD").toLowerCase()
  .replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const contains = (text, name) => (" " + text + " ").includes(" " + name + " ");
const locationText = value => typeof value === "string" ? value : value?.name || value?.location || "";
// Tracks with names that do not identify their area directly. These are
// candidate associations for review, not claims about first encounter.
const soundtrackAreas = {
  hollow: {
    Crossroads: ["Forgotten Crossroads"],
    "False Knight": ["Forgotten Crossroads"],
    "Shaman Theme": ["Ancestral Mound"],
    "Mantis Lords": ["Mantis Village"],
    "Soul Master": ["Soul Sanctum"],
    "The Collector": ["Tower of Love"],
    "Marissa's Song": ["Pleasure House"],
    Waterways: ["Royal Waterways"],
    "Waterways (Action)": ["Royal Waterways"],
    "Dung Defender": ["Royal Waterways"],
    "White Defender": ["Royal Waterways"],
    "Broken Vessel": ["Ancient Basin"],
    Nosk: ["Deepnest"],
    "Hive Knight": ["The Hive"],
    "The White Lady": ["Queen's Gardens"],
    "Pale King's Throne": ["White Palace"],
    Abyss: ["The Abyss"],
    "Birthplace (Stage 1)": ["The Abyss"],
    "Birthplace (Stage 2)": ["The Abyss"],
    "Birthplace (Stage 3)": ["The Abyss"],
    "Birthplace (Stage 4)": ["The Abyss"],
    "Birthplace (Stage 5)": ["The Abyss"],
    "Birthplace (Full)": ["The Abyss"],
    "Sealed Vessel": ["Temple of the Black Egg"],
    "Final Boss Atrium": ["Temple of the Black Egg"],
    "Gods & Glory": ["Godhome"],
    "Pure Vessel": ["Godhome"],
    "Sisters of Battle": ["Godhome"],
    "Furious Gods": ["Godhome"],
    "Haunted Foes": ["Godhome"]
  },
  silksong: {
    "Bonebottom (Silksong Sample)": ["Bone Bottom"],
    "Hunter's Trail": ["Hunter's March"],
    "Fourth Chorus": ["Far Fields"],
    Widow: ["Bellhart"],
    "Sister Splinter": ["Shellwood"],
    "Last Judge": ["Blasted Steps"],
    Phantom: ["Exhaust Organ"],
    "Cogwork Dancers": ["Cogwork Core"],
    Trobbio: ["The Stage"],
    "Tormented Trobbio": ["The Stage"],
    "The Choir": ["High Halls"],
    "Skarrsinger Karmelita": ["Hunter's March"],
    "Crust King Khann": ["Sands of Karak"],
    "Lost Verdania": ["Verdania"],
    "Clover Dancers": ["Verdania"]
  }
};
// Endings are separate cards, not extra boss encounters. Assign them to the
// region where their decisive encounter occurs; epilogues span regions and
// deliberately remain game-wide requirements.
// Sources: https://hollowknight.wiki/w/Endings_(Hollow_Knight)
// https://hollowknight.wiki/w/Endings_(Silksong)
const endingAreas={
 hollow:{"The Hollow Knight":["Temple of the Black Egg"],"Sealed Siblings":["Temple of the Black Egg"],"Dream No More":["Temple of the Black Egg"],"Embrace the Void":["Godhome"],"Delicate Flower":["Godhome"]},
 silksong:{"Weaver Queen":["The Cradle"],"Twisted Child":["The Cradle"],"Snared Silk":["The Cradle"],"Sister of the Void":["The Abyss"]}
};
export function buildRegionalThemes(areas, cards, reviewedLocations = {}) {
  const groups = new Map();
  const audit = { unassignedCards: [], unmatchedLocations: [], emptyThemes: [], reviewedLocations: [] };
  const assigned = new Map();
  for (const area of areas) {
    const key = area.game + ":" + normalize(area.name);
    if (groups.has(key)) throw new Error("Duplicate regional area: " + key);
    groups.set(key, {...area, required: new Set()});
  }
  function add(group, id, visited = new Set()) {
    if (!group) return;
    if (visited.has(group.id)) throw new Error("Cyclic area hierarchy: " + group.id);
    visited.add(group.id);
    group.required.add(id);
    if (!assigned.has(id)) assigned.set(id, new Set());
    assigned.get(id).add(group.id);
    if (group.parentArea) {
      const parent = groups.get(group.game + ":" + normalize(group.parentArea));
      if (!parent) throw new Error("Unknown parent: " + group.parentArea);
      add(parent, id, visited);
    }
  }
  const unique = new Map(cards.map(card => [card.id, card]));
  for (const card of unique.values()) {
    const candidates = [...groups.values()].filter(a => a.game === card.game);
    function matches(value, source) {
      const name = normalize(locationText(value));
      if (!name) return;
      const exact = candidates.filter(a => normalize(a.name) === name);
      // Prefer exact names, then specific contained area names; never match
      // across games or use a raw substring like "mist" in "mistake".
      const matched = exact.length ? exact : candidates.filter(a => contains(name, normalize(a.name)));
      for (const a of matched) add(a, card.id);
      if (!matched.length) audit.unmatchedLocations.push({cardId:card.id, location:locationText(value), source});
    }
    const reviewed=reviewedLocations[card.id];
    if(reviewed){
      if(!Array.isArray(reviewed.areas)||new Set(reviewed.areas).size!==reviewed.areas.length||!reviewed.reason||!reviewed.source?.startsWith("https://hollowknight.wiki/w/"))throw Error("Invalid reviewed location record: "+card.id);
      for(const name of reviewed.areas){
        const group=groups.get(card.game+":"+normalize(name));
        if(!group)throw Error("Reviewed area not present in same game: "+card.id+" "+name);
        add(group,card.id);
      }
      audit.reviewedLocations.push({cardId:card.id,...reviewed});
    }else{
    if (card.category === "area") {
      const own = candidates.find(a => a.id === card.id || normalize(a.name) === normalize(card.name));
      if (own) add(own, card.id);
    }
    for (const location of card.locations || []) matches(location, "locations");
    matches(card.firstEncounter?.location, "firstEncounter");
    for (const location of card.encounterEvidence?.areas || []) matches(location, "encounterEvidence");
    if (card.category === "music") {
      const trackName = normalize(card.name.replace(/\s*\([^)]*\)\s*$/,""));
      for (const area of candidates) {
        if (trackName === normalize(area.name)) add(area, card.id);
      }
      for (const name of soundtrackAreas[card.game]?.[card.name] || []) matches(name, "soundtrack");
    }
    if(card.category==="ending")for(const name of endingAreas[card.game]?.[card.name]||[])matches(name,"ending");
    }
    if (!assigned.has(card.id)) audit.unassignedCards.push({id:card.id,name:card.name,game:card.game,category:card.category});
  }
  for(const id of Object.keys(reviewedLocations))if(!unique.has(id))throw Error("Reviewed regional card missing: "+id);
  const themes = [...groups.values()].map(area => {
    const requiredCardIds = [...area.required].sort();
    if (!requiredCardIds.length) audit.emptyThemes.push(area.id);
    return {
      id: area.id.replace("-area-", "-theme-"),
      name: area.name,
      game: area.game,
      category: "regional",
      kind: area.kind,
      parentArea: area.parentArea,
      description: "Complete the " + area.name + " collection.",
      requirement: {type:"region", value:area.id, requiredCardIds},
      requiredCardCount: requiredCardIds.length,
      reviewStatus:"candidate"
    };
  });
  return {schemaVersion:1, pool:"preview", themes, audit};
}
