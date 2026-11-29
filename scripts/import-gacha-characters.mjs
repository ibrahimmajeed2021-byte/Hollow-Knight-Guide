// Import enemy/NPC article metadata into a gacha-only manifest.
import {readFileSync,writeFileSync,existsSync} from "node:fs";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("..",import.meta.url));
const file=join(root,"src/data/gacha-characters.json");
const previous=existsSync(file)?JSON.parse(readFileSync(file,"utf8")):[];
const catalog=JSON.parse(readFileSync(join(root,"public/api/gacha/catalog.json"),"utf8"));
const key=s=>s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const identity=(game,name)=>game+":"+key(name);
const old=new Set(previous.map(c=>identity(c.game,c.name)));
const base=new Set(catalog.filter(c=>["boss","npc","enemy"].includes(c.category)&&!old.has(identity(c.game,c.name))).map(c=>identity(c.game,c.name)));
const aliases={hollow:{"Hornet":"Hornet Protector","Grimm":"Grimm","Troupe Master Grimm":"Grimm","The Hollow Knight":"Hollow Knight","The Radiance":"Radiance"},silksong:{"Lace":"Lace","Moss Mother":"Moss Mother","Skull Tyrant":"Skull Tyrant","Savage Beastfly":"Savage Beastfly"}};
const endpoint="https://hollowknight.wiki/mw/api.php";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function query(args){
  for(let retry=0;retry<3;retry++){
    const response=await fetch(endpoint+"?"+new URLSearchParams({action:"query",format:"json",formatversion:"2",...args}),{
      headers:{"User-Agent":"HKGuideGachaCharacters/1.0 (fan project; article metadata lookup)"},signal:AbortSignal.timeout(45000)});
    if(response.status===429||response.status>=500){await sleep(2000*(retry+1));continue;}
    if(!response.ok)throw Error("Wiki HTTP "+response.status);
    const data=await response.json();
    if(data.error)throw Error(JSON.stringify(data.error));
    await sleep(350);return data;
  }
  throw Error("Wiki temporarily unavailable");
}
async function members(category){
  let cont={};const rows=[];
  do{
    const data=await query({list:"categorymembers",cmtitle:"Category:"+category,cmnamespace:"0",cmtype:"page",cmlimit:"max",...cont});
    rows.push(...(data.query?.categorymembers||[]));cont=data.continue;
  }while(cont);
  if(!rows.length)throw Error("Empty category: "+category);
  return rows;
}
const records=[];const skipped=[];
const existingImages=new Set(catalog.filter(c=>!old.has(identity(c.game,c.name))&&["specific","specific-reference","shared-item"].includes(c.artworkStatus)).map(c=>c.imageUrl).filter(Boolean));
for(const [game,label] of [["hollow","Hollow Knight"],["silksong","Silksong"]]){
  const byId=new Map();
  for(const [category,kind] of [["Bosses","boss"],["Enemies","enemy"],["NPCs","npc"]]){
    const rows=await members(category+" ("+label+")");
    console.log(game+" "+category+": "+rows.length+" articles");
    for(const row of rows)if(!byId.has(row.pageid))byId.set(row.pageid,{...row,kind});
  }
  const chosen=[];
  for(const row of byId.values()){
    const name=row.title.replace(/\s+\((?:Hollow Knight|Silksong|NPC|Enemy|Boss)\)$/i,"");
    if(/^(?:Cut Content|Unused|Enemies|NPCs|Bosses|List of)\b/i.test(name)||name.includes("/"))continue;
    const canonical=aliases[game][name]||name;
    if(base.has(identity(game,canonical))||base.has(identity(game,name))){skipped.push({game,name,reason:"Already in catalog"});continue;}
    if(chosen.some(c=>key(c.name)===key(name))){skipped.push({game,name,reason:"Repeated identity"});continue;}
    chosen.push({...row,name});
  }
  for(let i=0;i<chosen.length;i+=30){
    const batch=chosen.slice(i,i+30);
    const data=await query({pageids:batch.map(c=>c.pageid).join("|"),prop:"pageimages",piprop:"name|original",pilicense:"any"});
    for(const c of batch){
      const page=data.query?.pages?.find(p=>p.pageid===c.pageid);
      const image=page?.pageimage||"";
      const url=page?.original?.source;
      // Do not count a generic icon, map or another character as subject art.
      const stem=key(image.replace(/\.[^.]+$/,""));
      const subject=key(c.name);
      const correct=subject.length>=3&&stem.includes(subject)&&!/(mapshot|placeholder|logo|banner|spritesheet)/i.test(image)&&/^https:\/\//.test(url||"")&&!existingImages.has(url);
      if(correct)existingImages.add(url);
      records.push({game,name:c.name,category:c.kind,wikiUrl:"https://hollowknight.wiki/w/"+encodeURIComponent(c.title.replace(/ /g,"_")),
        wikiPageId:c.pageid,iconUrl:correct?url:null,artworkStatus:correct?"specific-reference":"missing",
        artworkSource:correct?"https://hollowknight.wiki/w/File:"+encodeURIComponent(image.replace(/ /g,"_")):null,
        artworkCandidate:image||null});
    }
    console.log(game+": inspected "+Math.min(i+30,chosen.length)+"/"+chosen.length+" new articles");
  }
}
records.sort((a,b)=>a.game.localeCompare(b.game)||a.name.localeCompare(b.name));
writeFileSync(file,JSON.stringify(records,null,2)+"\n");
console.log("Imported "+records.length+" draft characters, "+records.filter(c=>c.iconUrl).length+" with mapped artwork; skipped "+skipped.length+" existing or repeated identities.");
console.log("First encounters and rarities remain unverified. Review category overlaps and artwork before release.");
