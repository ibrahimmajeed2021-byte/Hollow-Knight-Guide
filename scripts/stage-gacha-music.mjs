import {validateDefinitiveTransition,BASELINE_REVISION} from "./gacha-definitive-review.mjs";
import {rebalanceCatalogue,LEGACY_REVISION} from "./gacha-balance.mjs";
import {catalogueFingerprint} from "./gacha-pool-validation.mjs";
// Build and publish the Gacha site separately from the original Guide.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, statSync, lstatSync, realpathSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { resolve, join, relative, isAbsolute, dirname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { homedir } from "node:os";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {validatePreviousPool} from "./gacha-pool-validation.mjs";
import {validateStagedAudio} from "./gacha-staged-audio.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const deploy = args.includes("--deploy");
const catalogueOnly=args.includes("--catalogue-only");
const paths = args.filter(arg => arg !== "--deploy" && arg !== "--catalogue-only");
if (catalogueOnly ? paths.length>1 : paths.length!==0&&paths.length!==2) throw new Error("Usage: node scripts/stage-gacha-music.mjs [source directory] [staging directory] [--deploy], or --catalogue-only [staging directory] [--deploy]");
const source = catalogueOnly?null:realpathSync(resolve(paths[0] || join(homedir(),"Downloads/hk-gacha-music-source")));
const output = resolve((catalogueOnly?paths[0]:paths[1]) || join(homedir(),"Downloads/hk-gacha-api-build"));
const origin = "https://hk-gacha-api.surge.sh";
const mapping = JSON.parse(readFileSync(join(root,"src/data/gacha-soundtrack-files.json"),"utf8"));
const within = (parent, child) => { const r=relative(parent,child); return r==="" || (!r.startsWith("..") && !isAbsolute(r)); };
if (within(root,output) || within(output,root) || (source&&(within(source,output)||within(output,source)))) throw new Error("Choose a separate staging directory outside both source directories.");
if (realpathSync(dirname(output))!==dirname(output)) throw new Error("Use a staging path with a real, non-symlink parent.");
if (existsSync(output) && (!lstatSync(output).isDirectory() || lstatSync(output).isSymbolicLink())) throw new Error("Invalid staging directory.");
const load = path => JSON.parse(readFileSync(path,"utf8"));
const hash = path => createHash("sha256").update(readFileSync(path)).digest("hex");
const pathFor = t => "music/"+t.game+"/"+t.cardId+".mp3";
const defaultIds = new Set(["hollow-music-hollow-knight","silksong-music-silksong"]);
if (!Array.isArray(mapping) || !mapping.length || new Set(mapping.map(t=>t.cardId)).size!==mapping.length || new Set(mapping.map(t=>t.sourceFile)).size!==mapping.length || mapping.filter(t=>t.defaultUnlocked).length!==2 || mapping.some(t=>Boolean(t.defaultUnlocked)!==defaultIds.has(t.cardId))) throw new Error("Invalid soundtrack mapping.");
const sources = new Map();
for (const t of mapping) {
  if (!/^(hollow|silksong)-music-[a-z0-9-]+$/.test(t.cardId) || !["hollow","silksong"].includes(t.game) || !t.cardId.startsWith(t.game+"-music-")) throw new Error("Invalid card ID");
  if(catalogueOnly)continue;
  const path = realpathSync(join(source,t.sourceFile));
  if (!within(source,path) || !statSync(path).isFile() || statSync(path).size!==t.sourceBytes) throw new Error("Missing or changed source: "+t.sourceFile);
  sources.set(t.cardId,{path,sha:hash(path)});
}

