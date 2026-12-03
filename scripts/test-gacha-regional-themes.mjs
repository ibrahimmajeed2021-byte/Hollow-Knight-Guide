import test from "node:test";
import assert from "node:assert/strict";
import { buildRegionalThemes } from "./gacha-regional-themes.mjs";
const areas=[
{id:"hollow-area-city-of-tears",name:"City of Tears",game:"hollow",kind:"area",parentArea:null},
{id:"hollow-area-soul-sanctum",name:"Soul Sanctum",game:"hollow",kind:"subarea",parentArea:"City of Tears"},
{id:"hollow-area-the-abyss",name:"The Abyss",game:"hollow",kind:"area",parentArea:null},
{id:"silksong-area-the-abyss",name:"The Abyss",game:"silksong",kind:"area",parentArea:null}
];
const cards=[
{id:"hollow-area-city-of-tears",name:"City of Tears",game:"hollow",category:"area"},
{id:"boss",name:"Soul Master",game:"hollow",category:"boss",locations:["Soul Sanctum"]},
{id:"music",name:"City of Tears (Indoors)",game:"hollow",category:"music"},
{id:"enemy",name:"Enemy",game:"silksong",category:"enemy",encounterEvidence:{areas:["The Abyss"]}},
{id:"unknown",name:"Unknown",game:"hollow",category:"npc"}
];
test("regional requirements inherit subareas and include soundtrack variants",()=>{
 const result=buildRegionalThemes(areas,cards);
 const ids=id=>result.themes.find(t=>t.id===id).requirement.requiredCardIds;
 assert.deepEqual(ids("hollow-theme-city-of-tears"),["boss","hollow-area-city-of-tears","music"]);
 assert.deepEqual(ids("hollow-theme-soul-sanctum"),["boss"]);
 assert.deepEqual(ids("silksong-theme-the-abyss"),["enemy"]);
 assert.deepEqual(ids("hollow-theme-the-abyss"),[]);
 assert.deepEqual(result.audit.unassignedCards.map(c=>c.id),["unknown"]);
 assert.ok(result.audit.emptyThemes.includes("hollow-area-the-abyss"));
});
test("deduplicates cards and multiple location evidence",()=>{
 const result=buildRegionalThemes(areas,[...cards,...cards,{...cards[1],encounterEvidence:{areas:["Soul Sanctum","City of Tears"]}}]);
 assert.equal(result.themes.find(t=>t.id==="hollow-theme-city-of-tears").requiredCardCount,3);
});

test("reviewed associations replace polluted shared article locations, inherit parents and allow game-wide cards",()=>{
 const rule={boss:{areas:["Soul Sanctum"],reason:"Actual encounter",source:"https://hollowknight.wiki/w/Soul_Master"},music:{areas:[],reason:"Game-wide soundtrack",source:"https://hollowknight.wiki/w/Soundtrack_(Hollow_Knight)"}};
 const result=buildRegionalThemes(areas,[...cards,{...cards[1],encounterEvidence:{areas:["The Abyss","City of Tears"]}}],rule);
 const ids=id=>result.themes.find(t=>t.id===id).requirement.requiredCardIds;
 assert.deepEqual(ids("hollow-theme-city-of-tears"),["boss","hollow-area-city-of-tears"]);
 assert.deepEqual(ids("hollow-theme-soul-sanctum"),["boss"]);
 assert.deepEqual(ids("hollow-theme-the-abyss"),[]);
 assert.ok(result.audit.unassignedCards.some(c=>c.id==="music"));
 assert.throws(()=>buildRegionalThemes(areas,cards,{boss:{...rule.boss,areas:["Nonexistent area"]}}),/Reviewed area/);
 assert.throws(()=>buildRegionalThemes(areas,cards,{absent:rule.boss}),/missing/);
});


