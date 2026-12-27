(async function(){
'use strict';
const nativeStorage=window.localStorage, authBox=document.getElementById('tg2-auth'),form=document.getElementById('tg2-auth-form'),email=document.getElementById('auth-email'),pass=document.getElementById('auth-password'),submit=document.getElementById('auth-submit'),status=document.getElementById('auth-status'),userbar=document.getElementById('tg2-userbar'),syncStatus=document.getElementById('tg2-sync-status');
const allowed=['tg2pages','ota_exam_history_v2','tg2_marker_v1','tg2_language','tg2_theme'];
const conf=window.TG2_AUTH_CONFIG||{};
let mode=/(?:^|[&#])type=recovery(?:&|$)/.test(location.hash)?'recovery':'login',client,uid=null,started=false,loading=false,dirty={},state={},debounce,flushing=false;
function setStatus(t){status.textContent=t}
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
 imageMutations=new MutationObserver(scan);imageMutations.observe(document.body,{childList:true,subtree:true});scan();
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
  if(!mobile()||box.classList.contains('tg2-drawing')||LANG==='ja')return;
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
  for(const p of tr.querySelectorAll('p')){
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
  const before=best?.p||tr.querySelector('p');if(before)before.before(panel);else tr.append(panel);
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
 for(const old of originals){if(old.src)continue;const script=document.createElement('script');script.textContent=old.textContent;document.body.append(script);}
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
async function enter(session){
 if(loading||started)return;
 if(!session?.user){showGate();return;}
 loading=true;setStatus('Memuat progres…');let verified;
 try{verified=await client.auth.getUser();}catch(_){loading=false;showGate();setStatus('Gagal memeriksa sesi. Coba lagi.');return;}
 if(verified.error||!verified.data.user||verified.data.user.id!==session.user.id){loading=false;showGate();setStatus('Sesi tidak valid. Silakan masuk lagi.');return;}uid=session.user.id;state=readJSON(cacheKey());dirty=readJSON(dirtyKey());
 try{
  const {data,error}=await client.from('tg2_user_state').select('state_key,state_value').eq('user_id',uid);
  if(error)throw error;
  // The server is authoritative unless this device has unsent local changes.
  const remote={};for(const row of data||[])if(allowed.includes(row.state_key))remote[row.state_key]=row.state_value;
  for(const [k,v] of Object.entries(dirty))if(allowed.includes(k)){if(v===null)delete remote[k];else remote[k]=v;}
  state=remote;syncStatus.textContent='Tersinkron';
 }catch(_){syncStatus.textContent='Offline / sync tertunda';}
 persist();activateStorage();try{await initApp()}catch(err){loading=false;if(!document.getElementById('tg2-boot').hidden){document.getElementById('tg2-boot-msg').textContent='Materi gagal dimuat. Segarkan halaman untuk mencoba lagi.';document.querySelector('#tg2-boot .boot-ring').hidden=true;}else setStatus('Materi gagal dimuat. Muat ulang halaman untuk mencoba lagi.');return}
 document.querySelector('#tg2-userbar .uemail').textContent=session.user.email||'Akun TG2';
 document.documentElement.classList.add('tg2-signed-in');authBox.hidden=true;userbar.hidden=false;finishBoot();loading=false;document.title='TG2 Master Pro';
 if(window.tg2V1Setup)window.tg2V1Setup({client,uid}).catch(err=>console.error('V1 setup failed',err));
 if(Object.keys(dirty).length)schedule();
}
document.getElementById('auth-signup').onclick=()=>selectMode('signup');
document.getElementById('auth-forgot').onclick=()=>selectMode('forgot');
document.getElementById('auth-back').onclick=()=>selectMode('login');
if(!conf.url||!conf.publishableKey||!window.supabase){submit.disabled=true;showGate();setStatus('Layanan akun belum terhubung.');return}
if(mode==='recovery')selectMode('recovery');
client=window.supabase.createClient(conf.url,conf.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
form.addEventListener('submit',async e=>{
 e.preventDefault();if(loading)return;submit.disabled=true;setStatus('Memproses…');
 try{
  let res;
  if(mode==='login'){res=await client.auth.signInWithPassword({email:email.value.trim(),password:pass.value});if(res.error)throw res.error;await enter(res.data.session)}
  else if(mode==='signup'){res=await client.auth.signUp({email:email.value.trim(),password:pass.value,options:{emailRedirectTo:conf.redirect}});if(res.error)throw res.error; if(res.data.session)await enter(res.data.session);else{selectMode('login');setStatus('Cek email untuk verifikasi akun, lalu kembali ke halaman ini dan masuk.');}}
  else if(mode==='forgot'){res=await client.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:conf.redirect});if(res.error)throw res.error;setStatus('Jika akun tersedia, link reset akan dikirim ke email.')}
  else if(mode==='recovery'){res=await client.auth.updateUser({password:pass.value});if(res.error)throw res.error;await client.auth.signOut();selectMode('login');setStatus('Password diperbarui. Silakan masuk lagi.')}
 }catch(err){setStatus(mode==='login'?'Email atau password tidak cocok, atau akun belum diverifikasi.':(err?.message||'Gagal. Coba lagi.'))}
 finally{submit.disabled=false;pass.value=''}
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
 if(event==='SIGNED_OUT'&&started){location.reload();return;}
 if(session&&mode!=='recovery'&&!started)setTimeout(()=>enter(session),0);
});
try{const {data,error}=await client.auth.getSession();if(error)throw error;if(data.session&&mode!=='recovery')await enter(data.session);else if(mode==='recovery'){showGate();}else if(!loading&&!started){showGate();setStatus('');}}
catch(_){if(!loading&&!started){showGate();setStatus('Gagal membuka sesi. Silakan masuk lagi.')}}
})();

