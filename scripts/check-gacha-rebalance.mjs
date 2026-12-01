import {readFileSync} from "node:fs";
import {TARGET_COUNTS,BALANCE_POLICY} from "./gacha-balance.mjs";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
const read=n=>JSON.parse(readFileSync(new URL("../public/api/gacha/"+n,import.meta.url),"utf8"));
const cards=read("preview-cards.json"),config=read("rarities.json"),themes=read("themes.json");
if(config.balancePolicy!==BALANCE_POLICY||config.catalogueRevision!==catalogueFingerprint(cards)||themes.catalogueRevision!==config.catalogueRevision)throw Error("Wrong revision or balance policy");
for(const [r,n] of Object.entries(TARGET_COUNTS))if(cards.filter(c=>c.rarity===r).length!==n||config.previewCounts[r]!==n)throw Error("Wrong rarity count "+r);
console.log(JSON.stringify({revision:config.catalogueRevision,counts:config.previewCounts,weights:config.rarities.map(r=>r.weight),mythics:cards.filter(c=>c.rarity==="mythic").map(c=>c.name),legendary:cards.filter(c=>c.rarity==="legendary").map(c=>c.name)},null,2));
