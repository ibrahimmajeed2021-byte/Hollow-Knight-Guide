import {applyRelatedArtwork} from "./gacha-related-artwork.mjs";
import {applyDefinitiveReviews} from "./gacha-definitive-review.mjs";
import {rebalanceCatalogue,BALANCE_POLICY,LEGACY_REVISION,TARGET_COUNTS} from "./gacha-balance.mjs";
// Generates the static JSON API into public/api from the data files in src/data.
// Run with: npm run build:api
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createIconApi } from "./icon-api.mjs";
import { buildDraftCatalog } from "./gacha-catalog.mjs";
import {applyWikiDescription} from "./gacha-wiki-descriptions.mjs";
import { buildRegionalThemes } from "./gacha-regional-themes.mjs";
import { proposeRarity } from "./gacha-rarity-proposals.mjs";
import { composeGachaArtwork } from "./compose-gacha-artwork.mjs";
import {addReferenceArtwork,mappedArtwork,referenceSvg} from "./gacha-reference-artwork.mjs";
import {validatePlayableCatalogue} from "./gacha-pool-validation.mjs";

const root = new URL("..", import.meta.url).pathname;
const tmp = mkdtempSync(join(tmpdir(), "hk-api-"));

async function load(file, name) {
  const target = join(tmp, `${name}.mjs`);
  writeFileSync(target, readFileSync(join(root, "src/data", file), "utf8"));
  return (await import(pathToFileURL(target).href))[name];
}

const out = join(root, "public/api");
const write = (path, data) => {
  const file = join(out, path);
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, JSON.stringify(data));
};

const bosses = await load("bosses.js", "bosses");
const hollowExtraBosses = await load("hollow-extra-bosses.js", "hollowExtraBosses");
const hollowExtraCharms = await load("hollow-extra-charms.js", "hollowExtraCharms");
const hollowCollectibles = await load("hollow-collectibles.js", "hollowCollectibles");
const silksongExtraBosses = await load("silksong-extra-bosses.js", "silksongExtraBosses");
const silksongExtraCollectibles = await load("silksong-extra-collectibles.js", "silksongExtraCollectibles");
const charms = await load("charms.js", "charms");
const silksongBosses = await load("silksong-bosses.js", "silksongBosses");
const silksongItems = await load("silksong-items.js", "silksongItems");
const silksongCollectibles = await load(
  "silksong-collectibles.js",
  "silksongCollectibles",
);
const tips = await load("tips.js", "tips");

const getWikiLocationGuide = await load(
  "wiki-location-guides.js",
  "getWikiLocationGuide",
);

const getCollectibleGuide = await load(
  "silksong-collectible-guides.js",
  "getCollectibleGuide",
);

// Publish every bundled portrait, charm and fallback icon as a stable static
// URL at our Surge origin. The API, not the app, selects the online icon.
const iconApi = createIconApi(root);

// Publish acquisition directions and attribution alongside the existing item
// descriptions. The app can download these updates without a native rebuild.
const withWikiLocations = (items, gameId) =>
  items.map((item) => {
    const guide = getWikiLocationGuide(item, gameId);
    return {
      ...iconApi.equipment(item, gameId),
      ...(guide?.location ? { location: guide.location } : {}),
      ...(guide?.wikiUrl ? { wikiUrl: guide.wikiUrl } : {}),
      ...(guide?.imageUrl
        ? {
            locationMapUrl: guide.imageUrl,
            locationMapSource: guide.fileUrl,
            locationMapLabel: guide.mapLabel,
          }
        : {}),
    };
  });

// Location map fields are optional: some checklist entries have no verified
// wiki map. Every entry still receives a source article link and its location.
const withCollectibleLocations = (entries) =>
  entries.map((item) => {
    const guide = getCollectibleGuide(item);
    return {
      ...iconApi.collectible(item, "silksong", guide),
      wikiUrl: guide.wikiUrl,
      ...(guide.location ? { location: guide.location } : {}),
      ...(guide.artworkUrl
        ? {
            artworkUrl: guide.artworkUrl,
            artworkSource: guide.artworkSource,
          }
        : {}),
      ...(guide.imageType === "map"
        ? {
            locationMapUrl: guide.imageUrl,
            locationMapSource: guide.fileUrl,
            locationMapLabel: guide.mapLabel,
          }
        : {}),
    };
  });