test("reviewed Suspense soundtrack belongs to the Black Egg, not other regions", async()=>{
 const {readFileSync}=await import("node:fs");
 const manifest=JSON.parse(readFileSync(new URL("../src/data/gacha-regional-review.json",import.meta.url),"utf8"));
 const review=JSON.parse(readFileSync(new URL("../src/data/gacha-unassigned-review.json",import.meta.url),"utf8"));
 const id="hollow-music-suspense";
 const temple={id:"hollow-area-temple-of-the-black-egg",name:"Temple of the Black Egg",game:"hollow",kind:"subarea",parentArea:"Forgotten Crossroads"};
 const crossroads={id:"hollow-area-forgotten-crossroads",name:"Forgotten Crossroads",game:"hollow",kind:"area",parentArea:null};
 const result=buildRegionalThemes([...areas,temple,crossroads],[{id,name:"Suspense",game:"hollow",category:"music"}],{[id]:manifest[id]});
 const matched=result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.id).sort();
 assert.deepEqual(matched,["hollow-theme-forgotten-crossroads","hollow-theme-temple-of-the-black-egg"]);
 assert.equal(review[id].status,"assigned");
 assert.deepEqual(review[id].areas,manifest[id].areas);
});


test("reviewed shared soundtracks include documented encounters and stay game-specific", async()=>{
 const {readFileSync}=await import("node:fs");
 const manifest=JSON.parse(readFileSync(new URL("../src/data/gacha-regional-review.json",import.meta.url),"utf8"));
 const fixtures=[
  {id:"hollow-music-false-knight",name:"False Knight",game:"hollow",category:"music"},
  {id:"silksong-music-dark-descent",name:"Dark Descent",game:"silksong",category:"music"},
 ];
 const extra=[
  {id:"hollow-area-forgotten-crossroads",name:"Forgotten Crossroads",game:"hollow"},
  {id:"hollow-area-watchers-spire",name:"Watcher's Spire",game:"hollow",parentArea:"City of Tears"},
  {id:"hollow-area-greenpath",name:"Greenpath",game:"hollow"},
  {id:"silksong-area-bone-bottom",name:"Bone Bottom",game:"silksong"},
  {id:"silksong-area-blasted-steps",name:"Blasted Steps",game:"silksong"},
 ];
 const result=buildRegionalThemes([...areas,...extra],fixtures,Object.fromEntries(fixtures.map(c=>[c.id,manifest[c.id]])));
 const memberships=id=>result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.id).sort();
 assert.deepEqual(memberships(fixtures[0].id),["hollow-theme-city-of-tears","hollow-theme-forgotten-crossroads","hollow-theme-greenpath","hollow-theme-watchers-spire"]);
 assert.deepEqual(memberships(fixtures[1].id),["silksong-theme-blasted-steps","silksong-theme-bone-bottom","silksong-theme-the-abyss"]);
});


