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

test("ending cards contribute to their actual encounter regions without cross-game matches",()=>{
 const areas=[
  {id:"hollow-area-temple-of-the-black-egg",name:"Temple of the Black Egg",game:"hollow",kind:"area",parentArea:null},
  {id:"hollow-area-godhome",name:"Godhome",game:"hollow",kind:"area",parentArea:null},
  {id:"silksong-area-the-cradle",name:"The Cradle",game:"silksong",kind:"area",parentArea:null},
  {id:"silksong-area-the-abyss",name:"The Abyss",game:"silksong",kind:"area",parentArea:null}
 ];
 const cards=[
  {id:"hollow-ending-dream-no-more",game:"hollow",category:"ending",name:"Dream No More"},
  {id:"hollow-ending-embrace-the-void",game:"hollow",category:"ending",name:"Embrace the Void"},
  {id:"silksong-ending-weaver-queen",game:"silksong",category:"ending",name:"Weaver Queen"},
  {id:"silksong-ending-sister-of-the-void",game:"silksong",category:"ending",name:"Sister of the Void"},
  {id:"hollow-ending-passing-of-the-age",game:"hollow",category:"ending",name:"Passing of the Age"}
 ];
 const result=buildRegionalThemes(areas,cards);
 assert.deepEqual(result.themes.map(theme=>theme.requirement.requiredCardIds),cards.slice(0,4).map(c=>[c.id]));
 assert.deepEqual(result.audit.unassignedCards.map(c=>c.id),[cards[4].id]);
});

import {buildDraftCatalog} from "./gacha-catalog.mjs";
import {hasDescription} from "./gacha-descriptions.mjs";
test("descriptions preserve existing data, recover merged descriptions and distinguish same-name cards",()=>{
 const sources=[{game:"hollow",type:"collectible",entries:[{name:"Simple Key #1",group:"keys"},{name:"Simple Key #2",group:"keys",description:"A source description."},{name:"Mask Shard #1",group:"maskshards"},{name:"Delicate Flower",group:"keys"}]},{game:"hollow",type:"ending",entries:[{name:"Delicate Flower"}]},{game:"hollow",type:"area",entries:[{name:"City of Tears"},{name:"Hall of Gods"}]},{game:"hollow",type:"enemy",entries:[{name:"Unresearched enemy"}]}];
 const cards=Object.fromEntries(buildDraftCatalog(sources).map(c=>[c.id,c]));
 assert.equal(cards["hollow-key-item-simple-key"].description,"A source description.");
 assert.match(cards["hollow-item-mask-shard"].description,/Four Mask Shards/);
 assert.notEqual(cards["hollow-key-item-delicate-flower"].description,cards["hollow-ending-delicate-flower"].description);
 assert.match(cards["hollow-area-city-of-tears"].description,/Blue Lake/);
 assert.match(cards["hollow-area-hall-of-gods"].description,/Radiant/);
 assert.equal(cards["hollow-enemy-unresearched-enemy"].description,null);
 assert.equal(hasDescription("No description available."),false);
});

import {leadParagraphs,chooseExcerpt,candidateTitles,matchesArticle,applyWikiDescription,WIKI_LICENSE} from "./gacha-wiki-descriptions.mjs";
test("wiki excerpts ignore quoted game text, tables and generic intros",()=>{
 const html='<div class="mw-parser-output"><table><tr><td><p>Quoted game dialogue must not be imported here.</p></td></tr></table><div class="journal"><p>More copyrighted game text that must not be imported.</p></div><p><b>Mossgrub</b> is an enemy in Hollow Knight: Silksong.</p><p>It crawls along walls and floors, and has protective spines.<sup>[1]</sup></p></div>';
 assert.equal(leadParagraphs(html).length,2);
 assert.equal(chooseExcerpt(html),"It crawls along walls and floors, and has protective spines.");
 assert.equal(chooseExcerpt("<p>Mossgrub is an enemy in Hollow Knight: Silksong.</p>"),null);
});
test("wiki metadata cannot override existing descriptions or cross game identities",()=>{
 const card={id:"silksong-enemy-mossgrub",game:"silksong",category:"enemy",name:"Mossgrub",wikiUrl:"https://hollowknight.wiki/w/Mossgrub",description:null};
 assert.equal(candidateTitles(card)[0],"Mossgrub");
 assert.equal(matchesArticle(card,{title:"Mossgrub",revid:10,categories:[{category:"Enemies_(Hollow_Knight)"}]}),false);
 assert.equal(matchesArticle(card,{title:"Mossgrub",revid:10,categories:[{category:"Enemies_(Silksong)"}]}),true);
 assert.equal(matchesArticle(card,{title:"Mossmir",revid:10,categories:[{category:"Enemies_(Silksong)"}]}),false);
 const source={kind:"wiki",url:"https://hollowknight.wiki/mw/index.php?oldid=10",revision:10,licenseUrl:WIKI_LICENSE};
 const manifest={[card.id]:{name:card.name,game:card.game,category:card.category,description:"A reviewed excerpt.",source}};
 assert.equal(applyWikiDescription(card,manifest).description,"A reviewed excerpt.");
 assert.equal(applyWikiDescription({...card,description:"Guide description."},manifest).description,"Guide description.");
 assert.equal(applyWikiDescription(card,{[card.id]:{...manifest[card.id],game:"hollow"}}).description,null);
});

