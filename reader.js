// The encrypted reader owns the route. Only save choices that still match its current tree.
window.ozReader = (() => {
  const ttl = 86400000;
  const prefix = 'orads:draft:1:';
  let timer, active, lastPath;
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
    if (!k || tab!=='home') return;
    if (path.length===1) { active=false; lastPath=null; return; }
    if (path[1]?.id!=='orads') return;
    const current=path[path.length-1];
    if (current.res || path.length===2) {
      if (active) forget(k);
      active=false; lastPath=null; return;
    }
    const answers=path.slice(2).map(p=>[p.id,p.pick]);
    const signature=JSON.stringify(answers);
    if (lastPath===signature || !nodes[current.id]) return;
    active=true; lastPath=signature;
    const at=Date.now();
    try {
      localStorage.setItem(k,JSON.stringify({at,answers}));
      expire(k,at);
    } catch {}
  }
  function mount(path, tab, nodes, open) {
    const k=key();
    if (!k) return;
    if (tab!=='home' || path.length!==1) return;
    const button=document.getElementById('ozGo');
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
    button.closest('.tiles')?.before(card);
  }
  function install(html) {
    active=false;lastPath=null;
    try {
      for (const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))) {
        try {
          const age=Date.now()-JSON.parse(localStorage.getItem(k)).at;
          if (!(age>=0 && age<ttl)) forget(k);
        } catch { forget(k); }
      }
    } catch {}
    return html
      .replace(/function render\(\)\s*\{/, '$&window.ozReader?.save(path,TAB,N);')
      .replace(/function render0\(\)\s*\{/, '$&queueMicrotask(()=>window.ozReader?.mount(path,TAB,N,steps=>{WAS=null;path=steps;DIR="af";render();top()}));');
  }
  return {install,save,mount,forget};
})();
