import {activity,commerce} from "./insights.mjs";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const form=JSON.parse(readFileSync(new URL("./xl-config.json",import.meta.url),"utf8"));
const TAG="O-RADS — подозрение на передачу аккаунта";
export function analyze(items,now=Date.now(),includePrivate=false){
  const byAccount=new Map(),days={},ratings=Array(6).fill(0),sentiments={dislike:0,good:0,excellent:0};
  for(const a of items){
    const v={};for(const x of a.answers||[])for(const [k,id] of Object.entries(form.fields))if(x.itemId===id)v[k]=x.stringValue;
    if(!v.account||!v.device||!/^\d{4}-\d{2}-\d{2}$/.test(v.day||"") || !["home_view","result_viewed","heartbeat","rating"].includes(v.event))continue;
    const time=Date.parse(a.completionDate||a.createdDate);if(!Number.isFinite(time))continue;
    let u=byAccount.get(v.account)||{email:v.email||v.email_ref||"",events:[]};byAccount.set(v.account,u);
    u.events.push({time,device:v.device,event:v.event});
    const d=days[v.day]||={home:new Set(),results:new Set()};
    if(v.event==="home_view")d.home.add(v.account);
    if(v.event==="result_viewed")d.results.add(v.account);
    if(v.event==="rating" && /^[0-5]$/.test(v.rating||"") && v.sentiment in sentiments){
      ratings[Number(v.rating)]++;sentiments[v.sentiment]++;
    }
  }
  const flagged=[];let online=0;
  for(const [account,u] of byAccount){
    const e=u.events.sort((a,b)=>a.time-b.time);
    if(e.some(x=>now-x.time>=0 && now-x.time<=7*60000))online++;
    let suspect=false;
    for(let i=0;i<e.length&&!suspect;i++){
      if(now-e[i].time>12*60000 || now-e[i].time<0)continue;
      let other=false;
      for(let j=i+1;j<e.length&&e[j].time-e[i].time<=12*60000;j++){
        if(e[j].device!==e[i].device)other=true;
        else if(other){suspect=true;break;}
      }
    }
    if(suspect && u.email)flagged.push({account,email:u.email});
  }
  const result={users:byAccount.size,online,flagged,days:Object.fromEntries(Object.entries(days).map(([k,v])=>[k,{home:v.home.size,results:v.results.size}])),ratings,sentiments};
  if(includePrivate)result.history=[...byAccount].map(([account,u])=>({account,email:u.email,events:u.events.sort((a,b)=>b.time-a.time)}));
  return result;
}
async function main(){
  const token=process.env.API_TOKEN;if(!token)throw Error("API_TOKEN required");
  async function api(path,body){
    const r=await fetch("https://app.xl.ru/api/v1"+path,{method:body?"POST":"GET",headers:{Accept:"application/json",Authorization:"Bearer "+token,...(body?{"Content-Type":"application/json"}:{})},body:body?JSON.stringify(body):undefined});
    let j;try{j=await r.json();}catch{throw Error("XL returned non-JSON "+r.status);}
    if(!r.ok||!j.success){
      const code=String(j.errors?.[0]?.type||j.body?.errors?.[0]?.type||"unknown").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,40);
      throw Error("XL request failed "+r.status+" "+code);
    }
    return j.body;
  }
  const flag=process.argv.includes("--flag"), now=Date.now(), since=new Date(now-(flag?25*60000:31*86400000)).toISOString();
  const items=[];
  for(let skip=0;skip<100000;skip+=100){
    const q=new URLSearchParams({quizId:form.quizId,beginDate:since,take:"100",skip:String(skip),fields:"{id,createdDate,completionDate,answers{itemId,stringValue}}"});
    const b=await api("/quiz/answer?"+q);if(!Array.isArray(b.items))throw Error("Invalid XL response");
    items.push(...b.items);if(b.items.length<100)break;
    if(skip===99900)throw Error("XL report limit exceeded");
  }
  const result=analyze(items,now,process.argv.includes("--private"));
  if(process.argv.includes("--private")){result.activity=activity(items,form.fields);result.commerce=await commerce(api,now)}
  if(flag){
    let marked=0,tagId=TAG;
    if(result.flagged.length){
      const tags=await api("/tag?"+new URLSearchParams({search:TAG,take:"20",fields:"{id,text}"}));
      tagId=tags.items?.find(t=>t.text===TAG)?.id||TAG;
    }
    for(const f of result.flagged){
      const q=new URLSearchParams({email:f.email,take:"20",fields:"{id,email,schoolId,tags}"});
      const b=await api("/crm/lead?"+q);
      const lead=b.items?.find(l=>l.id===f.account && l.schoolId==="pLFufPHshk2yzbWIQTb53w" && l.email?.toLowerCase()===f.email.toLowerCase());
      if(!lead)continue;
      if((lead.tags||[]).some(t=>t===TAG||t===tagId))continue;
      await api("/action/add-lead-tags",{filter:{id:lead.id},actionData:{tags:[{id:tagId,text:TAG}]}});marked++;
    }
    console.log(JSON.stringify({marked,suspected:result.flagged.length}));
  }else if(process.argv.includes("--private")){
    console.log(JSON.stringify(result));
  }else{
    // Private report only. Never print account IDs, emails or raw answers.
    console.log(JSON.stringify({...result,flagged:result.flagged.length},null,2));
  }
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  main().catch(e=>{
    const safe=/^(API_TOKEN required|Invalid XL response|XL report limit exceeded|XL returned non-JSON \d+|XL request failed \d+ [a-zA-Z0-9_-]+)$/;
    console.error(safe.test(e.message)?e.message:"Не удалось обработать данные XL.");process.exitCode=1;
  });
