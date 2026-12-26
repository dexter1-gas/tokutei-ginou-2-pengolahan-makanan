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
const MATERIAL_RELEASE='20261226-sec1', MATERIAL_PARTS=21, MATERIAL_IMAGES=41;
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

