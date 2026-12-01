import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,realpathSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {validateStagedAudio} from "./gacha-staged-audio.mjs";
test("catalogue-only mode validates existing music without original files",()=>{
 const root=realpathSync(mkdtempSync(join(tmpdir(),"gacha-staged-")));
 try{
 const origin="https://hk-gacha-api.surge.sh",id="hollow-music-example",t={cardId:id,game:"hollow",title:"Example",defaultUnlocked:false,sourceBytes:100};
 const path=join(root,"music/hollow",id+".mp3");mkdirSync(join(root,"music/hollow"),{recursive:true});writeFileSync(path,"audio");
 const prior={schemaVersion:1,tracks:[{id,cardId:id,game:t.game,title:t.title,defaultUnlocked:false,audioUrl:origin+"/music/hollow/"+id+".mp3"}]};
 const sha=createHash("sha256").update("audio").digest("hex"),cache={schemaVersion:1,tracks:{[id]:{sourceSha256:"original",audioSha256:sha}}};
 assert.equal(validateStagedAudio(root,[t],prior,cache,origin).get(id).sha,sha);
 assert.equal(validateStagedAudio(root,[t],prior,null,origin).size,1);
 assert.throws(()=>validateStagedAudio(root,[t],{...prior,tracks:[]},cache,origin),/incomplete/);
 assert.throws(()=>validateStagedAudio(root,[{...t,title:"Wrong"}],prior,cache,origin),/manifest mismatch/);
 writeFileSync(path,"other");
 assert.throws(()=>validateStagedAudio(root,[t],prior,cache,origin),/integrity mismatch/);
 rmSync(path);
 assert.throws(()=>validateStagedAudio(root,[t],prior,null,origin),/Missing or invalid/);
 }finally{rmSync(root,{recursive:true,force:true});}
});