test("reviewed boss and NPC mappings exclude lore, access prerequisites and nearby regions", async()=>{
 const {readFileSync}=await import("node:fs");
 const manifest=JSON.parse(readFileSync(new URL("../src/data/gacha-regional-review.json",import.meta.url),"utf8"));
 const areaSource=readFileSync(new URL("../src/data/areas.js",import.meta.url),"utf8");
 const {hollowAreas}=await import("data:text/javascript;base64,"+Buffer.from(areaSource).toString("base64"));
 const ids=["hollow-boss-elder-hu","hollow-boss-grey-prince-zote","hollow-npc-cornifer","hollow-npc-quirrel"];
 const encounters=JSON.parse(readFileSync(new URL("../src/data/gacha-encounters.json",import.meta.url),"utf8"));
 const fixtures=ids.map(id=>({id,game:"hollow",category:id.split("-")[1],encounterEvidence:encounters[id]}));
 const result=buildRegionalThemes(hollowAreas,fixtures,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 const membership=id=>result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort();
 assert.deepEqual(membership(ids[0]),["Fungal Wastes","Godhome"]);
 assert.deepEqual(membership(ids[1]),["Dirtmouth","Godhome"]);
 assert.deepEqual(membership(ids[2]),["Ancient Basin","City of Tears","Crystal Peak","Deepnest","Dirtmouth","Fog Canyon","Forgotten Crossroads","Fungal Wastes","Greenpath","Howling Cliffs","Kingdom's Edge","Queen's Gardens","Royal Waterways"].sort());
 assert.deepEqual(membership(ids[3]),["Temple of the Black Egg","Lake of Unn","Queen's Station","Mantis Village","City of Tears","Deepnest","Crystal Peak","Teacher's Archives","Resting Grounds","Forgotten Crossroads","Greenpath","Fungal Wastes","Fog Canyon"].sort());
});


test("charms use acquisition regions and enemies use actual encounter regions", async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../src/data/"+p,import.meta.url),"utf8");
 const manifest=JSON.parse(read("gacha-regional-review.json"));
 const encounters=JSON.parse(read("gacha-encounters.json"));
 const {hollowAreas}=await import("data:text/javascript;base64,"+Buffer.from(read("areas.js")).toString("base64"));
 const expected={
  "hollow-charm-dashmaster":["Fungal Wastes"],
  "hollow-charm-spore-shroom":["Fungal Wastes"],
  "hollow-charm-heavy-blow":["Dirtmouth"],
  "hollow-charm-grimm-child":["Dirtmouth"],
  "hollow-enemy-fungling":["Fungal Wastes","Fungal Core","Junk Pit","Royal Waterways"],
  "hollow-enemy-fungoon":["Fungal Wastes","Fungal Core"],
  "hollow-enemy-goam":["Deepnest","Forgotten Crossroads","Infected Crossroads"],
  "hollow-enemy-husk-guard":["Forgotten Crossroads","Infected Crossroads"],
 };
 for(const v of ["heart","greed","strength"]){
  expected["hollow-charm-fragile-"+v]=["Fungal Wastes"];
  expected["hollow-charm-unbreakable-"+v]=["Dirtmouth"];
 }
 const ids=Object.keys(expected);
 const fixtures=ids.map(id=>({id,game:"hollow",category:id.split("-")[1],encounterEvidence:encounters[id]}));
 const result=buildRegionalThemes(hollowAreas,fixtures,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 for(const id of ids)assert.deepEqual(result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort(),expected[id].sort(),id);
});


test("keys and shared collectibles use verified acquisition locations rather than travel instructions", async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../src/data/"+p,import.meta.url),"utf8");
 const manifest=JSON.parse(read("gacha-regional-review.json"));
 const {hollowAreas}=await import("data:text/javascript;base64,"+Buffer.from(read("areas.js")).toString("base64"));
 const expected={
  "hollow-key-item-city-crest":["Forgotten Crossroads"],
  "hollow-key-item-love-key":["Queen's Gardens"],
  "hollow-key-item-godtuner":["Junk Pit","Royal Waterways"],
  "hollow-item-vessel-fragment":["Dirtmouth","Greenpath","Forgotten Crossroads","City of Tears","Deepnest","Howling Cliffs","Resting Grounds","Ancient Basin"],
  "hollow-item-grub":["Forgotten Crossroads","Greenpath","Fungal Wastes","City of Tears","Watcher's Spire","Tower of Love","Crystal Peak","Crystallised Mound","Resting Grounds","Royal Waterways","Howling Cliffs","Kingdom's Edge","Fog Canyon","Queen's Gardens","Deepnest","Beast's Den","Ancient Basin","The Hive"],
  "hollow-ability-focus":[],
 };
 const ids=Object.keys(expected);
 const cards=ids.map(id=>({id,game:"hollow",category:"item",locations:["King's Pass — near Queen's Gardens and City of Tears"],encounterEvidence:{areas:["The Abyss"]}}));
 const result=buildRegionalThemes(hollowAreas,cards,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 for(const id of ids)assert.deepEqual(result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort(),expected[id].sort(),id);
 assert.ok(result.audit.unassignedCards.some(c=>c.id==="hollow-ability-focus"));
});


test("Silksong shared enemy requirements exclude unrelated spawn triggers and adjacent regions", async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../src/data/"+p,import.meta.url),"utf8");
 const manifest=JSON.parse(read("gacha-regional-review.json"));
 const encounters=JSON.parse(read("gacha-encounters.json"));
 const {silksongAreas}=await import("data:text/javascript;base64,"+Buffer.from(read("areas.js")).toString("base64"));
 const expected={
  "silksong-enemy-skarr-scout": [
    "Deep Docks",
    "Far Fields",
    "Greymoor",
    "Halfway Home",
    "Hunter's March"
  ],
  "silksong-enemy-spear-skarr": [
    "Deep Docks",
    "Far Fields",
    "Greymoor",
    "Halfway Home",
    "Hunter's March",
    "The Marrow"
  ],
  "silksong-enemy-skarrgard": [
    "Far Fields",
    "Greymoor",
    "Halfway Home",
    "Hunter's March"
  ],
  "silksong-enemy-rhinogrund": [
    "Far Fields",
    "Memorium",
    "Pilgrim's Rest",
    "The Citadel"
  ]
};
 const ids=Object.keys(expected);
 const fixtures=ids.map(id=>({id,game:"silksong",category:"enemy",encounterEvidence:encounters[id]}));
 const result=buildRegionalThemes(silksongAreas,fixtures,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 for(const id of ids)assert.deepEqual(result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort(),expected[id].sort(),id);
});


test("Silksong melodies, Silkshot variants and keys use their acquisition locations", async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../src/data/"+p,import.meta.url),"utf8");
 const manifest=JSON.parse(read("gacha-regional-review.json"));
 const encounters=JSON.parse(read("gacha-encounters.json"));
 const {silksongAreas}=await import("data:text/javascript;base64,"+Buffer.from(read("areas.js")).toString("base64"));
 const expected={
  "silksong-ability-architects-melody": [
    "Cogwork Core",
    "The Citadel"
  ],
  "silksong-ability-conductors-melody": [
    "High Halls",
    "The Citadel"
  ],
  "silksong-ability-vaultkeepers-melody": [
    "The Citadel",
    "Whispering Vaults"
  ],
  "silksong-tool-silkshot-original": [
    "Mount Fay"
  ],
  "silksong-tool-silkshot-forge-daughter": [
    "Deep Docks"
  ],
  "silksong-tool-silkshot-twelfth-architect": [
    "Underworks"
  ],
  "silksong-key-item-diving-bell-key": [
    "Deep Docks"
  ],
  "silksong-key-item-white-key": [
    "Choral Chambers",
    "Songclave",
    "The Citadel"
  ],
  "silksong-key-item-craw-summons": [
    "Bellhart",
    "Bilewater",
    "Far Fields",
    "Shellwood",
    "Sinner's Road",
    "Wisp Thicket"
  ],
  "silksong-ability-clawline": [
    "Underworks"
  ]
};
 const ids=Object.keys(expected);
 const fixtures=ids.map(id=>({id,game:"silksong",category:id.split("-")[1],encounterEvidence:encounters[id]}));
 const result=buildRegionalThemes(silksongAreas,fixtures,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 for(const id of ids)assert.deepEqual(result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort(),expected[id].sort(),id);
});


test("Silksong crest and tool acquisitions exclude access routes and unrelated upgrade locations", async()=>{
 const {readFileSync}=await import("node:fs");
 const read=p=>readFileSync(new URL("../src/data/"+p,import.meta.url),"utf8");
 const manifest=JSON.parse(read("gacha-regional-review.json"));
 const encounters=JSON.parse(read("gacha-encounters.json"));
 const {silksongAreas}=await import("data:text/javascript;base64,"+Buffer.from(read("areas.js")).toString("base64"));
 const expected={
  "silksong-crest-cloakless-crest": [
    "The Slab"
  ],
  "silksong-crest-cursed-crest": [
    "Chapel of the Witch",
    "Shellwood"
  ],
  "silksong-crest-shaman-crest": [
    "Ruined Chapel",
    "Moss Grotto"
  ],
  "silksong-crest-hunter-crest": [
    "Weavenest Atla"
  ],
  "silksong-tool-curveclaw": [
    "Hunter's March"
  ],
  "silksong-tool-curvesickle": [
    "Far Fields"
  ],
  "silksong-tool-longpin": [
    "Shellwood"
  ],
  "silksong-tool-flintslate": [
    "Deep Docks"
  ],
  "silksong-item-pale-oil": [
    "Choral Chambers",
    "The Citadel",
    "Putrified Ducts"
  ]
};
 const ids=Object.keys(expected);
 const fixtures=ids.map(id=>({id,game:"silksong",category:id.split("-")[1],encounterEvidence:encounters[id]}));
 const result=buildRegionalThemes(silksongAreas,fixtures,Object.fromEntries(ids.map(id=>[id,manifest[id]])));
 for(const id of ids)assert.deepEqual(result.themes.filter(t=>t.requirement.requiredCardIds.includes(id)).map(t=>t.name).sort(),expected[id].sort(),id);
});
