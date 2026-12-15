const el=id=>document.getElementById(id);
function node(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
async function json(path){const r=await fetch(path);if(!r.ok)throw Error("Данные XL недоступны");return r.json();}
async function history(id){try{const u=await json("/history?id="+encodeURIComponent(id));el("detail").textContent=(u.email||u.account)+"\n"+u.events.map(e=>new Date(e.time).toLocaleString("ru-RU",{timeZone:"Europe/Moscow"})+" · "+({home_view:"Главная",result_viewed:"Результат",heartbeat:"Активность",rating:"Оценка"}[e.event]||e.event)).join("\n");}catch(e){el("detail").textContent=e.message;}}
function link(u){const b=node("button",u.email||u.account,"secondary");b.onclick=()=>history(u.account);return b;}
async function refresh(){
 try{
  const s=await json("/summary");el("status").textContent="";
  el("source").textContent=s.source==="XL"?"Данные из XL за 31 день":"Локальный снимок XL. Для обновления из XL требуется API_TOKEN.";
  el("updated").textContent=new Date(s.capturedAt).toLocaleString("ru-RU",{timeZone:"Europe/Moscow"});
  for(const id of ["metrics","days","ratings","flags","users"])el(id).replaceChildren();
  for(const [label,value] of [["В списке доступа",s.access?.count??"—"],["Зашли сегодня",s.today.home],["Результат сегодня",s.today.results],["Онлайн · 7 мин",s.online],["Активны за 31 день",s.users]]){
   const c=node("div",undefined,"metric");c.append(node("strong",value),node("span",label));el("metrics").append(c);}
  const max=Math.max(1,...s.days.map(x=>x.home));
  for(const d of s.days){const row=node("div",undefined,"stage"),label=node("div",undefined,"stagelabel"),track=node("div",undefined,"track"),fill=node("div",undefined,"fill");
   label.append(node("strong",d.day),node("span","Зашли: "+d.home+" · Результат: "+d.results));fill.style.width=100*d.home/max+"%";track.append(fill);row.append(label,track);el("days").append(row);}
  s.ratings.forEach((v,i)=>el("ratings").append(node("p",i+" из 5 · "+v)));
  if(!s.flagged.length)el("flags").append(node("p","Подозрений нет.","muted"));
  for(const f of s.flagged)el("flags").append(link(f));
  for(const u of s.history)el("users").append(link(u));
 }catch(e){el("status").textContent=e.message;}
}
el("refresh").onclick=refresh;refresh();
