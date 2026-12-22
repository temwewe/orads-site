// Shared by the reader, its dialogs and the post-payment screen.
(() => {
  const controls = 'button,a[href],[role="button"],summary,.dyhi[data-i],input[type="button"],input[type="submit"],label:has(input[type="radio"],input[type="checkbox"])';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const running = new WeakMap();
  // The reader replaces both segments on each switch. Animate the new capsule.
  document.addEventListener('click', e => {
    const button=e.target.closest?.('#ozMain .dyseg button[data-m]');
    if (!button || button.classList.contains('on') || reduced.matches) return;
    const fromHistory=button.dataset.m==='c';
    requestAnimationFrame(()=>{
      const active=document.querySelector('#ozMain .dyseg button.on');
      if(active?.dataset.m===button.dataset.m)
        active.parentElement.classList.add(fromHistory?'slideBack':'slideForward');
    });
  },true);
  let held;
  const sidebar = matchMedia('(min-width:1100px)');
  let tabs;
  function align() {
    const active = tabs?.querySelector('button.on');
    if (!active || sidebar.matches) return;
    tabs.style.setProperty('--tab-center', (active.offsetLeft + active.offsetWidth / 2) + 'px');
  }
  const resize = new ResizeObserver(align);
  const selection = new MutationObserver(align);
  function attach() {
    const next = document.getElementById('ozTabs');
    if (tabs === next) return;
    resize.disconnect();
    selection.disconnect();
    tabs = next;
    if (!tabs) return;
    resize.observe(tabs);
    selection.observe(tabs,{subtree:true,attributes:true,attributeFilter:['class']});
    align();
  }
  new MutationObserver(attach).observe(document.body,{childList:true,subtree:true});
  attach();
  sidebar.addEventListener('change',align);

  function target(e) {
    const el = e.target.closest?.(controls);
    if (!el || el.closest(':disabled,[aria-disabled="true"],[inert],.tile.off') ||
        el.querySelector('input:disabled')) return;
    return el;
  }

  function release(press, delay = 0) {
    if (!press) return;
    if (held === press) held = null;
    const {el, animation} = press;
    clearTimeout(press.timer);
    const lift = () => {
      if (running.get(el) !== press) return;
      if (!el.isConnected || reduced.matches) {
        animation.cancel();
        running.delete(el);
        return;
      }
      animation.onfinish = () => {
        animation.cancel();
        if (running.get(el) === press) running.delete(el);
      };
      animation.reverse();
    };
    if (delay) press.timer = setTimeout(lift, delay);
    else lift();
  }

  function down(el, e) {
    release(held);
    if (!el || !el.animate) return;
    if (!sidebar.matches && el.matches('#ozTabs button')) {
      if (!reduced.matches) {
        el.animate([1,.9118,1.0441,1].map(scale=>({transform:'scale('+scale+')'})),
          {duration:350,easing:'ease-in-out'});
        el.querySelector('.tab-glass')?.remove();
        const glass = document.createElement('i');
        glass.className = 'tab-glass';
        el.append(glass);
        const pulse = glass.animate([
          {opacity:0,transform:'scale(.72)'},
          {opacity:1,transform:'scale(1)',offset:.28},
          {opacity:.9,transform:'scale(.94)',offset:.5},
          {opacity:0,transform:'scale(1.08)'}
        ],543);
        pulse.onfinish = pulse.oncancel = () => glass.remove();
      }
      return;
    }
    // The original answer buttons already have the reference pointer animation.
    if (e.pointerId != null && el.matches('#oz .opt')) return;
    // The rounded surface belongs to details, not its inset summary.
    if (el.matches('.ozCompact .ozInfo > summary')) el = el.parentElement;
    const previous = running.get(el);
    if (previous) {
      clearTimeout(previous.timer);
      previous.animation.cancel();
    }
    const style = getComputedStyle(el);
    const rgb = style.color.match(/[\d.]+/g)?.map(Number);
    const lightText = rgb && rgb[0]*.299 + rgb[1]*.587 + rgb[2]*.114 > 170;
    const frame = {};
    const search=el.matches('#ozFinder,#homeSearch,#ozSearchDialog button');
    if (!reduced.matches && style.display !== 'inline') frame.scale = '0.98';
    const nativeHighlight = e.pointerId != null && el.matches('#oz .row.ed,#oz .cheat');
    if (el.matches('.ozCompact .ozQuick .meb,.ozCompact .ozInfo')) {
      frame.borderColor = '#752b2d';
      frame.boxShadow = '0 0 0 1px #752b2d';
      frame.filter = 'brightness(.97)';
    } else if (el.matches('#ozMain .dyseg button,#ozMain .dyhi,#ozDySv,#ozDyClr,#ozCyClr')) {
      if (!reduced.matches) frame.scale=el.closest('.dyseg')?'0.94':'0.97';
      frame.filter='brightness(.95)';
    } else if (search) {
      frame.backgroundColor=el.closest('header')||el.id==='ozFinder'?'rgba(255,255,255,.2)':'#f6e8e9';
    } else if (!nativeHighlight) {
      if (lightText || style.backgroundImage !== 'none') {
        frame.filter = 'brightness(.86)';
        frame.boxShadow = 'inset 0 0 0 2px rgba(255,255,255,.32)';
      } else {
        frame.backgroundColor = '#fbf4f4';
        frame.borderColor = '#752b2d';
        frame.boxShadow = 'inset 0 0 0 1px #752b2d';
      }
    }
    if (!Object.keys(frame).length) return;
    const animation = el.animate([{},frame], {
      duration: reduced.matches ? 1 : 120, easing:'ease-out', fill:'both'
    });
    held = {el,animation,id:e.pointerId,x:e.clientX,y:e.clientY,key:e.key};
    running.set(el,held);
  }

  const opts = {capture:true, passive:true};
  document.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) down(target(e),e);
  },opts);
  document.addEventListener('pointermove', e => {
    if (held?.id === e.pointerId && Math.hypot(e.clientX-held.x,e.clientY-held.y)>10) release(held);
  },opts);
  document.addEventListener('pointerup', e => {
    if (held?.id === e.pointerId) release(held,90);
  },opts);
  document.addEventListener('pointercancel', e => {
    if (held?.id === e.pointerId) release(held);
  },opts);
  document.addEventListener('keydown', e => {
    if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || !['Enter',' '].includes(e.key)) return;
    const el=target(e);
    if (el && !(el.matches('a') && e.key===' ')) down(el,e);
  },opts);
  document.addEventListener('keyup', e => {
    if (held?.key===e.key) release(held,90);
  },opts);
  const reset = () => release(held);
  window.addEventListener('scroll',reset,opts);
  window.addEventListener('blur',reset);
  window.addEventListener('pagehide',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('pointerleave',reset);
})();
