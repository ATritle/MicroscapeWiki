import assert from "node:assert/strict";
import fs from "node:fs/promises";
import {createHash} from "node:crypto";
import sharp from "sharp";
import {guides} from "../docs/guides.js";
const docs=new URL("../docs/",import.meta.url);
const read=name=>fs.readFile(new URL(name,docs),"utf8");
const evidence=JSON.parse(await read("assets/game-data/patch-2026-12-17.json"));
assert.equal(evidence.images.length,7);
const files=["reference.json","item-icons.js","tome-icons.js","activity-catalog.json","queue-catalog.json","player-reference.json"];
const contents=await Promise.all(files.map(read));
for(const asset of evidence.images){
  assert(asset.localPath.startsWith("./assets/patch-2026-12-17/"));
  const bytes=await fs.readFile(new URL(asset.localPath,docs));
  assert.equal(createHash("sha256").update(bytes).digest("hex"),asset.sha256,asset.localPath);
  const image=await sharp(bytes).metadata();
  assert.equal(image.format,"png");assert(image.width>0&&image.height>0);
  assert(contents.some(text=>text.includes(asset.localPath)),"Unused repaired artwork: "+asset.localPath);
  for(let i=0;i<files.length;i++)assert(!contents[i].includes(asset.oldUrl),"Broken URL remains in "+files[i]);
}
const reference=JSON.parse(contents[0]);
for(const id of evidence.affectedEntries){
  const entry=reference.find(entry=>entry.id===id);assert(entry,id);
  assert(entry.sources.some(([,url])=>url==="./assets/game-data/patch-2026-12-17.json"),"Missing repair source: "+id);
}
const guide=id=>{const result=guides.find(entry=>entry.id===id);assert(result,id);return result;};
const text=id=>JSON.stringify(guide(id));
assert.match(text("release-notes"),/December 17/);assert.match(text("release-notes"),/November 19/);
assert.match(text("activity-queue"),/first step/);assert.match(text("activity-queue"),/inactive/);
assert.match(text("bazaar"),/last 200 trades/);
assert.match(text("audience-favor"),/retroactively/);assert.match(text("audience-favor"),/400/);assert.match(text("audience-favor"),/2,000|2000/);
const favor=reference.find(entry=>entry.id==="item-audience-favor");
assert.match(JSON.stringify(favor.sections),/December 17/);
const home=await read("app.js"),leaderboards=await read("leaderboards.js");
assert.match(home,/datetime:"2026-12-17"/);
assert.match(leaderboards,/up to 500 players/);assert.match(leaderboards,/level-1 player can still qualify/);
console.log("Passed: seven repaired PNGs match recorded hashes, six live catalogs omit the broken URLs, affected pages cite evidence, and patch guides preserve the archive and reward prices.");
