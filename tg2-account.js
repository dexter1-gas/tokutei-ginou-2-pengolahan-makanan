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
// Upgrade the existing material highlighter without changing the original word/ruby layout.
function charMarkerSource(source){
 const needle="const data=pageData();\n for(const el of box.querySelectorAll('[data-mark-id]'))mark(el,data[el.dataset.markId]);";
 if(!source.includes(needle))return source;
 const splitCode=`function splitMarkUnits(root){
  const data=pageData();let migrated=false;
  const seg=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
  for(const token of [...root.querySelectorAll('[data-mark-id]')]){
   const legacy=token.dataset.markId;
   if(!legacy||legacy.includes(':c'))continue;
   const old=data[legacy];let index=0;
   // Do not split or color the furigana/translation above the text.
   const walker=document.createTreeWalker(token,NodeFilter.SHOW_TEXT);
   const nodes=[];let n;
   while(n=walker.nextNode())if(!n.parentElement.closest('.hr,.am,rt,rp,svg,summary'))nodes.push(n);
   for(const t of nodes){
    const frag=document.createDocumentFragment();
    const parts=seg?Array.from(seg.segment(t.nodeValue),x=>x.segment):Array.from(t.nodeValue);
    for(const ch of parts){
     if(!ch.trim()){frag.append(ch);continue;}
     const span=document.createElement('span');span.className='tg2-mark-token tg2-mark-char';
     const id=legacy+':c'+index++;span.dataset.markId=id;span.textContent=ch;
     if(old&&Object.hasOwn(palette,old)&&!Object.hasOwn(data,id)){data[id]=old;migrated=true;}
     frag.append(span);
    }
    t.replaceWith(frag);
   }
   if(index){
    token.classList.remove('tg2-mark-token');delete token.dataset.markId;delete token.dataset.paint;
    if(Object.hasOwn(data,legacy)){delete data[legacy];migrated=true;}
   }
  }
  if(migrated)save();
 }
 `;
 return source.replace('function setMode(next){',splitCode+'function setMode(next){').replace(needle,"splitMarkUnits(main);if(translation)splitMarkUnits(translation);\n "+needle);
}
function examBankSource(source){
 if(source.includes('/* ---------- Static text & language ---------- */')){
  source=source.replace('/* ---------- Static text & language ---------- */',"window.tg2NewExamBank({UJIAN,SOAL_BANK,TR,JV_BY_Q,VOCAB});\nwindow.tg2V1Public=(()=>{\n const convert=(q,key)=>({q:q.q,o:q.o,a:q.a,trans:{id:q.newTranslations?.id,jv:q.newTranslations?.jv},ex:{id:TR[key+'-'+q.id]?.ei,jv:q.e,ja:TR[key+'-'+q.id]?.ej}});\n const chapters=Object.keys(SOAL_BANK).map(ch=>({bank_id:'chapter-'+ch,kind:'chapter',title:'Bab '+ch,chapter:Number(ch),duration_minutes:70,questions:SOAL_BANK[ch].filter(q=>q.newBank).map(q=>convert(q,'b'+ch))}));\n const exams=Object.keys(UJIAN).map(Number).filter(n=>n>=21).map(n=>({bank_id:'sim-'+(n-20),kind:'simulation',title:'Paket '+(n-20),exam_date:null,duration_minutes:70,questions:UJIAN[n].map(q=>convert(q,'u'+n))}));\n return [...chapters,...exams];\n})();\n/* ---------- Static text & language ---------- */");
  source=source.replace('const trFor=(p,it)=>{','const trFor=(p,it)=>{if(it.newTranslations){return it.newTranslations[LANG]||{};}');
  source=source.replace('const expl=(it,p)=>{','const expl=(it,p)=>{if(it.newBank){const d=tr(p,it.id);return EXPL===\'jv\'?it.e:EXPL===\'ja\'?d.ej:d.ei;}');
  source=source.replace('Array.from({length:20},(_,k)=>k+1)','Array.from({length:51},(_,k)=>k+1)');
  source=source.replace('data-ujian="${n}">${T(\'ujianLabel\')(n)}','data-ujian="${n}">${T(\'ujianLabel\')(n)}${n>=21?(LANG===\'ja\'?\' · 新作\':LANG===\'jv\'?\' · Anyar\':\' · Baru\'):\'\'}');
  source=source.replace('const cnts = [20, 50, 100];','const cnts = [20, 50, 100, 9999];');
  source=source.replace("100 soal latihan per bab (referensi pola ujian OTAFF: 学科 + 実技/hitungan/tabel/kasus). Pilih jumlah soal sekali latihan:","Bank soal bab lama + soal baru orisinal. Pilih jumlah dan kelompok soal:");
  source=source.replace('各章100問（OTAFF試験傾向：学科＋実技・計算・表・現場判断）。1回の出題数を選択：','従来問題と新作の章別問題。出題数と範囲を選択：');
  source=source.replace("n===100?(LANG!=='ja'?'Semua 100 soal':'全100問')","n===9999?(LANG!=='ja'?'Semua soal':'全問題')");
  source=source.replace('<div class="chips">${Object.keys(SOAL_BANK)', '<div class="chips"><button class="chip" data-bscope="all" aria-pressed="${!bab.newOnly}">${LANG===\'ja\'?\'全問題\':LANG===\'jv\'?\'Kabeh soal\':\'Semua bank soal\'}</button><button class="chip" data-bscope="new" aria-pressed="${!!bab.newOnly}">${LANG===\'ja\'?\'新作のみ\':LANG===\'jv\'?\'Soal anyar wae\':\'Soal baru saja\'}</button></div><div class="chips">${Object.keys(SOAL_BANK)');
  source=source.replace('${SOAL_BANK[c].length} ${T(\'soal\')}','${SOAL_BANK[c].filter(q=>!bab.newOnly||q.newBank).length} ${T(\'soal\')}');
  source=source.replace('const raw = bab.count < SOAL_BANK[ch].length ? shuffle(SOAL_BANK[ch]).slice(0, bab.count) : shuffle(SOAL_BANK[ch]);','const pool=SOAL_BANK[ch].filter(q=>!bab.newOnly||q.newBank); const raw=shuffle(pool).slice(0,bab.count);');
  source=source.replace("const cntBtn=e.target.closest('[data-bcnt]');","const scope=e.target.closest('[data-bscope]');if(scope){bab.newOnly=scope.dataset.bscope==='new';renderBabMenu();return;}\n const cntBtn=e.target.closest('[data-bcnt]');");
  // Keep furigana in chapter and graph practice, not in the mock exam or its review.
  source=source.replaceAll("${esc(cur.q)}${trq('b'+", "${cur.rubyQ||esc(cur.q)}${trq('b'+");
  source=source.replaceAll("${esc(cur.q)}${trq('g',", "${cur.rubyQ||esc(cur.q)}${trq('g',");
  source=source.replaceAll("${esc(x.t)}${tro('b'+", "${cur.rubyO?.[x.k]||esc(x.t)}${tro('b'+");
  source=source.replaceAll("${esc(x.t)}${tro('g',", "${cur.rubyO?.[x.k]||esc(x.t)}${tro('g',");
  source=source.replace('p>=70?', 'p>=80?').replace('<p class="prompt">Nilai: ${p}%</p>','<p class="prompt">Nilai: ${p}% · ${c>=40?(LANG===\'ja\'?\'合格\':LANG===\'jv\'?\'Lolos\':\'Lulus\'):(LANG===\'ja\'?\'不合格\':LANG===\'jv\'?\'Durung lolos\':\'Belum lulus\')} (40/50)</p>');
  source=source.replace('Setiap ujian: 50 soal · waktu 70 menit · skor dihitung setelah dikumpulkan.', 'Setiap ujian: 50 soal · 70 menit · lulus latihan 40/50. Paket 21–51: latihan orisinal; teori diulang terjadwal dan soal praktik menggunakan variasi angka.');
  source=source.replace("${esc(src||'Belum ditemukan')}", "${esc(q.newBank?'Latihan orisinal – tanpa nomor halaman spesifik':src||'Belum ditemukan')}");
 }
 return source.replaceAll('20 paket · 50','51 paket · 50');
}
function syncLanguageSource(source){
 if(!source.includes("/* ---------- Static text & language ---------- */"))return source;
 const edits=[["let TRANS=LANG==='jv', EXPL=LANG==='jv'?'jv':LANG==='ja'?'ja':'id';", "let TRANS=LANG!=='ja', EXPL=LANG;"], ["EXPL=LANG; if(LANG==='jv')TRANS=true; MAT_IDX=null; applyStatic();", "EXPL=LANG; TRANS=LANG!=='ja'; MAT_IDX=null; applyStatic();"], ["$('#trBtn').textContent=T('trLabel')+': '+T(TRANS?'on':'off'); $('#exBtn').textContent=T('exLabel')+': '+EXN[EXPL];", "$('#trBtn').textContent=T('trLabel')+': '+T(TRANS?'on':'off'); $('#trBtn').hidden=LANG==='ja'; $('#exBtn').textContent=T('exLabel')+': '+EXN[LANG]; $('#exBtn').disabled=true;"], ["$('#trBtn').addEventListener('click',()=>{ TRANS=!TRANS; applyStatic(); });", "$('#trBtn').addEventListener('click',()=>{ if(LANG==='ja')return; TRANS=!TRANS; applyStatic(); });"], ["$('#exBtn').addEventListener('click',()=>{ EXPL={jv:'id',id:'ja',ja:'jv'}[EXPL]; applyStatic(); });", "// Explanation language follows the global selector."], ["<button class=\"chip\" id=\"mArti\" aria-pressed=\"${mat.arti}\">${T('mArti')}</button>", "${LANG==='ja'?'':`<button class=\"chip\" id=\"mArti\" aria-pressed=\"${mat.arti}\">${T('mArti')}</button>`}"], ["${mat.arti?'':' noarti'}", "${mat.arti&&LANG!=='ja'?'':' noarti'}"], ["<details class=\"mtr\" open><summary class=\"mhead\" style=\"cursor:pointer\">${T('mTr')} ${pageLabel(m.p)}</summary>${tr?tr.map(x=>`<p>${esc(meaning(x))}</p>`).join(''):`<p class=\"note\">${T('mNoTr')}</p>`}</details>", "${LANG==='ja'?'':`<details class=\"mtr\" open><summary class=\"mhead\" style=\"cursor:pointer\">${T('mTr')} ${pageLabel(m.p)}</summary>${tr?tr.map(x=>`<p>${esc(meaning(x))}</p>`).join(''):`<p class=\"note\">${T('mNoTr')}</p>`}</details>`}"], ["<div class=\"id\">${esc(meaning(v.id))}</div>", "${LANG==='ja'?'':`<div class=\"id\">${esc(meaning(v.id))}</div>`}"], ["<span class=\"kid\">${esc(meaning(v.id))}</span>", "${LANG==='ja'?(v.y?'':`<span class=\"kyomi\">${esc(v.jp)}</span>`):`<span class=\"kid\">${esc(meaning(v.id))}</span>`}"], ["LANG!=='ja'?'Pencet kanggo ndeleng arti':'タップで意味を表示'", "lx('Ketuk untuk melihat arti','Pencet kanggo ndeleng teges','タップして読みを表示')"], ["LANG!=='ja'?'Mode Kartu Kanji · Pencet kanji kanggo metu furigana & arti Indonesia':'漢字カード・タップすると読みとインドネシア語訳が表示されます'", "lx('Kartu Kanji · Ketuk untuk melihat bacaan dan arti Indonesia','Kartu Kanji · Pencet kanggo ndeleng wacan lan teges Jawa','漢字カード・タップして読みを表示')"], ["LANG!=='ja'?'Acak Urutan':'シャッフル'", "lx('Acak Urutan','Acak Urutan','シャッフル')"], ["LANG!=='ja'?'Tutup Kabeh':'すべて隠す'", "lx('Tutup Semua','Tutup Kabeh','すべて隠す')"], ["LANG!=='ja'?'Buka Kabeh':'すべて表示'", "lx('Buka Semua','Buka Kabeh','すべて表示')"], ["${y} — ${hlHtml(meaning(v.id), qRaw)}", "${y}${LANG==='ja'?'':` — ${hlHtml(meaning(v.id), qRaw)}`}"], ["const trText = (MTR[m.p]||[]).map(meaning).join(' ');", "const trText = LANG==='ja'?'':(MTR[m.p]||[]).map(meaning).join(' ');"], ["sGloss: nfk(glosses.map(meaning).join(' ')).toLowerCase()", "sGloss: LANG==='ja'?'':nfk(glosses.map(meaning).join(' ')).toLowerCase()"], ["${v.jp} ${v.y||''} ${meaning(v.id||'')} ${v.id||''}", "${v.jp} ${v.y||''} ${LANG==='ja'?'':meaning(v.id||'')}"], ["v.id.toLowerCase().includes(q) || meaning(v.id).toLowerCase().includes(q)", "(LANG!=='ja'&&meaning(v.id).toLowerCase().includes(q))"], ["LANG!=='ja'?'Bank soal bab lama + soal baru orisinal. Pilih jumlah dan kelompok soal:':'従来問題と新作の章別問題。出題数と範囲を選択：'", "lx('Bank soal per bab. Pilih jumlah dan kelompok soal:','Bank soal saben bab. Pilih jumlah lan kelompok soal:','章別問題。出題数と範囲を選択：')"], ["LANG!=='ja'?'Semua soal':'全問題'", "lx('Semua soal','Kabeh soal','全問題')"], ["LANG!=='ja'?`${n} soal acak`:`ランダム${n}問`", "lx(`${n} soal acak`,`${n} soal acak`,`ランダム${n}問`)"], ["LANG!=='ja'?'Ganti Bab':'章を選び直す'", "lx('Ganti Bab','Ganti Bab','章を選び直す')"], ["LANG!=='ja'?'Latihan lagi':'もう一度'", "lx('Latihan lagi','Latihan maneh','もう一度')"], ["if(EXPL==='ja'&&t.ej)return t.ej;return it.e||'';", "if(EXPL==='ja')return t.ej||('正解：'+it.o[it.a]+'。日本語の詳しい解説は未収録です。');return it.e||'';"], ["const trq=(p,it)=>TRANS?(trLine(trFor(p,it).q)||(LANG==='jv'?'<span class=\"trl\" style=\"opacity:.8\">Jarwan pitakon durung ana. Andharan Jawa kasedhiya sawise njawab.</span>':'')):'';", "const trq=(p,it)=>LANG!=='ja'&&TRANS?(trLine(trFor(p,it).q)||trLine(lx('Terjemahan belum tersedia.','Jarwan durung ana.',''))):'';"], ["const tro=(p,it,k)=>TRANS?trLine((trFor(p,it).o||[])[k]):'';", "const tro=(p,it,k)=>LANG!=='ja'&&TRANS?trLine((trFor(p,it).o||[])[k]):'';"], ["<span class=\"am\">${meaning(g)}</span>", "<span class=\"am\">${LANG==='ja'?'':meaning(g)}</span>"], ["function refreshQuiz(){ if(quiz.started) renderQuiz(); }", "function refreshQuiz(){ if(quiz.started){const opened=[...$('#quizBox').querySelectorAll('.kcard.open')].map(el=>el.dataset.kidx);renderQuiz();for(const i of opened){const el=$('#quizBox .kcard[data-kidx=\"'+i+'\"]');if(el){el.classList.add('open');el.setAttribute('aria-expanded','true');}}} }"], ["mSearchPh:'教材内の語彙・用語・ひらがな・意味を検索...'", "mSearchPh:'教材内の語彙・用語・ひらがなを検索...'"], ["Alasan benar: ${expl(q,'u'+exam.no)}", "${lx('Alasan benar:','Alesan bener:','正解の理由：')} ${expl(q,'u'+exam.no)}"], ["}else if(oe[k]){", "}else if(oe[k]&&LANG!=='ja'){"], ["Opsi ini tidak tepat. Materi pada rujukan menegaskan jawaban yang benar: 「${correctText}」. Penjelasan inti: ${expl(q,'u'+exam.no)}.", "${lx('Pilihan ini tidak tepat. Jawaban benar:','Pilihan iki ora bener. Jawaban bener:','この選択肢は正しくありません。正解：')} 「${correctText}」. ${expl(q,'u'+exam.no)}"], ["Jawaban benar: ${'ABCD'[q.a]}", "${lx('Jawaban benar:','Jawaban bener:','正解：')} ${'ABCD'[q.a]}"], ["isRight?'BENAR':'SALAH'", "isRight?lx('BENAR','BENER','正解'):lx('SALAH','SALAH','不正解')"], ["isPicked&&!isRight?' ← pilihanmu':''", "isPicked&&!isRight?lx(' ← pilihanmu',' ← pilihanmu',' ← あなたの選択'):''"]];
 for(const [from,to] of edits){if(!source.includes(from))console.warn("TG2 language patch missing:",from.slice(0,70));source=source.split(from).join(to);}
 return source;
}

