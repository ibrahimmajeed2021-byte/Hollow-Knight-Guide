// Whole-catalogue evidence screening. No automatic rarity edits.
// Location lists and descriptions are candidates, not independently verified first access.
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath,pathToFileURL} from "node:url";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
import {TARGET_COUNTS} from "./gacha-balance.mjs";
const tiers=Object.keys(TARGET_COUNTS);
const criteria={
 boss:"First actual fight, optional prerequisites, combat difficulty and variant identity",
 enemy:"First accessible habitat, frequency, special spawn conditions and difficulty",
 npc:"Earliest meeting, quest progression, unique or repeatable encounter",
 area:"Normal entry route, required traversal abilities and quest gates",
 music:"Earliest documented in-game use, later variants and promotional releases",
 charm:"First acquisition, prerequisites, upgrades and costs",
 tool:"First acquisition, prerequisites, crafting, mode-exclusive variants and upgrades",
 ability:"First acquisition and progression prerequisites",
 spell:"First acquisition, optional route and upgrade status",
 "nail-art":"Training location and traversal/cost requirements",
 "silk-skill":"First acquisition and challenge gates",
 crest:"Acquisition challenge, upgrades or special state",
 "key-item":"First acquisition and use/access gate",
 item:"First available instance, not completion of the entire collectible set",
 upgrade:"First acquisition, prerequisite upgrades and cumulative resource requirements",
 wish:"Earliest availability, completion requirements and act restrictions",
 objective:"Actual act and required task, not the destination's first-access area",
 challenge:"Unlock conditions, completion difficulty and repeatability",
 memento:"Acquisition conditions and challenge or quest completion",
 ending:"Route, required bosses and prerequisites"
};
const referenceIndex={hollow:{boss:"Bosses_(Hollow_Knight)",enemy:"Enemies_(Hollow_Knight)",npc:"NPCs_(Hollow_Knight)",area:"Areas_(Hollow_Knight)",music:"Soundtrack_(Hollow_Knight)",charm:"Charms",ability:"Spells_and_Abilities_(Hollow_Knight)",spell:"Spells_and_Abilities_(Hollow_Knight)","nail-art":"Nail_Arts","key-item":"Items_(Hollow_Knight)",item:"Completion_(Hollow_Knight)",upgrade:"Nail",challenge:"Completion_(Hollow_Knight)",ending:"Endings_(Hollow_Knight)"},silksong:{boss:"Bosses_(Silksong)",enemy:"Enemies_(Silksong)",npc:"NPCs_(Silksong)",area:"Areas_(Silksong)",music:"Soundtrack_(Silksong)",tool:"Tools",ability:"Skills_and_Abilities", "silk-skill":"Silk_Skills",crest:"Crests","key-item":"Items_(Silksong)",item:"Items_(Silksong)",upgrade:"Completion_(Silksong)",wish:"Wishes",objective:"Acts",memento:"Mementos",ending:"Endings_(Silksong)"}};
export function screenCard(card,row){
 if(!row||row.id!==card.id||!criteria[card.category])throw Error("Missing review input or rubric: "+card.id);
 const rank=tiers.indexOf(card.rarity),prior=tiers.indexOf(row.originalRarity),act=Number(card.firstEncounter?.act);
 const flags=[];
 const locations=[...new Set([card.firstEncounter?.location,...(card.locations||[]),...(card.encounterEvidence?.areas||[])].filter(x=>typeof x==="string"&&x.trim()))];
 const review=card.catalogueReview;
 const independentlyRecorded=review?.reviewStatus?.startsWith("source-reviewed-")&&typeof review.source==="string"&&Boolean(review.reason);
 if(!independentlyRecorded){
  if(row.basis==="category-estimate")flags.push("category-only-proposal");
  if(Math.abs(rank-prior)>=2)flags.push("two-tier-or-larger-original-disagreement");
  if(card.game==="silksong"&&act===3&&rank<2)flags.push("act-three-low-tier");
  if(card.game==="silksong"&&act===1&&rank>=3)flags.push("early-act-high-tier-check-gates");
  if(card.category==="boss"&&rank===0)flags.push("common-boss-check-encounter");
  if(!locations.length&&["boss","enemy","npc","area","tool","charm","wish","objective"].includes(card.category))flags.push("missing-location-candidate");
  if(card.category==="objective"&&rank<2)flags.push("verify-actual-objective-act");
  if(card.category==="music")flags.push("verify-track-use-not-just-title");
  if(/\b(?:only (?:found|appears|encountered|accessible|available)|never respawns|single encounter|act 3|steel soul|once per|rare spawn)\b/i.test(card.description||"")&&rank<2)flags.push("description-restriction-check");
  if(review?.reviewStatus==="identity-review-pending")flags.push("identity-review-pending");
 }
 const status=independentlyRecorded?"source-linked-decision":flags.length?"needs-targeted-review":"screened-retain-provisional";
 return {id:card.id,name:card.name,game:card.game,category:card.category,rarity:card.rarity,originalRarity:row.originalRarity,reviewedRarity:review?.rarity||review?.confirmedRarity||null,decision:status,criteria:criteria[card.category],sourceRecordCount:card.sourceEntries?.length||0,firstEncounter:card.firstEncounter||null,locations,description:card.description||null,priorBasis:row.originalBasis,sourceUrl:review?.source||card.encounterEvidence?.sourceUrl||card.wikiUrl||card.descriptionSource?.url||card.sourceUrl||null,referenceIndex:"https://hollowknight.wiki/w/"+(referenceIndex[card.game]?.[card.category]||"Completion_(Hollow_Knight)"),evidenceStatus:independentlyRecorded?"explicit-source-linked-rationale":card.encounterEvidence?"stored-location-candidate":card.firstEncounter?.location||card.firstEncounter?.requires||[1,2,3].includes(act)?"guide-acquisition-candidate":"identity-description-only",reason:independentlyRecorded?review.reason:"Retain current tier unless verified acquisition or encounter evidence justifies a balanced swap. "+(flags.length?"Check "+flags.join("; ")+".":"No automatic high-priority conflict identified; this is not an independent source approval."),flags};
}
export function screenCatalogue(cards,rows){
 if(cards.length!==1082||rows.length!==cards.length||new Set(cards.map(c=>c.id)).size!==cards.length||new Set(rows.map(c=>c.id)).size!==rows.length)throw Error("Incomplete or duplicate audit input");
 const byId=new Map(rows.map(c=>[c.id,c]));
 return cards.map(c=>screenCard(c,byId.get(c.id)));
}
function run(){
 const root=fileURLToPath(new URL("..",import.meta.url)),dir=join(root,"public/api/gacha");
 const read=n=>JSON.parse(readFileSync(join(dir,n),"utf8"));
 const cards=read("preview-cards.json"),audit=read("definitive-catalogue-review.json");
 const rows=screenCatalogue(cards,audit.rows);
 const count=(data,key)=>Object.fromEntries([...new Set(data.map(key))].sort().map(k=>[k,data.filter(x=>key(x)===k).length]));
 const summary={revision:catalogueFingerprint(cards),screened:rows.length,decisions:count(rows,x=>x.decision),evidence:count(rows,x=>x.evidenceStatus),categories:count(rows,x=>x.category),byGame:Object.fromEntries(["hollow","silksong"].map(game=>[game,count(rows.filter(r=>r.game===game),r=>r.rarity)])),flags:count(rows.flatMap(r=>r.flags),x=>x)};
 const out=resolve(process.argv[2]||join(root,"review-output"));mkdirSync(out,{recursive:true});
 writeFileSync(join(out,"full-rarity-screening.json"),JSON.stringify({summary,notes:["Each ID and its recorded encounter evidence was screened. Source-linked decisions are explicitly distinguished from provisional retains and review candidates.","Reference indexes are navigation aids, not proof of independent review of the individual card.","Do not automatically alter rarity based on these flags."],rows},null,2)+"\n");
 const columns=["id","name","game","category","rarity","originalRarity","reviewedRarity","decision","criteria","locations","evidenceStatus","sourceUrl","referenceIndex","reason","flags"];
 const quote=v=>'"'+String(Array.isArray(v)?v.join("; "):v??"").replace(/"/g,'""')+'"';
 writeFileSync(join(out,"full-rarity-screening.csv"),[columns.join(","),...rows.map(r=>columns.map(k=>quote(r[k])).join(","))].join("\n")+"\n");
 console.log("FULL_RARITY_SCREEN_BEGIN");console.log(JSON.stringify(summary,null,2));console.log("FULL_RARITY_SCREEN_END");
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)run();
