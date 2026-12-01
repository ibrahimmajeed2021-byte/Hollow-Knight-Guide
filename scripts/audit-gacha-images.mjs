// Optional network audit. This reports broken/blocked external URLs without
// assigning unrelated art or altering the catalogue. Deduplicates requests.
import {readFileSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
const dir=resolve(process.argv[2]||"public");
const pool=JSON.parse(readFileSync(join(dir,"api/gacha/preview-cards.json"),"utf8"));
const targets=new Map();
for(const card of pool)for(const field of ["imageUrl","backgroundImageUrl","cardFallbackUrl"]){
 const url=field==="backgroundImageUrl"?card.artworkComposition?.backgroundImageUrl:card[field];
 if(!url)continue;
 const refs=targets.get(url)||[];refs.push({id:card.id,field});targets.set(url,refs);
}
const entries=[...targets],failures=[];let checked=0,cursor=0;
async function check(url){
 const parsed=new URL(url);
 if(["hk-gacha-api.surge.sh","hollow-knight-guide-ibrahim.surge.sh"].includes(parsed.hostname)){
  try{const bytes=readFileSync(join(dir,decodeURIComponent(parsed.pathname).slice(1)));return bytes.length?null:"Empty local file";}catch{return "Missing staged file";}
 }
 try{
  const response=await fetch(url,{headers:{Range:"bytes=0-1023","User-Agent":"HK Gacha artwork audit/1.0"},signal:AbortSignal.timeout(15000)});
  const type=response.headers.get("content-type")||"";
  await response.body?.cancel();
  if(!response.ok)return "HTTP "+response.status;
  return type.startsWith("image/")?null:"Not an image: "+type;
 }catch(error){return error.message||"Request failed";}
}
async function worker(){while(cursor<entries.length){const [url,cards]=entries[cursor++];const issue=await check(url);if(issue)failures.push({url,issue,cards});if(++checked%100===0)console.log("Checked "+checked+"/"+entries.length);await new Promise(r=>setTimeout(r,150));}}
await Promise.all(Array.from({length:3},worker));
const report={cardCount:pool.length,uniqueUrls:entries.length,checked,failedUrls:failures.length,failures};
writeFileSync(join(dir,"api/gacha/image-health-audit.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify({checked,failedUrls:failures.length,report:join(dir,"api/gacha/image-health-audit.json")}));
