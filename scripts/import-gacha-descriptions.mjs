// Explicit developer import of short, licensed excerpts from public wiki articles.
// No runtime requests; respect rate limits and never work around denied access.
import {existsSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {hasDescription} from "./gacha-descriptions.mjs";
import {WIKI_LICENSE,WIKI_ORIGIN,candidateTitles,matchesArticle,chooseExcerpt,articleFromHtml} from "./gacha-wiki-descriptions.mjs";
const root=new URL("../",import.meta.url);
const catalogFile=new URL("public/api/gacha/preview-cards.json",root);
const manifestFile=new URL("src/data/gacha-wiki-descriptions.json",root);
const reportFile=new URL("public/api/gacha/description-import-report.json",root);
const cards=JSON.parse(readFileSync(catalogFile,"utf8"));
if(!Array.isArray(cards)||!cards.length||new Set(cards.map(c=>c.id)).size!==cards.length)throw Error("Invalid playable catalogue");
const manifest=existsSync(manifestFile)?JSON.parse(readFileSync(manifestFile,"utf8")):{};
const missing=cards.filter(c=>!hasDescription(c.description)&&!manifest[c.id]);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let requestCount=0,denied=0,nextRequest=0;
async function article(title){
 const now=Date.now(),scheduled=Math.max(now,nextRequest);nextRequest=scheduled+400;
 await sleep(Math.max(0,scheduled-now));
 for(let attempt=0;attempt<2;attempt++){
  const response=await fetch(WIKI_ORIGIN+"/w/"+encodeURIComponent(title.replace(/ /g,"_")),{headers:{"User-Agent":"HKGuideGachaDescriptions/1.0 (fan project; source-attributed article leads)","Accept":"text/html"},signal:AbortSignal.timeout(25000)});
  requestCount++;
  if(response.status===429||response.status>=500){await sleep(Math.max(2000,1000*Number(response.headers.get("retry-after")||0)));continue;}
  if(response.status===404)return null;
  if(response.status===403||response.status===401){denied++;return null;}
  if(!response.ok)throw Error("Wiki HTTP "+response.status);
  if(new URL(response.url).origin!==WIKI_ORIGIN)return null;
  denied=0;
  return articleFromHtml(await response.text());
 }
 return null;
}
if(!missing.length){console.log("No missing descriptions without an imported record.");process.exit(0);}
const unresolved=[];
let added=0,processed=0,next=0,stopped=false;
const save=()=>{
 const tmp=fileURLToPath(manifestFile)+".tmp";
 writeFileSync(tmp,JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b))),null,2)+"\n");
 renameSync(tmp,fileURLToPath(manifestFile));
};
async function worker(){
 while(next<missing.length&&!stopped){
  const card=missing[next++];let reason="No relevant, informative article sentence";
  try{
   for(const title of candidateTitles(card)){
    if(denied>=4){stopped=true;reason="Public article access denied; stopped";break;}
    const page=await article(title);
    if(!page||!matchesArticle(card,page))continue;
    const description=chooseExcerpt(page.text);
    if(!description)continue;
    manifest[card.id]={name:card.name,game:card.game,category:card.category,description,source:{kind:"wiki",title:page.title,credit:"Hollow Knight Wiki contributors",url:WIKI_ORIGIN+"/mw/index.php?oldid="+page.revid,revision:page.revid,licenseUrl:WIKI_LICENSE,modified:true}};
    added++;reason=null;break;
   }
  }catch(error){reason=error.message;}
  if(reason)unresolved.push({id:card.id,name:card.name,game:card.game,category:card.category,wikiUrl:card.wikiUrl,reason});
  processed++;
  if(processed%20===0){save();console.log("Processed "+processed+"/"+missing.length+"; imported "+added);}
 }
}
await Promise.all([worker(),worker()]);
for(const card of missing.slice(next))unresolved.push({id:card.id,name:card.name,game:card.game,category:card.category,wikiUrl:card.wikiUrl,reason:"Not attempted after access denial"});
save();
writeFileSync(reportFile,JSON.stringify({catalogueSize:cards.length,previouslyMissing:missing.length,added,unresolved,requestCount},null,2)+"\n");
console.log("Imported "+added+" short, attributed descriptions; "+unresolved.length+" require manual review. Rebuild and run the coverage audit.");
if(unresolved.length){console.error(JSON.stringify(unresolved,null,2));process.exitCode=1;}
