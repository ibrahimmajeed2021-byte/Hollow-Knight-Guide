// Gacha-only artwork. Original symbolic reference plates are explicitly
// distinguished from actual screenshots/portraits, and never called reviewed.
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
export const mappedArtwork=card=>Boolean(card.imageUrl)&&["specific","specific-reference","shared-item","composed","related-reference"].includes(card.artworkStatus);
const esc=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"})[ch]);
const hash=value=>{let h=2166136261;for(const c of value){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
const palettes={hollow:[["#0b1830","#7895b5"],["#101c20","#87b8a5"],["#21162d","#b8a2dc"],["#231e15","#dfc078"]],silksong:[["#31131d","#e6a4a3"],["#292419","#e2c17e"],["#11282b","#9dc7b8"],["#292035","#ccb5dd"]]};
function words(value,width=24){const lines=[];let line="";for(const word of String(value||"").split(/\s+/)){if(!word)continue;if(line&&(line+" "+word).length>width){lines.push(line);line=word;}else line+=(line?" ":"")+word;}if(line)lines.push(line);return lines;}
const motifs={
 area:'<path d="M-158 128V-30Q-158-145 0-188Q158-145 158-30V128M-111 128V-18Q-111-95 0-138Q111-95 111-18V128M-52 128V10Q-52-35 0-60Q52-35 52 10V128" fill="none" stroke-width="9"/><path d="M-195 128H195M-180 151H180" fill="none" stroke-width="5"/>',
 npc:'<path d="M0-172Q-137-165-145-20Q-152 100 0 150Q152 100 145-20Q137-165 0-172Z" fill="none" stroke-width="8"/><circle cy="-30" r="55" fill="none" stroke-width="6"/><path d="M-92 94Q0-5 92 94M-35-170L-65-221M35-170L65-221" fill="none" stroke-width="8"/>',
 boss:'<path d="M-146 146L112-112L153-153L130-88L-111 153ZM146 146L-112-112L-153-153L-130-88L111 153Z" fill="none" stroke-width="9"/><path d="M-169 87L-86 170M169 87L86 170" stroke-width="11"/>',
 challenge:'<path d="M0-170L158-68L99 134H-99L-158-68ZM-120-53H120L74 98H-74ZM0-117V140" fill="none" stroke-width="8"/><circle r="52" fill="none" stroke-width="5"/>',
 ending:'<path d="M0-184C-90-140-158-45-142 51Q-128 145 0 178Q128 145 142 51C158-45 90-140 0-184Z" fill="none" stroke-width="8"/><path d="M0-117Q70-25 0 105Q-70-25 0-117ZM-107 0H107" fill="none" stroke-width="5"/>',
 music:'<path d="M-30-140V90Q-70 53-112 83Q-143 123-100 149Q-30 166-30 90M-30-140L100-169V66Q60 29 19 59Q-12 99 31 125Q100 142 100 66V-169" stroke-width="8" fill="none"/>'
};
export function referenceSvg(card){
 const seed=hash(card.id),[base,accent]=(palettes[card.game]||palettes.hollow)[seed%4];
 const motif=motifs[card.category]||'<path d="M0-165L143-82V82L0 165L-143 82V-82ZM0-100L87-50V50L0 100L-87 50V-50Z" fill="none" stroke-width="8"/>';
 const name=words(card.name,23);
 const category=String(card.category||"card").replace(/-/g," ").toUpperCase();
 const rings=Array.from({length:4},(_,i)=>'<ellipse cx="360" cy="400" rx="'+(155+i*43)+'" ry="'+(175+i*35)+'" transform="rotate('+((seed%40)-20+i*19)+' 360 400)" fill="none" stroke="'+accent+'" stroke-opacity="'+(.11+i*.025)+'" stroke-width="2"/>').join("");
 const sparks=Array.from({length:22},(_,i)=>{const v=hash(card.id+":"+i);return '<circle cx="'+(70+v%580)+'" cy="'+(140+(v>>>11)%470)+'" r="'+(1+v%4)+'" fill="'+accent+'" opacity=".28"/>';}).join("");
 const title=name.map((line,i)=>'<text x="360" y="'+(720+i*52)+'" font-family="Georgia,serif" font-size="42" font-weight="700" fill="#f7efe0" text-anchor="middle">'+esc(line)+'</text>').join("");
 const height=Math.max(960,825+name.length*52);
 return '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="'+height+'" viewBox="0 0 720 '+height+'"><title>'+esc(card.name)+' — symbolic reference art</title><defs><radialGradient id="glow"><stop stop-color="'+accent+'" stop-opacity=".25"/><stop offset="1" stop-color="'+base+'" stop-opacity="0"/></radialGradient><linearGradient id="shade" x2="0" y2="1"><stop stop-color="'+base+'"/><stop offset="1" stop-color="#080c13"/></linearGradient></defs><rect width="720" height="'+height+'" fill="url(#shade)"/><rect width="720" height="710" fill="url(#glow)"/><rect x="22" y="22" width="676" height="'+(height-44)+'" rx="18" fill="none" stroke="'+accent+'" stroke-width="3"/><rect x="36" y="36" width="648" height="'+(height-72)+'" rx="12" fill="none" stroke="'+accent+'" opacity=".45"/><text x="360" y="100" fill="'+accent+'" font-size="26" font-family="Georgia,serif" text-anchor="middle" letter-spacing="4">'+esc(category)+'</text>'+rings+sparks+'<g transform="translate(360 400)" stroke="'+accent+'" stroke-linecap="round" stroke-linejoin="round">'+motif+'</g><path d="M110 654H610" stroke="'+accent+'" opacity=".8"/>'+title+'<text x="360" y="'+(height-82)+'" fill="'+accent+'" font-size="24" font-family="Georgia,serif" text-anchor="middle">'+(card.game==="hollow"?"HALLOWNEST":"PHARLOOM")+'</text><text x="360" y="'+(height-48)+'" fill="#b9c1ce" font-size="17" font-family="sans-serif" text-anchor="middle">ILLUSTRATED REFERENCE</text></svg>';
}
export function addReferenceArtwork(root,catalog,origin){
 const folder=join(root,"public/api/gacha/fallback-artwork");mkdirSync(folder,{recursive:true});
 return catalog.map(card=>{
  if(!/^(hollow|silksong)-[a-z0-9-]+$/.test(card.id))throw Error("Invalid card ID: "+card.id);
  const filename=card.id+".svg",url=origin+"/api/gacha/fallback-artwork/"+filename;
  writeFileSync(join(folder,filename),referenceSvg(card));
  // Also used by already deployed clients; never silently substitute a
  // different character's sprite or a generic Guide placeholder.
  const shared={...card,iconFallbackUrl:url,cardFallbackUrl:url};
  if(mappedArtwork(card))return shared;
  return {...shared,imageUrl:url,artworkStatus:"composed",artworkSource:"Original HK Gacha symbolic reference design; not a game screenshot",artworkDesign:"reference",artworkComposition:{layout:"symbolic-reference",mode:"standalone",generated:true},needsSpecificArtwork:true,previousArtworkStatus:card.artworkStatus||"missing"};
 });
}
