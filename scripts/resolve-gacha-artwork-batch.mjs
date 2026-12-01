// Batch the unresolved gacha artwork search. Does not write Guide data or endpoints.
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
const api=join(root,"public/api");
const manifestPath=join(root,"src/data/gacha-artwork.json");
const manifest=existsSync(manifestPath)?JSON.parse(readFileSync(manifestPath,"utf8")):{};
const cards=JSON.parse(readFileSync(join(api,"gacha/catalog.json"),"utf8"));
const pending=cards.filter(c=>!manifest[c.id]&&(c.needsSpecificArtwork||!["specific","specific-reference","shared-item","composed"].includes(c.artworkStatus)));
const previousPath=join(api,"gacha/artwork-candidates.json");
const previous=new Map((existsSync(previousPath)?JSON.parse(readFileSync(previousPath,"utf8")):[]).map(c=>[c.id,c]));
const areas=new Map(["hollow","silksong"].flatMap(game=>JSON.parse(readFileSync(join(api,game,"areas.json"),"utf8")).map(a=>[a.id,a])));
const endpoint="https://hollowknight.wiki/mw/api.php";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function query(args){
  for(let attempt=0;attempt<3;attempt++){
    const response=await fetch(endpoint+"?"+new URLSearchParams({action:"query",format:"json",formatversion:"2",...args}),{
      headers:{"User-Agent":"HKGuideGachaArtwork/1.1 (fan project; batched metadata lookup)"},signal:AbortSignal.timeout(45000)});
    if(response.status===429||response.status>=500){await sleep(1500*(attempt+1));continue;}
    if(!response.ok)throw Error("Wiki HTTP "+response.status);
    const result=await response.json();
    if(result.error)throw Error(JSON.stringify(result.error));
    await sleep(350);
    return result;
  }
  throw Error("Wiki temporarily unavailable");
}
const clean=s=>s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const nameOf=c=>c.name.replace(/^[A-Z]+:\s*/,"");
const key=s=>clean(s.replace(/^The /i,"").replace(/\s*\((Hollow Knight|Silksong|Wish)\)$/i,""));
const image=/\.(png|jpe?g|webp|gif)$/i;
const reject=/(?:^|[\s_-])(mapshot|map|logo|banner|button|unused|placeholder|icon template|wiki)(?:[\s_.-]|$)/i;
function score(file,c){
  if(!image.test(file)||reject.test(file))return 0;
  const stem=file.replace(/\.[^.]+$/,"");
  const prefix=c.game==="hollow"?"HK":"SS";
  if(new RegExp("^(?:Screenshot|Icon|Sprite|Mapshot) "+(prefix==="HK"?"SS":"HK")+" ","i").test(stem))return 0;
  const stripped=stem.replace(/^(?:(?:Screenshot|Icon|Sprite|Wish|Quest|NPC)\s+)?(?:HK|SS)\s+/i,"")
    .replace(/^(?:Screenshot|Icon|Sprite|Wish|Quest|NPC)\s+/i,"")
    .replace(/\s+(?:Idle|Sprite|Art|Icon|Screenshot|[0-9]+)$/i,"");
  const t=key(nameOf(c)), k=key(stripped);
  if(t.length<4)return 0;
  if(k===t)return 100;
  // A filename containing the full subarea name plus a numbered view or parent.
  if(c.category==="area"&&/^Screenshot\b/i.test(stem)&&k.includes(t)&&t.length>=7)return 70;
  // A named quest screenshot may have a scene suffix.
  if(c.category==="wish"&&/^Screenshot\b/i.test(stem)&&k.startsWith(t)&&t.length>=8)return 70;
  if(c.category==="npc"&&k.startsWith(t)&&/^(?:NPC|Sprite|Icon)\b/i.test(stem)&&t.length>=4)return 60;
  return 0;
}
const pools=new Map(pending.map(c=>[c.id,new Set(previous.get(c.id)?.candidates||[])]));
// Index screenshot filenames, with continuation. This is far cheaper than
// a network round trip per card and includes screenshots on parent pages.
for(const prefix of ["Screenshot HK ","Screenshot SS "]){
  let cont={};let count=0;
  do{
    const r=await query({list:"allimages",aiprefix:prefix,ailimit:"max",aiprop:"",...cont});
    for(const file of r.query?.allimages||[]){
      count++;
      for(const c of pending)if(score(file.name,c)>=70)pools.get(c.id).add(file.name);
    }
    cont=r.continue;
  }while(cont);
  console.log("Indexed "+count+" "+prefix.trim()+" files");
}
// Request up to 20 article titles in one query, including parent areas.
const titles=new Map();
function addTitle(title,c){
  if(!title)return;
  const a=titles.get(title)||new Set();a.add(c.id);titles.set(title,a);
}
for(const c of pending){
  addTitle(nameOf(c),c);
  if(c.category==="area"){
    const area=areas.get(c.id);
    if(area?.parentArea)addTitle(area.parentArea,c);
    if(area?.wikiUrl){
      const tail=new URL(area.wikiUrl).pathname.split("/w/")[1];
      if(tail)addTitle(decodeURIComponent(tail).replace(/_/g," "),c);
    }
  }
  if(c.category==="wish"&&/^Savage Beastfly$/i.test(c.name))addTitle("Savage Beastfly (Wish)",c);
}
const all=[...titles.keys()];
const lead=new Map();
for(let i=0;i<all.length;i+=20){
  let cont={};
  const batch=all.slice(i,i+20);
  do{
    const r=await query({titles:batch.join("|"),redirects:"1",prop:"images|pageimages",imlimit:"max",piprop:"name",pilicense:"any",...cont});
    const aliases=new Map([...(r.query?.normalized||[]),...(r.query?.redirects||[])].map(v=>[v.from,v.to]));
    for(const title of batch){
      let dest=title;const seen=new Set();
      while(aliases.has(dest)&&!seen.has(dest)){seen.add(dest);dest=aliases.get(dest);}
      const page=r.query?.pages?.find(p=>p.title===dest);
      if(!page||page.missing)continue;
      for(const id of titles.get(title)||[]){
        const pool=pools.get(id);
        for(const file of page.images||[])pool.add(file.title.replace(/^File:/,""));
        if(page.pageimage)pool.add(page.pageimage);
        const card=pending.find(c=>c.id===id);
        // A unique subject-matched portrait from its own article is a candidate,
        // not permission to use unrelated generic quest category icons.
        if(key(page.title)===key(nameOf(card))&&page.pageimage&&score(page.pageimage,card)>=60)lead.set(id,page.pageimage);
      }
    }
    cont=r.continue;
  }while(cont);
  console.log("Checked "+Math.min(i+20,all.length)+"/"+all.length+" article titles");
}
const selections=[];const report=[];
for(const c of pending){
  const ranked=[...pools.get(c.id)].filter(f=>image.test(f)&&!reject.test(f)).map(file=>({file,score:score(file,c)}))
    .sort((a,b)=>b.score-a.score||a.file.localeCompare(b.file,undefined,{numeric:true}));
  const best=ranked[0];
  const tied=ranked.filter(x=>x.score===best?.score);
  // For numbered screenshots of the same exact named subject, pick first view.
  const sameScene=tied.length>1&&tied.every(x=>/^Screenshot\b/i.test(x.file)&&
    key(x.file.replace(/\s+\d+\.[^.]+$/,""))===key(tied[0].file.replace(/\s+\d+\.[^.]+$/,"")));
  const chosen=best?.score>=70&&(tied.length===1||sameScene)?best.file:
    lead.get(c.id)&&score(lead.get(c.id),c)>=70?lead.get(c.id):null;
  if(chosen)selections.push({c,file:chosen});
  else report.push({id:c.id,name:c.name,candidates:ranked.slice(0,20).map(x=>x.file),reason:"No sufficiently specific unique match"});
}
const used=new Map(cards.filter(c=>["specific","specific-reference","shared-item"].includes(c.artworkStatus)&&c.imageUrl).map(c=>[c.imageUrl,c.id]));
for(const [id,art] of Object.entries(manifest))used.set(art.url,id);
let added=0;
for(let i=0;i<selections.length;i+=30){
  const batch=selections.slice(i,i+30);
  const r=await query({titles:[...new Set(batch.map(x=>"File:"+x.file))].join("|"),prop:"imageinfo",iiprop:"url|mime"});
  for(const {c,file} of batch){
    const page=r.query?.pages?.find(p=>p.title==="File:"+file);
    const info=page?.imageinfo?.[0];
    if(!info?.mime?.startsWith("image/")||!/^https:\/\//.test(info.url)||(used.has(info.url)&&used.get(info.url)!==c.id)){
      report.push({id:c.id,name:c.name,candidates:[file],reason:"Unconfirmed or reused artwork"});continue;
    }
    manifest[c.id]={file,url:info.url,status:"specific-reference",source:"https://hollowknight.wiki/w/File:"+encodeURIComponent(file.replace(/ /g,"_"))};
    used.set(info.url,c.id);added++;console.log("Matched "+c.name+" -> "+file);
  }
  writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
}
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+"\n");
writeFileSync(join(api,"gacha/artwork-candidates.json"),JSON.stringify(report,null,2));
console.log("New mappings: "+added+"; still unresolved: "+report.length);
