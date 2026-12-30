(function(){
'use strict';
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s・･]/gu,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
const hasJP=s=>/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s);
const kanaRoman={'あ':'a','い':'i','う':'u','え':'e','お':'o','か':'ka','き':'ki','く':'ku','け':'ke','こ':'ko','さ':'sa','し':'shi','す':'su','せ':'se','そ':'so','た':'ta','ち':'chi','つ':'tsu','て':'te','と':'to','な':'na','に':'ni','ぬ':'nu','ね':'ne','の':'no','は':'ha','ひ':'hi','ふ':'fu','へ':'he','ほ':'ho','ま':'ma','み':'mi','む':'mu','め':'me','も':'mo','や':'ya','ゆ':'yu','よ':'yo','ら':'ra','り':'ri','る':'ru','れ':'re','ろ':'ro','わ':'wa','を':'o','ん':'n','が':'ga','ぎ':'gi','ぐ':'gu','げ':'ge','ご':'go','ざ':'za','じ':'ji','ず':'zu','ぜ':'ze','ぞ':'zo','だ':'da','ぢ':'ji','づ':'zu','で':'de','ど':'do','ば':'ba','び':'bi','ぶ':'bu','べ':'be','ぼ':'bo','ぱ':'pa','ぴ':'pi','ぷ':'pu','ぺ':'pe','ぽ':'po','ゔ':'vu','きゃ':'kya','きゅ':'kyu','きょ':'kyo','しゃ':'sha','しゅ':'shu','しょ':'sho','ちゃ':'cha','ちゅ':'chu','ちょ':'cho','にゃ':'nya','にゅ':'nyu','にょ':'nyo','ひゃ':'hya','ひゅ':'hyu','ひょ':'hyo','みゃ':'mya','みゅ':'myu','みょ':'myo','りゃ':'rya','りゅ':'ryu','りょ':'ryo','ぎゃ':'gya','ぎゅ':'gyu','ぎょ':'gyo','じゃ':'ja','じゅ':'ju','じょ':'jo','びゃ':'bya','びゅ':'byu','びょ':'byo','ぴゃ':'pya','ぴゅ':'pyu','ぴょ':'pyo','ふぁ':'fa','ふぃ':'fi','ふぇ':'fe','ふぉ':'fo','てぃ':'ti','でぃ':'di','うぃ':'wi','うぇ':'we','うぉ':'wo','ちぇ':'che','しぇ':'she','じぇ':'je'};
function romaji(s){const str=normalize(s);let out='',double=false;for(let i=0;i<str.length;i++){const c=str[i];if(c==='っ'){double=true;continue;}if(c==='ー'){const last=out.match(/[aeiou](?!.*[aeiou])/);out+=last?last[0]:'-';continue;}const pair=str.slice(i,i+2),r=kanaRoman[pair]||kanaRoman[c]||c;if(kanaRoman[pair])i++;if(double){out+=r.startsWith('ch')?'t':/^[bcdfghjklmnpqrstvwxyz]/.test(r)?r[0]:'';double=false;}out+=r;if(c==='ん'&&/^[あいうえおやゆよ]/.test(str[i+1]||''))out+="'";}return out;}
function createIndex(entries,material){
 const map=new Map();
 for(const v of entries||[]){if(!v?.jp||!v.id)continue;const k=normalize(v.jp),reading=String(v.y||'').trim();if(!k)continue;const prior=map.get(k);if(!prior){map.set(k,{jp:v.jp,y:reading,id:v.id,chapter:Number(v.ch)||0,pages:new Set()});}else{if(!prior.y&&reading)prior.y=reading;if(!prior.chapter&&v.ch)prior.chapter=Number(v.ch)||0;}}
 for(const {p,terms} of material||[])for(const term of terms||[]){const v=map.get(normalize(term));if(v&&Number.isInteger(p)&&p>=10&&p<=165)v.pages.add(p);}
 return {map,all:[...map.values()]};
}
function searchIndex(index,input){
 const text=String(input||'').trim().slice(0,1200);
 const japanese=text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+(?:[・／%％σ]+[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー々\dＡ-ＺA-Z]+)*/gu)||[];
 const japaneseText=japanese.filter(hasJP).join('');
 const query=(hasJP(text)?japaneseText||text:text.replace(/^(arti(?:nya)?|tegese|makna|terjemahkan|apa arti(?:nya)?|apa itu|bahasa jepang(?:nya)?)\s*/i,'').replace(/\s*(artine\s*opo|artinya\s*apa|opo|apa)\??$/i,'')).trim();
 const k=normalize(query).replace(/[？?。!！]$/u,'');if(!k)return {kind:'none',items:[],unknown:[]};
 const direct=index.map.get(k);
 if(direct)return {kind:'exact',items:[direct],unknown:[]};
 const aliases=index.all.filter(v=>normalize(v.y)===k||normalize(romaji(v.y))===k||normalize(v.id)===k);
 if(aliases.length)return {kind:'exact',items:aliases.slice(0,6),unknown:[]};
 if(hasJP(query)){
  const segments=[],unknown=[];let j=0;while(j<k.length){let hit=null;for(let n=Math.min(24,k.length-j);n>=1;n--){const v=index.map.get(k.slice(j,j+n));if(v){hit={v,n};break;}}if(hit){if(!segments.includes(hit.v))segments.push(hit.v);j+=hit.n;}else{const c=k[j++];if(!/[のはがをにでともへやかねよ・。、「」！？\d]/u.test(c))unknown.push(c);}}
  if(segments.length)return {kind:'parts',items:segments.slice(0,10),unknown:[...new Set(unknown)].slice(0,20)};
 }
 const found=index.all.filter(v=>normalize(v.jp).includes(k)||normalize(v.y).includes(k)||normalize(v.id).includes(k)).sort((a,b)=>a.jp.length-b.jp.length);
 return {kind:found.length?'related':'none',items:found.slice(0,8),unknown:[]};
}