async function initApp(){
 if(started)return;
 const response=await fetch('./TG2_Premium.html',{cache:'no-cache'});
 if(!response.ok)throw new Error('Materi tidak dapat dimuat');
 const source=new DOMParser().parseFromString(await response.text(),'text/html');
 if(!source.querySelector('.wrap'))throw new Error('File materi tidak valid');
 const authCSS=document.querySelector('link[href="tg2-account.css"]');
 for(const item of source.querySelectorAll('link[rel=stylesheet],link[rel=preconnect],style')){
  const copy=document.importNode(item,true);authCSS.before(copy);
 }
 const originals=[...source.querySelectorAll('script')]; originals.forEach(x=>x.remove());
 source.querySelectorAll('style,link[rel=stylesheet],link[rel=preconnect]').forEach(x=>x.remove());
 for(const child of [...source.body.children])document.body.append(document.importNode(child,true));
 for(const old of originals){if(old.src)continue;const script=document.createElement('script');script.textContent=syncLanguageSource(examBankSource(charMarkerSource(old.textContent.replace(/\blocalStorage\b/g,'tg2Storage'))));document.body.append(script);}
 if(!document.querySelector('.wrap .layout')||!document.querySelector('#dash'))throw new Error('Materi gagal diinisialisasi');
 started=true;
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

