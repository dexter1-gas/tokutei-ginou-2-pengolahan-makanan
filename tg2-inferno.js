/* Visual layer only. No auth, material, quiz or storage changes. */
(function(){
 'use strict';
 const root=document.documentElement,fx=document.getElementById('tg2-click-fx-v4');
 if(!fx)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),compact=matchMedia('(pointer:coarse), (max-width:640px)');
 const enabled=()=>root.classList.contains('tg2-signed-in')&&root.dataset.tg2Motion==='on'&&!reduced.matches&&!document.hidden;
 const controlSelector='button,[role="button"],input[type="button"],input[type="submit"],input[type="reset"]';
 let frame=0,initial=null,portal=null,cleanupTimer=0,fieldObserver=null;
 const contentMotion=new Set();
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
   if(!panel)return {tab,page:'',number:null};
   let page='',number=null;
   if(tab==='materi'){page=document.getElementById('mSel')?.value||'';number=page?Number(page):null;}
   else if(tab.startsWith('v1-')||tab==='exam'||tab==='bab'||tab==='kanji'){
     const prog=panel.querySelector('.prog')?.textContent?.match(/(\d+)\s*\/\s*\d+/);
     const jump=panel.querySelector('[data-jump][aria-pressed="true"]')?.dataset.jump;
     const kind=panel.querySelector('[data-kind][aria-pressed="true"]')?.dataset.kind||'';
     number=prog?Number(prog[1]):jump!==undefined?Number(jump)+1:null;
     page=[kind,prog?.[0]||jump||'',Boolean(panel.querySelector('.score')),Boolean(panel.querySelector('.v1review,.review-item')),Boolean(panel.querySelector('.v1grid'))].join('|');
   }
   return {tab,page,number};
 }
 function cancelContent(){
   for(const anim of contentMotion)anim.cancel();contentMotion.clear();
 }
 function contentEntry(next,small,back){
   cancelContent();
   const panel=document.getElementById(next.tab==='home'?'dash':next.tab);
   if(!panel||panel.hidden||typeof panel.animate!=='function')return;
   // Only small visible elements enter. Never animate a long document, fixed
   // widgets, sticky reader toolbar, or the whole study viewport.
   let pool=[];
   if(next.tab==='home')pool=[...panel.querySelectorAll('.hero,.route,.stats>div')].slice(0,12);
   else if(next.tab==='materi'){
     if(panel.querySelector('#matBox.tg2-drawing'))return;
     const jp=[...panel.querySelectorAll('#matBox .mtext > .tg2-sentence,#matBox .mtext > p')].slice(0,13);
     const tr=[...panel.querySelectorAll('#matBox .mtr > .tg2-sentence,#matBox .mtr > p')].slice(0,13);
     for(let k=0;k<Math.max(jp.length,tr.length);k++){if(jp[k])pool.push(jp[k]);if(tr[k])pool.push(tr[k]);}
     if(!pool.length)pool=[...panel.querySelectorAll('h2,h3,p')].slice(0,12);
   }else if(next.tab.startsWith('v1-')||next.tab==='exam'||next.tab==='bab'){
     pool=[...panel.querySelectorAll('.v1heading,.v1tile,.prompt,.opts,.optlist,.score,.exam-top,.v1row,.prog,h2,h3')].slice(0,20);
     if(!pool.length)pool=[...panel.children].slice(0,8);
   }else{
     pool=[...panel.querySelectorAll('h2,h3,.card,.fq-card,.tips-card,.fq-hero,.list,.flashcard,.vocab-card')].slice(0,16);
     if(!pool.length)pool=[...panel.children].slice(0,8);
   }
   const targets=[],max=compact.matches?5:8;
   for(const node of pool){
     if(targets.length>=max)break;
     if(!node.isConnected||node.closest('.mtools,#trail,[role="dialog"],#tg2-marker-bar')||targets.some(t=>t.contains(node)||node.contains(t)))continue;
     const rect=node.getBoundingClientRect();
     if(rect.width<2||rect.height<2||rect.bottom<0||rect.top>=innerHeight||rect.height>innerHeight*.78)continue;
     const st=getComputedStyle(node);
     if(st.display==='contents'||st.position==='fixed'||st.position==='sticky'||st.visibility==='hidden')continue;
     targets.push(node);
   }
   const reading=next.tab==='materi';
   for(let i=0;i<targets.length;i++){
     const node=targets[i],distance=reading?0:compact.matches?7:12;
     // Keep paired Japanese/Indonesian sentences readable and aligned.
     const delta=small?((back?-1:1)*distance)+'px 0px':'0px '+distance+'px';
     const duration=small?(reading?260:320):450;
     const delay=reading?0:Math.min(i,4)*(small?10:26);
     const from={opacity:reading ? .86 : .58,translate:delta};
     const to={opacity:1,translate:'0px 0px'};
     try{
       const anim=node.animate([from,to],{duration,delay,easing:'cubic-bezier(.19,1,.3,1)',fill:'backwards'});
       contentMotion.add(anim);
       anim.onfinish=anim.oncancel=()=>contentMotion.delete(anim);
     }catch(_){}
   }
 }
 function transition(before,next){
   if(!enabled())return;
   const small=before.tab===next.tab,back=small&&Number.isFinite(before.number)&&Number.isFinite(next.number)&&next.number<before.number;
   portal?.remove();clearTimeout(cleanupTimer);
   portal=document.createElement('span');portal.className='tf-portal'+(small?' tf-page':'')+(back?' tf-back':'');
   const veil=document.createElement('i');veil.className='tf-veil';const thread=document.createElement('i');thread.className='tf-thread';portal.append(veil,thread);fx.prepend(portal);
   contentEntry(next,small,back);
   const el=portal;cleanupTimer=setTimeout(()=>{el.remove();if(portal===el)portal=null},small?470:690);
 }
 function schedule(){
   if(frame)return;initial=snapshot();
   frame=requestAnimationFrame(()=>{
     frame=0;const next=snapshot(),before=initial;initial=null;
     if(!enabled()||!before||!next)return;
     if(before.tab!==next.tab||before.page!==next.page)transition(before,next);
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
   requestAnimationFrame(()=>{const next=snapshot();if(enabled()&&before&&next&&before.page!==next.page)transition(before,next);});
 },{capture:true,passive:true});
 function clear(){if(enabled())return;cancelContent();fx.replaceChildren();portal=null;clearTimeout(cleanupTimer);if(frame)cancelAnimationFrame(frame);frame=0;initial=null;}
 fieldObserver=new MutationObserver(()=>{mount();clear()});
 fieldObserver.observe(root,{attributes:true,attributeFilter:['class','data-tg2-motion','data-tg2-page-hidden']});
 document.addEventListener('visibilitychange',clear);reduced.addEventListener?.('change',clear);mount();
})();