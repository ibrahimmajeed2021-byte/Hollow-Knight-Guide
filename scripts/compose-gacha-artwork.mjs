// Original, gacha-only card artwork layouts. No network requests during API builds.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {join} from "node:path";
const norm=s=>String(s||"").normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g,"");
const escape=s=>String(s??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[ch]);
const mapped=c=>c?.imageUrl&&["specific","specific-reference","shared-item"].includes(c.artworkStatus);
const associations={
 hollow:{
 "Enter Hallownest":["area:King's Pass","area:Dirtmouth"],"Dirtmouth":["npc:Elderbug","area:Dirtmouth"],
 "Crossroads":["area:Forgotten Crossroads"],"Hornet":["boss:Hornet (Protector)","boss:Hornet Protector"],
 "Reflection":["area:City of Tears"],"Decisive Battle":["boss:False Knight"],"The White Lady":["npc:White Lady"],
 "Dream":["area:Resting Grounds"],"Dream Battle":["boss:Xero","area:Resting Grounds"],
 "Sealed Vessel":["boss:Hollow Knight"],"Hollow Knight":["boss:Hollow Knight"],
 "Truth, Beauty and Hatred":["boss:Grey Prince Zote"],"Nightmare Lantern (Interlude)":["boss:Grimm"],
 "The Grimm Troupe":["boss:Grimm"],"Nightmare King":["boss:Nightmare King Grimm","boss:Grimm"],
 "Dreamers":["npc:Dreamers","npc:Monomon the Teacher"],"Pale Court":["area:White Palace"],
 "Gods & Glory":["area:Godhome"],"Daughter of Hallownest":["boss:Hornet Sentinel","boss:Hornet (Protector)"],
 "Haunted Foes":["boss:Lost Kin","boss:Broken Vessel"],"Furious Gods":["boss:God Tamer","area:Godhome"]
 },
 silksong:{
 "Enter Pharloom":["area:Moss Grotto"],"Strive":["boss:Moss Mother"],"Repose":["area:Bone Bottom"],
 "Incisive Battle":["boss:Savage Beastfly"],"Hunter's Trail":["area:Hunter's March"],
 "Cut Through":["boss:Fourth Chorus"],"Red Maiden":["boss:Lace"],"The Choir":["area:Choral Chambers"],
 "Awakening":["boss:Grand Mother Silk"],"Dark Descent":["area:The Abyss"],"Reprieve":["area:Songclave"],
 "Lost Verdania":["area:Verdania"],"Fleatopia":["npc:Fleamaster Mooshka","npc:Huge Flea"],
 "Last Dive":["area:The Abyss"],"Sister of the Void":["boss:Lost Lace"],"Silksong":["boss:Grand Mother Silk","area:The Cradle"]
 }
};
function wrap(text,max){
 const result=[];let line="";
 for(const word of String(text||"").split(/\s+/)){
  if(!word)continue;
  if(line&&(line+" "+word).length>max){result.push(line);line=word;}else line+=(line?" ":"")+word;
 }
 if(line)result.push(line);return result;
}
function textLines(lines,x,y,step,size,fill,weight="400",anchor="start"){
 return lines.map((s,i)=>'<text x="'+x+'" y="'+(y+i*step)+'" font-family="Georgia, serif" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'" text-anchor="'+anchor+'">'+escape(s)+'</text>').join("");
}
function localImage(root,url){
 try{
  const pathname=decodeURIComponent(new URL(url).pathname);
  if(!pathname.startsWith("/guide-icons/")||pathname.split("/").includes(".."))return null;
  const path=join(root,"public",pathname.slice(1));
  if(!existsSync(path))return null;
  const ext=path.split(".").pop().toLowerCase();
  const mime=({png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",gif:"image/gif"})[ext];
  if(!mime)return null;
  return "data:"+mime+";base64,"+readFileSync(path).toString("base64");
 }catch{return null;}
}
function chooseBackground(card,catalog){
 const options=associations[card.game]?.[card.name]||[];
 const same=catalog.filter(c=>c.game===card.game&&mapped(c)&&["area","boss","npc","enemy"].includes(c.category));
 for(const option of options){
  const [category,name]=option.split(":");
  const found=same.find(c=>c.category===category&&norm(c.name)===norm(name));
  if(found)return found;
 }
 return same.find(c=>norm(c.name)===norm(card.name));
}
export function composeGachaArtwork(root,catalog){
 const out=join(root,"public/api/gacha/artwork");
 mkdirSync(out,{recursive:true});
 const origin=(process.env.GUIDE_ASSET_ORIGIN||"https://hollow-knight-guide-ibrahim.surge.sh").replace(/\/+$/,"");
 return catalog.map(card=>{
  if(!["music","wish","objective"].includes(card.category))return card;
  const music=card.category==="music";
  const background=music?chooseBackground(card,catalog):null;
  const description=String(card.description||"").trim();
  if(!music&&!description)return {...card,artworkDesign:"quest",artworkDesignIssue:"Missing quest description"};
  const bg=background?localImage(root,background.imageUrl):null;
  const layered=music&&Boolean(background)&&!bg;
  const w=720,h=960;
  const name=wrap(card.name,23);
  const body=wrap(description,40);
  // Preserve all quest text. Increase canvas height if needed rather than cutting it off.
  const height=music?h:Math.max(h,360+name.length*52+body.length*42);
  const ink=music?"#F8F1DA":"#F8EAC9";
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+height+'" viewBox="0 0 '+w+' '+height+'"><title>'+escape(card.name)+'</title><defs><linearGradient id="shade" x2="0" y2="1"><stop offset="0" stop-color="#090D15" stop-opacity=".82"/><stop offset=".42" stop-color="#101723" stop-opacity=".08"/><stop offset="1" stop-color="#090D15" stop-opacity=".97"/></linearGradient><linearGradient id="paper" x2="1" y2="1"><stop stop-color="#373025"/><stop offset="1" stop-color="#141817"/></linearGradient></defs>';
  if(music){
   if(!layered)svg+='<rect width="720" height="960" fill="#101723"/>';
   if(bg)svg+='<image href="'+bg+'" x="45" y="100" width="630" height="650" preserveAspectRatio="xMidYMid meet"/>';
   if(!background)svg+='<circle cx="360" cy="430" r="190" fill="none" stroke="#C2A97A" stroke-width="2" opacity=".5"/><circle cx="360" cy="430" r="155" fill="none" stroke="#C2A97A" stroke-width="1" opacity=".4"/><path d="M330 350V505Q292 485 278 511Q260 550 305 554Q350 554 350 510V400L442 380V468Q405 450 390 477Q372 514 418 518Q462 518 462 471V320Z" fill="#C2A97A" opacity=".8"/>';
   svg+='<rect width="720" height="960" fill="url(#shade)"/>';
   svg+=textLines(["S O U N D T R A C K"],360,88,40,24,ink,"400","middle");
   svg+=textLines(name,360,760-(name.length-1)*51,51,43,ink,"700","middle");
   svg+=textLines([card.composer||"Soundtrack recording"],360,835,36,27,"#CCC6B6","400","middle");
   svg+=textLines([card.game==="hollow"?"HOLLOW KNIGHT":"SILKSONG"],360,895,32,24,"#C2BDAF","400","middle");
  }else{
   svg+='<rect width="720" height="'+height+'" fill="url(#paper)"/>';
   svg+=textLines([card.category==="wish"?"W I S H":"S T O R Y  O B J E C T I V E"],360,110,40,24,ink,"400","middle");
   svg+=textLines(name,360,210,52,42,ink,"700","middle");
   const y=230+name.length*52;
   svg+='<path d="M100 '+(y-22)+' H620" stroke="#C2A97A" stroke-width="2"/>';
   svg+=textLines(body,72,y+55,42,29,ink);
   svg+=textLines(["PHARLOOM"],360,height-75,32,24,"#C2A97A","400","middle");
  }
  svg+='<rect x="22" y="22" width="676" height="'+(height-44)+'" rx="12" fill="none" stroke="#C2A97A" stroke-width="2"/><rect x="34" y="34" width="652" height="'+(height-68)+'" rx="8" fill="none" stroke="#C2A97A" stroke-opacity=".45"/></svg>';
  const file=card.id+".svg";
  writeFileSync(join(out,file),svg);
  return {...card,imageUrl:origin+"/api/gacha/artwork/"+file,artworkStatus:"composed",artworkSource:background?.artworkSource||(music?(card.sourceUrl||"Original soundtrack card typography; supplied recording"):card.wikiUrl||"Existing Guide quest description"),
   artworkDesign:music?"music":"quest",artworkComposition:{layout:music?"music-title":"quest-text",backgroundCardId:background?.id||null,
    backgroundImageUrl:layered?background.imageUrl:null,backgroundSource:background?.artworkSource||null,
    mode:layered?"layered":"standalone",textSource:music?(card.sourceUrl||"Supplied recording title"):"Existing Guide quest description",generated:true}};
 });
}
