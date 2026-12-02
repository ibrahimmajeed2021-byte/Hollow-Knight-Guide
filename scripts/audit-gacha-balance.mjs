import {baselineCatalogue,BASELINE_REVISION} from "./gacha-definitive-review.mjs";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
// Reproduce the agreed simulation with existing and approved pack rules.
// Seeded runs measure median and 90th percentile packs; not guaranteed timings.
import {readFileSync} from "node:fs";
const read=name=>JSON.parse(readFileSync(new URL("../public/api/gacha/"+name,import.meta.url),"utf8"));
const cards=read("preview-cards.json"),config=read("rarities.json");
const tiers=config.rarities.map(r=>r.id),proposedWeights=config.rarities.map(r=>r.weight);
const oldCounts=[160,208,329,263,109,13],oldWeights=[5000,2500,1500,700,250,50];
const newCounts=tiers.map(t=>cards.filter(c=>c.rarity===t).length);
if(catalogueFingerprint(baselineCatalogue(cards))!==BASELINE_REVISION||config.catalogueRevision!==catalogueFingerprint(cards)||newCounts.join(",")!=="370,250,210,155,84,13"||proposedWeights.join(",")!=="5000,2500,1500,730,255,15")throw Error("Unexpected balanced catalogue");
const trials=4096,milestones=[.25,.5,.75,.9,1];
function trial(counts,weights,caps,seed){
 let x=seed>>>0;
 const rng=()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};
 const seen=counts.map(n=>new Uint8Array(n)),unique=counts.map(()=>0),completion=counts.map(()=>0),reached=milestones.map(()=>0);
 let distinct=0,pack=0;
 while(distinct<1082){
  if(++pack>250000)throw Error("Simulation limit reached");
  const finished=counts.map((n,i)=>unique[i]===n);
  const completeWeight=weights.reduce((s,w,i)=>s+(finished[i]?w:0),0),incompleteWeight=10000-completeWeight;
  const moved=Math.min(completeWeight*.5,incompleteWeight*(caps[finished.filter(Boolean).length]-1));
  const w=weights.map((v,i)=>v*(finished[i]?(completeWeight?1-moved/completeWeight:1):(incompleteWeight?1+moved/incompleteWeight:1)));
  for(let j=0;j<config.cardsPerPack;j++){
   let roll=rng()*10000,i=0;while(i<w.length-1&&roll>=w[i])roll-=w[i++];
   const index=Math.floor(rng()*counts[i]);
   if(seen[i][index])continue;
   seen[i][index]=1;unique[i]++;distinct++;
   if(unique[i]===counts[i])completion[i]=pack;
   for(let k=0;k<milestones.length;k++)if(!reached[k]&&distinct>=Math.ceil(1082*milestones[k]))reached[k]=pack;
  }
 }
 return {completion,reached};
}
const pct=(xs,p)=>xs.sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1];
function simulate(counts,weights,caps){
 const results=Array.from({length:trials},(_,i)=>trial(counts,weights,caps,0x9e3779b9+i));
 return {tierCompletion:tiers.map((rarity,i)=>({rarity,median:pct(results.map(x=>x.completion[i]),.5),p90:pct(results.map(x=>x.completion[i]),.9)})),overall:[25,50,75,90,100].map((percent,i)=>({percent,median:pct(results.map(x=>x.reached[i]),.5),p90:pct(results.map(x=>x.reached[i]),.9)})),mythicLast:results.filter(x=>x.completion[5]>Math.max(...x.completion.slice(0,5))).length/trials,strictOrder:results.filter(x=>x.completion.every((v,i)=>!i||v>x.completion[i-1])).length/trials};
}
console.log(JSON.stringify({trials,previous:simulate(oldCounts,oldWeights,[3,3,3,3,3,3,3]),balancedFixed:simulate(newCounts,proposedWeights,[3,3,3,3,3,3,3]),balancedProgressive:simulate(newCounts,proposedWeights,[1,1.5,2.5,4,6,10,10])},null,2));
