// Evidence-based adjustments after v1.13.0 balancing. Never change IDs.
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
import {TARGET_COUNTS} from "./gacha-balance.mjs";
import {readFileSync} from "node:fs";
export const BASELINE_REVISION="1082-fe8e64b2";
const reviews=JSON.parse(readFileSync(new URL("../src/data/gacha-definitive-reviews.json",import.meta.url),"utf8"));
export function baselineCatalogue(cards){
 return cards.map(card=>{
  const review=reviews[card.id];if(!review)return card;
  return {...card,...(review.previousCategory&&card.category===review.category?{category:review.previousCategory}:{}),...(review.previousRarity&&card.rarity===review.rarity?{rarity:review.previousRarity}:{})};
 });
}
export function applyDefinitiveReviews(cards){
 if(catalogueFingerprint(cards)!==BASELINE_REVISION)throw Error("Unexpected definitive review baseline");
 const byId=new Map(cards.map(c=>[c.id,c]));
 for(const [id,review] of Object.entries(reviews)){
  const c=byId.get(id);
  if(!c||!review.source.startsWith("https://hollowknight.wiki/w/")||!review.reason||(review.category&&c.category!==review.previousCategory)||(review.rarity&&(c.rarity!==review.previousRarity||!Object.hasOwn(TARGET_COUNTS,review.rarity)||c.rarity==="mythic"||review.rarity==="mythic"))||(review.confirmedRarity&&review.confirmedRarity!==c.rarity))throw Error("Invalid review "+id);
 }
 const next=cards.map(card=>{
  const review=reviews[card.id];
  if(!review)return card;
  return {...card,...(review.category?{category:review.category,legacyCategory:review.previousCategory,packEligible:false}:{}),...(review.rarity?{rarity:review.rarity,rarityBasis:review.reason,rarityMethod:"definitive-encounter-review",rarityStatus:"reviewed",packEligible:false}:{}),catalogueReview:review};
 });
 for(const [tier,count] of Object.entries(TARGET_COUNTS)){
  if(next.filter(c=>c.rarity===tier).length!==count)throw Error("Definitive rarity count changed: "+tier);
  for(const game of ["hollow","silksong"])if(next.filter(c=>c.game===game&&c.rarity===tier).length!==cards.filter(c=>c.game===game&&c.rarity===tier).length)throw Error("Game rarity count changed: "+game+" "+tier);
 }
 if(catalogueFingerprint(baselineCatalogue(next))!==BASELINE_REVISION)throw Error("Unexpected identity change");
 return next;
}
// Permit only this explicit migration from the original or balanced release.
export function validateDefinitiveTransition(previous,next){
 const old=applyDefinitiveReviews(previous);
 if(catalogueFingerprint(old)!==catalogueFingerprint(next))throw Error("Definitive transition mismatch");
}