const examModeText=(id,jv,ja)=>{try{if(typeof LANG!=='undefined')return LANG==='ja'?ja:LANG==='jv'?jv:id;}catch(_){}return id;};
function runningExamModes(){
 const modes=[];
 try{if(typeof bab!=='undefined'&&bab.mode==='q')modes.push(bab.chatMode||'serious');}catch(_){}
 try{if(typeof exam!=='undefined'&&exam.mode==='q'&&!exam.submitted)modes.push(exam.chatMode||'serious');}catch(_){}
 try{if(typeof window.tg2V1ExamModes==='function')modes.push(...window.tg2V1ExamModes());}catch(_){modes.push('serious');}
 return modes;
}
window.tg2ExamChatNotify=()=>document.dispatchEvent(new Event('tg2-exam-state'));
window.tg2ExamReferenceAllowed=(mode,enabled)=>mode==='study'&&enabled===true;
window.tg2ExamLiveReference=(mode,enabled,render)=>window.tg2ExamReferenceAllowed(mode,enabled)?'<div class="tg2-live-ref" data-tg2-live-reference>'+render()+'</div>':'';
window.tg2ExamChatBadge=(mode,refs)=>'<span class="tg2-exam-chat-badge" data-chat-mode="'+(mode==='study'?'study':'serious')+'">'+(mode==='study'?examModeText('Chatbot diizinkan','Chatbot diidini','チャットボット許可')+' · '+(refs===true?examModeText('Referensi aktif','Referensi aktif','参照あり'):examModeText('Referensi nonaktif','Referensi mati','参照なし')):examModeText('Chatbot dilarang','Chatbot dilarang','チャットボット禁止'))+'</span>';
window.tg2ChooseExamChat=function(onChoose){
 if(document.getElementById('tg2-exam-chat-dialog'))return;
 const T=examModeText, previous=document.activeElement, modal=document.createElement('dialog');
 modal.id='tg2-exam-chat-dialog';modal.setAttribute('aria-labelledby','tg2-exam-chat-title');modal.setAttribute('aria-modal','true');
 const ongoing=runningExamModes().length>0;
 modal.innerHTML='<div class="tg2-exam-chat-inner"><h2 id="tg2-exam-chat-title">'+T('Pengaturan sebelum ujian','Setelan sadurunge ujian','試験前の設定')+'</h2>'+
 (ongoing?'<p>'+T('Masih ada ujian yang berjalan. Selesaikan atau keluar dari ujian sebelumnya terlebih dahulu.','Isih ana ujian sing mlaku. Rampungna utawa metu saka ujian sadurunge dhisik.','進行中の試験があります。先に終了してください。')+'</p>':
 '<p>'+T('Pilih mode dan izin referensi materi. Pilihan terkunci sampai ujian selesai.','Pilih mode lan izin referensi materi. Pilihan dikunci nganti ujian rampung.','学習モードと教材参照を選択してください。試験中は変更できません。')+'</p>'+
 '<label class="tg2-exam-ref-option"><input type="checkbox" data-exam-references checked><span><strong>'+T('Tampilkan referensi materi saat ujian','Tampilke referensi materi nalika ujian','試験中に教材参照を表示')+'</strong><small>'+T('Hanya untuk Mode Belajar. Bab dan halaman dapat dibuka tanpa mengakhiri ujian.','Mung Mode Sinau. Bab lan kaca bisa dibukak tanpa mungkasi ujian.','学習モードのみ。試験を終了せずに教材のページを開けます。')+'</small></span></label>'+
 '<button type="button" class="tg2-exam-chat-choice" data-chat-choice="study"><strong>💬 '+T('Mode Belajar — Chatbot diizinkan','Mode Sinau — Chatbot diidini','学習モード — チャットボット許可')+'</strong><span>'+T('Cari arti kotoba sambil mengerjakan soal.','Goleki arti kotoba sinambi nggarap soal.','問題を解きながら語彙を調べる。')+'</span></button>'+
 '<button type="button" class="tg2-exam-chat-choice" data-chat-choice="serious"><strong>🔒 '+T('Mode Serius — Chatbot dilarang','Mode Serius — Chatbot dilarang','本番モード — チャットボット禁止')+'</strong><span>'+T('Latihan tanpa chatbot dan referensi materi.','Latihan tanpa chatbot lan referensi materi.','チャットボットと教材参照なしで練習する。')+'</span></button>')+
 '<button type="button" class="tg2-exam-chat-cancel" data-chat-choice="cancel">'+T('Batal','Batal','キャンセル')+'</button></div>';
 let closed=false;function close(mode){if(closed)return;closed=true;if(modal.open&&typeof modal.close==='function')modal.close();modal.remove();previous?.focus?.();if(mode==='study'||mode==='serious')onChoose(mode,window.tg2ExamReferenceAllowed(mode,modal.querySelector('[data-exam-references]')?.checked===true));}
 modal.addEventListener('cancel',e=>{e.preventDefault();close('cancel');});
 modal.addEventListener('click',e=>{const b=e.target.closest('[data-chat-choice]');if(b)close(b.dataset.chatChoice);});
 document.body.append(modal);if(typeof modal.showModal==='function')modal.showModal();else modal.setAttribute('open','');modal.querySelector('[data-chat-choice]')?.focus();
};
const examChatStyle=document.createElement('style');examChatStyle.textContent=
 '#tg2-exam-chat-dialog{width:min(440px,calc(100vw - 32px));max-height:calc(100dvh - 32px);margin:auto;padding:0;border:1px solid var(--line,#d1dce3);border-radius:18px;background:var(--card,#fff);color:var(--ink,#15283b);box-shadow:0 18px 70px #0005;z-index:2147483646;overflow:auto;font:inherit}#tg2-exam-chat-dialog::backdrop{background:#101e2bc0;backdrop-filter:blur(3px)}#tg2-exam-chat-dialog .tg2-exam-chat-inner{padding:20px;display:grid;gap:12px}#tg2-exam-chat-dialog h2{margin:0;font-size:1.25rem}#tg2-exam-chat-dialog p{margin:0;line-height:1.5;color:var(--muted,#526478)}#tg2-exam-chat-dialog button{font:inherit;cursor:pointer;min-height:44px}#tg2-exam-chat-dialog .tg2-exam-chat-choice{text-align:left;padding:14px;border:1px solid var(--line,#becbd4);background:var(--card,#fff);color:var(--ink,#15283b);border-radius:12px;display:grid;gap:5px;line-height:1.4}#tg2-exam-chat-dialog .tg2-exam-chat-choice:hover,#tg2-exam-chat-dialog button:focus-visible{outline:2px solid var(--accent,#dd7625);outline-offset:2px}#tg2-exam-chat-dialog .tg2-exam-chat-choice span{font-size:.88rem;color:var(--muted,#526478)}#tg2-exam-chat-dialog .tg2-exam-chat-cancel{border:0;background:transparent;color:var(--ink,#15283b);font-weight:600}.tg2-exam-chat-badge{display:inline-flex;align-items:center;font-size:.76rem;font-weight:700;border-radius:999px;padding:5px 10px;color:#7c3913;background:#fff0dc;white-space:normal}.tg2-exam-chat-badge[data-chat-mode=study]{color:#12613c;background:#def5e7}';
