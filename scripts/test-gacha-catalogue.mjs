import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {addReferenceArtwork,referenceSvg} from "./gacha-reference-artwork.mjs";
import {catalogueFingerprint,validatePlayableCatalogue,validatePreviousPool} from "./gacha-pool-validation.mjs";
import {buildRegionalThemes} from "./gacha-regional-themes.mjs";
test("every card has distinct fallback art; preserve mapped art and stable IDs",()=>{
 const root=mkdtempSync(join(tmpdir(),"gacha-art-"));
 try{
 const original=[{id:"hollow-area-a",name:"Area & A",game:"hollow",category:"area",rarity:"common",imageUrl:"https://example.org/placeholder.png",artworkStatus:"placeholder"},{id:"silksong-npc-b",name:"B",game:"silksong",category:"npc",rarity:"rare",imageUrl:"https://example.org/real.png",artworkStatus:"specific-reference"}];
 const updated=addReferenceArtwork(root,original,"https://example.org");
 assert.equal(updated[0].imageUrl,updated[0].cardFallbackUrl);
 assert.equal(updated[0].needsSpecificArtwork,true);
 assert.equal(updated[1].imageUrl,original[1].imageUrl);
 assert.equal(updated[1].needsSpecificArtwork,undefined);
 assert.equal(original[0].artworkStatus,"placeholder");
 assert.deepEqual(updated.map(c=>[c.id,c.rarity]),original.map(c=>[c.id,c.rarity]));
 assert.match(readFileSync(join(root,"public/api/gacha/fallback-artwork/hollow-area-a.svg"),"utf8"),/Area &amp; A/);
 assert.notEqual(referenceSvg(original[0]),referenceSvg(original[1]));
 }finally{rmSync(root,{recursive:true,force:true});}
});
test("expanded pool and theme requirements are consistent; existing IDs and rarities cannot change",()=>{
 const a={id:"hollow-area-a",name:"A",game:"hollow",category:"area",rarity:"common",imageUrl:"x",cardFallbackUrl:"y"};
 const b={id:"hollow-npc-b",name:"B",game:"hollow",category:"npc",rarity:"rare",locations:["A"],imageUrl:"x",cardFallbackUrl:"y"};
 const tiers=[{id:"common"},{id:"rare"}];
 const region=buildRegionalThemes([{id:a.id,name:a.name,game:a.game,kind:"area",parentArea:null}],[a,b]);
 assert.deepEqual(region.themes[0].requirement.requiredCardIds,[a.id,b.id]);
 assert.equal(validatePlayableCatalogue([a,b],[a,b],tiers,region),catalogueFingerprint([b,a]));
 assert.notEqual(catalogueFingerprint([a]),catalogueFingerprint([a,b]));
 assert.throws(()=>validatePlayableCatalogue([a,b],[a],tiers,region),/same unique IDs/);
 assert.throws(()=>validatePreviousPool([a],[{...a,rarity:"rare"}]),/rarity/);
 assert.throws(()=>validatePreviousPool([a],[b]),/ID/);
 validatePreviousPool([a],[a,b]);
});
