import {readFileSync} from "node:fs";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
const cards=JSON.parse(readFileSync(new URL("../public/api/gacha/preview-cards.json",import.meta.url),"utf8"));
const counts={common:160,uncommon:208,rare:329,epic:263,legendary:109,mythic:13};
const revision=catalogueFingerprint(cards);
if(revision!=="1082-60bb0261"||new Set(cards.map(c=>c.id)).size!==1082)throw Error("Not the exact pre-rebalance catalogue.");
const requiredIds=Object.fromEntries(Object.keys(counts).map(r=>[r,cards.filter(c=>c.rarity===r).map(c=>c.id).sort()]));
for(const [r,n] of Object.entries(counts))if(requiredIds[r].length!==n)throw Error("Unexpected legacy rarity count: "+r);
console.log(JSON.stringify({catalogueRevision:revision,requiredIds},null,2));
