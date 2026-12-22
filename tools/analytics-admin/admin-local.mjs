import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {fileURLToPath} from "node:url";
import {analyze} from "./report-xl.mjs";
const exec=promisify(execFile), root=new URL(".",import.meta.url), port=Number(process.env.PORT||4281);
let cached,at=0;
async function data(){
 if(cached && Date.now()-at<60000)return cached;
 if(!process.env.API_TOKEN) throw Error("API_TOKEN required");
 const {stdout}=await exec(process.execPath,[fileURLToPath(new URL("./report-xl.mjs",root)),"--private"],{maxBuffer:32*1024*1024,timeout:120000});
 cached={...JSON.parse(stdout),source:"XL",capturedAt:new Date().toISOString()};
 at=Date.now();return cached;
}
const assets={"/":["admin-local.html","text/html"],"/admin.js":["admin-local.js","text/javascript"],"/admin.css":["cloud/admin.css","text/css"]};
createServer(async(req,res)=>{
 res.setHeader("Cache-Control","no-store");res.setHeader("X-Content-Type-Options","nosniff");
 res.setHeader("Content-Security-Policy","default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
 if(req.method!=="GET" || req.headers.host!=="127.0.0.1:"+port || (req.headers.origin && req.headers.origin!=="http://127.0.0.1:"+port))return res.writeHead(403).end();
 const u=new URL(req.url,"http://127.0.0.1:"+port);
 try{
  if(assets[u.pathname]){const [f,t]=assets[u.pathname];return res.writeHead(200,{"Content-Type":t+"; charset=utf-8"}).end(await readFile(new URL(f,root)));}
  if(u.pathname==="/summary"){
   const d=await data(),days=Object.entries(d.days).sort(([a],[b])=>b.localeCompare(a)).map(([day,v])=>({day,...v}));
   const access=null;
   const today=new Date(Date.now()+10800000).toISOString().slice(0,10);
   return res.writeHead(200,{"Content-Type":"application/json"}).end(JSON.stringify({activity:d.activity,commerce:d.commerce,users:d.users,access,online:d.online,ratings:d.ratings,sentiments:d.sentiments,days,today:days.find(x=>x.day===today)||{home:0,results:0},flagged:d.flagged,history:d.history.map(({account,email})=>({account,email})),source:d.source,capturedAt:d.capturedAt}));
  }
  if(u.pathname==="/history"){
   const d=await data(),h=d.history.find(x=>x.account===u.searchParams.get("id"));
   return res.writeHead(h?200:404,{"Content-Type":"application/json"}).end(JSON.stringify(h||{}));
  }
  res.writeHead(404).end();
 }catch{res.writeHead(503,{"Content-Type":"application/json"}).end('{"error":"XL unavailable"}');}
}).listen(port,"127.0.0.1",()=>console.log("http://127.0.0.1:"+port+" · "+(process.env.API_TOKEN?"XL":"локальный снимок")));
