// Stage the Gacha API separately from the original Guide; no binary files committed here.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, copyFileSync, cpSync, statSync, realpathSync } from "node:fs";
import { resolve, join, relative, isAbsolute, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("..", import.meta.url));
const [musicDir, deployDir] = process.argv.slice(2);
if (!musicDir || !deployDir) throw new Error("Usage: node scripts/stage-gacha-music.mjs <frontend public/Music> <empty staging directory>");
const source = realpathSync(resolve(musicDir));
const output = resolve(deployDir);
const origin = "https://hk-gacha-api.surge.sh";
const input = JSON.parse(readFileSync(join(root, "src/data/gacha-soundtrack-files.json"), "utf8"));
const within = (parent, child) => { const r = relative(parent, child); return r === "" || (!r.startsWith("..") && !isAbsolute(r)); };
if (within(root, output) || within(source, output) || within(output, root) || within(output, source)) throw new Error("Choose a separate staging directory outside both source directories.");
if (existsSync(output) && readdirSync(output).length) throw new Error("Staging directory must be empty.");
if (input.length !== 141 || new Set(input.map(t=>t.cardId)).size !== input.length || new Set(input.map(t=>t.sourceFile)).size !== input.length || input.filter(t=>t.defaultUnlocked).length !== 2) throw new Error("Invalid soundtrack mapping.");
for (const track of input) {
  if (!/^(hollow|silksong)-music-[a-z0-9-]+$/.test(track.cardId) || !["hollow","silksong"].includes(track.game) || !track.cardId.startsWith(track.game+"-music-")) throw new Error("Invalid card ID");
  const path = realpathSync(join(source, track.sourceFile));
  if (!within(source,path) || !statSync(path).isFile() || statSync(path).size !== track.sourceBytes) throw new Error("Missing or changed source: "+track.sourceFile);
}
const build = spawnSync(process.execPath, [join(root,"scripts/build-api.mjs")], {cwd:root, env:{...process.env, GUIDE_ASSET_ORIGIN:origin}, stdio:"inherit"});
if (build.error || build.status !== 0) throw build.error || new Error("API build failed");
const publicDir = join(root,"public");
const catalogue = JSON.parse(readFileSync(join(publicDir,"api/gacha/catalog.json"),"utf8"));
const preview = JSON.parse(readFileSync(join(publicDir,"api/gacha/preview-cards.json"),"utf8"));
const cards = new Map(catalogue.filter(c=>c.category==="music").map(c=>[c.id,c]));
const playable = new Set(preview.map(c=>c.id));
if (cards.size!==input.length) throw new Error("Music catalogue count mismatch: "+cards.size);
for (const track of input) if (!cards.has(track.cardId) || !playable.has(track.cardId)) throw new Error("Missing preview card: "+track.cardId);
mkdirSync(output,{recursive:true});
cpSync(publicDir,output,{recursive:true});
const tracks = input.map(track=>{
  const path = "music/"+track.game+"/"+track.cardId+".mp3";
  const dest = join(output,path);
  mkdirSync(dirname(dest),{recursive:true});
  copyFileSync(join(source,track.sourceFile),dest);
  if(statSync(dest).size!==track.sourceBytes) throw new Error("Copy failed: "+track.cardId);
  const card=cards.get(track.cardId);
  return {id:track.cardId, cardId:track.cardId, title:track.title, game:track.game, album:card.album??null, composer:card.composer??null, durationSeconds:card.durationSeconds??null, audioUrl:origin+"/"+path, defaultUnlocked:track.defaultUnlocked};
});
writeFileSync(join(output,"api/gacha/soundtracks.json"),JSON.stringify({schemaVersion:1,tracks},null,2));
const indexPath=join(output,"api/index.json");
const index=JSON.parse(readFileSync(indexPath,"utf8"));
index.endpoints=[...new Set([...index.endpoints,"gacha/soundtracks.json"])];
writeFileSync(indexPath,JSON.stringify(index));
console.log("Staged "+tracks.length+" soundtracks and matching preview cards at "+output);
console.log("Deploy only this directory: npx surge \""+output+"\" hk-gacha-api.surge.sh");
