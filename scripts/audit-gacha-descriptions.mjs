// Run after npm run build:api. Report every remaining missing card; fail on incomplete coverage.
import {readFileSync} from "node:fs";
import {hasDescription} from "./gacha-descriptions.mjs";
const path=process.argv[2] || new URL("../public/api/gacha/preview-cards.json",import.meta.url);
const cards=JSON.parse(readFileSync(path,"utf8"));
if(!Array.isArray(cards)||!cards.length)throw Error("Empty or invalid playable catalogue");
const missing=cards.filter(card=>!hasDescription(card.description));
const counts={};
for(const card of cards){const key=card.game+"/"+card.category;const row=counts[key]??={total:0,described:0};row.total++;if(hasDescription(card.description))row.described++;}
console.table(counts);
for(const card of missing)console.log(card.id+" | "+card.name+" | "+(card.wikiUrl||"No source URL"));
console.log((cards.length-missing.length)+"/"+cards.length+" playable cards have descriptions; "+missing.length+" missing.");
if(missing.length)process.exitCode=1;
