(async function(){
'use strict';
const nativeStorage=(()=>{try{return window.localStorage}catch{return null}})(), authBox=document.getElementById('tg2-auth'),form=document.getElementById('tg2-auth-form'),email=document.getElementById('auth-email'),pass=document.getElementById('auth-password'),submit=document.getElementById('auth-submit'),status=document.getElementById('auth-status'),userbar=document.getElementById('tg2-userbar'),syncStatus=document.getElementById('tg2-sync-status');
const allowed=['tg2pages','ota_exam_history_v2','tg2_marker_v1','tg2_language','tg2_theme'];
const conf=window.TG2_AUTH_CONFIG||{};
let mode=/(?:^|[&#])type=recovery(?:&|$)/.test(location.hash)?'recovery':'login',client,uid=null,started=false,loading=false,submitting=false,booting=true,materialFailed=false,dirty={},state={},debounce,flushing=false;
function setStatus(t){status.textContent=t}
function busy(on){
 submit.disabled=on;email.disabled=on;pass.disabled=on;
 for(const id of ['auth-signup','auth-forgot','auth-back','auth-show-password']){const el=document.getElementById(id);if(el)el.disabled=on;}
 form.setAttribute('aria-busy',String(on));
}
function authMessage(err){
 const code=err?.code||'', n=Number(err?.status||0), msg=String(err?.message||'');
 if(code==='invalid_credentials'||/invalid login credentials/i.test(msg))return 'Email atau password tidak sesuai. Periksa kembali.';
 if(code==='email_not_confirmed')return 'Email belum diverifikasi. Periksa tautan verifikasi di email.';
 if(code==='over_request_rate_limit'||code==='over_email_send_rate_limit'||n===429)return 'Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.';
 if(code==='refresh_token_not_found'||code==='refresh_token_already_used'||code==='bad_jwt'||code==='session_not_found'||n===401||n===403)return 'Sesi sudah kedaluwarsa. Masuk lagi dengan email dan password.';
 if(n>=500||!n||err?.name==='AuthRetryableFetchError'||/fetch|network|timeout/i.test(msg))return 'Koneksi ke layanan akun terganggu. Coba lagi saat koneksi stabil.';
 return 'Permintaan akun gagal. Coba lagi. Jika berulang, hubungi pengelola.';
}
function safeGet(k){try{return nativeStorage.getItem(k)}catch{return null}}
function safeSet(k,v){try{nativeStorage.setItem(k,v)}catch{}}
function safeRemove(k){try{nativeStorage.removeItem(k)}catch{}}
function readJSON(k){try{const v=JSON.parse(safeGet(k)||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}}
function cacheKey(){return 'tg2-account-cache:'+uid}
function dirtyKey(){return 'tg2-account-pending:'+uid}
function persist(){safeSet(cacheKey(),JSON.stringify(state));safeSet(dirtyKey(),JSON.stringify(dirty))}
function schedule(){clearTimeout(debounce);debounce=setTimeout(flush,500);syncStatus.textContent='Menyimpan…'}
function update(k,v){if(!allowed.includes(k))return; if(v===null)delete state[k];else state[k]=String(v);dirty[k]=v===null?null:String(v);persist();schedule()}
async function flush(){
 if(!uid||flushing||!Object.keys(dirty).length)return;
 flushing=true;const batch={...dirty};
 try{
  for(const [k,v] of Object.entries(batch)){
   let res;
   if(v===null)res=await client.from('tg2_user_state').delete().eq('user_id',uid).eq('state_key',k);
   else res=await client.from('tg2_user_state').upsert({user_id:uid,state_key:k,state_value:v,updated_at:new Date().toISOString()},{onConflict:'user_id,state_key'});
   if(res.error)throw res.error;
   if(dirty[k]===v)delete dirty[k];persist();
  }
  syncStatus.textContent=Object.keys(dirty).length?'Menyimpan…':'Tersinkron';
 }catch(_){syncStatus.textContent='Offline / sync tertunda';}
 finally{flushing=false;if(Object.keys(dirty).length)debounce=setTimeout(flush,12000)}
}
function activateStorage(){
 const api={getItem:k=>allowed.includes(k)?state[k]??null:null,setItem:(k,v)=>update(k,v),removeItem:k=>update(k,null)};
 window.tg2Storage=new Proxy(api,{get(t,k){return Object.hasOwn(t,k)?t[k]:t.getItem(k)},set(t,k,v){t.setItem(k,v);return true}});
}
// Material release is server-protected; no public HTML fallback.
const MATERIAL_RELEASE='20261227-layout1', MATERIAL_PARTS=23, MATERIAL_IMAGES=43;
const imagePromises=new Map();
let imageObserver, imageMutations;
function loadImage(id){
 if(!imagePromises.has(id)){
  const task=(async()=>{const {data,error}=await client.from('tg2_material_release').select('body').eq('release',MATERIAL_RELEASE).eq('kind','image').eq('part',id).single();
   if(error||!/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data?.body||''))throw Error('Gambar tidak tersedia');
   return data.body;})();
  imagePromises.set(id,task);task.catch(()=>imagePromises.delete(id));
 }
 return imagePromises.get(id);
}
function observeProtectedImages(){
 const seen=new WeakSet();
 const show=async img=>{if(!img.isConnected)return;const id=Number((img.dataset.tg2Image||'').split(':')[1]);if(!Number.isInteger(id)||id<1||id>MATERIAL_IMAGES)return;
  try{img.src=await loadImage(id);img.style.removeProperty('min-height');}
  catch(_){img.alt='Gambar belum dimuat — ketuk untuk mencoba lagi';img.addEventListener('click',()=>show(img),{once:true});}
 };
 imageObserver=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){imageObserver.unobserve(e.target);show(e.target)}},{rootMargin:'240px'}):null;
 const scan=()=>{for(const img of document.querySelectorAll('img[data-tg2-image]'))if(!seen.has(img)){seen.add(img);img.style.minHeight='64px';if(imageObserver)imageObserver.observe(img);else show(img);}};
 imageMutations=new MutationObserver(records=>{
  for(const record of records)for(const node of record.addedNodes){
   if(node.nodeType===1&&(node.matches('img[data-tg2-image]')||node.querySelector('img[data-tg2-image]'))){scan();return;}
  }
 });imageMutations.observe(document.getElementById('matBox')||document.body,{childList:true,subtree:true});scan();
}

function installMaterialTap(){
 const box=document.getElementById('matBox');
 if(!box||box.dataset.wordTapReady)return;
 box.dataset.wordTapReady='1';
 const style=document.createElement('style');
 style.textContent=`
 #matBox .tg2-tap-source{outline:2px solid #0d9488;outline-offset:2px;border-radius:3px;background:rgba(45,212,191,.18)}
 #matBox .tg2-tap-hit{background:#fde68a!important;color:#422006!important;box-shadow:0 2px 0 #d97706;border-radius:1px}
 #matBox .tg2-tap-result{position:sticky;top:6px;z-index:25;display:grid;gap:6px;padding:10px 12px;margin:6px 0 12px;background:var(--card,#fff);color:var(--ink,#152c2a);border:1px solid #0d9488;border-left:4px solid #0d9488;border-radius:10px;box-shadow:0 4px 14px #0002}
 #matBox .tg2-tap-result strong{font-size:1.02rem;overflow-wrap:anywhere}
 #matBox .tg2-tap-result small{font-size:.77rem;color:var(--muted,#666)}
 #matBox .tg2-tap-actions{display:flex;flex-wrap:wrap;gap:8px}
 #matBox .tg2-tap-actions button{font:inherit;font-size:.8rem;min-height:34px;padding:4px 10px;border:1px solid var(--line,#bbb);background:var(--card,#fff);color:var(--ink,#152c2a);border-radius:7px;touch-action:manipulation}
 #matBox ::highlight(tg2-word-translation){background:#fde68a;color:#422006}
 @media(max-width:900px){#matBox:not(.tg2-drawing) .mtext .w,#matBox:not(.tg2-drawing) .mtext .rb,#matBox:not(.tg2-drawing) .mtext .tg2-mark-char{cursor:pointer;touch-action:manipulation}}
 `;
 document.head.append(style);
 const mobile=()=>matchMedia('(max-width: 900px), (pointer: coarse)').matches;
 const clean=s=>String(s||'').trim();
 const normalize=s=>clean(s).normalize('NFKC').toLocaleLowerCase('id');
 const jpTest=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/u;
 const letter=/[\p{L}\p{N}]/u;
 const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
 let origin=null, panel=null, dictionary=null, gesture=null, pageWords=null, pageNumber=null;
 function clear(){
  for(const el of box.querySelectorAll('.tg2-tap-source,.tg2-tap-hit'))el.classList.remove('tg2-tap-source','tg2-tap-hit');
  if(window.CSS?.highlights)CSS.highlights.delete('tg2-word-translation');
  panel?.remove();panel=null;origin=null;
 }
 function collect(root,exclude=''){
  const nodes=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let text='',node;
  while(node=walker.nextNode()){
   if(exclude&&node.parentElement.closest(exclude))continue;
   if(!node.nodeValue)continue;
   const start=text.length;text+=node.nodeValue;nodes.push({node,start,end:text.length});
  }
  return {text,nodes};
 }
 function wordText(el){return clean(collect(el,'.am,.hr,rt,rp,svg').text)}
 function getDictionary(){
  if(dictionary)return dictionary;
  dictionary=new Map();
  for(const v of [...VOCAB,...EVX]){
   if(!v?.jp||!v.id)continue;
   const key=clean(v.jp).normalize('NFKC');
   if(key&&!dictionary.has(key))dictionary.set(key,v);
  }
  return dictionary;
 }
 function available(word){
  const key=word.normalize('NFKC');
  if(pageNumber!==mat.p){pageNumber=mat.p;pageWords=new Map();for(const i of MATERI[mat.p-1]?.v||[]){const v=gv(i);if(v?.jp&&v.id)pageWords.set(v.jp.normalize('NFKC'),v)}}
  return pageWords.get(key)||getDictionary().get(key);
 }
 function rawWord(target){
  const block=target.closest('p,td,th,.fr,.fq,.fm,.fx')||target.closest('.mtext');
  const char=target.closest('.tg2-mark-char');
  if(!block||!char)return null;
  const data=collect(block,'.am,.hr,rt,rp,svg');
  const inner=data.nodes.find(n=>char.contains(n.node));if(!inner)return null;
  const i=inner.start;
  if(!jpTest.test(data.text[i]||''))return null;
  // Prefer a lexical segment containing the tap; search the existing dictionary for longer compound words.
  let start=i,end=i+1;
  if(seg){const part=seg.segment(data.text).containing(i);if(part){start=part.index;end=start+part.segment.length}}
  let term=data.text.slice(start,end),entry=available(term);
  if(!entry){
   const min=Math.max(0,i-20),max=Math.min(data.text.length,i+21);
   let found=null;
   for(let a=min;a<=i;a++){
    if(a<i&&!jpTest.test(data.text[a]))continue;
    for(let b=i+1;b<=max;b++){
     if(b-a<2||found&&b-a<=found.word.length)continue;
     const word=data.text.slice(a,b);
     if(!/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー・]+$/u.test(word))continue;
     const v=available(word);if(v)found={word,v,a,b};
    }
   }
   if(found){term=found.word;entry=found.v;start=found.a;end=found.b}
  }
  if(!entry&&term.length===1)entry=available(term);
  return {word:term,gloss:entry?meaning(entry.id):'',elements:data.nodes.filter(n=>n.end>start&&n.start<end).map(n=>n.node.parentElement.closest('.tg2-mark-char')||n.node.parentElement)};
 }
 function tapped(target){
  const w=target.closest('.w');
  if(w){
   const word=wordText(w.querySelector('.wb')||w),gloss=clean(w.querySelector('.am')?.textContent);
   if(word&&jpTest.test(word))return {word,gloss:gloss||(available(word)?.id?meaning(available(word).id):''),elements:[w]};
  }
  return rawWord(target);
 }
 function variants(gloss){
  const g=normalize(gloss);if(!g)return [];
  const base=g.replace(/\s*\([^)]*\)\s*/g,' ').trim();
  return [...new Set([g,base,...base.split(/\s*(?:\/|;)\s*/)])].filter(x=>x.length>=2);
 }
 function occurrences(text,terms){
  // Preserve character offsets in the actual displayed translation, including spaces and punctuation.
  const lower=text.toLocaleLowerCase('id'),hits=[];
  for(const term of terms){
   let start=0,index;
   while((index=lower.indexOf(term,start))!==-1){
    const end=index+term.length;start=end;
    if((index>0&&letter.test(lower[index-1])&&letter.test(term[0]))||(end<lower.length&&letter.test(lower[end])&&letter.test(term.at(-1))))continue;
    if(!hits.some(x=>x.start===index&&x.end===end))hits.push({start:index,end});
   }
   if(hits.length)break; // prefer the full gloss to a shortened alternative
  }
  return hits;
 }
 function markTranslation(data,hit){
  const ranges=[];let first=null;
  for(const n of data.nodes){
   if(n.end<=hit.start||n.start>=hit.end)continue;
   const el=n.node.parentElement.closest('.tg2-mark-char,.tg2-mark-gap');
   if(el){el.classList.add('tg2-tap-hit');first||=el}
   else if(window.CSS?.highlights&&typeof Highlight==='function'){
    const r=document.createRange();r.setStart(n.node,Math.max(0,hit.start-n.start));r.setEnd(n.node,Math.min(n.end,hit.end)-n.start);ranges.push(r);first||=n.node.parentElement;
   }
  }
  if(ranges.length){
   let record=CSS.highlights.get('tg2-word-translation');if(!record){record=new Highlight();CSS.highlights.set('tg2-word-translation',record)}
   for(const r of ranges)record.add(r);
  }
  return first;
 }
 function show(target){
  if(!mobile()||box.classList.contains('tg2-drawing')||box.classList.contains('tg2-material-no-translation')||LANG==='ja')return;
  const tr=box.querySelector('.mtr'),main=box.querySelector('.mtext');
  if(!tr||!main||!main.contains(target))return;
  const selected=tapped(target);if(!selected?.word)return;
  clear();origin=selected.elements.find(el=>el.isConnected)||target;
  for(const el of new Set(selected.elements))el.classList.add('tg2-tap-source');
  tr.open=true;
  const terms=variants(selected.gloss);
  const local=target.closest('p,td,th,.fr,.fq,.fm,.fx')||main;
  const context=[...new Set([...local.querySelectorAll('.w .am')].map(el=>normalize(el.textContent)).filter(s=>s.length>=4&&!terms.includes(s)))];
  const matches=[];
  const sourceRow=target.closest('.mtext > .tg2-sentence');
  const rowId=sourceRow?.style.getPropertyValue('--sentence');
  const paired=rowId?[...tr.children].find(el=>el.style.getPropertyValue('--sentence')===rowId):null;
  const searchRows=paired?(paired.matches('p')?[paired]:paired.querySelectorAll('p')):tr.querySelectorAll('p');
  for(const p of searchRows){
   const data=collect(p),hits=occurrences(data.text,terms);if(!hits.length)continue;
   const score=context.reduce((sum,g)=>sum+(occurrences(data.text,[g]).length?1:0),0);
   matches.push({p,data,hits,score});
  }
  matches.sort((a,b)=>b.score-a.score);
  const best=matches[0],tied=best?matches.filter(m=>m.score===best.score):[];
  let first=null,hitCount=0;
  for(const m of tied)for(const hit of m.hits){const mark=markTranslation(m.data,hit);first||=mark;hitCount++}
  panel=document.createElement('div');panel.className='tg2-tap-result';panel.setAttribute('role','status');
  const title=document.createElement('strong');title.textContent=selected.word+' — '+(selected.gloss||'Arti kata belum tersedia');
  const status=document.createElement('small');
  status.textContent=!selected.gloss?'Belum ada padanan kosakata pada materi ini.':!hitCount?'Arti dari kosakata materi; padanan persis tidak ditemukan di terjemahan.':hitCount>1?'Beberapa padanan ditemukan dan disorot.':'Padanan di terjemahan disorot.';
  const actions=document.createElement('div');actions.className='tg2-tap-actions';
  const back=document.createElement('button');back.type='button';back.textContent='↑ Kembali ke kata Jepang';
  back.addEventListener('click',()=>{const el=origin;clear();el?.scrollIntoView({behavior:'smooth',block:'center',inline:'nearest'})});
  const close=document.createElement('button');close.type='button';close.textContent='Tutup';close.addEventListener('click',clear);
  actions.append(back,close);panel.append(title,status,actions);
  const before=best?.p||paired||tr.querySelector('p');
  if(paired)before.prepend(panel);else if(before)before.before(panel);else tr.append(panel);
  requestAnimationFrame(()=>{(first||panel)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center',inline:'nearest'})});
 }
 // Native scrolling and the existing saved stabilo must not trigger word lookup.
 box.addEventListener('pointerdown',e=>{gesture={x:e.clientX,y:e.clientY,moved:false};},{passive:true});
 box.addEventListener('pointermove',e=>{if(gesture&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>9)gesture.moved=true;},{passive:true});
 box.addEventListener('pointercancel',()=>{if(gesture)gesture.moved=true;},{passive:true});
 box.addEventListener('click',e=>{
  if(e.target.closest('.mtext')&&!gesture?.moved&&!window.getSelection()?.toString())show(e.target);
  gesture=null;
 });
 const original=renderMateri;
 renderMateri=function(...args){clear();return original.apply(this,args)};
}

// Narrow compatibility fixes for the immutable 20261227-layout1 teaching bundle.
// Skip unmatched fragments. All changes below are tied to this release.
function prepareStudyCode(code){
 if(MATERIAL_RELEASE!=='20261227-layout1')return code;
 const changes=[
["<p class=\"prompt\">${cur.rubyQ||esc(cur.q)}${trq('b'+bab.ch,cur)}</p>${cur.fig?`<div class=\"qfig\">${cur.fig}</div>`:''}","<p class=\"prompt\">${cur.rubyQ||esc(cur.q)}${trq('b'+bab.ch,cur)}</p>${cur.fig?`<div class=\"qfig\">${cur.fig}</div>`:''}${window.tg2ExamLiveReference(bab.chatMode,bab.referenceMode,()=>tg2ReferenceHTML(cur,bab.ch))}"],
["<p class=\"prompt\">${esc(cur.q)}${trq('u'+exam.no,cur)}</p>${cur.fig?`<div class=\"qfig\">${cur.fig}</div>`:''}<div class=\"opts\">","<p class=\"prompt\">${esc(cur.q)}${trq('u'+exam.no,cur)}</p>${cur.fig?`<div class=\"qfig\">${cur.fig}</div>`:''}${window.tg2ExamLiveReference(exam.chatMode,exam.referenceMode,()=>tg2ReferenceHTML(cur,cur.bab))}<div class=\"opts\">"],
["<div class=\"exam-actions\"><button class=\"btn\" data-bab=\"${bab.ch}\">","<details class=\"tg2-bab-refs\"><summary>${lx('Referensi materi semua soal','Referensi materi kabeh soal','全問題の教材参照')}</summary>${bab.list.map((q,i)=>`<div class=\"review-item\"><p><strong>${i+1}. ${esc(q.q)}</strong></p>${tg2ReferenceHTML(q,bab.ch)}</div>`).join('')}</details><div class=\"exam-actions\"><button class=\"btn\" data-bab=\"${bab.ch}\">"],
["button.textContent=lx('← Kembali ke pembahasan','← Bali neng andharan','← 解説に戻る');","button.textContent=go.closest('[data-tg2-live-reference]')?lx('← Kembali ke soal','← Bali neng soal','← 問題に戻る'):lx('← Kembali ke pembahasan','← Bali neng andharan','← 解説に戻る');"],
 ["function startBab(ch){","function startBab(ch){window.tg2ChooseExamChat((mode,refs)=>startBabWithChat(ch,mode,refs));}\nfunction startBabWithChat(ch,mode,refs){\n  bab.chatMode=mode;bab.referenceMode=window.tg2ExamReferenceAllowed(mode,refs);"],
 ["bab.ch=ch; bab.mode='q';","bab.ch=ch; bab.mode='q';window.tg2ExamChatNotify();"],
 ["bab.mode='menu';","bab.mode='menu';window.tg2ExamChatNotify();"],
 ["bab.mode='done';","bab.mode='done';window.tg2ExamChatNotify();"],
 ["<button class=\"chip\" type=\"button\" data-act=\"menu-bab\">","${window.tg2ExamChatBadge(bab.chatMode,bab.referenceMode)}<button class=\"chip\" type=\"button\" data-act=\"menu-bab\">"],
 ["function startExam(n){","function startExam(n){window.tg2ChooseExamChat((mode,refs)=>startExamWithChat(n,mode,refs));}\nfunction startExamWithChat(n,mode,refs){\n  exam.chatMode=mode;exam.referenceMode=window.tg2ExamReferenceAllowed(mode,refs);"],
 ["exam.started=true;\n  renderExam();","exam.started=true;window.tg2ExamChatNotify();\n  renderExam();"],
 ["stopExamClock();exam.mode='menu';","stopExamClock();exam.mode='menu';window.tg2ExamChatNotify();"],
 ["exam.submitted=true;exam.mode='done';","exam.submitted=true;exam.mode='done';window.tg2ExamChatNotify();"],
 ["exam.submitted=true;exam.studyMode=true;","exam.submitted=true;exam.studyMode=true;window.tg2ExamChatNotify();"],
 ["<div class=\"timer\" id=\"examTimer\">","${window.tg2ExamChatBadge(exam.chatMode,exam.referenceMode)}<div class=\"timer\" id=\"examTimer\">"],
 [
  "window.tg2NewExamBank({UJIAN,SOAL_BANK,TR,JV_BY_Q,VOCAB});",
  "// Recover legacy translations before generated banks reuse keys 41–50.\nfor(let pack=11;pack<=20;pack++)for(const item of UJIAN[pack]||[]){\n const k='u'+pack+'-'+item.id, old=TR['u'+(pack+30)+'-'+item.id];\n if(!TR[k]&&old?.q&&old.o?.length===item.o.length&&old.o.every(Boolean))TR[k]=old;\n}\nconst tg2Readings={'仕掛品':'しかけひん','動燃費':'どうねんひ','手指':'てゆび','パレート図':'パレートず','健康チェックリスト':'けんこうチェックリスト','ウェルシュ菌':'ウェルシュきん','バイオテロ法':'バイオテロほう','プラスチック新法':'プラスチックしんぽう'};\nfor(const v of VOCAB)if(Object.hasOwn(tg2Readings,v.jp))v.y=tg2Readings[v.jp];\nwindow.tg2NewExamBank({UJIAN,SOAL_BANK,TR,JV_BY_Q,VOCAB});\n{\n const rows=[],known=new Map();\n for(const [prefix,bank] of [['b',SOAL_BANK],['u',UJIAN]])for(const [num,items] of Object.entries(bank))for(const q of items){\n  const key=prefix+num+'-'+q.id,t=TR[key],signature=JSON.stringify([q.q,q.o,q.a]);\n  if(t?.q&&t.o?.length===q.o.length&&t.o.every(Boolean))known.set(signature,t);\n  else rows.push([key,signature]);\n }\n for(const [key,signature] of rows)if(known.has(signature))TR[key]={...known.get(signature),...TR[key]};\n}"
 ],
 [
  "const gv = i =>",
  "for(const v of EVX)if(Object.hasOwn(tg2Readings,v.jp))v.y=tg2Readings[v.jp];\nconst gv = i =>"
 ],
 [
  "const correctText=q.o[q.a];",
  "const correctText=q.o[q.a], displayed=q.sh||q.o.map((t,k)=>({t,k}));"
 ],
 [
  "${'ABCD'[q.a]} — ${esc(correctText)}",
  "${String.fromCharCode(65+displayed.findIndex(x=>x.k===q.a))} — ${esc(correctText)}"
 ],
 [
  "<ul class=\"optlist\">${q.o.map((t,k)=>{",
  "<ul class=\"optlist\">${displayed.map(({t,k},pos)=>{"
 ],
 [
  "<strong>${'ABCD'[k]}. ${isRight?",
  "<strong>${String.fromCharCode(65+pos)}. ${isRight?"
 ],
 [
  "t.textContent=fmtTime(exam.remaining);",
  "const stamp=fmtTime(exam.remaining);if(t.textContent!==stamp)t.textContent=stamp;"
 ],
 [
  "function localize(){\n info.hidden=LANG!=='jv';",
  "let lastUILanguage='';\nfunction localize(){\n const changed=lastUILanguage!==LANG;lastUILanguage=LANG;\n if(!changed&&LANG!=='jv')return;\n info.hidden=LANG!=='jv';"
 ],
 [
  "const obs=new MutationObserver(()=>{if(!pending){pending=true;queueMicrotask(()=>{pending=false;localize()})}});\nobs.observe(document.body,{subtree:true,childList:true,characterData:true});",
  "const uiChanges=new MutationObserver(list=>{\n if(LANG!=='jv'||pending)return;\n if(!list.some(r=>!r.target.parentElement?.closest('#tg2-click-fx-v4,.mtext,.mtr,.mvoc,.list,.qfig')&&!r.target.closest?.('#tg2-click-fx-v4,#examTimer,[data-v1-clock],#tg2-cosmic-scene')))return;\n pending=true;queueMicrotask(()=>{pending=false;localize()});\n});\nuiChanges.observe(document.body,{subtree:true,childList:true,characterData:true});"
 ],
 [
  "<details class=\"mvoc\"><summary class=\"mhead\" style=\"cursor:pointer\">${T('mVocBab')}: ${T('mG')[g]} (${cn})</summary>${cv.map(x=>`<div class=\"mhead\" style=\"margin:14px 0 6px\">${pageLabel(x.p)} (${x.l.length})</div><div class=\"list\">${x.l.map(vrow).join('')}</div>`).join('')}</details>\n    <p class=\"note\">${T('mNote')}</p>`;",
  "<details class=\"mvoc\"><summary class=\"mhead\" style=\"cursor:pointer\">${T('mVocBab')}: ${T('mG')[g]} (${cn})</summary><div data-chapter-words></div></details>\n    <p class=\"note\">${T('mNote')}</p>`;\n  const chapterWords=$('#matBox [data-chapter-words]');\n  if(chapterWords)chapterWords.parentElement.addEventListener('toggle',function populate(){\n    if(!this.open)return;\n    chapterWords.innerHTML=`${cv.map(x=>`<div class=\"mhead\" style=\"margin:14px 0 6px\">${pageLabel(x.p)} (${x.l.length})</div><div class=\"list\">${x.l.map(vrow).join('')}</div>`).join('')}`;\n    this.removeEventListener('toggle',populate);\n  });"
 ],
 [
  "document.body.append(launch,calc);",
  "document.body.append(calc);\nconst toolbar=document.getElementById('exBtn')?.parentElement;\n(toolbar||document.body).append(launch);"
 ],
 [
  "const convert=(q,key)=>({q:q.q,o:q.o,a:q.a,trans:",
  "const convert=(q,key)=>({q:q.q,o:q.o,a:q.a,bab:q.bab,srcPages:q.srcPages,figure:q.fig?.startsWith('<table')?(()=>{const values=Array.from(q.fig.matchAll(/<t[hd]>([^<]*)<\\/t[hd]>/g),m=>m[1]);return values.length===8?{type:'table',headers:values.slice(0,4),rows:[values.slice(4)]}:undefined})():undefined,trans:"
 ],
 [
  "const opt=e.target.closest('.opt');if(opt){exam.answers[exam.i]=exam.list[exam.i].sh[Number(opt.dataset.n)].k;renderExam();return;}",
  "const opt=e.target.closest('.opt');if(opt){\n    const picked=exam.list[exam.i].sh[Number(opt.dataset.n)].k;\n    exam.answers[exam.i]=picked;\n    const box=$('#examBox'),count=Object.keys(exam.answers).length;\n    for(const button of box.querySelectorAll('.opts .opt')){\n      button.classList.toggle('right',button===opt);\n      button.setAttribute('aria-pressed',String(button===opt));\n    }\n    box.querySelector('.exam-grid .current')?.classList.add('done');\n    box.querySelector('.exam-progress span').style.width=count/exam.list.length*100+'%';\n    box.querySelector('.exam-top .exam-meta').textContent=lx('Bab ','Bab ','第')+exam.list[exam.i].bab+lx(' · Terjawab ',' · Dijawab ','章 · 回答済み ')+count+'/'+exam.list.length;\n    return;\n  }"
 ],
 [
  "Bab ${cur.bab} · Terjawab ${answered}/${exam.list.length}",
  "${lx('Bab ','Bab ','第')}${cur.bab}${lx(' · Terjawab ',' · Dijawab ','章 · 回答済み ')}${answered}/${exam.list.length}"
 ],
 [
  " · Soal ${exam.i+1} / ${exam.list.length}",
  " · ${lx('Soal','Soal','問題')} ${exam.i+1} / ${exam.list.length}"
 ],
 [
  "const q = $('#search').value.trim().toLowerCase();",
  "const kanaKey=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));\n  const q = kanaKey($('#search').value.trim());"
 ],
 [
  "v.jp.toLowerCase().includes(q)",
  "kanaKey(v.jp).includes(q)"
 ],
 [
  "(v.y||'').includes(q)",
  "kanaKey(v.y||'').includes(q)"
 ],
 [
  "const trq=(p,it)=>LANG!=='ja'&&TRANS?(trLine(trFor(p,it).q)||trLine(lx('Terjemahan belum tersedia.','Jarwan durung ana.',''))):'';",
  "const trq=(p,it)=>LANG!=='ja'&&TRANS?trLine(trFor(p,it).q):'';"
 ],
 [
  " decorateStable(main,'jp:',oldJP);\n if(translation)decorateStable(translation,'tr:'+LANG+':',oldTR);\n applyPage();geometryDirty=true;",
  " const light=box.dataset.tg2MarkerOpen!=='true'&&mode==='off'&&!Object.keys(pageData()).length&&window.CSS?.highlights&&typeof Highlight==='function';\n box.dataset.tg2LightReader=String(!!light);\n if(light){\n  // Keep bare kana individually tappable. Tagged vocabulary already has its own hit area.\n  const walker=document.createTreeWalker(main,NodeFilter.SHOW_TEXT),bare=[];\n  for(let node;node=walker.nextNode();){\n   if(!node.parentElement.closest('.w,.hr,.am,rt,rp,svg,button,summary')&&/[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]/u.test(node.data))bare.push(node);\n  }\n  for(const node of bare){\n   const fragment=document.createDocumentFragment();\n   for(const part of node.data.match(/[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]|[^\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]+/gu)||[]){\n    if(!/[\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー]/u.test(part)){fragment.append(part);continue;}\n    const span=document.createElement('span');span.className='tg2-mark-char';span.textContent=part;fragment.append(span);\n   }\n   node.replaceWith(fragment);\n  }\n }else{\n  decorateStable(main,'jp:',oldJP);\n  if(translation)decorateStable(translation,'tr:'+LANG+':',oldTR);\n  applyPage();\n }\n geometryDirty=true;"
 ]
];
 for(const [a,b] of changes)if(code.includes(a))code=code.replace(a,()=>b);
 return code;
}
async function initApp(){
 if(started)return;
 const {data,error}=await client.from('tg2_material_release').select('part,body').eq('release',MATERIAL_RELEASE).eq('kind','app').order('part');
 if(error||!Array.isArray(data)||data.length!==MATERIAL_PARTS||data.some((r,n)=>r.part!==n||typeof r.body!=='string'))throw Error('Materi tidak dapat dimuat');
 const source=new DOMParser().parseFromString(data.map(r=>r.body).join(''),'text/html');
 if(!source.querySelector('.wrap'))throw Error('File materi tidak valid');
 const authCSS=document.querySelector('link[href="tg2-account.css"]');
 for(const item of source.querySelectorAll('link[rel=stylesheet],link[rel=preconnect],style')){
  const copy=document.importNode(item,true);authCSS.before(copy);
 }
 const originals=[...source.querySelectorAll('script')];originals.forEach(x=>x.remove());
 source.querySelectorAll('style,link[rel=stylesheet],link[rel=preconnect]').forEach(x=>x.remove());
 for(const child of [...source.body.children])document.body.append(document.importNode(child,true));
 for(const old of originals){if(old.src)continue;const script=document.createElement('script');script.textContent=prepareStudyCode(old.textContent);document.body.append(script);}
 if(!document.querySelector('.wrap .layout')||!document.querySelector('#dash'))throw Error('Materi gagal diinisialisasi');
 observeProtectedImages();started=true;
 try{installMaterialTap()}catch(err){console.warn('Materi word tap setup failed',err);}
}
function selectMode(m){
 mode=m;document.getElementById('auth-title').textContent={login:'Masuk ke TG2',signup:'Buat akun',forgot:'Reset password',recovery:'Password baru'}[m];
 document.getElementById('auth-email-row').hidden=m==='recovery';email.required=m!=='recovery';
 document.getElementById('auth-pass-row').hidden=m==='forgot';pass.required=m!=='forgot';pass.minLength=(m==='signup'||m==='recovery')?8:0;
 pass.autocomplete=m==='login'?'current-password':'new-password';pass.value='';
 submit.textContent={login:'Masuk',signup:'Daftar',forgot:'Kirim link reset',recovery:'Simpan password'}[m];
 document.getElementById('auth-signup').hidden=m!=='login';document.getElementById('auth-forgot').hidden=m!=='login';document.getElementById('auth-back').hidden=m==='login'||m==='recovery';
 setStatus('');
}
function finishBoot(){document.getElementById('tg2-boot').hidden=true;}
function showGate(){
 document.documentElement.classList.remove('tg2-signed-in');authBox.hidden=false;userbar.hidden=true;finishBoot();
}
async function enter(session,confirmedUser=null){
 if(loading||started||materialFailed)return;
 if(!session?.user){showGate();return;}
 loading=true;setStatus('Memeriksa sesi…');
 // Password sign-in already verified this user on the server. Only a restored session needs a separate server check.
 try{
  if(!confirmedUser){const verified=await client.auth.getUser(session.access_token);if(verified.error)throw verified.error;confirmedUser=verified.data.user;}
  if(!confirmedUser||confirmedUser.id!==session.user.id)throw {code:'bad_jwt'};
 }catch(err){loading=false;showGate();setStatus(authMessage(err));return;}
 uid=confirmedUser.id;state=readJSON(cacheKey());dirty=readJSON(dirtyKey());setStatus('Login berhasil. Memuat materi…');
 try{
  const {data,error}=await client.from('tg2_user_state').select('state_key,state_value').eq('user_id',uid);
  if(error)throw error;
  // The server is authoritative unless this device has unsent local changes.
  const remote={};for(const row of data||[])if(allowed.includes(row.state_key))remote[row.state_key]=row.state_value;
  for(const [k,v] of Object.entries(dirty))if(allowed.includes(k)){if(v===null)delete remote[k];else remote[k]=v;}
  state=remote;syncStatus.textContent='Tersinkron';
 }catch(_){syncStatus.textContent='Offline / sync tertunda';}
 persist();activateStorage();try{await initApp()}catch(err){
  loading=false;materialFailed=true;console.warn('TG2 material initialization failed',err);showGate();setStatus('Login berhasil, tetapi materi belum dapat dimuat. Muat ulang halaman untuk melanjutkan.');
  const retry=document.createElement('button');retry.type='button';retry.textContent='Muat ulang materi';retry.id='auth-retry-material';retry.onclick=()=>location.reload();if(!document.getElementById(retry.id))status.after(retry);return;
 }
 document.querySelector('#tg2-userbar .uemail').textContent=session.user.email||'Akun TG2';
 document.documentElement.classList.add('tg2-signed-in');authBox.hidden=true;userbar.hidden=false;finishBoot();loading=false;document.title='TG2 Master Pro';
 if(window.tg2V1Setup)window.tg2V1Setup({client,uid}).catch(err=>console.error('V1 setup failed',err));
 if(window.tg2OrenSetup)window.tg2OrenSetup({client,uid}).catch(err=>console.warn('Oren setup failed',err));
 if(Object.keys(dirty).length)schedule();
}
document.getElementById('auth-signup').onclick=()=>selectMode('signup');
document.getElementById('auth-forgot').onclick=()=>selectMode('forgot');
document.getElementById('auth-back').onclick=()=>selectMode('login');
const showPassword=document.getElementById('auth-show-password');
if(showPassword)showPassword.onclick=()=>{const show=pass.type==='password';pass.type=show?'text':'password';showPassword.textContent=show?'Sembunyikan':'Lihat';showPassword.setAttribute('aria-pressed',String(show));};
if(!conf.url||!conf.publishableKey||!window.supabase){submit.disabled=true;showGate();setStatus('Layanan akun belum terhubung.');return}
if(mode==='recovery')selectMode('recovery');
client=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(loading||submitting||booting||materialFailed)return;submitting=true;busy(true);setStatus('Memproses…');
 try{
  let res;
  if(mode==='login'){res=await client.auth.signInWithPassword({email:email.value.trim(),password:pass.value});if(res.error)throw res.error;await enter(res.data.session,res.data.user);if(started)pass.value='';}
  else if(mode==='signup'){res=await client.auth.signUp({email:email.value.trim(),password:pass.value,options:{emailRedirectTo:conf.redirect}});if(res.error)throw res.error; if(res.data.session)await enter(res.data.session,res.data.user);else{selectMode('login');setStatus('Cek email untuk verifikasi akun, lalu kembali ke halaman ini dan masuk.');}}
  else if(mode==='forgot'){res=await client.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:conf.redirect});if(res.error)throw res.error;setStatus('Jika akun tersedia, link reset akan dikirim ke email.')}
  else if(mode==='recovery'){res=await client.auth.updateUser({password:pass.value});if(res.error)throw res.error;await client.auth.signOut();selectMode('login');setStatus('Password diperbarui. Silakan masuk lagi.')}
 }catch(err){setStatus(mode==='login'?authMessage(err):(err?.message||'Gagal. Coba lagi.'));if(err?.code==='invalid_credentials')pass.focus();}
 finally{submitting=false;busy(materialFailed);if(mode!=='login'||started||materialFailed)pass.value='';}
});
document.getElementById('tg2-signout').onclick=async()=>{
 await flush();if(Object.keys(dirty).length&&!window.confirm('Beberapa progres belum tersinkron. Tetap keluar? Progres akan dicoba disimpan saat login berikutnya.'))return;
 const {error}=await client.auth.signOut();if(error){syncStatus.textContent='Gagal logout';return;}location.reload();
};
document.getElementById('tg2-import-local').onclick=()=>{
 if(!window.confirm('Salin progres lokal lama ke akun ini hanya jika progres itu milik Anda? Data lokal tidak dihapus. Data akun yang sudah ada akan tetap dipakai.'))return;
 for(const k of allowed){const v=safeGet(k);if(v!==null&&state[k]===undefined)update(k,v)}flush().then(()=>location.reload());
};
window.addEventListener('online',flush);
client.auth.onAuthStateChange((event,session)=>{
 if(event==='PASSWORD_RECOVERY'){selectMode('recovery');showGate();return;}
 if((event==='SIGNED_OUT'&&started)||(started&&session?.user?.id&&session.user.id!==uid)){location.reload();return;}
 // Do not enter from SIGNED_IN/INITIAL_SESSION as well: the explicit form and boot
 // flows own initialization, preventing old-session and fresh-login races.
});
busy(true);
try{const {data,error}=await client.auth.getSession();if(error)throw error;if(data.session&&mode!=='recovery')await enter(data.session);else if(!started){showGate();setStatus('');}}
catch(err){if(!started){showGate();setStatus(authMessage(err));}}
finally{booting=false;busy(materialFailed);}
})();

