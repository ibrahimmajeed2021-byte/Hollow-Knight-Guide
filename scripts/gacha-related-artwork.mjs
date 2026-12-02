// Explicit, same-game contextual substitutes only. Do not claim exact art.
import {readFileSync} from "node:fs";
const rules=JSON.parse(readFileSync(new URL("../src/data/gacha-related-artwork.json",import.meta.url),"utf8"));
export function applyRelatedArtwork(cards, mappings=rules){
 const byId=new Map(cards.map(c=>[c.id,c]));
 for(const [id,rule] of Object.entries(mappings)){
  const target=byId.get(id);
  if(!target||!target.needsSpecificArtwork||target.artworkDesign!=="reference"||typeof rule.note!=="string"||!rule.note.trim())throw Error("Invalid contextual artwork target "+id);
 }
 return cards.map(c=>{
  const rule=mappings[c.id];if(!rule)return c;
  const donor=rule.sourceCardId?byId.get(rule.sourceCardId):null;
  if(rule.sourceCardId&&(!donor||donor.game!==c.game||donor.id===c.id||donor.needsSpecificArtwork||!["specific","specific-reference","shared-item"].includes(donor.artworkStatus)))throw Error("Invalid contextual artwork donor "+rule.sourceCardId+" for "+c.id);
  const url=donor?.imageUrl||rule.url;
  const source=donor?.artworkSource||donor?.wikiUrl||rule.source;
  if(typeof url!=="string"||!url.startsWith("https://")||typeof source!=="string"||!source.startsWith("https://"))throw Error("Missing contextual artwork provenance "+c.id);
  const {artworkComposition, ...rest}=c;
  return {...rest,imageUrl:url,artworkStatus:"related-reference",artworkSource:source,artworkDesign:"related-reference",needsSpecificArtwork:true,artworkRelation:{name:donor?.name||rule.name,note:rule.note,sourceCardId:donor?.id||null,sourceUrl:source}};
 });
}
