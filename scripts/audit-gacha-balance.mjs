// Count actual playable rarities and compare progression using the current
// rarity-first, duplicate-allowed draw rules and adaptive rarity weights.
// This is an offline design tool: no catalogue edits or saved progress writes.
import {readFileSync} from "node:fs";
const read=name=>JSON.parse(readFileSync(new URL("../public/api/gacha/"+name,import.meta.url),"utf8"));
const cards=read("preview-cards.json"),config=read("rarities.json");
const tiers=config.rarities.map(r=>r.id),weights=config.rarities.map(r=>r.weight);
const current=tiers.map(t=>cards.filter(c=>c.rarity===t).length);
const target=[370,250,210,155,84,13];
if(new Set(cards.map(c=>c.id)).size!==cards.length||current.reduce((a,b)=>a+b,0)!==cards.length||current.some(n=>n<=0)||target.reduce((a,b)=>a+b,0)!==cards.length)throw Error("Unexpected catalogue: update the illustrative target before comparing");
function random(seed){let x=seed>>>0;return()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return(x>>>0)/4294967296;};}
function adjusted(counts,unique){
 const finished=counts.map((n,i)=>unique[i]===n);
 const completed=weights.reduce((s,w,i)=>s+(finished[i]?w:0),0);
 const incomplete=weights.reduce((s,w,i)=>s+(!finished[i]?w:0),0);
 const cap=[1,1.5,2.5,4,6,10,10][finished.filter(Boolean).length];
 const moved=Math.min(completed*.5,incomplete*(cap-1));
 return weights.map((w,i)=>finished[i]?w*(completed?1-moved/completed:1):w*(incomplete?1+moved/incomplete:1));
}
function trial(counts,seed){
 const rng=random(seed),seen=counts.map(n=>new Uint8Array(n)),unique=counts.map(()=>0),completion=counts.map(()=>0),milestones=[.25,.5,.75,.9,1],reached=milestones.map(()=>0);
 const total=counts.reduce((a,b)=>a+b,0);
 let drawn=0,distinct=0,pack=0;
 while(distinct<total){
  if(++pack>250000)throw Error("Simulation limit reached");
  // The app computes adaptive rarity probabilities once per pack.
  const w=adjusted(counts,unique),sum=w.reduce((a,b)=>a+b,0);
  for(let j=0;j<config.cardsPerPack;j++){
   let roll=rng()*sum,i=0;while(i<w.length-1&&roll>=w[i]){roll-=w[i];i++;}
   const index=Math.floor(rng()*counts[i]);drawn++;
   if(seen[i][index])continue;
   seen[i][index]=1;unique[i]++;distinct++;
   if(unique[i]===counts[i])completion[i]=pack;
   for(let k=0;k<milestones.length;k++)if(!reached[k]&&distinct>=Math.ceil(total*milestones[k]))reached[k]=pack;
  }
 }
 return {completion,reached,duplicateRate:1-total/drawn};
}
const trials=256;
const pct=(xs,p)=>{const sorted=[...xs].sort((a,b)=>a-b);return sorted[Math.ceil(p*sorted.length)-1];};
function simulate(counts){
 const results=Array.from({length:trials},(_,i)=>trial(counts,0x9e3779b9+i));
 return {tierCompletion:tiers.map((rarity,i)=>({rarity,median:pct(results.map(x=>x.completion[i]),.5),p90:pct(results.map(x=>x.completion[i]),.9)})),overall:[25,50,75,90,100].map((percent,i)=>({percent,median:pct(results.map(x=>x.reached[i]),.5),p90:pct(results.map(x=>x.reached[i]),.9)})),medianDuplicateRate:pct(results.map(x=>x.duplicateRate),.5)};
}
const byGame=Object.fromEntries(["hollow","silksong"].map(game=>[game,Object.fromEntries(tiers.map(t=>[t,cards.filter(c=>c.game===game&&c.rarity===t).length]))]));
const currentResult=simulate(current),candidateResult=simulate(target);
console.log(JSON.stringify({catalogueRevision:config.catalogueRevision,total:cards.length,trials,tiers,baseWeights:weights,current,target,byGame,currentResult,candidateResult},null,2));
