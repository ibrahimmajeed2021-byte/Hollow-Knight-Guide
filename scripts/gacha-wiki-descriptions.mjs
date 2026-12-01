// Extract short, attributed wiki-authored lead excerpts; never use journal quotes.
import {hasDescription} from "./gacha-descriptions.mjs";
export const WIKI_LICENSE="https://creativecommons.org/licenses/by-sa/3.0/";
export const WIKI_ORIGIN="https://hollowknight.wiki";
const normalize=s=>String(s||"").normalize("NFKD").replace(/\s*\((?:Hollow Knight(?:: Silksong)?|Silksong|NPC|Enemy|Boss|Item)\)\s*$/i,"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function wikiTitle(url){
 try{
  const u=new URL(url);
  if(u.origin!==WIKI_ORIGIN||!u.pathname.startsWith("/w/"))return null;
  const title=decodeURIComponent(u.pathname.slice(3)).replace(/_/g," ");
  return title&&!title.includes(":")?title:null;
 }catch{return null;}
}
export function candidateTitles(card){
 const expected=new Set([card.name,...(card.sourceEntries||[])].map(normalize));
 const source=wikiTitle(card.wikiUrl);
 const game=card.game==="hollow"?"Hollow Knight":"Silksong";
 return [...new Set([source&&expected.has(normalize(source))?source:null,card.name+" ("+game+")",card.name].filter(Boolean))];
}
export function matchesArticle(card,article){
 const names=new Set([card.name,...(card.sourceEntries||[])].map(normalize));
 if(!names.has(normalize(article.title)))return false;
 if(!Number.isInteger(article.revid)||article.revid<=0)return false;
 const cats=(article.categories||[]).map(x=>String(x.category||x["*"]||"").replace(/_/g," "));
 const hk=cats.some(s=>/\(Hollow Knight\)/i.test(s));
 const ss=cats.some(s=>/\(Silksong\)/i.test(s));
 if(card.game==="hollow"&&ss&&!hk||card.game==="silksong"&&hk&&!ss)return false;
 const gameTitle=card.game==="hollow"?/\(Hollow Knight\)$/i:/\(Silksong\)$/i;
 const original=wikiTitle(card.wikiUrl);
 // Require game evidence or the exact pre-existing linked article.
 return (card.game==="hollow"?hk:ss)||gameTitle.test(article.title)||Boolean(original&&normalize(original)===normalize(article.title)&&original.toLowerCase()===article.title.toLowerCase());
}
const entity=s=>s.replace(/&#(x[0-9a-f]+|\d+);/gi,(_,n)=>{const value=n[0].toLowerCase()==="x"?parseInt(n.slice(1),16):Number(n);return Number.isInteger(value)&&value>=0&&value<=0x10ffff?String.fromCodePoint(value):"";}).replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash|rsquo|lsquo|rdquo|ldquo);/g,(_,n)=>({amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" ",ndash:"–",mdash:"—",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“"}[n]));
const voidTags=new Set(["area","base","br","col","embed","hr","img","input","link","meta","param","source","track","wbr"]);
const excluded=new Set(["table","blockquote","aside","figure","dl","ul","ol","nav","style","script","sup","q"]);
export function leadParagraphs(html){
 const stack=[],paragraphs=[];let active=null;
 for(const match of String(html||"").matchAll(/<!--[\s\S]*?-->|<\/?([a-z][a-z0-9:-]*)\b[^>]*>|[^<]+/gi)){
  const token=match[0],tag=match[1]?.toLowerCase();
  if(token.startsWith("<!--"))continue;
  if(!tag){if(active&&!stack.some(x=>x.blocked))active.push(token);continue;}
  if(token.startsWith("</")){
   const last=stack.map(x=>x.tag).lastIndexOf(tag);
   if(last<0)continue;
   if(tag==="p"&&active){const p=entity(active.join("")).replace(/\[\d+\]/g,"").replace(/\s+/g," ").trim();if(p)paragraphs.push(p);active=null;}
   stack.splice(last);continue;
  }
  const blocked=excluded.has(tag)||/\bclass\s*=\s*["'][^"']*(?:infobox|journal|quotation|blockquote|quote|hatnote|navbox|gallery|reference|dialogue|spoiler|ambox|mw-editsection|noexcerpt|tooltip-content)[^"']*["']/i.test(token);
  if(tag==="p"&&!blocked&&!stack.some(x=>x.blocked))active=[];
  if(tag==="br"&&active&&!stack.some(x=>x.blocked))active.push(" ");
  if(!voidTags.has(tag)&&!token.endsWith("/>"))stack.push({tag,blocked});
 }
 return paragraphs;
}
const segmenter=new Intl.Segmenter("en",{granularity:"sentence"});
const words=s=>s.trim().split(/\s+/).length;
function informative(sentence){
 if(!hasDescription(sentence)||words(sentence)<7||words(sentence)>25)return false;
 if(/^[“"‘']|[“”"]|\b(?:this article|disambiguation|may refer to|see also|stub|cut content page|game files|official name|proper name|name used on the wiki)\b/i.test(sentence))return false;
 // Reject type-only introductions with no subject-specific facts.
 if(/^[^.]+?\b(?:is|are|was|were)\s+(?:an?\s+|the\s+)?(?:unnamed\s+|minor\s+)?(?:enemies|enemy|bosses|boss|NPCs?|characters?|areas?|locations?|items?|collectibles?|tools?|charms?|crests?|abilities|ability)\s+(?:in|from|of)\s+(?:the\s+game\s+)?Hollow Knight(?::?\s*Silksong)?[.!]?$/i.test(sentence))return false;
 return true;
}
export function chooseExcerpt(html){
 for(const p of leadParagraphs(html)){
  const sentences=[...segmenter.segment(p)].map(s=>s.segment.trim()).filter(Boolean);
  const result=sentences.find(informative);
  if(result)return result;
 }
 return null;
}
export function applyWikiDescription(card,manifest){
 if(hasDescription(card.description))return card;
 const record=manifest?.[card.id];
 if(!record||record.game!==card.game||record.category!==card.category||record.name!==card.name||!hasDescription(record.description)||!record.source||record.source.licenseUrl!==WIKI_LICENSE||!Number.isInteger(record.source.revision)||record.source.revision<=0)return card;
 try{const u=new URL(record.source.url);if(u.origin!==WIKI_ORIGIN||u.pathname!=="/mw/index.php"||u.searchParams.get("oldid")!==String(record.source.revision))return card;}catch{return card;}
 return {...card,description:record.description,descriptionSource:record.source};
}

export function articleFromHtml(html){
 const s=String(html||"");
 const license=/<link\b[^>]*rel=["']license["'][^>]*href=["']([^"']+)["']/i.exec(s)?.[1];
 if(license!==WIKI_LICENSE)return null;
 try{
  const title=JSON.parse(/"wgTitle"\s*:\s*("(?:\\.|[^"\\])*")/.exec(s)?.[1]||"null");
  const revid=Number(/"wgRevisionId"\s*:\s*(\d+)/.exec(s)?.[1]);
  const categories=JSON.parse(/"wgCategories"\s*:\s*(\[[^\]]*\])/.exec(s)?.[1]||"[]").map(category=>({category}));
  const start=s.search(/<div\b[^>]*class=["'][^"']*\bmw-parser-output\b[^"']*["']/i);
  if(!title||!Number.isInteger(revid)||revid<=0||start<0)return null;
  let body=s.slice(start);
  const end=body.search(/<div\b[^>]*(?:class=["'][^"']*\bprintfooter\b|id=["']catlinks["'])/i);
  if(end>=0)body=body.slice(0,end);
  const stop=body.search(/<h[23]\b[^>]*id=["'](?:Needolin_Dialogue|Dialogue|Gallery|Trivia|Names_in_Other_Languages|References|Creation_and_Development|Update_History)["']/i);
  if(stop>=0)body=body.slice(0,stop);
  return {title,revid,categories,text:body};
 }catch{return null;}
}