examChatStyle.textContent+='#tg2-exam-chat-dialog .tg2-exam-ref-option{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--line,#d1dce3);border-radius:12px;padding:12px;cursor:pointer}#tg2-exam-chat-dialog .tg2-exam-ref-option input{flex:0 0 auto;width:20px;height:20px;margin:2px 0;accent-color:#16857e}#tg2-exam-chat-dialog .tg2-exam-ref-option span{display:grid;gap:4px;line-height:1.4}#tg2-exam-chat-dialog .tg2-exam-ref-option small{color:var(--muted,#526478)}.tg2-live-ref{margin:10px 0 14px}.tg2-live-ref .tg2-ref{margin:0}';
document.head.append(examChatStyle);

window.tg2OrenSetup=async function({client,uid}){
 if(document.getElementById('tg2-oren'))return;
 let entries=[],material=[];
 try{if(typeof STUDY_VOCAB!=='undefined')entries.push(...STUDY_VOCAB);if(typeof VOCAB!=='undefined')entries.push(...VOCAB);if(typeof EVX!=='undefined')entries.push(...EVX);if(typeof MATERI!=='undefined'&&typeof gv==='function')material=MATERI.map(p=>({p:p.p,terms:(p.v||[]).map(i=>gv(i)?.jp).filter(Boolean)}));}catch(err){console.warn('TG2 Oren dictionary setup',err);}
 const index=createIndex(entries,material);let aiReady=false,aiAllowed=false,busy=false,mode='local',selected='',lastText='',imageData='',preparing=false,attachmentEpoch=0,chatEpoch=0;
 const root=document.createElement('div');root.id='tg2-oren';root.hidden=true;
 const style=document.createElement('style');style.textContent=`
 #tg2-oren{position:fixed;z-index:2147400000;right:max(16px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));font-family:inherit;color:var(--ink,#15283b)}#tg2-oren[hidden],#tg2-oren [hidden]{display:none!important}
 #tg2-oren button,#tg2-oren select,#tg2-oren textarea{font:inherit}#tg2-oren button{cursor:pointer}#tg2-oren .oren-launch{width:58px;height:58px;border:1px solid #e8a455;border-radius:50%;background:#ffead0;color:#793c08;font-size:29px;box-shadow:0 7px 26px #0004;display:grid;place-items:center;touch-action:manipulation}
 #tg2-oren .oren-panel{width:min(390px,calc(100vw - 32px));height:min(580px,72dvh);max-height:calc(100dvh - 88px);display:flex;flex-direction:column;border:1px solid var(--line,#d2dce5);border-radius:20px;overflow:hidden;background:var(--card,#fff);box-shadow:0 16px 54px #0005;margin-bottom:10px}
 #tg2-oren .oren-header{background:#233a46;color:#fff;display:flex;align-items:center;gap:10px;padding:11px 14px}#tg2-oren .oren-avatar{font-size:23px}#tg2-oren .oren-title{font-weight:750;font-size:16px}#tg2-oren .oren-sub{font-size:11px;color:#d4e1e5}#tg2-oren .oren-header button{margin-left:auto;border:0;background:transparent;color:white;font-size:24px;padding:2px 8px}
 #tg2-oren .oren-toolbar{padding:9px 12px;border-bottom:1px solid var(--line,#ddd);display:flex;flex-wrap:wrap;align-items:center;gap:7px}#tg2-oren .oren-chip{border:1px solid var(--line,#c9d5db);border-radius:9px;background:var(--card,#fff);color:var(--ink,#15283b);padding:7px 10px;font-size:12px;min-height:34px}#tg2-oren .oren-chip[aria-pressed=true]{background:#e6f5ed;border-color:#378162;color:#145e40;font-weight:700}#tg2-oren .oren-chip:disabled{opacity:.52;cursor:default}
 #tg2-oren .oren-status{font-size:11px;color:var(--muted,#526478);padding:6px 12px;border-bottom:1px solid var(--line,#ddd)}#tg2-oren .oren-log{flex:1;overflow:auto;overscroll-behavior:contain;padding:12px;display:flex;flex-direction:column;gap:10px;scrollbar-width:thin;min-height:0}
 #tg2-oren .oren-message{border-radius:12px;padding:10px 12px;font-size:14px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere;max-width:95%;background:var(--bg,#f1f5f8);border:1px solid var(--line,#dbe4e9)}#tg2-oren .oren-message.user{align-self:flex-end;background:#e5f1ff;color:#193e72;border-color:#cfdef3}
 #tg2-oren .oren-entry{padding:6px 0;border-bottom:1px solid var(--line,#dbe4e9)}#tg2-oren .oren-entry:last-child{border-bottom:0}#tg2-oren .oren-entry strong{display:block;font-size:18px;line-height:1.35}#tg2-oren .oren-read{font-size:12px;color:var(--muted,#526478)}#tg2-oren .oren-entry button{margin-top:5px;font-size:11px}
 #tg2-oren .oren-form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,#ddd);align-items:end}#tg2-oren textarea{resize:none;min-height:42px;max-height:85px;flex:1;min-width:0;border:1px solid var(--line,#cbd5df);border-radius:12px;padding:10px;color:var(--ink,#15283b);background:var(--card,#fff);font-size:16px;line-height:1.3}#tg2-oren .oren-send{border:0;border-radius:10px;background:#dd7625;color:white;padding:12px 14px;font-weight:700;min-height:44px}#tg2-oren .oren-send:disabled{opacity:.5}#tg2-oren .oren-select-tools{padding:0 10px 10px;display:flex;flex-wrap:wrap;gap:7px;justify-content:space-between}#tg2-oren .oren-attachment{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid var(--line,#ddd);font-size:12px}#tg2-oren .oren-attachment img{height:64px;max-width:100px;object-fit:contain;border-radius:6px}#tg2-oren .oren-attachment span{flex:1} 
 @media(max-width:520px){#tg2-oren{right:10px;bottom:max(12px,env(safe-area-inset-bottom))}#tg2-oren .oren-panel{width:min(390px,calc(100vw - 20px));height:min(560px,72dvh)}#tg2-oren .oren-launch{width:52px;height:52px}}
 `;document.head.append(style);
 root.innerHTML='<section class="oren-panel" role="dialog" aria-label="Kang Oren AI" hidden><header class="oren-header"><span class="oren-avatar" aria-hidden="true">😸</span><div><div class="oren-title">Kang Oren AI</div><div class="oren-sub">Asisten belajar TG2</div></div><button type="button" data-close aria-label="Tutup chatbot">×</button></header><div class="oren-toolbar"><button type="button" class="oren-chip" data-local aria-pressed="true">Kamus kilat</button><button type="button" class="oren-chip" data-ai aria-pressed="false" disabled>AI online</button><select class="oren-chip" aria-label="Bahasa jawaban" data-lang><option value="id">Indonesia</option><option value="jv">Jawa</option></select></div><div class="oren-status" data-status></div><div class="oren-log" role="log" aria-live="polite"></div><div class="oren-attachment" data-attachment hidden><img data-preview alt="Pratinjau screenshot"><span>Screenshot akan dikirim ke OpenAI saat menekan Kirim.</span><button type="button" class="oren-chip" data-remove aria-label="Hapus screenshot">×</button></div><form class="oren-form"><textarea rows="1" maxlength="1200" placeholder="職長, 歩留り, arti kata…" aria-label="Tanyakan kosakata atau soal"></textarea><button type="submit" class="oren-send">Kirim</button></form><div class="oren-select-tools"><button type="button" data-selected class="oren-chip" disabled>Pakai teks terpilih</button><button type="button" data-upload class="oren-chip" disabled hidden>📷 Screenshot</button><input type="file" data-file accept="image/jpeg,image/png,image/webp" hidden><button type="button" data-clear class="oren-chip">Hapus chat</button></div></section><button type="button" class="oren-launch" title="Kang Oren AI" aria-label="Buka Kang Oren AI" aria-expanded="false">😸</button>';document.body.append(root);
 const $=s=>root.querySelector(s),panel=$('.oren-panel'),launch=$('.oren-launch'),log=$('.oren-log'),input=$('textarea'),send=$('.oren-send'),status=$('[data-status]'),idLang=$('[data-lang]');
 const locale=(id,jv)=>idLang.value==='jv'?jv:id;
 function state(){status.textContent=index.all.length.toLocaleString('id-ID')+' kosakata lokal · '+(aiReady?'AI online · tanpa batas harian':aiAllowed?'AI online belum diaktifkan':'Kamus lokal gratis');$('[data-ai]').disabled=!aiReady||busy;$('[data-upload]').hidden=!aiAllowed;$('[data-upload]').disabled=!aiReady||busy||preparing;send.disabled=busy||preparing;$('[data-local]').disabled=busy;root.querySelector('[data-local]').setAttribute('aria-pressed',String(mode==='local'));root.querySelector('[data-ai]').setAttribute('aria-pressed',String(mode==='ai'));}
 function append(text,user=false){const el=document.createElement('div');el.className='oren-message'+(user?' user':'');if(text)el.textContent=text;log.append(el);while(log.children.length>60)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;return el;}
 function clearAttachment(){attachmentEpoch++;imageData='';$('[data-preview]').removeAttribute('src');$('[data-attachment]').hidden=true;$('[data-file]').value='';}
 function reset(){chatEpoch++;clearAttachment();log.replaceChildren();append('Ketik kotoba Jepang, hiragana, romaji, utawa artinya. Kamus kilat menjawab dari materi TG2 yang sudah dimuat.');}
 function open(yes){panel.hidden=!yes;launch.setAttribute('aria-expanded',String(yes));if(yes)input.focus();else launch.focus();}
 function blocked(){return !document.documentElement.classList.contains('tg2-signed-in')||runningExamModes().some(m=>m!=='study');}
 function sync(){const hide=blocked();root.hidden=hide;if(hide){chatEpoch++;clearAttachment();panel.hidden=true;launch.setAttribute('aria-expanded','false');selected='';$('[data-selected]').disabled=true;}}
 const nav=document.querySelector('.wrap nav');if(nav)new MutationObserver(sync).observe(nav,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-selected']});new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']});document.addEventListener('tg2-exam-state',sync);sync();reset();state();
 launch.onclick=()=>{if(!blocked())open(panel.hidden);};$('[data-close]').onclick=()=>open(false);$('[data-clear]').onclick=reset;$('[data-local]').onclick=()=>{mode='local';clearAttachment();state();input.focus();};$('[data-ai]').onclick=()=>{if(aiReady){mode='ai';state();input.focus();}};
 async function attachImage(file){
  if(blocked()||!aiReady||busy||preparing||!file)return;
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12000000){append('Pilih PNG, JPG, atau WebP dengan ukuran maksimal 12 MB.');return;}
  clearAttachment();const epoch=attachmentEpoch;preparing=true;state();let url='';
  try{
   url=URL.createObjectURL(file);const img=new Image();img.src=url;await img.decode();
   if(!img.naturalWidth||!img.naturalHeight||img.naturalWidth*img.naturalHeight>50000000)throw Error('size');
   const canvas=document.createElement('canvas'),scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   let data=canvas.toDataURL('image/jpeg',.9);for(const q of [.78,.66,.55,.44]){if(data.length<=1900000)break;data=canvas.toDataURL('image/jpeg',q);}
   if(data.length>1900000||!data.startsWith('data:image/jpeg;base64,'))throw Error('size');
   if(blocked()||!aiReady||epoch!==attachmentEpoch)return;
   imageData=data;mode='ai';$('[data-preview]').src=data;$('[data-attachment]').hidden=false;input.focus();
  }catch(_){if(!blocked()&&epoch===attachmentEpoch)append('Gambar tidak dapat dibaca. Coba crop atau screenshot ulang.');}
  finally{if(url)URL.revokeObjectURL(url);preparing=false;$('[data-file]').value='';state();}
 }
 $('[data-upload]').onclick=()=>{if(!blocked()&&aiReady&&!busy&&!preparing)$('[data-file]').click();};
 $('[data-file]').onchange=e=>attachImage(e.target.files?.[0]);
 $('[data-remove]').onclick=()=>{clearAttachment();state();};
 input.addEventListener('paste',e=>{if(blocked()||!aiReady||busy||preparing)return;const file=[...(e.clipboardData?.files||[])].find(f=>f.type.startsWith('image/'));if(file){e.preventDefault();attachImage(file);}});
 document.addEventListener('selectionchange',()=>{if(blocked())return;const sel=window.getSelection();const node=sel?.anchorNode?.parentElement;if(node?.closest('#materi,#vocab,#kanji,#babBox,#examBox,#v1-public .v1box,#v1-private .v1box')&&String(sel).trim()){selected=String(sel).trim().slice(0,1200);$('[data-selected]').disabled=false;}});
 $('[data-selected]').onclick=()=>{if(!blocked()&&selected){input.value=selected;input.focus();}};
 function entry(result){const el=append(result.kind==='exact'?locale('Hasil kamus TG2','Asil kamus TG2'):result.kind==='parts'?locale('Pecahan kosakata (bukan terjemahan kalimat penuh)','Pecahan kosakata (dudu jarwan ukara lengkap)'):result.kind==='related'?locale('Kosakata terkait','Kosakata sing cocog'):locale('Belum ditemukan dalam kamus TG2. Coba kata yang lebih pendek atau hiragana.','Durung ketemu neng kamus TG2. Coba tembung luwih cendhak utawa hiragana.'));
  for(const v of result.items){const row=document.createElement('div');row.className='oren-entry';const jp=document.createElement('strong');jp.lang='ja';jp.setAttribute('translate','no');jp.classList.add('notranslate');jp.textContent=v.jp;row.append(jp);if(v.y){const reading=document.createElement('div');reading.className='oren-read';reading.textContent=v.y+' · '+romaji(v.y);row.append(reading);}const desc=document.createElement('div');let meaning=v.id;if(idLang.value==='jv'&&typeof jaw==='function')meaning=jaw(v.id);desc.textContent=meaning;row.append(desc);
   const page=[...v.pages].sort((a,b)=>a-b)[0];if(page){const b=document.createElement('button');b.type='button';b.className='oren-chip';b.setAttribute('data-tg2-ref-page',String(page));b.textContent=locale('Buka materi · Hal. ','Bukak materi · Kaca ')+(page-9);row.append(b);}else if(v.chapter){const note=document.createElement('small');note.textContent='Bab '+v.chapter;row.append(note);}el.append(row);}
  if(result.unknown.length){const note=document.createElement('small');note.textContent=locale('Bagian belum dikenali: ','Bagean durung dikenal: ')+result.unknown.join('');el.append(note);}log.scrollTop=log.scrollHeight;
 }
 root.querySelector('form').addEventListener('submit',async e=>{
  e.preventDefault();if(blocked()||busy||preparing)return;
  const image=imageData,val=input.value.trim()||(image?'Jelaskan soal pada screenshot langkah demi langkah.':'');
  if(!val)return;
  if(mode==='ai'&&!aiReady){append('AI online belum aktif. Gunakan Kamus kilat.');return;}
  input.value='';lastText=val;clearAttachment();append(val+(image?'\n📷 Screenshot terlampir':''),true);
  if(mode==='local'){entry(searchIndex(index,val));return;}
  const epoch=chatEpoch;busy=true;state();const reply=append(image?'Menganalisis screenshot…':'Menganalisis pertanyaan…');
  try{
   const {data,error}=await client.functions.invoke('tg2-oren-chat',{body:{mode:'chat',text:val,lang:idLang.value,...(image?{image}:{})}});
   if(blocked()||epoch!==chatEpoch){reply.remove();return;}
   if(error||!data?.text){
    let message='AI online tidak tersedia. Coba lagi atau gunakan Kamus kilat.';
    if(error?.context?.status===429)message='Layanan AI sedang membatasi permintaan. Coba lagi nanti.';
    reply.textContent=message;return;
   }
   reply.textContent=data.text;
  }catch(_){if(blocked()||epoch!==chatEpoch)reply.remove();else reply.textContent='Koneksi AI gagal. Coba Kamus kilat.';}
  finally{busy=false;state();sync();log.scrollTop=log.scrollHeight;}
 });
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();root.querySelector('form').requestSubmit();}});
 idLang.value=document.getElementById('langBtn')?.value==='jv'?'jv':'id';
 try{const {data,error}=await client.from('tg2_v1_access').select('owner_id').eq('owner_id',uid).maybeSingle();if(!error&&data?.owner_id===uid){const r=await client.functions.invoke('tg2-oren-chat',{body:{mode:'status'}});aiAllowed=!r.error&&r.data?.allowed===true;aiReady=aiAllowed&&r.data?.enabled===true&&r.data?.vision===true;}}catch(_){}state();
};
})();