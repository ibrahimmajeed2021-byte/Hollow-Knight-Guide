// Explicit developer command only; builds and game clients never fetch the wiki.
import {existsSync,readFileSync,writeFileSync,renameSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {hasDescription} from "./gacha-descriptions.mjs";
import {WIKI_LICENSE,WIKI_ORIGIN,candidateTitles,matchesArticle,chooseExcerpt} from "./gacha-wiki-descriptions.mjs";
const root=new URL("../",import.meta.url);
const catalogFile=new URL("public/api/gacha/preview-cards.json",root);
const manifestFile=new URL("src/data/gacha-wiki-descriptions.json",root);
const reportFile=new URL("public/api/gacha/description-import-report.json",root);
const cards=JSON.parse(readFileSync(catalogFile,"utf8"));
if(!Array.isArray(cards)||!cards.length||new Set(cards.map(c=>c.id)).size!==cards.length)throw Error("Invalid playable catalogue");
const manifest=existsSync(manifestFile)?JSON.parse(readFileSync(manifestFile,"utf8")):{};
const missing=cards.filter(c=>!hasDescription(c.description));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let requestCount=0;
async function api(args){
 for(let attempt=0;attempt<3;attempt++){
  await sleep(400);
  const response=await fetch(WIKI_ORIGIN+"/mw/api.php?"+new URLSearchParams({format:"json",formatversion:"2",maxlag:"5",...args}),{headers:{"User-Agent":"HKGuideGachaDescriptions/1.0 (fan project; source-attributed article leads)","Accept":"application/json"},signal:AbortSignal.timeout(25000)});
  requestCount++;
  if(response.status===429||response.status>=500){await sleep(Math.max(2000,1000*Number(response.headers.get("retry-after")||0)));continue;}
  if(!response.ok)throw Error("Wiki HTTP "+response.status);
  const data=await response.json();
  if(data.error?.code==="maxlag"){await sleep(5000);continue;}
  return data;
 }
 throw Error("Wiki temporarily unavailable");
}
if(!missing.length){console.log("All "+cards.length+" cards already have descriptions.");process.exit(0);}
const info=await api({action:"query",meta:"siteinfo",siprop:"rightsinfo"});
if(info.query?.rightsinfo?.url?.replace(/^http:/,"https:").replace(/\/?$/,"/")!==WIKI_LICENSE)throw Error("Unexpected wiki text license; review before importing.");
const unresolved=[];
let added=0;
const save=()=>{
 const tmp=fileURLToPath(manifestFile)+".tmp";
 writeFileSync(tmp,JSON.stringify(Object.fromEntries(Object.entries(manifest).sort(([a],[b])=>a.localeCompare(b))),null,2)+"\n");
 renameSync(tmp,fileURLToPath(manifestFile));
};
for(const card of missing){
 let reason="No relevant, informative lead sentence";
 try{
  for(const title of candidateTitles(card)){
   const data=await api({action:"parse",page:title,section:"0",prop:"text|revid|categories",redirects:"1"});
   const article=data.parse;
   if(!article||!matchesArticle(card,article))continue;
   const html=typeof article.text==="string"?article.text:article.text?.["*"];
   const description=chooseExcerpt(html);
   if(!description)continue;
   manifest[card.id]={name:card.name,game:card.game,category:card.category,description,source:{kind:"wiki",title:article.title,credit:"Hollow Knight Wiki contributors",url:WIKI_ORIGIN+"/mw/index.php?oldid="+article.revid,revision:article.revid,licenseUrl:WIKI_LICENSE,modified:true}};
   added++;reason=null;break;
  }
 }catch(error){reason=error.message; if(/HTTP (?:401|403)|temporarily unavailable/i.test(reason)){save();throw Error(reason+" — stopped rather than retrying the entire catalogue.");}}
 if(reason)unresolved.push({id:card.id,name:card.name,game:card.game,category:card.category,wikiUrl:card.wikiUrl,reason});
 if((added+unresolved.length)%20===0){save();console.log("Processed "+(added+unresolved.length)+"/"+missing.length);}
}
save();
writeFileSync(reportFile,JSON.stringify({catalogueSize:cards.length,previouslyMissing:missing.length,added,unresolved,requestCount},null,2)+"\n");
console.log("Imported "+added+" short, attributed descriptions; "+unresolved.length+" require manual review. Rebuild and run the coverage audit.");
if(unresolved.length){console.error(JSON.stringify(unresolved,null,2));process.exitCode=1;}
