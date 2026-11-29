// Fetch encounter evidence only for the gacha catalog, never modify Guide data.
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
const path=join(root,"src/data/gacha-encounters.json");
const evidence=existsSync(path)?JSON.parse(readFileSync(path,"utf8")):{};
const cards=JSON.parse(readFileSync(join(root,"public/api/gacha/catalog.json"),"utf8"));
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const areaNames=new Map(["hollow","silksong"].map(game=>[game,cards.filter(c=>c.game===game&&c.category==="area").map(c=>c.name)]));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function query(args){
 for(let retry=0;retry<3;retry++){
  const r=await fetch("https://hollowknight.wiki/mw/api.php?"+new URLSearchParams({action:"query",format:"json",formatversion:"2",...args}),{headers:{"User-Agent":"HKGuideGachaEvidence/1.0 (fan project; encounter metadata lookup)"},signal:AbortSignal.timeout(45000)});
  if(r.status===429||r.status>=500){await delay(1500*(retry+1));continue;}
  if(!r.ok)throw Error("Wiki HTTP "+r.status);
  const d=await r.json();if(d.error)throw Error(JSON.stringify(d.error));await delay(350);return d;
 }
 throw Error("Wiki temporarily unavailable");
}
const targets=cards.filter(c=>["enemy","boss","npc","tool","charm","ability","key-item","crest","silk-skill","spell","nail-art"].includes(c.category)&&c.wikiUrl?.startsWith("https://hollowknight.wiki/w/")&&!evidence[c.id]);
const title=c=>decodeURIComponent(new URL(c.wikiUrl).pathname.split("/w/")[1]).replace(/_/g," ");
function sections(text){
 const result=[];const headings=[...text.matchAll(/^(={2,6})\s*(.*?)\s*\1\s*$/gm)];
 for(let i=0;i<headings.length;i++){
  const h=headings[i];
  if(!/^(?:locations?|where to find|acquisition|how to acquire|availability|obtaining|how to obtain)$/i.test(h[2]))continue;
  let end=text.length;
  for(let j=i+1;j<headings.length;j++)if(headings[j][1].length<=h[1].length){end=headings[j].index;break;}
  result.push(text.slice(h.index+h[0].length,end));
 }
 // Recognize explicit location fields in infoboxes; do not scan unrelated lore.
 for(const m of text.matchAll(/^\s*\|\s*(?:locations?|area)\s*=\s*([^\n]+)/gim))result.push(m[1]);
 return result.join("\n");
}
let n=0;
for(let i=0;i<targets.length;i+=20){
 const batch=targets.slice(i,i+20);
 const d=await query({titles:[...new Set(batch.map(title))].join("|"),redirects:"1",prop:"revisions",rvprop:"content",rvslots:"main"});
 const aliases=new Map([...(d.query?.normalized||[]),...(d.query?.redirects||[])].map(x=>[x.from,x.to]));
 for(const c of batch){
  let t=title(c);const seen=new Set();
  while(aliases.has(t)&&!seen.has(t)){seen.add(t);t=aliases.get(t);}
  const page=d.query?.pages?.find(p=>p.title===t);
  if(!page||page.missing)continue;
  const body=page.revisions?.[0]?.slots?.main?.content||"";
  const locationText=sections(body);
  const normalized=norm(locationText);
  const areas=areaNames.get(c.game).filter(a=>norm(a).length>=5&&normalized.includes(norm(a)));
  if(!areas.length)continue;
  evidence[c.id]={areas,sourceUrl:c.wikiUrl,method:"wiki-location-or-acquisition-section",status:"candidate",note:"Listed locations are not proof of first access; gates, route and difficulty need review."};
  n++;
 }
 writeFileSync(path,JSON.stringify(evidence,null,2)+"\n");
 console.log("Checked "+Math.min(i+20,targets.length)+"/"+targets.length+" articles; "+n+" new location matches");
}
writeFileSync(path,JSON.stringify(evidence,null,2)+"\n");
console.log("New encounter evidence: "+n+"; total: "+Object.keys(evidence).length);
