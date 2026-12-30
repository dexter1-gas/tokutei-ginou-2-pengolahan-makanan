(function(){
'use strict';
// Safe expression parser: no eval, no dynamic code execution.
function calculate(source,degrees=true,ans=0){
 let s=String(source).replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/π/g,'pi').replace(/√/g,'sqrt').replace(/\s/g,'').toLowerCase(),i=0,steps=0;
 if(!s||s.length>240)throw Error('Ekspresi tidak valid');
 const take=x=>s.startsWith(x,i)?(i+=x.length,true):false;
 const check=x=>{if(!Number.isFinite(x))throw Error('Hasil tidak terdefinisi');return x};
 const angle=x=>degrees?x*Math.PI/180:x,inv=x=>degrees?x*180/Math.PI:x;
 const functions={sqrt:Math.sqrt,abs:Math.abs,sin:x=>Math.sin(angle(x)),cos:x=>Math.cos(angle(x)),tan:x=>Math.abs(Math.cos(angle(x)))<1e-12?NaN:Math.tan(angle(x)),asin:x=>inv(Math.asin(x)),acos:x=>inv(Math.acos(x)),atan:x=>inv(Math.atan(x)),log:Math.log10,ln:Math.log,exp:Math.exp};
 function atom(){if(++steps>240)throw Error('Ekspresi terlalu panjang');if(take('(')){const x=add();if(!take(')'))throw Error('Kurung belum lengkap');return x}
  const n=s.slice(i).match(/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/);if(n){i+=n[0].length;return check(Number(n[0]))}
  const m=s.slice(i).match(/^[a-z]+/);if(m){i+=m[0].length;const name=m[0];if(name==='pi')return Math.PI;if(name==='e')return Math.E;if(name==='ans')return ans;if(!Object.hasOwn(functions,name)||!take('('))throw Error('Fungsi tidak valid');const x=add();if(!take(')'))throw Error('Kurung belum lengkap');return check(functions[name](x))}
  throw Error('Ekspresi belum lengkap');
 }
 function postfix(){let x=atom();while(true){if(take('%'))x/=100;else if(take('!')){if(x<0||x>170||!Number.isInteger(x))throw Error('Faktorial tidak valid');let f=1;for(let n=2;n<=x;n++)f*=n;x=f}else return check(x)}}
 function power(){let x=postfix();if(take('^'))x=check(Math.pow(x,unary()));return x}
 function unary(){if(take('+'))return unary();if(take('-'))return -unary();return power()}
 function mul(){let x=unary();for(;;){if(take('*'))x=check(x*unary());else if(take('/'))x=check(x/unary());else if(/^[a-z(]/.test(s.slice(i)))x=check(x*unary());else return x}}
 function add(){let x=mul();for(;;){if(take('+'))x=check(x+mul());else if(take('-'))x=check(x-mul());else return x}}
 const result=add();if(i!==s.length)throw Error('Ekspresi tidak valid');return check(result);
}
function fmt(x){return String(Number(x.toPrecision(13)))}
const getPos=k=>{try{const p=JSON.parse(localStorage.getItem(k));return p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?p:null}catch(_){return null}};
const savePos=(k,p)=>{try{localStorage.setItem(k,JSON.stringify(p))}catch(_){}};
const clamp=(v,min,max)=>Math.max(min,Math.min(v,Math.max(min,max)));
function position(el,x,y){const r=el.getBoundingClientRect(),p={x:clamp(x,8,innerWidth-r.width-8),y:clamp(y,8,innerHeight-r.height-8)};el.style.left=p.x+'px';el.style.top=p.y+'px';el.style.right='auto';el.style.bottom='auto';return p}
function draggable(handle,element,{key,update=()=>{},suppress=false}={}){
 let gesture=null,swallow=false;
 function start(e){if(e.button!==0||!e.isPrimary)return;swallow=false;const r=element.getBoundingClientRect();gesture={id:e.pointerId,sx:e.clientX,sy:e.clientY,x:r.left,y:r.top,moved:false};try{handle.setPointerCapture(e.pointerId)}catch(_){}}
 function move(e){if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.sx,dy=e.clientY-gesture.sy;if(!gesture.moved&&Math.hypot(dx,dy)<7)return;gesture.moved=true;swallow=true;const p=position(element,gesture.x+dx,gesture.y+dy);if(key)savePos(key,p);update();if(e.cancelable)e.preventDefault()}
 function end(e){if(gesture?.id!==e.pointerId)return;swallow=gesture.moved;gesture=null}
 handle.style.touchAction='none';handle.addEventListener('pointerdown',start);handle.addEventListener('pointermove',move);for(const name of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(name,end);
 if(suppress)handle.addEventListener('click',e=>{if(swallow&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();swallow=false}},true);
}
// Free two-axis resizing with mouse/touch, independent of launcher size.
function setupPanelResize(el,handles,key,{minWidth=280,minHeight=300,onCommit=()=>{}}={}){
 let saved=null,gesture=null;
 try{const v=JSON.parse(localStorage.getItem(key));if(v&&Number.isFinite(v.w)&&v.w>0&&Number.isFinite(v.h)&&v.h>0)saved=v}catch(_){}
 const bounds=()=>({w:Math.max(1,innerWidth-16),h:Math.max(1,innerHeight-16)});
 function apply(w,h){const lim=bounds();w=clamp(w,Math.min(minWidth,lim.w),lim.w);h=clamp(h,Math.min(minHeight,lim.h),lim.h);el.dataset.customSize='true';el.style.width=w+'px';el.style.height=h+'px';return {w,h}}
 function fit(){if(saved&&!gesture)apply(saved.w,saved.h)}
 function begin(e,side){if(e.button!==0||!e.isPrimary||gesture||el.hidden)return;const r=el.getBoundingClientRect();gesture={id:e.pointerId,side,x:e.clientX,y:e.clientY,l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height,moved:false};try{e.currentTarget.setPointerCapture(e.pointerId)}catch(_){}if(e.cancelable)e.preventDefault()}
 function change(g,dx,dy){const nw=g.side==='nw',lim=bounds(),maxW=Math.max(1,Math.min(lim.w,nw?g.r-8:innerWidth-g.l-8)),maxH=Math.max(1,Math.min(lim.h,nw?g.b-8:innerHeight-g.t-8)),w=clamp(g.w+(nw?-dx:dx),Math.min(minWidth,maxW),maxW),h=clamp(g.h+(nw?-dy:dy),Math.min(minHeight,maxH),maxH);
  const size=apply(w,h),r=el.getBoundingClientRect();position(el,nw?g.r-r.width:g.l,nw?g.b-r.height:g.t);return size}
 function persist(size){saved=size;savePos(key,saved);onCommit()}
 function move(e){if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(!gesture.moved&&Math.hypot(dx,dy)<2)return;gesture.moved=true;gesture.size=change(gesture,dx,dy);if(e.cancelable)e.preventDefault()}
 function end(e){if(gesture?.id!==e.pointerId)return;const g=gesture;gesture=null;if(g.moved)persist(g.size)}
 for(const handle of handles){if(!handle)continue;const side=handle.dataset.panelResize;handle.title='Tarik sudut untuk mengubah lebar dan tinggi';handle.setAttribute('aria-label',side==='nw'?'Ubah ukuran dari sudut kiri atas; gunakan tombol panah':'Ubah ukuran dari sudut kanan bawah; gunakan tombol panah');handle.addEventListener('pointerdown',e=>begin(e,side));handle.addEventListener('pointermove',move);for(const n of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(n,end);
 handle.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();const r=el.getBoundingClientRect(),step=e.shiftKey?40:10;persist(change({side,l:r.left,t:r.top,r:r.right,b:r.bottom,w:r.width,h:r.height},d[0]*step,d[1]*step))})}
 fit();return fit;
}
const style=document.createElement('style');
style.textContent='#tg2-calc,#tg2-calc-open,.v1box .v1calc{display:none!important}'+
'#tg2-sci-open[hidden],#tg2-sci[hidden]{display:none!important}'+
'#tg2-sci-open{position:fixed;left:14px;bottom:max(18px,env(safe-area-inset-bottom));z-index:2147399998;min-height:52px;padding:12px 18px;border:1px solid var(--line,#c8d7e2);border-radius:16px;background:#176b63;color:#fff;font:700 15px system-ui;box-shadow:0 8px 28px #0004;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}#tg2-sci-open:active{cursor:grabbing}'+
'#tg2-sci{position:fixed;left:14px;bottom:80px;z-index:2147399999;width:min(510px,calc(100vw - 20px));max-height:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain;box-sizing:border-box;padding:15px;background:var(--card,#fff);color:var(--ink,#142c39);border:1px solid var(--line,#c5d6df);border-radius:20px;box-shadow:0 18px 60px #0006;font-family:system-ui,sans-serif}'+
'#tg2-sci *{box-sizing:border-box}#tg2-sci .sci-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}#tg2-sci .sci-handle{flex:1;min-width:0;cursor:grab;user-select:none;touch-action:none;font-size:18px;font-weight:750;line-height:1.25;padding:7px 0}#tg2-sci .sci-handle:active{cursor:grabbing}'+
'#tg2-sci button{font:600 16px system-ui,sans-serif;cursor:pointer;touch-action:manipulation;border:1px solid var(--line,#c5d6df);border-radius:10px;background:var(--surface-2,var(--card,#f0f5f7));color:var(--ink,#142c39);min-width:0;min-height:42px;padding:6px;box-shadow:none}#tg2-sci button:active{filter:brightness(.88)}#tg2-sci button:focus-visible,#tg2-sci input:focus-visible{outline:2px solid #168e80;outline-offset:2px}'+
'#tg2-sci .sci-head button{min-width:42px}#tg2-sci .sci-screen{background:#152a36;color:#eaf9ff;padding:12px;border-radius:13px;margin-bottom:10px}#tg2-sci .sci-meta{font-size:12px;color:#a9d5da;display:flex;justify-content:space-between;gap:8px}#tg2-sci input{margin:6px 0 0;background:transparent;color:#fff;border:0;width:100%;font:600 21px system-ui;text-align:right;padding:4px;min-height:34px}#tg2-sci output{display:block;font-size:clamp(24px,6vw,38px);font-weight:800;text-align:right;overflow-wrap:anywhere;min-height:40px;font-variant-numeric:tabular-nums}#tg2-sci .sci-error{font-size:12px;color:#ffc1ac;min-height:0}'+
'#tg2-sci .sci-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:7px}#tg2-sci .sci-grid button{min-height:47px;font-size:17px}#tg2-sci .sci-grid button[data-kind=number]{font-size:23px;background:var(--card,#fff)}#tg2-sci .sci-grid button[data-kind=operator]{color:var(--indigo,#125b77);font-size:20px}#tg2-sci .sci-grid button[data-key=equals]{background:#176b63;color:white;border-color:#176b63;font-size:23px}#tg2-sci .sci-grid button[data-key=clear]{color:#bf472a}'+
'#tg2-sci details{margin-top:12px;border-top:1px solid var(--line,#ddd);padding-top:8px}#tg2-sci summary{cursor:pointer;font-weight:650;padding:6px}#tg2-sci .sci-history{display:grid;gap:5px;max-height:160px;overflow:auto}#tg2-sci .sci-history button{text-align:left;font-size:13px;overflow-wrap:anywhere}#tg2-sci .sci-hint{font-size:12px;color:var(--muted,#596873);margin:8px 0 0}'+
'@media(max-width:520px){#tg2-sci{padding:10px;left:10px;bottom:76px}#tg2-sci .sci-grid{gap:5px}#tg2-sci .sci-grid button{min-height:43px;font-size:15px}#tg2-sci .sci-grid button[data-kind=number]{font-size:20px}#tg2-sci-open{left:10px;bottom:max(12px,env(safe-area-inset-bottom));min-height:48px;padding:10px 14px}}'+
'@media(max-height:620px){#tg2-sci .sci-grid button{min-height:37px}#tg2-sci .sci-screen{padding:7px}#tg2-sci output{min-height:30px}#tg2-sci .sci-head{margin-bottom:6px}}'+
'#tg2-oren .oren-launch{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}#tg2-oren .oren-launch:active{cursor:grabbing}#tg2-oren[data-draggable] .oren-panel{position:fixed;margin:0;max-height:calc(100dvh - 16px)}';
style.textContent+=
'#tg2-sci{display:flex;flex-direction:column;overflow:hidden;container-type:inline-size;max-width:calc(100vw - 16px)}#tg2-sci .sci-head{flex:0 0 auto}#tg2-sci .sci-content{overflow:auto;overscroll-behavior:contain;min-height:0;flex:1 1 auto;padding:2px}'+
'#tg2-sci .sci-resize-footer,#tg2-oren .oren-resize-footer{display:flex;justify-content:flex-end;align-items:center;flex:0 0 auto;min-height:28px;padding:0 1px}'+
'#tg2-sci [data-panel-resize],#tg2-oren [data-panel-resize]{touch-action:none;user-select:none;-webkit-user-select:none;cursor:nwse-resize;flex:0 0 auto;width:36px;min-width:36px;height:34px;min-height:34px;padding:0;line-height:1;font-size:22px;border-radius:8px;display:grid;place-items:center}'+
'#tg2-sci [data-panel-resize=se],#tg2-oren [data-panel-resize=se]{font-size:23px;align-self:flex-end;border:1px solid var(--line,#c5d6df);color:var(--ink,#15283b);background:var(--card,#fff)}'+
'#tg2-oren .oren-header [data-panel-resize=nw]{margin-left:0;color:white}#tg2-oren .oren-header [data-close]{margin-left:auto;flex-shrink:0}'+
'#tg2-oren[data-draggable] .oren-panel{box-sizing:border-box;container-type:inline-size;max-width:calc(100vw - 16px)}'+
// Explicitly sized calculator: keys fill all remaining space in nine flexible rows.
'#tg2-sci[data-custom-size]{container-type:size}#tg2-sci[data-custom-size] .sci-content{display:flex;flex-direction:column}'+
'#tg2-sci[data-custom-size] .sci-content>.sci-screen,#tg2-sci[data-custom-size] .sci-content>.sci-hint,#tg2-sci[data-custom-size] .sci-content>details{flex:0 0 auto}'+
'#tg2-sci[data-custom-size] .sci-grid{--sci-gap:clamp(3px,min(1.25cqw,1.25cqh),12px);gap:var(--sci-gap);flex:1 1 0;min-height:calc(252px + 8 * var(--sci-gap));grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:repeat(9,minmax(28px,1fr));container-type:size}'+
'#tg2-sci[data-custom-size] .sci-grid button{min-height:0;min-width:0;height:100%;width:100%;padding:clamp(2px,.65cqw,8px);border-radius:clamp(5px,1.8cqw,14px);font-size:clamp(11px,min(4.1cqw,5.1cqh),36px);line-height:1.05;white-space:nowrap;overflow:hidden}'+
'#tg2-sci[data-custom-size] .sci-grid button[data-kind=operator]{font-size:clamp(13px,min(4.8cqw,5.8cqh),40px)}#tg2-sci[data-custom-size] .sci-grid button[data-kind=number],#tg2-sci[data-custom-size] .sci-grid button[data-key=equals]{font-size:clamp(15px,min(5.2cqw,6.2cqh),46px)}'+
'#tg2-sci[data-custom-size] .sci-screen{padding:clamp(5px,1.4cqh,16px);margin-bottom:clamp(5px,1.2cqh,12px)}#tg2-sci[data-custom-size] .sci-meta{font-size:clamp(10px,min(2.7cqw,2.4cqh),15px)}'+
'#tg2-sci[data-custom-size] input{font-size:clamp(16px,min(4.6cqw,4.2cqh),35px);min-height:24px;margin-top:clamp(2px,.8cqh,6px)}#tg2-sci[data-custom-size] output{font-size:clamp(20px,min(7cqw,6cqh),56px);min-height:0;line-height:1.15}'+
'#tg2-sci[data-custom-size] .sci-hint{font-size:clamp(10px,min(2.7cqw,2cqh),13px);margin-top:clamp(4px,1cqh,8px)}#tg2-sci[data-custom-size] details{margin-top:clamp(4px,1cqh,12px);padding-top:4px}'+
'#tg2-oren .oren-panel[data-custom-size] .oren-message{font-size:clamp(14px,3.6cqw,20px)}#tg2-oren .oren-panel[data-custom-size] .oren-entry strong{font-size:clamp(18px,4.6cqw,26px)}'+
'@media(max-width:520px){#tg2-oren .oren-header{gap:5px;padding:8px}#tg2-oren .oren-header>div{min-width:0}#tg2-sci .sci-head{gap:5px}#tg2-sci .sci-head button{min-width:36px}#tg2-sci [data-panel-resize],#tg2-oren [data-panel-resize]{width:38px;min-width:38px;height:38px;min-height:38px}}';
document.head.append(style);
const launch=document.createElement('button');launch.id='tg2-sci-open';launch.type='button';launch.hidden=true;launch.textContent='▦ Kalkulator';launch.title='Ketuk untuk membuka, geser untuk memindahkan';launch.setAttribute('aria-expanded','false');launch.setAttribute('aria-controls','tg2-sci');
const panel=document.createElement('section');panel.id='tg2-sci';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Kalkulator scientific');
panel.innerHTML='<div class="sci-head"><button type="button" data-panel-resize="nw">◤</button><div class="sci-handle" title="Geser kalkulator">⠿ Scientific</div><button type="button" data-copy title="Salin hasil">⧉</button><button type="button" data-close aria-label="Tutup kalkulator">×</button></div><div class="sci-content"><div class="sci-screen"><div class="sci-meta"><span data-angle>DEG</span><span data-memory>M: 0</span></div><input autocomplete="off" spellcheck="false" aria-label="Ekspresi hitungan" maxlength="240" placeholder="0"><output aria-live="polite">0</output><div class="sci-error" role="status"></div></div><div class="sci-grid"></div><p class="sci-hint">Persen: 20% = 0,2 · DEG/RAD untuk trigonometri</p><details><summary>Riwayat hitungan</summary><div class="sci-history"></div><button type="button" data-clearhistory>Hapus riwayat</button></details></div><div class="sci-resize-footer"><button type="button" data-panel-resize="se">◢</button></div>';
document.body.append(launch,panel);
const $=s=>panel.querySelector(s),input=$('input'),out=$('output'),grid=$('.sci-grid'),error=$('.sci-error'),history=$('.sci-history');
let degrees=true,memory=0,ans=0,rows=[],justEvaluated=false;
const keys=[['MC','mc'],['MR','mr'],['M+','mplus'],['M−','mminus'],['DEG','angle'],['sin','sin('],['cos','cos('],['tan','tan('],['log','log('],['ln','ln('],['sin⁻¹','asin('],['cos⁻¹','acos('],['tan⁻¹','atan('],['eˣ','exp('],['|x|','abs('],['√','sqrt('],['x²','^2'],['xʸ','^'],['1/x','reciprocal'],['x!','!'],['(', '('],[')',')'],['π','π'],['e','e'],['Ans','ans'],['7','7'],['8','8'],['9','9'],['÷','÷'],['DEL','del'],['4','4'],['5','5'],['6','6'],['×','×'],['%','%'],['1','1'],['2','2'],['3','3'],['−','−'],['±','neg'],['AC','clear'],['0','0'],['.','.'],['+','+'],['=','equals']];
for(const [label,key] of keys){const b=document.createElement('button');b.type='button';b.dataset.key=key;b.textContent=label;b.dataset.kind=/^\d$/.test(key)||key==='.'?'number':['+','−','×','÷','%','^'].includes(key)?'operator':'function';grid.append(b)}
function current(){return calculate(input.value,degrees,ans)}
function renderHistory(){history.replaceChildren();if(!rows.length){const e=document.createElement('small');e.textContent='Belum ada hitungan';history.append(e)}for(const row of rows){const b=document.createElement('button');b.type='button';b.textContent=row.exp+' = '+row.result+' ('+row.angle+')';b.onclick=()=>{input.value=row.result;degrees=row.angle==='DEG';updateAngle();preview();justEvaluated=false;input.focus()};history.append(b)}$('[data-clearhistory]').hidden=!rows.length}
function preview(){error.textContent='';if(!input.value.trim()){out.textContent='0';return}try{out.textContent=fmt(current())}catch(_){out.textContent='—'}}
function updateAngle(){$('[data-angle]').textContent=degrees?'DEG':'RAD';$('[data-key=angle]').textContent=degrees?'DEG':'RAD'}
function updateMemory(){$('[data-memory]').textContent='M: '+fmt(memory)}
function insert(v){if(justEvaluated){if(/^[+−×÷^%!]/.test(v))input.value=fmt(ans);else input.value='';input.setSelectionRange(input.value.length,input.value.length);justEvaluated=false}const a=input.selectionStart??input.value.length,b=input.selectionEnd??a;if(input.value.length-(b-a)+v.length>240)return;input.setRangeText(v,a,b,'end');preview()}
function evaluate(){try{const exp=input.value.trim(),x=current();ans=x;out.textContent=fmt(x);error.textContent='';justEvaluated=true;const row={exp,result:fmt(x),angle:degrees?'DEG':'RAD'};if(!rows.length||JSON.stringify(rows[0])!==JSON.stringify(row))rows=[row,...rows].slice(0,30);renderHistory()}catch(e){error.textContent=e.message;out.textContent='—'}}
grid.addEventListener('pointerdown',e=>{if(e.target.closest('button'))e.preventDefault()});
grid.addEventListener('click',e=>{const k=e.target.closest('button')?.dataset.key;if(!k)return;error.textContent='';try{
 if(k==='equals'){evaluate();return}if(k==='angle'){degrees=!degrees;updateAngle();preview();return}
 if(k==='mc'){memory=0;updateMemory();return}if(k==='mr'){insert('('+fmt(memory)+')');return}
 if(k==='mplus'||k==='mminus'){const n=memory+(k==='mplus'?1:-1)*current();if(!Number.isFinite(n))throw Error('Memori melebihi batas');memory=n;updateMemory();return}
 if(k==='clear'){input.value='';justEvaluated=false;preview();return}
 if(k==='del'){justEvaluated=false;const a=input.selectionStart,b=input.selectionEnd;input.setRangeText('',a===b?Math.max(0,a-1):a,b,'end');preview();return}
 if(k==='neg'||k==='reciprocal'){if(input.value.trim()){input.value=(k==='neg'?'-(':'1/(')+input.value+')';justEvaluated=false;preview()}else insert(k==='neg'?'-':'1/(');return}
 insert(k)
 }catch(e){error.textContent=e.message}});
input.addEventListener('input',()=>{justEvaluated=false;preview()});input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();evaluate()}});
$('[data-clearhistory]').onclick=()=>{rows=[];renderHistory()};
$('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(fmt(current()));error.textContent='Hasil disalin'}catch(_){error.textContent='Hasil belum bisa disalin'}};
function setOpen(yes){panel.hidden=!yes;launch.setAttribute('aria-expanded',String(yes));if(yes){fitCalc();const p=getPos('tg2-scientific-pos-v1');if(p)position(panel,p.x,p.y);else {const r=panel.getBoundingClientRect();position(panel,r.left,r.top)}}}
launch.onclick=()=>setOpen(panel.hidden);$('[data-close]').onclick=()=>{setOpen(false);launch.focus()};panel.addEventListener('keydown',e=>{if(e.key==='Escape'){setOpen(false);launch.focus()}});
draggable($('.sci-handle'),panel,{key:'tg2-scientific-pos-v1'});
const fitCalc=setupPanelResize(panel,panel.querySelectorAll('[data-panel-resize]'),'tg2-scientific-dimensions-v1',{minWidth:270,minHeight:240,onCommit:()=>{const r=panel.getBoundingClientRect();savePos('tg2-scientific-pos-v1',{x:r.left,y:r.top})}});

const launchKey='tg2-scientific-launch-v1';
function restoreLaunch(){if(launch.hidden)return;const p=getPos(launchKey);if(p)position(launch,p.x,p.y)}
draggable(launch,launch,{key:launchKey,suppress:true});
function activeExam(){
 if(!document.documentElement.classList.contains('tg2-signed-in'))return false;
 const wrap=document.querySelector('.wrap'),tab=wrap?.querySelector('nav [aria-selected="true"]')?.dataset.tab;
 if(!wrap||wrap.classList.contains('home'))return false;
 if(tab==='bab'){try{return typeof bab!=='undefined'&&bab.mode==='q'}catch(_){return false}}
 if(tab==='exam'){try{return typeof exam!=='undefined'&&exam.mode==='q'&&!exam.submitted}catch(_){return false}}
 if(tab==='v1-public'||tab==='v1-private')return !!document.getElementById(tab)?.querySelector('.v1calc');
 return false;
}
let lastSigned=false,queued=false;
function sync(){queued=false;watchTargets();const signed=document.documentElement.classList.contains('tg2-signed-in');if(lastSigned&&!signed){input.value='';memory=ans=0;rows=[];justEvaluated=false;renderHistory();preview();updateMemory()}lastSigned=signed;const visible=activeExam(),wasHidden=launch.hidden;launch.hidden=!visible;if(visible&&wasHidden)restoreLaunch();if(!visible&&!panel.hidden)setOpen(false);mountOren()}
function queue(){if(!queued){queued=true;queueMicrotask(sync)}}
document.addEventListener('tg2-exam-state',queue);
const observer=new MutationObserver(queue);
observer.observe(document.body,{childList:true});
observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
const watched=new WeakSet();
function watch(el,options){if(el&&!watched.has(el)){watched.add(el);observer.observe(el,options)}}
function watchTargets(){const wrap=document.querySelector('.wrap');watch(wrap,{attributes:true,attributeFilter:['class']});watch(wrap?.querySelector('nav'),{childList:true,subtree:true,attributes:true,attributeFilter:['aria-selected']});watch(wrap?.querySelector('main'),{childList:true});for(const id of ['babBox','examBox','v1-public','v1-private'])watch(document.getElementById(id),{childList:true,subtree:id.startsWith('v1')});for(const box of document.querySelectorAll('.v1box'))watch(box,{childList:true})}
let oren=null,adjustOren=()=>{};
function mountOren(){const root=document.getElementById('tg2-oren'),button=root?.querySelector('.oren-launch'),p=root?.querySelector('.oren-panel');if(!root||!button||!p||root===oren)return;oren=root;root.dataset.draggable='true';root.style.width='max-content';const key='tg2-oren-position-v1';let last=getPos(key);
 let fitChat=()=>{};
 function adjust(){if(root.hidden)return;fitChat();const r=button.getBoundingClientRect();if(last){last=position(root,last.x,last.y)}const b=button.getBoundingClientRect();if(!p.hidden){const pr=p.getBoundingClientRect(),x=b.left+b.width/2-pr.width/2,above=b.top-pr.height-10,below=b.bottom+10;position(p,x,above>=8?above:below+pr.height<=innerHeight-8?below:clamp(above,8,innerHeight-pr.height-8))}}
 const header=p.querySelector('.oren-header'),close=header?.querySelector('[data-close]');
 if(header&&close){const nw=document.createElement('button'),se=document.createElement('button'),footer=document.createElement('div');nw.type=se.type='button';nw.dataset.panelResize='nw';se.dataset.panelResize='se';nw.textContent='◤';se.textContent='◢';header.prepend(nw);footer.className='oren-resize-footer';footer.append(se);p.append(footer);fitChat=setupPanelResize(p,[nw,se],'tg2-oren-dimensions-v1',{minWidth:270,minHeight:360})}
 adjustOren=()=>{last=getPos(key)||last;adjust()};draggable(button,root,{key,suppress:true,update:()=>{last=getPos(key)||{x:root.getBoundingClientRect().left,y:root.getBoundingClientRect().top};adjust()}});new MutationObserver(adjustOren).observe(p,{attributes:true,attributeFilter:['hidden']});new MutationObserver(adjustOren).observe(root,{attributes:true,attributeFilter:['hidden']});adjust();
}
function resize(){restoreLaunch();fitCalc();if(!panel.hidden){const r=panel.getBoundingClientRect();position(panel,r.left,r.top)}adjustOren()}
$('details').addEventListener('toggle',resize);window.addEventListener('resize',resize);window.visualViewport?.addEventListener('resize',resize);
renderHistory();preview();updateAngle();updateMemory();sync();
})();