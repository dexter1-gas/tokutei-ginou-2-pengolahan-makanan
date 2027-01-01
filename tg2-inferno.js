/* Visual layer only. No auth, material, quiz or storage changes. */
(function(){
 'use strict';
 const root=document.documentElement,fx=document.getElementById('tg2-click-fx-v4');
 if(!fx)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),compact=matchMedia('(pointer:coarse), (max-width:640px)');
 const enabled=()=>root.classList.contains('tg2-signed-in')&&root.dataset.tg2Motion==='on'&&!reduced.matches&&!document.hidden;
 const controlSelector='button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"]';
 let frame=0,initial=null,portal=null,cleanupTimer=0,fieldObserver=null;
 function mount(){
   if(!root.classList.contains('tg2-signed-in'))return;
   const hero=document.querySelector('.wrap #dash .hero');if(!hero||document.getElementById('tg2-inferno-field'))return;
   const field=document.createElement('div');field.id='tg2-inferno-field';field.setAttribute('aria-hidden','true');
   for(let i=0;i<14;i++){
     const spark=document.createElement('i');spark.style.setProperty('--tf-x',(5+(i*37)%91)+'%');spark.style.setProperty('--tf-size',(2+i%3)+'px');
     spark.style.setProperty('--tf-time',(3.5+i%5*.65)+'s');spark.style.setProperty('--tf-delay',(-i*.83)+'s');spark.style.setProperty('--tf-drift',((i%2?1:-1)*(12+i%5*10))+'px');field.append(spark);
   }
   for(let i=0;i<7;i++){
     const flame=document.createElement('span');flame.className='tf-flame';flame.style.setProperty('--tf-left',(i*14-2)+'%');flame.style.setProperty('--tf-width',(17+i%3*4)+'%');flame.style.setProperty('--tf-height',(60+i%4*14)+'px');flame.style.setProperty('--tf-speed',(1.3+i%3*.45)+'s');flame.style.setProperty('--tf-phase',(-i*.44)+'s');field.append(flame);
   }
   hero.prepend(field);
 }
 function burst(control,e){
   const r=control.getBoundingClientRect();if(!r.width||!r.height)return;
   const el=document.createElement('span');el.className='tf-burst';
   const x=e.detail?e.clientX:r.left+r.width/2,y=e.detail?e.clientY:r.top+r.height/2;
   el.style.setProperty('--tf-x',Math.max(0,Math.min(innerWidth,x))+'px');el.style.setProperty('--tf-y',Math.max(0,Math.min(innerHeight,y))+'px');
   const current=fx.querySelectorAll('.tf-burst'),max=compact.matches?2:4;
   for(let i=0;i<=current.length-max;i++)current[i].remove();
   const n=compact.matches?8:16;
   for(let i=0;i<n;i++){const p=document.createElement('i');p.className='tf-spark';p.style.setProperty('--tf-angle',(i*360/n)+'deg');p.style.setProperty('--tf-distance',(-(compact.matches?33:48)-(i%4)*11)+'px');el.append(p);}
   const core=document.createElement('b');core.className='tf-core';el.append(core);fx.append(el);
   setTimeout(()=>el.remove(),780);
 }
 function snapshot(){
   const wrap=document.querySelector('body>.wrap');if(!wrap)return null;
   const tab=wrap.classList.contains('home')?'home':wrap.querySelector('nav [aria-selected="true"]')?.dataset.tab||wrap.querySelector('.panel.on')?.id||'home';
   const panel=tab==='home'?document.getElementById('dash'):document.getElementById(tab);
   if(!panel)return {tab,page:''};
   let page='';
   if(tab==='materi')page=document.getElementById('mSel')?.value||'';
   else if(tab.startsWith('v1-')||tab==='exam'||tab==='bab'||tab==='kanji'){
     const prog=panel.querySelector('.prog')?.textContent?.match(/\d+\s*\/\s*\d+/)?.[0]||'';
     const kind=panel.querySelector('[data-kind][aria-pressed="true"]')?.dataset.kind||'';
     page=[kind,prog,Boolean(panel.querySelector('.score')),Boolean(panel.querySelector('.v1review,.review-item')),Boolean(panel.querySelector('.v1grid'))].join('|');
   }
   return {tab,page};
 }
 function transition(small){
   if(!enabled())return;
   portal?.remove();clearTimeout(cleanupTimer);
   portal=document.createElement('span');portal.className='tf-portal'+(small?' tf-page':'');fx.prepend(portal);
   const el=portal;cleanupTimer=setTimeout(()=>{el.remove();if(portal===el)portal=null},560);
 }
 function schedule(){
   if(frame)return;initial=snapshot();
   frame=requestAnimationFrame(()=>{
     frame=0;const next=snapshot(),before=initial;initial=null;
     if(!enabled()||!before||!next)return;
     if(before.tab!==next.tab)transition(false);
     else if(before.page!==next.page)transition(true);
   });
 }
 document.addEventListener('click',e=>{
   if(!enabled()||!e.isTrusted)return;
   const b=e.target instanceof Element?e.target.closest(controlSelector):null;
   if(!b||b.matches(':disabled')||b.getAttribute('aria-disabled')==='true')return;
   burst(b,e);schedule();
 },{capture:true,passive:true});
 // Select/input changes happen before the change handler rerenders; use focus
 // snapshot to retain the previous material page for a native select gesture.
 let previousSelect=null;
 document.addEventListener('pointerdown',e=>{if(enabled()&&e.target?.id==='mSel')previousSelect=snapshot()},{capture:true,passive:true});
 document.addEventListener('focusin',e=>{if(enabled()&&e.target?.id==='mSel')previousSelect=snapshot()});
 document.addEventListener('change',e=>{
   if(!enabled()||!e.isTrusted||e.target?.id!=='mSel')return;
   const before=previousSelect;previousSelect=snapshot();
   requestAnimationFrame(()=>{if(enabled()&&before&&before.page!==snapshot()?.page)transition(true)});
 },{capture:true,passive:true});
 function clear(){if(enabled())return;fx.replaceChildren();portal=null;clearTimeout(cleanupTimer);if(frame)cancelAnimationFrame(frame);frame=0;initial=null;}
 fieldObserver=new MutationObserver(()=>{mount();clear()});
 fieldObserver.observe(root,{attributes:true,attributeFilter:['class','data-tg2-motion','data-tg2-page-hidden']});
 document.addEventListener('visibilitychange',clear);reduced.addEventListener?.('change',clear);mount();
})();