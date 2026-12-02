// Apply only documented identity/category corrections AFTER v1.13.0 balancing.
// Stable IDs never change even when their legacy category prefix is inaccurate.
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
import {readFileSync} from "node:fs";
export const BASELINE_REVISION="1082-fe8e64b2";
const reviews=JSON.parse(readFileSync(new URL("../src/data/gacha-definitive-reviews.json",import.meta.url),"utf8"));
export function baselineCatalogue(cards){
 return cards.map(card=>{
  const review=reviews[card.id];
  return review?.previousCategory&&card.category===review.category?{...card,category:review.previousCategory}:card;
 });
}
export function applyDefinitiveReviews(cards){
 if(catalogueFingerprint(cards)!==BASELINE_REVISION)throw Error("Unexpected definitive review baseline");
 for(const [id,review] of Object.entries(reviews)){
  const c=cards.find(c=>c.id===id);
  if(!c||!review.source.startsWith("https://hollowknight.wiki/w/")||(review.category&&c.category!==review.previousCategory))throw Error("Invalid review "+id);
 }
 return cards.map(card=>{
  const review=reviews[card.id];
  if(!review)return card;
  return {...card,...(review.category?{category:review.category,legacyCategory:review.previousCategory}:{}),catalogueReview:review};
 });
}
