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
  insights(s.activity,s.commerce);
  s.ratings.forEach((v,i)=>el("ratings").append(node("p",i+" из 5 · "+v)));
  if(!s.flagged.length)el("flags").append(node("p","Подозрений нет.","muted"));
  for(const f of s.flagged)el("flags").append(link(f));
  for(const u of s.history)el("users").append(link(u));
 }catch(e){el("status").textContent=e.message;}
}
el("refresh").onclick=refresh;refresh();
function insights(a={},s={}){
 const row=(id,label,v)=>{const p=node('p');p.append(node('strong',label+' · '),node('span',String(v??'нет данных')));el(id).append(p)};
 for(const id of ['usage','sales','cancel'])el(id).replaceChildren();
 el('usage').append(node('p','За 31 день. Уникальные аккаунты / число действий. Учитываются события, полученные XL.','muted'));
 for(const [key,name] of Object.entries({assessment:'Начали расчёт',resume:'Продолжили черновик',dyn:'Калькулятор динамики',cyc:'Menses-календарь',rec:'Последние случаи',search:'Поиск',table:'Таблицы',term:'Пояснения',image:'Иллюстрации',invite:'Нажали «Поделиться» или «Скопировать»'}))
   row('usage',name,(a.tools?.[key]||[0,0]).join(' / '));
 row('usage','Медианное время до результата',a.median?a.median+' сек.':null);
 for(const [step,n] of Object.entries(a.exits||{}))row('usage','Выход со шага '+step,n);
 el('usage').append(node('p','Выход может означать перерыв. При продолжении время отсчитывается заново.','muted'));
 row('sales','Пробные периоды за 31 день, прошло 5 дней',s.trials);
 row('sales','Ещё не прошло 5 дней',s.pending);
 row('sales','Перешли на полную подписку',s.trials?s.converted+' из '+s.trials+' ('+(s.converted/s.trials*100).toFixed(1)+'%)':null);
 row('sales','Не перешли, была неудачная попытка оплаты',s.failed);
 for(const [i,[retained,total]] of (s.months||[]).entries())row('sales','Оплатили '+(i+2)+'-й месяц',total?retained+' из '+total:null);
 el('sales').append(node('p','Для продлений считаются повторные полные оплаты в доступной истории за 125 дней. Группы по 31 дню с первой видимой полной оплаты.','muted'));
 row('sales','Просмотры формы приглашения за 31 день',s.views);
 row('sales','Заполнили форму приглашения, аккаунтов',s.invited);
 row('sales','Пятидневный доступ в течение суток от заявки',s.granted);
 row('sales','Оплатили полную подписку после приглашения',s.paidRef);
 el('sales').append(node('p','Переходы могут повторяться. Совпадение по аккаунту и времени не подтверждает начисление бонусов.','muted'));
 if(!Object.keys(a.reasons||{}).length)el('cancel').append(node('p','Ответов пока нет.'));
 for(const [key,label] of Object.entries({rare:'Редко пользуюсь',price:'Слишком дорого',features:'Не хватает функций',ux:'Неудобно',bug:'Технические проблемы',break:'Пока нет необходимости',other:'Другая причина'}))if(a.reasons?.[key])row('cancel',label,a.reasons[key]);
 for(const comment of a.comments||[])el('cancel').append(node('p',comment,'muted'));
}
