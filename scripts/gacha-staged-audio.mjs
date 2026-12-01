import {existsSync,lstatSync,readFileSync,realpathSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
export function validateStagedAudio(output,mapping,prior,cache,origin){
 if(prior?.schemaVersion!==1||!Array.isArray(prior.tracks)||prior.tracks.length!==mapping.length)throw Error("Existing soundtrack manifest is missing or incomplete.");
 const tracks=new Map(prior.tracks.map(t=>[t.cardId,t]));
 if(tracks.size!==mapping.length)throw Error("Duplicate soundtrack IDs.");
 if(cache!==null&&(cache?.schemaVersion!==1||!cache.tracks||typeof cache.tracks!=="object"))throw Error("Unrecognized soundtrack cache.");
 const verified=new Map();
 for(const t of mapping){
  if(!/^(hollow|silksong)-music-[a-z0-9-]+$/.test(t.cardId)||!["hollow","silksong"].includes(t.game)||!t.cardId.startsWith(t.game+"-music-"))throw Error("Invalid soundtrack ID.");
  const relative="music/"+t.game+"/"+t.cardId+".mp3";
  const track=tracks.get(t.cardId);
  if(!track||track.id!==t.cardId||track.game!==t.game||track.title!==t.title||Boolean(track.defaultUnlocked)!==Boolean(t.defaultUnlocked)||track.audioUrl!==origin+"/"+relative)throw Error("Soundtrack manifest mismatch: "+t.cardId);
  const path=join(output,relative);
  if(!existsSync(path)||!lstatSync(path).isFile()||realpathSync(path)!==path||lstatSync(path).size<=0||lstatSync(path).size>t.sourceBytes)throw Error("Missing or invalid staged soundtrack: "+t.cardId);
  const sha=createHash("sha256").update(readFileSync(path)).digest("hex");
  const entry=cache?.tracks[t.cardId];
  if(cache&&(!entry||entry.audioSha256!==sha))throw Error("Staged soundtrack integrity mismatch: "+t.cardId);
  verified.set(t.cardId,{path,sha,track});
 }
 return verified;
}