import {articleFromHtml} from "./gacha-wiki-descriptions.mjs";
test("public wiki HTML requires article metadata, license and actual prose",()=>{
 const html='<link rel="license" href="https://creativecommons.org/licenses/by-sa/3.0/"><script>var RLCONF={"wgTitle":"Mossgrub","wgRevisionId":195751,"wgCategories":["Enemies (Silksong)"]};</script><div class="mw-content-ltr mw-parser-output"><div class="tooltip-content"><p>Do not import copyrighted journal dialogue from the tooltip.</p></div><p><b>Mossgrubs</b> are enemies in Hollow Knight: Silksong.</p><p>They crawl across walls and floors with their protective spines.</p><h2 id="Dialogue">Dialogue</h2><p>Do not import this game dialogue either.</p></div>';
 const result=articleFromHtml(html);
 assert.equal(result.title,"Mossgrub");
 assert.equal(result.revid,195751);
 assert.equal(chooseExcerpt(result.text),"They crawl across walls and floors with their protective spines.");
 assert.equal(articleFromHtml(html.replace("by-sa/3.0/","by-nc/3.0/")),null);
});

import {applyRelatedArtwork} from "./gacha-related-artwork.mjs";
test("contextual substitutes retain identity and fallback, disclose provenance, and reject wrong-game donors",()=>{
 const target={id:"hollow-area-a",game:"hollow",category:"area",rarity:"rare",name:"A",needsSpecificArtwork:true,artworkDesign:"reference",imageUrl:"https://example.org/a.svg",cardFallbackUrl:"https://example.org/a.svg",artworkComposition:{mode:"standalone"}};
 const donor={id:"hollow-area-b",game:"hollow",name:"B",artworkStatus:"specific",imageUrl:"https://example.org/b.png",artworkSource:"https://example.org/source"};
 const rules={[target.id]:{sourceCardId:donor.id,note:"Parent region"}};
 const [next]=applyRelatedArtwork([target,donor],rules);
 assert.equal(next.id,target.id);assert.equal(next.rarity,target.rarity);assert.equal(next.cardFallbackUrl,target.cardFallbackUrl);
 assert.equal(next.artworkStatus,"related-reference");assert.equal(next.needsSpecificArtwork,true);assert.equal(next.artworkRelation.name,"B");assert.equal(next.imageUrl,donor.imageUrl);
 assert.equal(next.artworkComposition,undefined);assert.equal(target.imageUrl,"https://example.org/a.svg");
 assert.throws(()=>applyRelatedArtwork([target,{...donor,game:"silksong"}],rules),/Invalid contextual artwork donor/);
 assert.throws(()=>applyRelatedArtwork([target,{...donor,needsSpecificArtwork:true}],rules),/Invalid contextual artwork donor/);
});

import {screenCard,screenCatalogue} from "./audit-gacha-rarity-screening.mjs";
test("catalogue screening distinguishes source-linked decisions from unresolved encounter evidence",()=>{
 const card={id:"silksong-objective-example",name:"Example",game:"silksong",category:"objective",rarity:"common",firstEncounter:{act:3,location:"Bone Bottom",status:"needs-review"},description:"An objective",sourceEntries:["Example"]};
 const row={id:card.id,originalRarity:"rare",originalBasis:"location estimate",basis:"location-estimate"};
 const result=screenCard(card,row);
 assert.equal(result.decision,"needs-targeted-review");
 assert.ok(result.flags.includes("act-three-low-tier"));assert.ok(result.flags.includes("verify-actual-objective-act"));
 assert.equal(result.rarity,"common");assert.equal(card.rarity,"common");
 const corrected={...card,rarity:"rare",catalogueReview:{reviewStatus:"source-reviewed-tier-adjustment",source:"https://hollowknight.wiki/w/Acts",reason:"Act 3 task",rarity:"rare"}};
 assert.equal(screenCard(corrected,row).decision,"source-linked-decision");
 assert.throws(()=>screenCatalogue([card],[row]),/Incomplete/);
});