// Only reuse an existing output that identifies itself as our Gacha staging site.
const previousManifestPath = join(output,"api/gacha/soundtracks.json");
const existing = existsSync(output) && readdirSync(output).length>0;
if (existing && !existsSync(previousManifestPath)) throw new Error("Refusing to replace an unrelated non-empty directory: "+output);
const prior = existing ? load(previousManifestPath) : {tracks:[]};
if (prior.schemaVersion!==1 && existing || !Array.isArray(prior.tracks) || prior.tracks.some(t=>!t.audioUrl?.startsWith(origin+"/music/"))) throw new Error("Unrecognized previous soundtrack manifest.");
const oldTracks = new Map(prior.tracks.map(t=>[t.cardId,t]));
const cachePath = output+".audio-cache.json";
const cache = existsSync(cachePath) ? load(cachePath) : null;
const oldCache = cache?.schemaVersion===1 ? cache.tracks : null;
const preservedAudio=catalogueOnly?validateStagedAudio(output,mapping,prior,cache,origin):null;
if(catalogueOnly)console.log("Validated "+preservedAudio.size+" existing staged soundtracks"+(cache?" against cached hashes.":" against manifest and file sizes (no prior hashes available)."));
const freshCache = Object.create(null);
const pending = mkdtempSync(join(dirname(output),"."+basename(output)+"-stage-"));
let reused=0, encoded=0, adopted=0;
let backup;
let installed=false;
try {
  const build = spawnSync(process.execPath,[join(root,"scripts/build-api.mjs")],{cwd:root,env:{...process.env,GUIDE_ASSET_ORIGIN:origin},stdio:"inherit"});
  if (build.error || build.status!==0) throw build.error || new Error("API build failed");
  const publicDir=join(root,"public");
  const catalogue=load(join(publicDir,"api/gacha/catalog.json"));
  const preview=load(join(publicDir,"api/gacha/preview-cards.json"));
  const cards=new Map(catalogue.filter(c=>c.category==="music").map(c=>[c.id,c]));
  const playable=new Set(preview.map(c=>c.id));
  const previousPool=join(output,"api/gacha/preview-cards.json");
  if(existing&&existsSync(previousPool)){
    const oldPool=load(previousPool);
    // Only the exact approved legacy catalogue may cross this one-time
    // rarity boundary. All subsequent builds keep the normal strict guard.
    if(catalogueFingerprint(oldPool)===LEGACY_REVISION){
      validateDefinitiveTransition(rebalanceCatalogue(oldPool),preview);
      if(oldPool.length!==preview.length)throw Error("Rebalance cannot change card count.");
    }else if(catalogueFingerprint(oldPool)===BASELINE_REVISION){
      validateDefinitiveTransition(oldPool,preview);
    }else validatePreviousPool(oldPool,preview);
  }
  if(playable.size!==catalogue.length||preview.length!==catalogue.length)throw Error("Not every catalogue card is playable.");
  for(const c of preview){const path=decodeURIComponent(new URL(c.cardFallbackUrl).pathname);if(!path.startsWith("/api/gacha/fallback-artwork/")||!existsSync(join(publicDir,path.slice(1))))throw Error("Missing local fallback: "+c.id);}
  if (cards.size!==mapping.length) throw new Error("Music catalogue count mismatch: "+cards.size);
  for (const t of mapping) if (!cards.has(t.cardId) || !playable.has(t.cardId)) throw new Error("Missing preview card: "+t.cardId);
  cpSync(publicDir,pending,{recursive:true});
  const tracks=mapping.map(t=>{
    const path=pathFor(t), dest=join(pending,path), old=join(output,path), src=sources.get(t.cardId);
    mkdirSync(dirname(dest),{recursive:true});
    if(catalogueOnly){
      const preserved=preservedAudio.get(t.cardId);
      copyFileSync(preserved.path,dest);
      if(hash(dest)!==preserved.sha)throw Error("Copied soundtrack integrity mismatch: "+t.cardId);
      reused++;
      return preserved.track;
    }
    const previous=oldTracks.get(t.cardId);
    const entry=oldCache?.[t.cardId];
    const candidate=previous?.audioUrl===origin+"/"+path && existsSync(old) && lstatSync(old).isFile() && statSync(old).size>0 && statSync(old).size<=t.sourceBytes;
    // First run migrates the user's already compressed, successfully deployed
    // staging folder. Later runs require source and compressed-file hashes.
    const verified=candidate && entry?.sourceSha256===src.sha && entry?.audioSha256===hash(old);
    const legacy=candidate && !cache && previous.title===t.title;
    if (verified || legacy) {
      copyFileSync(old,dest);
      reused++;
      if (legacy) adopted++;
    } else {
      console.log("Compressing: "+t.title);
      const result=spawnSync("ffmpeg",["-nostdin","-hide_banner","-loglevel","error","-y","-i",src.path,"-map","0:a:0","-c:a","libmp3lame","-b:a","128k",dest],{stdio:"inherit"});
      if (result.error || result.status!==0 || !existsSync(dest) || !statSync(dest).size) throw result.error || new Error("Compression failed: "+t.title);
      if(statSync(dest).size>=t.sourceBytes) copyFileSync(src.path,dest);
      encoded++;
    }
    freshCache[t.cardId]={sourceSha256:src.sha,audioSha256:hash(dest)};
    const card=cards.get(t.cardId);
    return {id:t.cardId,cardId:t.cardId,title:t.title,game:t.game,album:card.album??null,composer:card.composer??null,durationSeconds:card.durationSeconds??null,audioUrl:origin+"/"+path,defaultUnlocked:t.defaultUnlocked};
  });
  if(catalogueOnly){
    copyFileSync(previousManifestPath,join(pending,"api/gacha/soundtracks.json"));
    if(hash(previousManifestPath)!==hash(join(pending,"api/gacha/soundtracks.json")))throw Error("Soundtrack manifest changed during staging.");
  }else writeFileSync(join(pending,"api/gacha/soundtracks.json"),JSON.stringify({schemaVersion:1,tracks},null,2));
  const indexPath=join(pending,"api/index.json");
  const index=load(indexPath);
  index.endpoints=[...new Set([...index.endpoints,"gacha/soundtracks.json"])];
  writeFileSync(indexPath,JSON.stringify(index));
  const bytes=dir=>readdirSync(dir,{withFileTypes:true}).reduce((sum,e)=>sum+(e.isDirectory()?bytes(join(dir,e.name)):statSync(join(dir,e.name)).size),0);
  const total=bytes(pending);
  // Conservative margin below the observed Surge application size limit.
  if(total>400_000_000) throw new Error("Staged API exceeds the 400 MB safety budget; not publishing.");
  if(existsSync(output)){
    backup=mkdtempSync(join(dirname(output),"."+basename(output)+"-backup-"));
    renameSync(output,join(backup,"previous"));
  }
  try { renameSync(pending,output); installed=true; }
  catch(error){ if(backup)renameSync(join(backup,"previous"),output); throw error; }
  if(!catalogueOnly){
    writeFileSync(cachePath+".tmp",JSON.stringify({schemaVersion:1,tracks:freshCache},null,2));
    renameSync(cachePath+".tmp",cachePath);
  }
  if(backup)rmSync(backup,{recursive:true,force:true});
  console.log("Staged "+tracks.length+" tracks; reused "+reused+", compressed "+encoded+"; "+(total/1e6).toFixed(1)+" MB.");
  if(adopted)console.log("Adopted "+adopted+" existing staged recordings as the initial cache.");
} finally {
  if(!installed)rmSync(pending,{recursive:true,force:true});
}
if(deploy){
  const result=spawnSync("npx",["surge",output,"hk-gacha-api.surge.sh"],{stdio:"inherit",cwd:root});
  if(result.error || result.status!==0)throw result.error || new Error("Surge deployment failed; staged files preserved.");
}else console.log("Run "+(catalogueOnly?"npm run deploy:gacha-catalogue":"npm run deploy:gacha-api")+" to publish the complete staging site.");