write("hollow/bosses.json", [...bosses, ...hollowExtraBosses].map((entry) => iconApi.boss(entry, "hollow")));
write("hollow/items.json", withWikiLocations([...charms, ...hollowExtraCharms], "hollow"));
write("hollow/collectibles.json", hollowCollectibles.map((entry) => iconApi.collectible(entry, "hollow")));
write("silksong/bosses.json", [...silksongBosses, ...silksongExtraBosses].map((entry) => iconApi.boss(entry, "silksong")));
write("silksong/items.json", withWikiLocations(silksongItems, "silksong"));
write("silksong/collectibles.json", withCollectibleLocations([...silksongCollectibles, ...silksongExtraCollectibles]));
write("tips.json", tips);

// Dedicated category endpoints; preserve legacy Guide endpoints above.
const hollowEquipment = withWikiLocations([...charms, ...hollowExtraCharms], "hollow");
const hollowEntries = hollowCollectibles.map((entry) => iconApi.collectible(entry, "hollow"));
const silkEquipment = withWikiLocations(silksongItems, "silksong");
const silkEntries = withCollectibleLocations([...silksongCollectibles, ...silksongExtraCollectibles]);
const hollowAreas = await load("areas.js", "hollowAreas");
const silksongAreas = await load("areas.js", "silksongAreas");
const areaArtwork = JSON.parse(readFileSync(join(root, "src/data/area-artwork.json"), "utf8"));
const areaEntries = (entries) => {
  const ids = new Set();
  const names = new Set(entries.map(entry => entry.name));
  return entries.map(({ assetPath, ...entry }) => {
    if (ids.has(entry.id)) throw new Error(`Duplicate area ID: ${entry.id}`);
    if (entry.parentArea && !names.has(entry.parentArea)) {
      throw new Error(`Unknown parent area: ${entry.parentArea}`);
    }
    ids.add(entry.id);
    const fallback = iconApi.asset(entry.game === "hollow"
      ? "assets/hollow/CityOfTears.png"
      : "assets/hollow/silksong/MossGrotto.png");
    const file = areaArtwork[entry.id];
    const wikiFilename = file && encodeURIComponent(file.replace(/ /g, "_"));
    const artwork = assetPath ? iconApi.asset(assetPath)
      : file ? "https://hollowknight.wiki/w/Special:Redirect/file/" + wikiFilename
      : fallback;
    return {
      ...entry,
      iconUrl: artwork,
      imageUrl: artwork,
      iconFallbackUrl: fallback,
      artworkStatus: assetPath || file ? "specific" : "placeholder",
      artworkSource: assetPath ? entry.wikiUrl : file
        ? "https://hollowknight.wiki/w/File:" + wikiFilename : null,
    };
  });
};
const categoryEndpoints = {
  "hollow/areas.json": areaEntries(hollowAreas),
  "silksong/areas.json": areaEntries(silksongAreas),
  "hollow/charms.json": hollowEquipment,
  "hollow/abilities.json": hollowEntries.filter(entry => entry.group === "abilities"),
  "hollow/spells.json": hollowEntries.filter(entry => entry.group === "spells"),
  "hollow/nail-arts.json": hollowEntries.filter(entry => entry.group === "nailarts"),
  "hollow/key-items.json": hollowEntries.filter(entry => entry.group === "keys"),
  "silksong/tools.json": silkEquipment.filter(entry => /Tool$/.test(entry.kind)),
  "silksong/crests.json": silkEquipment.filter(entry => entry.kind === "Crest"),
  "silksong/abilities.json": silkEntries.filter(entry => entry.group === "abilities"),
  "silksong/key-items.json": silkEntries.filter(entry => entry.group === "keyitems"),
};
for (const [path, entries] of Object.entries(categoryEndpoints)) {
  if (!entries.length) throw new Error(`Empty category: ${path}`);
  write(path, entries);
}


