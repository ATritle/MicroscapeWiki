import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";
import gateway from "../api-gateway/_worker.js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), process.argv[3] || "../docs");
const port = Number(process.argv[2] || 8065);
const types = {".html":"text/html", ".js":"text/javascript", ".css":"text/css",
  ".json":"application/json", ".png":"image/png", ".jpg":"image/jpeg", ".svg":"image/svg+xml"};
http.createServer(async (request, response) => {
  const url = new URL(request.url, "http://127.0.0.1:" + port);
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");
  if (url.pathname === "/api/mzdunk.json") {
    try {
      const remote=await fetch("https://microscape-wiki-api.pages.dev/mzdunk.json",{signal:AbortSignal.timeout(10000)});
      response.writeHead(remote.status,{"Content-Type":"application/json; charset=utf-8"});response.end(await remote.text());
    } catch {response.writeHead(503,{"Content-Type":"application/json"});response.end(JSON.stringify({error:"Channel details temporarily unavailable."}));}
    return;
  }
  if (["/api/bazaar.json","/api/bazaar-history.json","/api/communities.json","/api/leaderboard.json","/api/player-ranks.json","/api/player-home-community.json","/api/stream-communities.json"].includes(url.pathname)) {
    const remote="https://microscape-wiki-api.pages.dev/"+url.pathname.split("/").at(-1) + url.search;
    const result = url.pathname==="/api/bazaar-history.json"?await fetch(remote):await gateway.fetch(new Request(remote), {});
    response.writeHead(result.status, {"Content-Type":"application/json; charset=utf-8"});
    response.end(await result.text());
    return;
  }
  if (["/api/player.json", "/api/player-search.json"].includes(url.pathname)) {
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    try {
      const remote=new URL(url.pathname.slice('/api/'.length)+url.search,'https://microscape-wiki-api.pages.dev/');
      const result=await fetch(remote,{credentials:'omit',signal:AbortSignal.timeout(15_000)});
      response.statusCode=result.status;response.end(await result.text());
    } catch {
      response.statusCode = 502;
      response.end(JSON.stringify({error:"Could not load the public player profile."}));
    }
    return;
  }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { response.writeHead(400).end("Invalid path"); return; }
  const file = path.resolve(root, "." + (pathname.endsWith("/") ? pathname + "index.html" : pathname));
  if (!file.startsWith(root + path.sep)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await fs.readFile(file);
    response.setHeader("Content-Type", (types[path.extname(file)] || "application/octet-stream") + "; charset=utf-8");
    response.end(body);
  } catch {response.writeHead(404).end("Not found");}
}).listen(port, "127.0.0.1", () => {
  console.log("Local Player Lookup preview: http://127.0.0.1:" + port + "/#/player-lookup");
  console.log("Real public game data through the wiki API, including its official leaderboard name directory.");
});
