// The encrypted reader owns the route. Only save choices that still match its current tree.
window.ozReader = (() => {
  const ttl = 86400000;
  const prefix = 'orads:draft:1:';
  let timer, active, lastPath, started, lastTab, lastStep;
  function usage(event){
    if(app().isCurrentStudent?.())window.ozUsage?.(event);
  }
  document.addEventListener('click',e=>{
    const target=e.target.closest('#ozQp,#ozNp,#ozMain .th,.tmi,#ozMain .term,#ozMain [data-tv],#ozInv,#ozInvC,#ozGo,#ozFinder,#ozResume button');
    if(!target)return;
    if(target.id==='ozGo'){started=Date.now();usage('tool:assessment')}
    else if(target.closest('#ozResume')){if(!target.previousElementSibling){started=Date.now();usage('tool:resume')}}
    else if(target.id==='ozFinder')usage('tool:search');
    else if(target.id==='ozInv'||target.id==='ozInvC')usage('tool:invite');
    else if(target.hasAttribute('data-tv'))usage('tool:table');
    else if(target.classList.contains('term'))usage('tool:term');
    else usage('tool:image');
  },true);
  function leave(){
    if(lastStep)usage('exit:'+Math.min(50,lastStep));
    lastStep=null;
  }
  window.addEventListener('pagehide',leave);
  const app = () => window.OZAPP || {};
  function key() {
    const user = app();
    return user.studentId && user.isCurrentStudent?.() ? prefix + user.studentId : '';
  }
  function forget(k = key()) {
    if (!k) return;
    try { localStorage.removeItem(k); } catch {}
    if (k === key()) document.getElementById('ozResume')?.remove();
  }
  function choices(node) {
    if (!node) return [];
    if (!node.groups) return node.opts || [];
    return node.groups.flatMap(g => g.opts.map(o => ({to:o.to,l:g.g + ': ' + o.l})));
  }
  function read(k, nodes) {
    if (!k) return;
    try {
      const raw = localStorage.getItem(k);
      if (!raw) return;
      const {at, answers} = JSON.parse(raw);
      const age = Date.now() - at;
      if (!Number.isFinite(at) || age < 0 || age >= ttl || !Array.isArray(answers) ||
          !answers.length || answers.length > 100) return forget(k);
      const route = [{id:'home'}, {id:'orads',pick:''}];
      for (const [id,label] of answers) {
        const from = route[route.length-1].id;
        const opt = choices(nodes[from]).find(o => o.to === id && o.l === label);
        if (!opt || !Object.hasOwn(nodes,id) || id.startsWith('R:')) return forget(k);
        route.push({id:opt.to,pick:opt.l});
      }
      return {at,route};
    } catch { forget(k); }
  }
  function expire(k, at) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        if (JSON.parse(localStorage.getItem(k))?.at === at) forget(k);
      } catch {}
    }, Math.max(0,at+ttl-Date.now()));
  }
  function save(path, tab, nodes) {
    const k=key();
    if (!k) return;
    if(tab!==lastTab){
      if(['rec','dyn','cyc'].includes(tab))usage('tool:'+tab);
      lastTab=tab;
    }
    if(tab!=='home')return;
    if (path.length===1) { leave();active=false; lastPath=null;started=null;return; }
    if (path[1]?.id!=='orads') return;
    const current=path[path.length-1];
    if (current.res || path.length===2) {
      if(current.res){
        if(started&&lastStep){
          const sec=Math.round((Date.now()-started)/1000);
          usage(sec>0&&sec<=3600?'finish:'+sec:'finish:0');
        }
        started=null;lastStep=null;
      }else lastStep=1;
      if (active) forget(k);
      active=false; lastPath=null; return;
    }
    const answers=path.slice(2).map(p=>[p.id,p.pick]);
    lastStep=path.length-1;
    const signature=JSON.stringify(answers);
    if (lastPath===signature || !nodes[current.id]) return;
    active=true; lastPath=signature;
    const at=Date.now();
    try {
      localStorage.setItem(k,JSON.stringify({at,answers}));
      expire(k,at);
    } catch {}
  }
  function layoutHome(button) {
    const grid=button?.closest('.tiles');
    if(!grid || grid.classList.contains('readerHome'))return;
    const tools=[...grid.querySelectorAll('.tile.off')];
    if(!tools.length)return;
    const finder=document.getElementById('ozFinder');
    if(finder){
      const search=document.createElement('button');
      search.id='homeSearch';search.type='button';
      search.innerHTML=finder.innerHTML;
      search.append('Поиск по справочнику');
      search.onclick=()=>finder.click();
      grid.before(search);
    }
    grid.classList.add('readerHome');
    button.innerHTML='<b>O-RADS US</b><small>Яичники и придатки</small><span>Начать расчёт　→</span>';
    const panel=document.createElement('section');
    panel.id='homeTools';
    panel.innerHTML='<div class="toolsHead"><h2>Инструменты</h2><button aria-label="Предыдущие инструменты">‹</button><button aria-label="Следующие инструменты">›</button></div><div class="toolsRail"></div><div class="toolsTrack"><i></i></div>';
    grid.after(panel);
    const rail=panel.querySelector('.toolsRail'),[prev,next]=panel.querySelectorAll('button');
    rail.append(...tools);
    const track=panel.querySelector('.toolsTrack');
    function sync(){
      const max=rail.scrollWidth-rail.clientWidth;
      prev.hidden=next.hidden=track.hidden=max<=1;
      prev.disabled=rail.scrollLeft<1;
      next.disabled=rail.scrollLeft>=max-1;
      track.firstChild.style.transform='translateX('+40*Math.max(0,Math.min(1,rail.scrollLeft/(max||1)))+'px)';
    }
    [prev,next].forEach((b,i)=>b.onclick=()=>rail.scrollBy({left:(i?1:-1)*(tools[0].offsetWidth+10),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
    rail.onscroll=sync;
    new ResizeObserver(sync).observe(rail);
    sync();
  }
  function mount(path, tab, nodes, open) {
    if(!document.getElementById('ozFinder'))ozSearch(nodes,window.ozLexicon||[],window.ozReferenceTables||[]);
    const k=key();
    if (!k) return;
    if (tab!=='home' || path.length!==1) return;
    const button=document.getElementById('ozGo');
    layoutHome(button);
    const draft=read(k,nodes);
    if (!button || !draft) return;
    expire(k,draft.at);
    const card=document.createElement('section');
    card.id='ozResume';
    card.innerHTML='<div><b>Незавершённый расчёт</b><time></time></div><p></p><div><button type="button">Продолжить</button><button type="button">Начать заново</button></div>';
    const date=new Date(draft.at);
    card.querySelector('time').textContent=(date.toDateString()===new Date().toDateString()?'Сегодня':'Вчера')+
      ', '+date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    card.querySelector('p').textContent='Шаг '+(draft.route.length-1)+' · '+nodes[draft.route.at(-1).id].crumb;
    const [resume,restart]=card.querySelectorAll('button');
    resume.onclick=()=>{
      if (key()!==k) return;
      const saved=read(k,nodes);
      if (!saved) {card.remove();return;}
      active=true;
      lastPath=JSON.stringify(saved.route.slice(2).map(p=>[p.id,p.pick]));
      open(saved.route);
    };
    restart.onclick=()=>{forget(k);button.click();};
    button.closest('.tiles')?.after(card);
  }
  function install(html) {
    active=false;lastPath=null;lastTab=null;started=null;lastStep=null;
    try {
      for (const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
        try {
          const age=Date.now()-JSON.parse(localStorage.getItem(k)).at;
          if (!(age>=0 && age<ttl)) forget(k);
        } catch { forget(k); }
      }
    } catch {}
    return html
      .replace(/const TERMS\s*=\s*\[/,'const TERMS=window.ozLexicon=[')
      .replace(/const TABLES\s*=\s*\[/,'const TABLES=window.ozReferenceTables=[')
      .replace(/function render\(\)\s*\{/, '$&window.ozReader?.save(path,TAB,N);')
      .replace(/function render0\(\)\s*\{/, '$&queueMicrotask(()=>window.ozReader?.mount(path,TAB,N,steps=>{WAS=null;path=steps;DIR="af";render();top()}));');
  }
  function offerSurvey(owner){
    if(String(owner)!==app().studentId||!app().isCurrentStudent?.()||document.getElementById('ozExitSurvey'))return;
    const d=document.createElement('dialog');
    d.id='ozExitSurvey';d.setAttribute('aria-labelledby','ozExitTitle');
    d.innerHTML='<form><h2 id="ozExitTitle">Почему вы отключили продление?</h2><p>Ответ по желанию. Он не повлияет на доступ к справочнику.</p><div></div><textarea maxlength="180" rows="3" placeholder="Комментарий без данных пациентов" aria-label="Комментарий без данных пациентов"></textarea><p role="status"></p><button class="oz-b oz-pr" disabled>Отправить</button><button type="button" class="oz-b oz-gh">Пропустить</button></form>';
    const form=d.querySelector('form'),submit=form.querySelector('button');
    for(const [code,label] of Object.entries({rare:'Редко пользуюсь',price:'Слишком дорого',features:'Не хватает функций',ux:'Неудобно пользоваться',bug:'Технические проблемы',break:'Пока нет необходимости',other:'Другая причина'})){
      const row=document.createElement('label'),radio=document.createElement('input');
      radio.type='radio';radio.name='reason';radio.value=code;
      row.append(radio,document.createTextNode(label));form.querySelector('div').append(row);
    }
    form.onchange=()=>{submit.disabled=!form.elements.reason.value};
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submit.disabled||app().studentId!==String(owner)||!app().isCurrentStudent?.())return;
      submit.disabled=true;
      const sent=await window.ozUsage?.('cancel:'+form.elements.reason.value,{sentiment:form.querySelector('textarea').value.trim()});
      if(sent)d.close();
      else {submit.disabled=false;form.querySelector('[role=status]').textContent='Ответ не отправлен. Попробуйте ещё раз или пропустите.'}
    };
    form.querySelector('[type=button]').onclick=()=>d.close();
    d.onclose=()=>d.remove();document.body.append(d);d.showModal();
  }
  return {install,save,mount,forget,offerSurvey};
})();
/* Reference search is local. Do not retain typed queries or send clinical choices to XL. */
function ozSearch(nodes, terms, tables) {
  const bar=document.querySelector('#oz .tn');
  if(!bar || bar.querySelector('#ozFinder'))return;
  const icon=(path)=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
  const magnify=icon('<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>');
  const icons=[
    icon('<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>'),
    icon('<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 4-5 5 6"/>'),
    icon('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 10h18M10 10v11"/>')
  ];
  const opener=document.createElement('button');
  opener.id='ozFinder';opener.type='button';opener.setAttribute('aria-label','Поиск по справочнику');opener.innerHTML=magnify;
  bar.append(opener);
  const norm=s=>String(s||'').toLowerCase().replaceAll('ё','е').replace(/o[-‑– ]?rads|о[-‑– ]?радс/g,'orads').replace(/[^a-zа-я0-9]+/g,' ').trim();
  const catalog=[],seen=new Set(),sections=['Термины','Иллюстрации','Инструменты'];
  function add(group,title,body='',images=[],extra='',action=null){
    if(!title)return;
    const id=group+':'+norm(title);
    if(seen.has(id))return;
    seen.add(id);
    const head=norm(title);
    catalog.push({group,title,body,images,head,action,words:norm([title,body,extra].join(' ')),id:catalog.length});
  }
  for(const t of terms)add(0,t.t,t.d,t.img||[]);
  const addImages=images=>{
    for(const im of images||[])if(im.u&&im.c)add(1,im.c,'',[im]);
  };
  for(const n of Object.values(nodes)){
    if(!n.q)continue;
    addImages(n.qimg);addImages(n.nimg);
    const opts=n.groups?n.groups.flatMap(g=>g.opts):n.opts||[];
    for(const o of opts)addImages(o.img);
  }
  for(const [url,label,note] of tables)add(2,label,note,[],'таблицы pdf',url);
  for(const [tab,label,hint] of [['dyn','Калькулятор динамики','Изменение размеров'],['cyc','Menses календарь','День цикла'],['rec','Последние случаи','История расчётов']])add(2,label,hint,[],'',tab);
  const d=document.createElement('dialog');
  d.id='ozSearchDialog';d.setAttribute('aria-label','Поиск по справочнику');
  d.innerHTML='<header><button aria-label="Закрыть поиск">'+icon('<path d="m14 5-7 7 7 7"/>')+'</button><b>Поиск по справочнику</b></header><main><div class="osField">'+magnify+'<input id="ozQuery" placeholder="Термин, признак или инструмент" aria-label="Поисковый запрос" autocomplete="off" maxlength="96" enterkeyhint="search"><button aria-label="Очистить запрос" hidden>×</button></div><div class="osList"></div></main>';
  bar.after(d);
  const q=d.querySelector('input'), list=d.querySelector('.osList'),clear=d.querySelector('.osField button'),back=d.querySelector('header button');
  const storage='orads:search:2:'+window.OZAPP.studentId;
  let recent=[],detail=false,scroll=0;
  try {const ids=JSON.parse(localStorage.getItem(storage));if(Array.isArray(ids))recent=ids.filter(i=>Number.isInteger(i)&&catalog[i]).slice(0,5)} catch{}
  const el=(parent,tag,text,cls)=>{
    const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;parent.append(e);return e;
  };
  function show(item){
    if(item.group===0||item.group===1||item.action?.startsWith('https://'))
      window.ozUsage?.(['tool:term','tool:image','tool:table'][item.group]);
    recent=[item.id,...recent.filter(id=>id!==item.id)].slice(0,5);
    try{if(window.OZAPP.studentId)localStorage.setItem(storage,JSON.stringify(recent))}catch{}
    if(item.action){
      if(item.action.startsWith('https://'))window.open(item.action,'_blank','noopener,noreferrer');
      else {d.close();document.querySelector('#ozTabs button[data-t="'+item.action+'"]')?.click()}
      return;
    }
    scroll=d.scrollTop;detail=true;d.classList.add('detail');list.replaceChildren();
    back.setAttribute('aria-label','Назад к результатам');back.focus();
    el(list,'h2',item.title);if(item.body)el(list,'p',item.body);
    for(const im of item.images){
      if(!im.u)continue;
      const photo=el(list,'img');photo.alt=im.c||item.title;
      photo.onerror=()=>{photo.hidden=true;const retry=el(list,'button','Загрузить иллюстрацию ещё раз','osRetry');retry.onclick=()=>{retry.remove();photo.hidden=false;photo.src=im.u}};
      photo.src=im.u;
    }
    d.scrollTop=0;
  }
  function group(name,items){
    if(!items.length)return;
    el(list,'h3',name);
    const rows=el(list,'div','','osRows');
    for(const item of items){
      const row=el(rows,'button','','osRow');
      row.innerHTML='<i>'+icons[item.group]+'</i><span></span>'+icon('<path d="m9 6 6 6-6 6"/>');
      if(item.group===1 && item.images[0]?.u){
        const box=row.querySelector('i');
        box.className='osThumb';
        const thumb=new Image();
        thumb.alt='';
        thumb.loading='lazy';
        thumb.decoding='async';
        thumb.onload=()=>box.querySelector('svg')?.remove();
        thumb.onerror=()=>thumb.remove();
        box.append(thumb);
        thumb.src=item.images[0].u;
      }
      const body=row.querySelector('span');el(body,'b',item.title);
      if(item.body)el(body,'small',item.body);
      row.onclick=()=>show(item);
    }
  }
  function results(){
    detail=false;d.classList.remove('detail');list.replaceChildren();d.scrollTop=0;
    back.setAttribute('aria-label','Закрыть поиск');clear.hidden=!q.value;
    const value=norm(q.value);
    if(!value){
      group('Недавно открывали',recent.map(i=>catalog[i]));
      group('Термины',catalog.filter(x=>x.group===0&&!recent.includes(x.id)).slice(0,5));
      group('Инструменты',catalog.filter(x=>x.group===2));return;
    }
    const aliases={'цб':'цветов','цдк':'васкуляр','папилла':'папилляр','мц':'цикл','узи':'узи','папиляр':'папилляр','кисты':'кист','киста':'кист'};
    const parts=value.split(' ').map(w=>aliases[w]||w);
    const matches=catalog.filter(i=>parts.every(w=>i.words.includes(w)));
    const rank=i=>i.head===value?0:i.head.startsWith(value)?1:parts.every(w=>i.head.includes(w))?2:3;
    matches.sort((a,b)=>rank(a)-rank(b));
    sections.forEach((s,g)=>group(s,matches.filter(i=>i.group===g)));
    if(!matches.length){el(list,'h2','Ничего не найдено');el(list,'p','Попробуйте часть слова, например «папил» или «кист».')}
  }
  function leave(){if(detail){results();d.scrollTop=scroll}else d.close()}
  back.onclick=leave;d.oncancel=e=>{e.preventDefault();leave()};
  d.addEventListener('keydown',e=>e.stopPropagation());
  clear.onclick=()=>{q.value='';results();q.focus()};
  q.oninput=results;
  let prev;
  d.onclose=()=>{document.body.style.overflow=prev;q.value='';list.replaceChildren()};
  opener.onclick=()=>{prev=document.body.style.overflow;document.body.style.overflow='hidden';results();d.showModal();q.focus()};
}