// Draft catalog is not the final pack pool. No rarity has been assigned yet.
const catalogSources = [];
for (const game of ["hollow", "silksong"]) {
  for (const [file, type] of [["bosses", "boss"], ["items", "equipment"], ["collectibles", "collectible"], ["areas", "area"]]) {
    catalogSources.push({game, type, entries: JSON.parse(readFileSync(join(out, game, file + ".json"), "utf8"))});
  }
}
// Optional character import is confined to the draft gacha namespace.
const characterPath = join(root, "src/data/gacha-characters.json");
if (existsSync(characterPath)) {
  const characters = JSON.parse(readFileSync(characterPath, "utf8"));
  for (const game of ["hollow", "silksong"]) {
    for (const type of ["boss", "enemy", "npc"]) {
      catalogSources.push({game, type, entries: characters.filter(c => c.game === game && c.category === type)});
    }
  }
}
const mediaCards = JSON.parse(readFileSync(join(root, "src/data/gacha-media-cards.json"), "utf8"));
for (const game of ["hollow", "silksong"]) {
  for (const type of ["music", "ending"]) {
    catalogSources.push({game, type, entries: mediaCards.filter(c => c.game === game && c.category === type)});
  }
}
const mediaByIdentity = new Map(mediaCards.map(c => [c.game + ":" + c.category + ":" + c.name, c]));
const gachaArtworkPath = join(root, "src/data/gacha-artwork.json");
const gachaArtwork = existsSync(gachaArtworkPath) ? JSON.parse(readFileSync(gachaArtworkPath, "utf8")) : {};
const wikiDescriptionPath = join(root,"src/data/gacha-wiki-descriptions.json");
const wikiDescriptions = existsSync(wikiDescriptionPath) ? JSON.parse(readFileSync(wikiDescriptionPath,"utf8")) : {};
const baseCatalog = buildDraftCatalog(catalogSources).map(card => {
  card = applyWikiDescription(card,wikiDescriptions);
  const media = mediaByIdentity.get(card.game + ":" + card.category + ":" + card.name);
  if (media) {
    const { album, composer, trackNumber, durationSeconds, sourceUrl, endingType, requires } = media;
    card = { ...card, album, composer, trackNumber, durationSeconds, sourceUrl, endingType, unlockRequirement: requires,
      ...(media.category === "music" ? {
        listenUrl: sourceUrl,
        listenLinkType: "official-album",
        ...(media.game === "silksong" ? { officialAlbumVideoUrl: "https://www.youtube.com/watch?v=Q6is6K8jbho" } : {})
      } : {})
    };
  }
  const art = gachaArtwork[card.id];
  if (!art?.file || !/^https:\/\//.test(art.url) || art.status !== "specific-reference") return card;
  return { ...card, imageUrl: art.url, artworkStatus: art.status,
    artworkSource: art.source || ("https://hollowknight.wiki/w/File:" + encodeURIComponent(art.file.replace(/ /g,"_"))),
    artworkArticle: art.source || null };
});
const gachaOrigin=(process.env.GUIDE_ASSET_ORIGIN||"https://hollow-knight-guide-ibrahim.surge.sh").replace(/\/+$/,"");
const rawCatalog = addReferenceArtwork(root,composeGachaArtwork(root,baseCatalog),gachaOrigin);
// Validate the shared configuration and keep the draft separate from the release pool.
const rarityConfig = JSON.parse(readFileSync(join(root, "src/data/gacha-rarities.json"), "utf8"));
const assignments = JSON.parse(readFileSync(join(root, "src/data/gacha-rarity-assignments.json"), "utf8"));
const tiers = new Set(rarityConfig.rarities.map(t => t.id));
if (tiers.size !== 6 || rarityConfig.rarities.length !== 6 ||
    rarityConfig.rarities.some(t => !Number.isInteger(t.weight) || t.weight <= 0 || t.probability !== t.weight / 10000) ||
    rarityConfig.rarities.reduce((n,t) => n+t.weight,0) !== 10000) throw new Error("Invalid gacha rarity configuration");
const encounterPath = join(root, "src/data/gacha-encounters.json");
const encounters = existsSync(encounterPath) ? JSON.parse(readFileSync(encounterPath,"utf8")) : {};
const originalCatalog = rawCatalog.map(card => {
  const evidence = encounters[card.id] || {};
  const assignment = assignments[card.id] || proposeRarity(card,evidence);
  if (assignment && (!tiers.has(assignment.rarity) || !assignment.basis ||
    !["provisional","reviewed"].includes(assignment.status))) throw new Error("Invalid rarity assignment: " + card.id);
  return {...card, rarity: assignment?.rarity || null, rarityBasis: assignment?.basis || null,
    rarityStatus: assignment?.status || "unassigned",
    rarityMethod: assignments[card.id] ? "explicit-override" : assignment.method,
    encounterEvidence: encounters[card.id] || null,
    // Artwork mapping is not the same as visual approval.
    packEligible: assignment?.status === "reviewed" && mappedArtwork(card) &&
      assignment.approvedImageUrl === card.imageUrl &&
      (!card.artworkComposition?.backgroundImageUrl || assignment.approvedBackgroundImageUrl === card.artworkComposition.backgroundImageUrl)};
});
const catalog = applyRelatedArtwork(applyDefinitiveReviews(rebalanceCatalogue(originalCatalog)));
for(const c of catalog.filter(c=>c.legacyCategory))writeFileSync(join(out,"gacha/fallback-artwork",c.id+".svg"),referenceSvg(c));
const unmatchedAssignments = Object.keys(assignments).filter(id => !catalog.some(card => card.id === id));
const previewCards = catalog.filter(card => card.rarity && mappedArtwork(card));
const releaseCards = catalog.filter(card => card.packEligible);
const regionalReview=JSON.parse(readFileSync(join(root,"src/data/gacha-regional-review.json"),"utf8"));
const baselineRegionalThemes=buildRegionalThemes([...hollowAreas,...silksongAreas],previewCards);
const regionalThemes = buildRegionalThemes([...hollowAreas, ...silksongAreas], previewCards,regionalReview);
const oldRegionalById=new Map(baselineRegionalThemes.themes.map(t=>[t.id,t]));
const regionalChanges=regionalThemes.themes.flatMap(t=>{
 const previous=oldRegionalById.get(t.id);
 if(!previous)throw Error("Unexpected regional theme identity: "+t.id);
 const old=previous.requirement.requiredCardIds,next=t.requirement.requiredCardIds;
 const added=next.filter(id=>!old.includes(id)),removed=old.filter(id=>!next.includes(id));
 return added.length||removed.length?[{themeId:t.id,name:t.name,game:t.game,previousCount:old.length,currentCount:next.length,added,removed}]:[];
});
const legacyRegionalRequirements=Object.fromEntries(regionalChanges.filter(t=>t.added.length).map(t=>[t.themeId,oldRegionalById.get(t.themeId).requirement.requiredCardIds]));
const reviewedUnassigned=JSON.parse(readFileSync(join(root,"src/data/gacha-unassigned-review.json"),"utf8"));
for(const [id,entry] of Object.entries(reviewedUnassigned)){
 if(!previewCards.some(c=>c.id===id))throw Error("Unassigned review identity missing: "+id);
 if((entry.status==="assigned")===regionalThemes.audit.unassignedCards.some(c=>c.id===id))throw Error("Unassigned review result mismatch: "+id);
}
write("gacha/regional-review-report.json",{schemaVersion:1,reviewedCards:regionalReview,reviewedUnassigned,changes:regionalChanges,legacyRegionalRequirements});
console.log("REGIONAL_REVIEW_SUMMARY "+JSON.stringify({reviewed:Object.keys(regionalReview).length,changedThemes:regionalChanges.length,added:regionalChanges.reduce((n,t)=>n+t.added.length,0),removed:regionalChanges.reduce((n,t)=>n+t.removed.length,0),unassigned:regionalThemes.audit.unassignedCards.length}));
console.log("REGIONAL_LEGACY_REQUIREMENTS "+JSON.stringify(legacyRegionalRequirements));
// Compare this release against the reviewed requirements from the preceding release,
 // not the original unreviewed candidate catalogue. Keep the v1 report intact.
const previousReleaseRegionalReview=JSON.parse(readFileSync(join(root,"src/data/gacha-regional-review-v1-snapshot.json"),"utf8"));
const previousReleaseRegional=buildRegionalThemes([...hollowAreas,...silksongAreas],previewCards,previousReleaseRegionalReview);
const previousReleaseById=new Map(previousReleaseRegional.themes.map(t=>[t.id,t]));
if(previousReleaseById.size!==regionalThemes.themes.length)throw Error("Regional release comparison requires identical theme identities.");
const releaseRegionalChanges=regionalThemes.themes.map(t=>{
 const prior=previousReleaseById.get(t.id);
 if(!prior)throw Error("Missing previous release theme "+t.id);
 const before=prior.requirement.requiredCardIds,after=t.requirement.requiredCardIds;
 const beforeSet=new Set(before),afterSet=new Set(after);
 return {themeId:t.id,name:t.name,game:t.game,previousCount:before.length,currentCount:after.length,added:after.filter(id=>!beforeSet.has(id)),removed:before.filter(id=>!afterSet.has(id))};
});
const changedRegionalThemes=releaseRegionalChanges.filter(t=>t.added.length||t.removed.length);
const releaseRegionalSummary={themes:releaseRegionalChanges.length,changedThemes:changedRegionalThemes.length,added:changedRegionalThemes.reduce((n,t)=>n+t.added.length,0),removed:changedRegionalThemes.reduce((n,t)=>n+t.removed.length,0)};
const previousReleaseRequirements=Object.fromEntries(changedRegionalThemes.filter(t=>t.added.length).map(t=>[t.themeId,previousReleaseById.get(t.themeId).requirement.requiredCardIds]));
write("gacha/regional-release-diff.json",{schemaVersion:1,baselineCommit:"bb22cf0f8d580a949682473730a12ed12b586175",summary:releaseRegionalSummary,themes:releaseRegionalChanges,previousReleaseRequirements});
console.log("REGIONAL_RELEASE_DIFF "+JSON.stringify(releaseRegionalSummary));
const catalogueRevision = validatePlayableCatalogue(catalog,previewCards,rarityConfig.rarities,regionalThemes);
const counts = cards => Object.fromEntries(rarityConfig.rarities.map(t => [t.id, cards.filter(c => c.rarity === t.id).length]));
const previewCounts = counts(previewCards);
const releaseCounts = counts(releaseCards);
write("gacha/rarities.json", {...rarityConfig, balancePolicy:BALANCE_POLICY, previousCatalogueRevision:LEGACY_REVISION, targetCounts:TARGET_COUNTS, previewCounts, releaseCounts, catalogueRevision, catalogueSize:previewCards.length,
  previewReady: Object.values(previewCounts).every(n => n > 0),
  packReady: releaseCards.length === catalog.length && Object.values(releaseCounts).every(n => n > 0)});
write("gacha/preview-cards.json", previewCards);
write("gacha/themes.json", {schemaVersion:regionalThemes.schemaVersion,pool:regionalThemes.pool,catalogueRevision,catalogueSize:previewCards.length,themes:regionalThemes.themes});
write("gacha/theme-audit.json", regionalThemes.audit);
console.log("Regional theme candidates: " + regionalThemes.themes.length + "; unassigned cards: " + regionalThemes.audit.unassignedCards.length);
write("gacha/cards.json", releaseCards);
write("gacha/catalog.json", catalog);
const needsArtwork = catalog.filter(entry => !mappedArtwork(entry));
write("gacha/catalog-audit.json", {
  total: catalog.length,
  catalogueRevision,
  referenceArtwork: catalog.filter(c=>c.artworkDesign==="reference").length,
  relatedArtwork:catalog.filter(c=>c.artworkStatus==="related-reference").length,
  needsSpecificArtwork:catalog.filter(c=>c.needsSpecificArtwork).map(({id,name,game,category})=>({id,name,game,category})),
  sourceRecordCount: catalogSources.reduce((total, source) => total + source.entries.length, 0),
  artworkMapped: catalog.length - needsArtwork.length,
  composedArtwork: catalog.filter(c=>c.artworkStatus==="composed").length,
  layeredArtwork: catalog.filter(c=>c.artworkComposition?.mode==="layered").length,
  needsArtwork: needsArtwork.map(({id, name, game, category, artworkStatus}) => ({id, name, game, category, artworkStatus})),
  byCategory: Object.fromEntries([...new Set(catalog.map(c => c.category))].sort().map(category => {
    const cards = catalog.filter(c => c.category === category);
    return [category, { total: cards.length, needsArtwork: needsArtwork.filter(c => c.category === category).length }];
  })),
  rarityAssigned: catalog.filter(c => c.rarity !== null).length,
  rarityReviewed: catalog.filter(c => c.rarityStatus === "reviewed").length,
  packEligible: releaseCards.length,
  previewEligible: previewCards.length,
  unmatchedAssignments,
  byRarity: counts(catalog),
  rarityMethods: Object.fromEntries([...new Set(catalog.map(c=>c.rarityMethod))].map(method=>[method,catalog.filter(c=>c.rarityMethod===method).length])),
  encounterEvidenceCount: catalog.filter(c=>c.encounterEvidence).length,
  needsRarityReview: catalog.filter(c=>c.rarityStatus!=="reviewed").length,
});
console.log(`Gacha catalogue: ${previewCards.length}/${catalog.length} playable; ${catalog.filter(c=>c.artworkDesign==="reference").length} use symbolic reference artwork; ${catalog.filter(c=>c.artworkStatus==="related-reference").length} use contextual related artwork; ${needsArtwork.length} lack a mapped image`);

// Optional, explicitly licensed streaming sources. Never upload the existing
// copyrighted game soundtracks to the public site without redistribution rights.
// Set GUIDE_LICENSED_AUDIO_MANIFEST to a JSON file you own with:
// { "loading": {"hollow": "https://..."}, "tracks": {"Track title": "https://..."} }
const sourcePath = process.env.GUIDE_LICENSED_AUDIO_MANIFEST;
const audioSourceData = sourcePath
  ? JSON.parse(readFileSync(join(root, sourcePath), "utf8"))
  : {};
const licensedAudioUrls = (group) =>
  Object.fromEntries(
    Object.entries(group && typeof group === "object" ? group : {})
      .filter(([, url]) => typeof url === "string" && /^https:\/\//.test(url)),
  );

// Theme backgrounds live behind the same static media API as the guide art.
// Each URL is staged in public/guide-icons; the app retains bundled copies
// so Premium themes remain available offline. New theme IDs require an app
// update, but their image URLs can be changed through media.json afterward.
const themeAssetPaths = {
  hollowknight: ["assets/hollow/CityOfTears.png", "assets/hollow/Knight.png"],
  cityOfTears: ["assets/hollow/CityOfTears.png", "assets/hollow/bosses/SoulMaster.png"],
  voidheart: [null, "assets/hollow/charms/VoidHeart.png"],
  godhome: [null, "assets/hollow/bosses/Radiance.png"],
  greenpath: [null, "assets/hollow/bosses/MassiveMossCharger.png"],
  crystalPeak: [null, "assets/hollow/bosses/CrystalGuardian.png"],
  whitePalace: [null, "assets/hollow/bosses/HollowKnight.png"],
  silksong: ["assets/hollow/silksong/MossGrotto.png", "assets/hollow/silksong/Hornet.png"],
  citadelOfSong: [null, "assets/hollow/silksong/bosses/GrandMotherSilk.png"],
  mossGrotto: ["assets/hollow/silksong/MossGrotto.png", "assets/hollow/silksong/bosses/MossMotherRuinedChapel.png"],
  deepDocks: [null, "assets/hollow/silksong/bosses/LaceDeepDocks.png"],
  bilewater: [null, "assets/hollow/silksong/bosses/GroaltheGreat.png"],
  songclave: [null, "assets/hollow/silksong/bosses/GarmondandZaza.png"],
};
const themeMedia = Object.fromEntries(
  Object.entries(themeAssetPaths).map(([id, [background, motif]]) => [
    id,
    {
      ...(background ? { backgroundImageUrl: iconApi.asset(background) } : {}),
      ...(motif ? { motifImageUrl: iconApi.asset(motif) } : {}),
    },
  ]),
);

// Lightweight API media manifest controls large app artwork without making
// it part of the JavaScript bundle. Local copies remain for Premium offline.
write("media.json", {
  schemaVersion: 2,
  themes: themeMedia,
  audio: {
    loading: licensedAudioUrls(audioSourceData.loading),
    tracks: licensedAudioUrls(audioSourceData.tracks),
  },
  games: {
    hollow: {
      heroImageUrl: iconApi.asset("assets/hollow/Knight.png"),
      backgroundImageUrl: iconApi.asset("assets/hollow/CityOfTears.png"),
    },
    silksong: {
      heroImageUrl: iconApi.asset("assets/hollow/silksong/Hornet.png"),
      backgroundImageUrl: iconApi.asset("assets/hollow/silksong/MossGrotto.png"),
    },
  },
});
write("index.json", {
  updatedAt: new Date().toISOString(),
  schemaVersion: 2,
  imageFields: ["iconUrl", "iconFallbackUrl", "locations[].imageUrl", "locationMapUrl"],
  endpoints: [
    "hollow/bosses.json",
    "hollow/items.json",
    "hollow/collectibles.json",
    "silksong/bosses.json",
    "silksong/items.json",
    "silksong/collectibles.json",
    ...Object.keys(categoryEndpoints),
    "gacha/catalog.json",
    "gacha/catalog-audit.json",
    "gacha/themes.json",
    "gacha/theme-audit.json",
    "gacha/rarities.json",
    "gacha/preview-cards.json",
    "gacha/cards.json",
    "media.json",
    "tips.json",
  ],
});

console.log(`API written to ${out} with ${iconApi.stagedCount()} staged icons`);
