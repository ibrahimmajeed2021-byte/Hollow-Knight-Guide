import {readFileSync} from "node:fs";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
export const LEGACY_REVISION="1082-60bb0261";
export const TARGET_COUNTS=Object.freeze({common:370,uncommon:250,rare:210,epic:155,legendary:84,mythic:13});
export const BALANCE_POLICY="progressive-v1";
const tiers=Object.keys(TARGET_COUNTS);
// Earlier encounters have priority for lower tiers. Within each original
// progression band, favour everyday enemies/NPCs and equipment over unique
// bosses, endings and challenges. Preserve the existing thirteen Mythics.
const categoryPriority={enemy:0,npc:1,item:2,area:3,music:4,tool:5,charm:5,"key-item":6,wish:7,objective:7,ability:8,spell:8,"nail-art":8,"silk-skill":8,crest:9,upgrade:9,memento:10,boss:11,challenge:12,ending:13};
const protectedMin={"hollow-boss-radiance":4,"hollow-boss-nightmare-king-grimm":4,"silksong-boss-grand-mother-silk":4};
function score(c){
 const tier=tiers.indexOf(c.rarity);
 const act=Number(c.firstEncounter?.act??c.encounterEvidence?.act);
 const category=categoryPriority[c.category]??7;
 const evidence=c.rarityMethod==="explicit-override"?2:c.rarityMethod==="named-proposal"?1:0;
 return Math.max(tier*100+category*4+(Number.isFinite(act)?act*3:0)+evidence,(protectedMin[c.id]??0)*100);
}
export function proposeBalancedCatalogue(cards){
 if(catalogueFingerprint(cards)!==LEGACY_REVISION)throw Error("Rebalance requires the exact original 1082-card catalogue.");
 const rank=cards.filter(c=>c.rarity!=="mythic").sort((a,b)=>score(a)-score(b)||(a.id<b.id?-1:a.id>b.id?1:0));
 const rarityById=new Map(cards.filter(c=>c.rarity==="mythic").map(c=>[c.id,"mythic"]));
 let index=0;
 for(const tier of tiers.slice(0,-1)){
  for(const card of rank.slice(index,index+TARGET_COUNTS[tier]))rarityById.set(card.id,tier);
  index+=TARGET_COUNTS[tier];
 }
 const result=cards.map(c=>{
  const rarity=rarityById.get(c.id);
  if(!rarity)throw Error("Unassigned card: "+c.id);
  return rarity===c.rarity?c:{...c,rarity,rarityBasis:"v1.13.0 progression balancing; original tier "+c.rarity+".",rarityMethod:"progression-rebalance",rarityStatus:"provisional",packEligible:false};
 });
 for(const [r,n] of Object.entries(TARGET_COUNTS))if(result.filter(c=>c.rarity===r).length!==n)throw Error("Invalid balanced count: "+r);
 return result;
}

const approved=JSON.parse(readFileSync(new URL("../src/data/gacha-balanced-rarities-v1.json",import.meta.url),"utf8"));
export const BALANCED_REVISION=approved.catalogueRevision;
export function rebalanceCatalogue(cards){
 if(catalogueFingerprint(cards)!==LEGACY_REVISION||approved.previousRevision!==LEGACY_REVISION||BALANCED_REVISION!=="1082-fe8e64b2")throw Error("Rebalance requires the exact original catalogue and approved revision.");
 const mapping=new Map();
 for(const [rarity,count] of Object.entries(TARGET_COUNTS)){
  const ids=approved.assigned[rarity];
  if(!Array.isArray(ids)||ids.length!==count)throw Error("Invalid approved rarity set: "+rarity);
  for(const id of ids){if(mapping.has(id))throw Error("Duplicate rarity assignment: "+id);mapping.set(id,rarity)}
 }
 const result=cards.map(c=>{
  const rarity=mapping.get(c.id);
  if(!rarity)throw Error("Missing approved assignment: "+c.id);
  if(c.rarity==="mythic"&&rarity!=="mythic")throw Error("Original Mythic changed: "+c.id);
  return rarity===c.rarity?c:{...c,rarity,rarityBasis:"v1.13.0 progression balancing; original tier "+c.rarity+".",rarityMethod:"progression-rebalance",rarityStatus:"provisional",packEligible:false};
 });
 if(mapping.size!==cards.length||catalogueFingerprint(result)!==BALANCED_REVISION)throw Error("Approved rarity mapping fingerprint mismatch.");
 return result;
}
