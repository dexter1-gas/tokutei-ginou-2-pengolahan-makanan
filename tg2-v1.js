(function(){
'use strict';
window.tg2V1Setup=async function({client,uid}){
 const nav=document.querySelector('.wrap nav'),main=document.querySelector('.wrap main');
 if(!nav||!main||document.getElementById('v1-public'))return;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

 const figHTML=f=>{
 if(!f||typeof f!=='object')return '';
 const num=v=>Number.isFinite(Number(v))?Number(v):0;
 const color=c=>/^#[0-9a-f]{3,8}$/i.test(c||'')?c:'#16857e';
 const txt=(x,y,t,extra='')=>'<text x="'+x+'" y="'+y+'" fill="currentColor" font-size="12" '+extra+'>'+esc(t)+'</text>';
 const svg=(body,h=240,w=480)=>'<svg class="v1figure-svg" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(f.title||'図')+'">'+body+'</svg>';
 const legend=items=>'<div class="v1legend">'+items.map(a=>'<span><i style="color:'+color(a.color)+'">■</i> '+esc(a.label)+'</span>').join('')+'</div>';
 const rect=(x,y,w,h,c,stroke='')=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'" fill="'+color(c)+'" '+stroke+'/>';
 let body='';
 if(f.type==='pair')return '<div class="v1figure-pair">'+(f.figures||[]).map(figHTML).join('')+'</div>';
 if(f.type==='table'){
 body=(f.note?'<p>'+esc(f.note)+'</p>':'')+'<div class="v1table-wrap"><table><thead><tr>'+f.headers.map(t=>'<th>'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+f.rows.map(r=>'<tr>'+r.map(t=>'<td>'+esc(t)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }else if(f.type==='chart'){
 const min=num(f.minX),mx=num(f.maxX)||1,my=num(f.maxY)||1,X=x=>45+(num(x)-min)/(mx-min||1)*395,Y=y=>196-num(y)/my*162;
 let g='<path d="M45 24V196H445" fill="none" stroke="currentColor" stroke-width="1.5"/>';
 if(!f.hideTicks){const ticks=f.ticks||Array.from({length:5},(_,i)=>Math.round(min+(mx-min)*i/4));g+=ticks.map(t=>'<path d="M'+X(t)+' 196v4" stroke="currentColor"/>'+txt(X(t),214,t,'text-anchor="middle"')).join('');}
 g+=txt(45,15,f.yLabel||'')+txt(440,232,f.xLabel||'','text-anchor="end"');
 for(const a of f.series||[]){const p=a.points||[],c=color(a.color);if(a.mode!=='scatter')g+='<polyline points="'+p.map(([x,y])=>X(x)+','+Y(y)).join(' ')+'" stroke="'+c+'" stroke-width="2" fill="none" '+(a.mode==='dash'?'stroke-dasharray="5 5"':'')+'/>'; if(a.mode==='scatter'||a.mode==='line'&&p.length>2)g+=p.map(([x,y])=>'<circle cx="'+X(x)+'" cy="'+Y(y)+'" r="4" fill="'+c+'"/>').join('');}
 body=svg(g)+legend(f.series||[]);
 }else if(f.type==='hist'){
 const a=f.values||[],m=Math.max(1,...a.map(num)),w=390/(a.length||1);let g='<path d="M40 200H440" stroke="currentColor" fill="none"/>';
 g+=a.map((v,i)=>rect(40+i*w,200-num(v)/m*156,w,num(v)/m*156,'#9bbf78','stroke="#426238"')).join('');body=svg(g,220);
 }else if(f.type==='stacked'){
 let g='<path d="M45 28V200H440" stroke="currentColor" fill="none"/>'; for(let i=0;i<=100;i+=20)g+=txt(38,204-i*1.65,i,'text-anchor="end"');
 (f.values||[]).forEach((vs,i)=>{let y=200,x=74+i*(345/Math.max(1,f.values.length));vs.forEach((v,k)=>{const h=num(v)*1.65;y-=h;g+=rect(x,y,63,h,(f.colors||[])[k]);});g+=txt(x+31,220,(f.labels||[])[i],'text-anchor="middle"');});
 body=svg(g,236)+legend((f.categories||[]).map((label,i)=>({label,color:(f.colors||[])[i]})));
 }else if(f.type==='timeline'){
 const start=num(f.start),end=num(f.end),left=70,right=445,X=t=>left+(num(t)-start)/(end-start||1)*(right-left);
 const clockLabel=t=>{const mins=Math.round(t*60);return Math.floor(mins/60)+':'+String(mins%60).padStart(2,'0')};
 const first=Math.round(start*60),last=Math.round(end*60),fractional=last%60!==0;
 const axisY=fractional?44:30,firstRow=axisY+6;
 let g='<path d="M'+left+' '+axisY+'H'+right+'" stroke="currentColor" stroke-width="1" fill="none"/>';
 for(let m=first;m<=last;m+=15){
  const major=m%60===0,x=X(m/60),isEnd=m===last;
  g+='<path d="M'+x+' '+axisY+'v-'+(major||isEnd?7:3)+'" stroke="currentColor" stroke-width="'+(major||isEnd?1.3:.7)+'"/>';
  if(major||m===first)g+=txt(x,20,clockLabel(m/60),'text-anchor="middle"');
 }
 if(fractional)g+=txt(right+12,34,clockLabel(end),'text-anchor="end" font-weight="700"');
 else if((last-first)%15!==0)g+=txt(right,20,clockLabel(end),'text-anchor="middle"');
 (f.rows||[]).forEach((r,i)=>{const y=firstRow+i*48;g+=txt(60,y+22,r.label,'text-anchor="end"')+'<rect x="'+left+'" y="'+y+'" width="'+(right-left)+'" height="27" fill="#e8edf1" stroke="#526170"/>';for(const a of r.stops||[])g+=rect(X(a[0]),y,X(a[1])-X(a[0]),27,'#d33342');});
 body=svg(g,firstRow+Math.max(1,(f.rows||[]).length)*48+16)+(f.note?'<small>'+esc(f.note)+'</small>':'');
 }else return '';
 return '<figure class="v1figure">'+(f.title?'<figcaption>'+esc(f.title)+'</figcaption>':'')+body+(f.approx?'<small>図の再作成（概形）</small>':'')+'</figure>';
 };
 const lang=()=>document.getElementById('langBtn')?.value||'id';
 const lx=(i,j,a)=>lang()==='jv'?j:lang()==='ja'?a:i;
 const tt=(q,type,k)=>{const data=q.trans?.[lang()];return type==='o'?data?.o?.[k]:type==='e'?q.ex?.[lang()]:data?.q;};
 const sv=s=>s?'<span class="trl">'+esc(s)+'</span>':'';
 const label=kind=>kind==='chapter'?lx('Soal Bab V1','Soal Bab V1','章別問題 V1'):lx('Simulasi Ujian V1','Simulasi Ujian V1','模擬試験 V1');
 const accessLabel=p=>p?lx('V1 Pribadi','V1 Pribadi','V1 個人用'):lx('V1 Publik','V1 Publik','V1 共通');
 const calcBank=window.tg2CalculationBank||null;
 const pub=window.tg2V1Public||[];
 const calcMenu=()=>lx('Soal Hitungan','Soal Hitungan','計算問題');
 const menuLabel=key=>key==='calculation'?calcMenu():accessLabel(key==='private');
 const calcTitle=()=>lx('Hitungan Campuran · 100 Soal','Itungan Campuran · 100 Soal','計算問題・100問');
 const style=document.createElement('style');style.textContent='.v1box .v1grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:16px 0}.v1box .v1tile{text-align:left;border:1px solid var(--line);color:var(--ink);background:var(--card);padding:14px;border-radius:14px;cursor:pointer;font:inherit}.v1box .v1tile:hover{border-color:var(--accent)}.v1box .v1tile strong{display:block}.v1box .v1tile small{color:var(--muted)}.v1box .v1heading{margin:0 0 8px}.v1box .v1meta{color:var(--muted);font-size:.88rem}.v1box .v1review{border:1px solid var(--line);border-radius:12px;padding:14px;margin:12px 0}.v1box .v1review p{margin:6px 0}.v1box .v1review .good{color:#14805c;font-weight:700}.v1box .v1review .bad{color:#cb5353;font-weight:700}.v1box .v1nums{display:flex;flex-wrap:wrap;gap:5px;margin:14px 0}.v1box .v1nums button{min-width:34px}.v1box .v1nums button[aria-pressed=true]{outline:2px solid var(--indigo)}.v1box .v1nums button.answered{background:#19765c;color:#fff}.v1box .v1import{margin:14px 0;display:grid;gap:8px}.v1box pre{white-space:pre-wrap;word-break:break-word;font-size:12px}.v1box .v1row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.v1box .v1calc{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:12px 0}.v1box .v1calc input{max-width:100px;width:100%}.v1box .v1calc output{font-weight:700}';style.textContent+='.v1figure{margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:12px;overflow:hidden}.v1figure figcaption{font-weight:700;margin-bottom:8px}.v1figure-svg{width:100%;max-height:360px;display:block}.v1figure-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px}.v1figure-pair .v1figure{margin:0}.v1legend{display:flex;flex-wrap:wrap;gap:8px;font-size:.85rem}.v1table-wrap{overflow:auto}.v1figure table{border-collapse:collapse;width:100%;font-size:.95rem}.v1figure th,.v1figure td{border:1px solid var(--line);padding:7px;text-align:center;white-space:nowrap}.v1box .prompt,.v1review strong{white-space:pre-line}';style.textContent+=' .v1-private-ref{margin-top:12px}.v1-private-ref .v1-ref-main{background:var(--accent,var(--indigo,#2563eb));color:#fff;border-color:transparent;font-weight:700;padding:10px 13px;min-height:44px;text-align:left;white-space:normal}.v1-private-ref .tg2-ref-pages{gap:8px;flex-wrap:wrap}';document.head.append(style);
 let privateOK=false,privateBanks=[],active='public',privateLoading=false,privateStatus='',timer=null,privateLoadPromise=null;
 const state={public:{kind:null,run:null},private:{kind:null,run:null},calculation:{kind:null,run:null}};
 window.tg2V1ExamModes=()=>Object.values(state).filter(s=>s.run&&!s.run.done).map(s=>s.run.chatMode||'serious');
 const notifyOren=()=>document.dispatchEvent(new Event('tg2-exam-state'));
 const icon=priv=>priv?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7 7h10M7 12h10M7 17h6"/></svg>';
 function add(key){const priv=key==='private',button=document.createElement('button');button.setAttribute('role','tab');button.setAttribute('aria-selected','false');button.dataset.tab='v1-'+key;button.innerHTML=(key==='calculation'?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h1m3 0h1m3 0h0M8 15h1m3 0h1m3 0h0M8 18h1m3 0h1m3 0h0"/></svg>':icon(priv))+'<span></span>';button.querySelector('span').textContent=menuLabel(key);button.setAttribute('aria-controls','v1-'+key);nav.append(button);
 const panel=document.createElement('section');panel.className='panel';panel.id='v1-'+key;if(priv){panel.setAttribute('translate','no');panel.classList.add('notranslate');}panel.setAttribute('role','tabpanel');panel.innerHTML='<div class="card v1box"></div>';main.insertBefore(panel,main.querySelector('.foot'));button.addEventListener('click',()=>{active=key;document.querySelector('.wrap')?.classList.remove('home');document.getElementById('homeBtn')?.classList.remove('active');const crumb=document.getElementById('crumb');if(crumb)crumb.textContent='TG2 / '+menuLabel(key);nav.querySelectorAll('[role=tab]').forEach(b=>b.setAttribute('aria-selected',b===button));document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p===panel));render(key);if(priv&&!privateBanks.length&&!privateLoading)loadPrivate();});panel.addEventListener('click',e=>click(key,e));return button;}
 add('public');render('public');if(calcBank){add('calculation');render('calculation');}
 async function loadPrivate(){
  if(!privateOK)return;if(privateLoadPromise)return privateLoadPromise;privateLoading=true;render('private');
   privateLoadPromise=(async()=>{
  try{const {data,error}=await client.from('tg2_v1_banks').select('bank_id,kind,title,chapter,exam_date,duration_minutes,questions').eq('owner_id',uid).order('kind').order('bank_id');if(error)throw error;privateBanks=data||[];privateStatus='';}catch(_){privateStatus=lx('Tidak bisa memuat bank pribadi.','Bank pribadi ora bisa dimuat.','個人用バンクを読み込めません。');}
  finally{privateLoading=false;privateLoadPromise=null;render('private');}
  })();return privateLoadPromise;
 }
 const ready=await client.from('tg2_v1_access').select('owner_id').eq('owner_id',uid).maybeSingle();
 if(!ready.error&&ready.data?.owner_id===uid){privateOK=true;add('private');render('private');}
 function clock(r){return Math.max(0,Math.ceil((r.endAt-Date.now())/1000));}
 function fmt(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');}
 function bankList(key){return key==='calculation'?(calcBank?[calcBank]:[]):key==='private'?privateBanks:pub;}
 function heading(key){return '<h2 class="v1heading">'+esc(menuLabel(key))+'</h2>';}
 function render(key){const box=document.querySelector('#v1-'+key+' .v1box');if(!box)return;const s=state[key],priv=key==='private',r=s.run;
 if(r){renderRun(box,key,r);return;}
 if(key==='calculation'){box.innerHTML=heading(key)+'<p class="v1meta">'+esc(lx('100 soal hitungan campuran berdasarkan materi TG2. Latihan orisinal, bukan soal resmi.','100 soal itungan campuran adhedhasar materi TG2. Latihan asli, dudu soal resmi.','TG2教材に基づく計算練習100問。オリジナル問題であり、公式問題ではありません。'))+'</p><div class="v1grid"><button class="v1tile" data-bank="'+esc(calcBank.bank_id)+'"><strong>∑ '+esc(calcTitle())+'</strong><small>'+esc(lx('150 menit · pilihan ganda · tabel, grafik, pembahasan dan referensi materi','150 menit · pilihan ganda · tabel, grafik, andharan lan referensi materi','150分・選択式・表・グラフ・解説・教材参照'))+'</small></button></div>';return;}
 const intro=priv?lx('Khusus akunmu. Data tidak dipublikasi ke GitHub.','Mung kanggo akunmu. Data ora dipublikasi menyang GitHub.','このアカウント専用。GitHubには公開しません。'):lx('Koleksi latihan orisinal dari bank soal sebelumnya; tersedia untuk semua akun TG2. Bukan soal resmi.','Koleksi latihan orisinal saka bank soal lawas; kabeh akun TG2 bisa ngakses. Dudu soal resmi.','既存のオリジナル練習問題集。全TG2アカウントで利用できます。公式問題ではありません。');
 let html=heading(key)+'<p class="v1meta">'+esc(intro)+'</p>';

 if(priv){html+='<div class="v1import"><button class="chip" data-v1="reload">'+esc(lx('Muat ulang bank pribadi','Muat maneh bank pribadi','個人用バンクを更新'))+'</button><label>'+esc(lx('Impor file JSON berizin untuk penggunaan pribadi','Impor file JSON sing diidini kanggo pribadi','個人利用許可のあるJSONを読み込む'))+'<input type="file" accept=".json,application/json" data-v1-file></label><details><summary>'+esc(lx('Format file impor','Format file impor','インポート形式'))+'</summary><pre>'+esc(JSON.stringify({banks:[{bank_id:"contoh-1",kind:"simulation",title:"Judul paket",exam_date:null,duration_minutes:70,questions:[{q:"日本語の問題",o:["A","B","C","D"],a:0,trans:{id:{q:"Pertanyaan",o:["A","B","C","D"]},jv:{q:"Pitakon",o:["A","B","C","D"]}},ex:{id:"Pembahasan",jv:"Andharan",ja:"解説"}}]}]},null,2))+'</pre></details><p role="status" class="v1meta">'+esc(privateStatus||(privateLoading?lx('Memuat…','Muat…','読み込み中…'):''))+'</p></div>';}
 html+='<div class="v1row"><button class="chip" aria-pressed="'+(s.kind==='chapter')+'" data-kind="chapter">'+esc(label('chapter'))+'</button><button class="chip" aria-pressed="'+(s.kind==='simulation')+'" data-kind="simulation">'+esc(label('simulation'))+'</button></div>';
 if(!s.kind){box.innerHTML=html;return;}
 let banks=bankList(key).filter(b=>b.kind===s.kind&&b.special!=='calculation');
 if(priv&&s.kind==='simulation'){
  const examNumber=b=>{const id=String(b.bank_id??'').match(/^exam-(?:\d{4}-\d{2}-\d{2}-)?(\d+)$/i);const title=String(b.title??'').match(/(?:soal\s+ujian|ujian)\s*(?:no\.?\s*)?(\d+)/i);return id?Number(id[1]):title?Number(title[1]):Infinity;};
  banks.sort((a,b)=>{const na=examNumber(a),nb=examNumber(b);return na!==nb?na-nb:String(a.bank_id).localeCompare(String(b.bank_id));});
 }
 html+='<div class="v1grid">'+banks.map((b,i)=>'<button class="v1tile" data-bank="'+esc(b.bank_id)+'"><strong>'+esc(!priv&&b.kind==='chapter'?lx('Bab ','Bab ','第')+b.chapter+(lang()==='ja'?'章':''):!priv?lx('Paket ','Paket ','セット ')+(i+1):b.title)+'</strong><small>'+b.questions.length+' '+esc(lx('soal','soal','問'))+(b.kind==='simulation'?' · '+b.duration_minutes+' '+esc(lx('menit','menit','分')):'')+(b.exam_date?' · '+esc(b.exam_date):'')+'</small></button>').join('')+'</div>';
 if(!banks.length&&!privateLoading)html+='<p class="v1meta">'+esc(lx('Belum ada bank soal. Impor file yang sah terlebih dahulu.','Durung ana bank soal. Impor file sing sah dhisik.','問題バンクがありません。許可済みのファイルを読み込んでください。'))+'</p>';
 box.innerHTML=html;
 }
 function start(key,b){window.tg2ChooseExamChat((mode,refs)=>startWithChat(key,b,mode,refs));}
 function startWithChat(key,b,mode,refs){const qs=b.questions.slice(),s=state[key];if(b.kind==='chapter')qs.sort(()=>Math.random()-.5);s.run={bank:b,qs,i:0,answers:{},done:false,review:false,chatMode:mode,referenceMode:window.tg2ExamReferenceAllowed(mode,refs),endAt:b.kind==='simulation'?Date.now()+b.duration_minutes*60000:null};notifyOren();render(key);if(!timer)timer=setInterval(tick,500);}
 function tick(){let ongoing=false;for(const key of ['public','private','calculation']){const r=state[key].run;if(r?.endAt&&!r.done){ongoing=true;const time=clock(r);const out=document.querySelector('#v1-'+key+' [data-v1-clock]');if(out&&out.textContent!==fmt(time))out.textContent=fmt(time);if(!time)finish(key);}}if(!ongoing){clearInterval(timer);timer=null;}}
 function finish(key){const r=state[key].run;if(!r)return;r.done=true;render(key);notifyOren();}
 function name(r,key){if(r.bank.special==='calculation')return calcTitle();return key==='public'&&r.bank.kind==='chapter'?lx('Bab ','Bab ','第')+r.bank.chapter+(lang()==='ja'?'章':''):key==='public'?lx('Paket V1','Paket V1','V1セット')+' '+r.bank.bank_id.split('-').at(-1):r.bank.title;}
 const privateTopics=[[/ボトルネック/iu,[102,117]],
  [/人時生産性|人時.*生産|工数|MH/iu,[100,98]],
  [/標準偏差|[3３]\s*[σΣ]|スリーシグマ|σ/iu,[81,82,108]],
  [/歩留[りまり]*|歩留まり/iu,[103,106,107]],
  [/原単位/iu,[97,96]],
  [/作業開始|A号機|B号機/iu,[109,110]],
  [/稼働率|稼働表|停止時間|チョコ停|負荷時間/iu,[109,110,114]],
  [/ライン.*(標準能力|生産能力)|工程.*(処理能力|標準能力)/iu,[98,100,102]],
  [/進捗管理|進捗管理図|標準線|出来高|納期|標準時間/iu,[98,99,101]],
  [/QCD/iu,[63,95]],
  [/原価|労務費|製造費|材料費/iu,[95,97,108]],
  [/ヒストグラム/iu,[88,89]],
  [/管理図|管理限界線|中心線|UCL|LCL/iu,[90,92,93]],
  [/散布図|相関|湿度.*温度/iu,[87]],
  [/パレート図/iu,[86]],
  [/特性要因図/iu,[91]],
  [/工場.*(20代|年代|割合)|20代以下/iu,[85,83]],
  [/レーダーチャート|円グラフ|帯グラフ|折れ線グラフ|棒グラフ|QCの7|QC7|QCの７/iu,[83,84,85]],
  [/チェックシート/iu,[91,43]],
  [/ノロウイルス/iu,[46,47]],
  [/サルモネラ|カンピロバクター|黄色ブドウ|腸炎ビブリオ|ボツリヌス|ウェルシュ|アニサキス|ヒスタミン|細菌|寄生虫/iu,[33,34,44,45,46]],
  [/アレルゲン|アレルギー|アレルギ/iu,[33,34,69]],
  [/物理的危害|化学的危害|生物的危害/iu,[33,34,55]],
  [/フードディフェンス|食品防御/iu,[144,145]],
  [/HACCPチーム|チームの編成/iu,[49]],
  [/フローダイアグラム|製造工程一覧図/iu,[51,52,53]],
  [/重要管理点|CCP/iu,[55,56,57]],
  [/モニタリング/iu,[57,58]],
  [/管理基準|CLの|臨界限界/iu,[56,57]],
  [/改善措置|逸脱/iu,[58,60]],
  [/検証方法|妥当性確認|バリデーション/iu,[59,60]],
  [/HACCP/iu,[48,49,61]],
  [/SSOP|衛生標準作業手順|SOP/iu,[36,38,39]],
  [/洗浄|洗剤|殺菌|清掃|サニテーション/iu,[37,38,39,73,74,75,76]],
  [/食品衛生法|食品表示法|計量法|賞味期限|消費期限|法令/iu,[68,69]],
  [/校正|はかり|秤|計量器/iu,[69,71]],
  [/ATP|代理特性|官能検査|抜取検査|検査/iu,[71,72]],
  [/FSSC\s*22000|ISO\s*(9001|14001|22000)|食品安全マネジメント/iu,[150,70]],
  [/トレーサビリティ|トレースバック|トレースフォワード|BSE/iu,[77,150,151]],
  [/サプライチェーン/iu,[143,151]],
  [/食中毒/iu,[44,45,46,47]],
  [/危害要因|異物混入|ガラス片|金属片/iu,[33,34,55]],
  [/作業者の衛生|作業服|手洗い|健康チェック|食堂/iu,[40,41,42]],
  [/5\s*S|整理.*整頓|清潔.*清掃/iu,[35,125]],
  [/PDCA|SDCA/iu,[64,65]],
  [/ヒヤリ[・･-]?ハット/iu,[127,128]],
  [/ヒューマンエラー|近道|省略行動|危険軽視|場面行動本能|集団欠陥/iu,[128,129,130]],
  [/危険予知|KYT|KY活動|ラウンド/iu,[126,127]],
  [/リスクアセスメント|リスクポイント|リスクレベル|重大性|リスク低減/iu,[133,134,135,136,137]],
  [/フールプルーフ|フェールセーフ/iu,[131,132]],
  [/保護具|安全カバー|インターロック|ガード|巻き込まれ|挟まれ|騒音/iu,[131,132,136,137]],
  [/熱中症|健康管理|体調/iu,[139,140,124]],
  [/災害|火災|消火|緊急|応急措置/iu,[137,138,139]],
  [/OSHMS|労働安全衛生マネジメント/iu,[152]],
  [/労働安全|労働災害|安全活動/iu,[121,122,123,124]],
  [/ハラスメント|パワハラ|セクハラ/iu,[25,26,27,28,29]],
  [/OJT|Off.?JT|指導・教育|教育訓練|技能教育|知識教育|部下の指導/iu,[22,23,24]],
  [/設備管理|予防保全|故障|始業点検|保全|終了時点検/iu,[113,114,125,126]],
  [/食品ロス|廃棄物/iu,[115,116,151]],
  [/環境対策|排水|二酸化炭素|CO2|省エネ/iu,[115,116,152]],
  [/SDGs|ESG|デューデリジェンス/iu,[145,146]],
  [/品質保証|品質管理/iu,[63,64,70]],
  [/生産性|生産管理/iu,[95,97,98,100]],
  [/異常時|異常発見|異常.*対応|異常な|異常を発見/iu,[137,138,101]],
  [/リーダーシップ|コミュニケーション|職長の役割|職長の業務|部下/iu,[18,19,20,21,24]],
  [/日本の生活|交通|在留資格|永住/iu,[11,12,13,14,15]]];
 const refNorm=s=>String(s??'').normalize('NFKC').replace(/\s/gu,'');
 function privateResolveReference(q,hint){
  const valid=pages=>[...new Set((Array.isArray(pages)?pages:[]).map(Number).filter(p=>Number.isInteger(p)&&p>=10&&p<=165))];
  const recorded=valid(q.srcPages);if(recorded.length)return {kind:'recorded',pages:recorded};
  const prompt=refNorm(q.q),answer=refNorm(q.o?.[q.a]);
  const rule=(/ボトルネック/iu.test(answer)&&/能力|工程|生産ライン/iu.test(prompt)?privateTopics[0]:null)||privateTopics.find(([re])=>re.test(prompt))||privateTopics.find(([re])=>re.test(answer))||privateTopics.find(([re])=>re.test(refNorm(q.figure?.title)));
  if(rule)return {kind:'related',pages:rule[1]};
  try{
   if(typeof tg2ResolveReference==='function'){
    const r=tg2ResolveReference(q,hint),pages=valid(r?.pages);if(pages.length)return {kind:r.kind,pages};
   }
  }catch(err){console.warn('Private material reference unavailable',err);}
  return {kind:'none',pages:[]};
 }
 function privateReferenceHTML(q,hint){
  const ref=privateResolveReference(q,hint);
  if(!ref.pages.length)return window.tg2ReferenceHTML?window.tg2ReferenceHTML(q,hint):'<p class="v1meta">'+esc(lx('Rujukan belum ditemukan.','Rujukan durung ditemokake.','参照先未特定'))+'</p>';
  const label=ref.kind==='recorded'?lx('Rujukan tercatat','Rujukan kacathet','登録済み参照'):ref.kind==='chapter'?lx('Bab terkait · halaman tepat belum ditemukan','Bab terkait · kaca pas durung ditemokake','関連章・該当ページ未特定'):lx('Materi terkait · saran topik','Materi sing cocog · saran topik','関連教材・提案');
  const buttons=ref.pages.slice(0,3).map((p,i)=>{
   const chapter=p<30?1:p<62?2:p<94?3:p<120?4:p<142?5:p<148?6:0;
   const where=(chapter?lx('Bab ','Bab ','第')+chapter+(lang()==='ja'?'章':''):lx('Referensi','Referensi','参考'))+' · '+lx('Halaman ','Kaca ','ページ ')+(p-9);
   const prefix=i===0?lx('Buka materi','Bukak materi','教材を開く')+' · ':'';
   return '<button type="button" class="tg2-ref-link'+(i===0?' v1-ref-main':'')+'" data-tg2-ref-page="'+p+'">'+esc(prefix+where)+' <span aria-hidden="true">↗</span></button>';
  }).join('');
  return '<div class="tg2-ref v1-private-ref"><strong>'+esc(label)+'</strong><div class="tg2-ref-pages">'+buttons+'</div></div>';
 }
 function renderRun(box,key,r){const n=r.qs.length,q=r.qs[r.i],cnt=Object.keys(r.answers).length,correct=r.qs.filter((q,i)=>r.answers[i]===q.a).length;const weight=x=>Number.isInteger(x.points)&&x.points>0&&x.points<=100?x.points:1,total=r.qs.reduce((sum,x)=>sum+weight(x),0),earned=r.qs.reduce((sum,x,i)=>sum+(r.answers[i]===x.a?weight(x):0),0),weighted=r.qs.some(x=>weight(x)!==1);
 let html='<div class="v1row"><button class="chip" data-v1="back">'+esc(lx('Kembali','Bali','戻る'))+'</button><strong>'+esc(name(r,key))+'</strong></div>';
 if(r.qs.some(q=>q.provisional))html+='<p class="v1meta">'+esc(lx('Kunci latihan sementara; belum diverifikasi dengan kunci sumber.','Kunci latihan sementara, durung dicocogake karo kunci sumber.','暫定解答（原本の正解未確認）'))+'</p>';
 if(r.done){html+='<p class="score">'+earned+' / '+total+' ('+Math.round(earned/total*100)+'%)</p><p>'+esc(r.bank.kind==='simulation'?(earned/total>=.8?lx('Lulus latihan','Lolos latihan','合格'):lx('Belum lulus latihan','Durung lolos latihan','不合格')):lx('Selesai','Rampung','終了'))+'</p><button class="btn" data-v1="review">'+esc(lx('Lihat pembahasan','Deleng andharan','解説を見る'))+'</button>';
 if(weighted){html+='<p class="v1meta">'+esc(lx('Jawaban benar','Jawaban bener','正解数'))+': '+correct+' / '+n+'</p>';const groups=[...new Set(r.qs.map(x=>x.section).filter(Boolean))];for(const section of groups){const members=r.qs.map((x,i)=>({x,i})).filter(v=>v.x.section===section);html+='<p class="v1meta">'+esc(section)+' · '+members.reduce((s,v)=>s+(r.answers[v.i]===v.x.a?weight(v.x):0),0)+' / '+members.reduce((s,v)=>s+weight(v.x),0)+'</p>';}} if(r.review)html+=r.qs.map((q,i)=>'<div class="v1review"><p><strong>'+(i+1)+'. '+esc(q.q)+'</strong>'+(key==='private'?'':sv(tt(q,'q')))+'</p>'+(q.section?'<p class="v1meta">'+esc(q.section)+' · '+weight(q)+' '+esc(lx('poin','poin','点'))+'</p>':'')+figHTML(q.figure)+q.o.map((o,k)=>'<p class="'+(k===q.a?'good':r.answers[i]===k?'bad':'')+'">'+String.fromCharCode(65+k)+'. '+esc(o)+(key==='private'?'':sv(tt(q,'o',k)))+'</p>').join('')+'<p>'+esc(tt(q,'e')||lx('Pembahasan bahasa ini belum tersedia.','Andharan basa iki durung ana.','この言語の解説は未収録です。'))+'</p>'+((key==='private'||r.bank.special==='calculation')?privateReferenceHTML(q,r.bank.chapter):(window.tg2ReferenceHTML?window.tg2ReferenceHTML(q,r.bank.chapter):''))+'</div>').join('');
 box.innerHTML=html;return;}
 html+='<div class="exam-top">'+window.tg2ExamChatBadge(r.chatMode,r.referenceMode)+'<p class="prog">'+esc(lx('Soal','Soal','問題'))+' '+(r.i+1)+' / '+n+' · '+cnt+'/'+n+'</p>'+(r.endAt?'<div class="timer" data-v1-clock>'+fmt(clock(r))+'</div>':'')+'</div><div class="exam-progress"><span style="width:'+cnt/n*100+'%"></span></div>'+(q.section?'<p class="v1meta">'+esc(q.section)+' · '+weight(q)+' '+esc(lx('poin','poin','点'))+'</p>':'')+figHTML(q.figure)+'<p class="prompt">'+esc(q.q)+(key==='private'?'':sv(tt(q,'q')))+'</p>'+window.tg2ExamLiveReference(r.chatMode,r.referenceMode,()=>(key==='private'||r.bank.special==='calculation')?privateReferenceHTML(q,r.bank.chapter):(window.tg2ReferenceHTML?window.tg2ReferenceHTML(q,r.bank.chapter):''));
 html+='<div class="opts">'+q.o.map((t,k)=>'<button class="opt '+(r.answers[r.i]===k?'right':'')+'" data-answer="'+k+'" aria-pressed="'+(r.answers[r.i]===k)+'">'+esc(t)+(key==='private'?'':sv(tt(q,'o',k)))+'</button>').join('')+'</div>';
 html+='<div class="v1row"><button class="chip" data-v1="prev" '+(r.i===0?'disabled':'')+'>'+esc(lx('Sebelumnya','Sadurunge','前へ'))+'</button><button class="chip" data-v1="next" '+(r.i===n-1?'disabled':'')+'>'+esc(lx('Berikutnya','Sabanjure','次へ'))+'</button><button class="btn" data-v1="finish">'+esc(lx('Kumpulkan','Kumpulke','提出'))+'</button></div><div class="v1nums">'+r.qs.map((_,i)=>'<button class="chip '+(r.answers[i]!==undefined?'answered':'')+'" data-jump="'+i+'" aria-pressed="'+(r.i===i)+'">'+(i+1)+'</button>').join('')+'</div>';
 html+='<div class="v1calc"><input type="number" step="any" aria-label="A" data-val="a"><select data-val="op" aria-label="Operator"><option>+</option><option>−</option><option>×</option><option>÷</option><option>%</option></select><input type="number" step="any" aria-label="B" data-val="b"><button class="chip" data-v1="calc">=</button><output data-v1-out></output></div>';
 box.innerHTML=html;
 }
 function click(key,e){const b=e.target.closest('button');if(!b)return;const s=state[key],r=s.run;
 if(b.dataset.kind){s.kind=b.dataset.kind;render(key);return;}
 if(b.dataset.bank){const bank=bankList(key).find(x=>x.bank_id===b.dataset.bank);if(bank&&bank.questions.length)start(key,bank);return;}
 if(b.dataset.answer!==undefined&&r&&!r.done){r.answers[r.i]=Number(b.dataset.answer);render(key);return;}
 if(b.dataset.jump!==undefined&&r&&!r.done){r.i=Number(b.dataset.jump);render(key);return;}
 switch(b.dataset.v1){
 case 'reload':loadPrivate();break;
 case 'back':if(r&&!r.done&&!confirm(lx('Keluar dari latihan ini?','Metu saka latihan iki?','練習を終了しますか？')))return;s.run=null;render(key);notifyOren();break;
 case 'prev':if(r&&r.i>0){r.i--;render(key);}break;
 case 'next':if(r&&r.i<r.qs.length-1){r.i++;render(key);}break;
 case 'finish':if(r&&confirm(lx('Kumpulkan jawaban?','Kumpulke jawaban?','回答を提出しますか？')))finish(key);break;
 case 'review':if(r){r.review=!r.review;render(key);}break;
 case 'calc':{const box=b.closest('.v1calc'),a=Number(box.querySelector('[data-val=a]').value),v=Number(box.querySelector('[data-val=b]').value),op=box.querySelector('[data-val=op]').value;const y=op==='+'?a+v:op==='−'?a-v:op==='×'?a*v:op==='÷'?a/v:a*v/100;box.querySelector('output').textContent=Number.isFinite(y)?String(Math.round(y*1e8)/1e8):'—';break;}
 }
 }
 function cleanBank(b){const str=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('invalid text');return v.trim()};if(!b||!['chapter','simulation'].includes(b.kind)||!Array.isArray(b.questions)||b.questions.length<1||b.questions.length>500)throw Error('invalid bank');
 const id=str(b.bank_id,80);if(!/^[\w-]+$/.test(id))throw Error('invalid id');const ch=b.kind==='chapter'?Number(b.chapter):null;if(b.kind==='chapter'&&(!Number.isInteger(ch)||ch<1||ch>6))throw Error('invalid chapter');
 const date=b.exam_date||null;if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(Date.parse(date))))throw Error('invalid date');
 const m=Number(b.duration_minutes??70);if(!Number.isInteger(m)||m<1||m>240)throw Error('invalid duration');
 const questions=b.questions.map(q=>{if(!q||!Array.isArray(q.o)||q.o.length!==4||!Number.isInteger(q.a)||q.a<0||q.a>3)throw Error('invalid question');const result={q:str(q.q,8000),o:q.o.map(o=>str(o,4000)),a:q.a,trans:{},ex:{}};for(const l of ['id','jv','ja']){const t=q.trans?.[l];if(t){if(!Array.isArray(t.o)||t.o.length!==4)throw Error('invalid translation');result.trans[l]={q:str(t.q,8000),o:t.o.map(o=>str(o,4000))};}if(q.ex?.[l])result.ex[l]=str(q.ex[l],16000);}return result;});
 return {owner_id:uid,bank_id:id,kind:b.kind,title:str(b.title,160),chapter:ch,exam_date:date,duration_minutes:m,questions};}
 if(privateOK)document.getElementById('v1-private').addEventListener('change',async e=>{const input=e.target.closest('[data-v1-file]');if(!input?.files?.[0])return;const file=input.files[0];if(!confirm(lx('Saya memiliki izin menyimpan file ini untuk penggunaan pribadi. Lanjutkan impor?','Aku duwe izin nyimpen file iki kanggo pribadi. Terusna impor?','個人利用の許可があります。インポートしますか？'))){input.value='';return;}
 try{if(file.size>8*1024*1024)throw Error('too large');const raw=JSON.parse(await file.text());if(!Array.isArray(raw.banks)||!raw.banks.length||raw.banks.length>100)throw Error('invalid banks');const rows=raw.banks.map(cleanBank);if(new Set(rows.map(r=>r.bank_id)).size!==rows.length)throw Error('duplicate ids');const {error}=await client.from('tg2_v1_banks').upsert(rows,{onConflict:'owner_id,bank_id'});if(error)throw error;await loadPrivate();privateStatus=lx('Impor berhasil.','Impor kasil.','インポート成功。');}catch(_){privateStatus=lx('Impor gagal. Periksa format dan ukuran file.','Impor gagal. Priksa format lan ukuran file.','インポートに失敗しました。形式とサイズを確認してください。');}render('private');});

 // Bidirectional references: practice existing questions from the currently open material page.
 function installMaterialPractice(){
  const panel=document.getElementById('materi'),box=document.getElementById('matBox');
  if(!panel||!box||document.getElementById('tg2-material-practice'))return;
  const style=document.createElement('style');
  style.textContent='#tg2-material-practice{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:12px 14px;margin:0 0 10px;border:1px solid var(--line,#64748b);border-radius:13px;background:var(--card,#fff);color:var(--ink,#172033)}#tg2-material-practice button{min-height:44px}#tg2-practice-dialog{box-sizing:border-box;width:min(820px,calc(100% - 24px));max-height:90vh;max-height:90dvh;overflow:auto;padding:clamp(12px,3vw,24px);border:1px solid var(--line,#64748b);border-radius:18px;background:var(--card,#fff);color:var(--ink,#172033);box-shadow:0 24px 80px #0007;overscroll-behavior:contain}#tg2-practice-dialog::backdrop{background:#081225b0}#tg2-practice-dialog .mp-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:space-between}#tg2-practice-dialog h2{margin:8px 0;font-size:1.25rem}#tg2-practice-dialog button{min-height:44px;white-space:normal}#tg2-practice-dialog .mp-list{display:grid;gap:8px;margin:12px 0}#tg2-practice-dialog .mp-item{display:grid;gap:5px;width:100%;text-align:left;border:1px solid var(--line,#64748b);border-radius:12px;padding:12px;background:var(--card,#fff);color:inherit;cursor:pointer;overflow-wrap:anywhere}#tg2-practice-dialog .mp-item:hover,#tg2-practice-dialog [aria-pressed=true]{outline:2px solid var(--accent,#16857e);outline-offset:-2px}#tg2-practice-dialog .mp-muted{color:var(--muted,#64748b);font-size:.85rem}#tg2-practice-dialog .mp-question{white-space:pre-wrap;overflow-wrap:anywhere;font-size:1.05rem;line-height:1.7}#tg2-practice-dialog .mp-correct{border:2px solid #16845b!important}#tg2-practice-dialog .mp-wrong{border:2px solid #c34d4d!important}#tg2-practice-dialog .mp-result{padding:12px;border:1px solid var(--line,#64748b);border-radius:10px;margin:10px 0;white-space:pre-wrap;overflow-wrap:anywhere}#tg2-practice-dialog .qfig{max-width:100%;overflow:auto}#tg2-practice-dialog .qfig img{max-width:100%;height:auto}#tg2-practice-dialog .qfig svg{max-width:100%;height:auto}';
  document.head.append(style);
  const bar=document.createElement('div');bar.id='tg2-material-practice';
  const caption=document.createElement('strong'),button=document.createElement('button');
  button.type='button';button.className='btn';bar.append(caption,button);box.before(bar);
  const currentPage=()=>Number(document.getElementById('mSel')?.value)||0;
  const pageName=p=>lx('Halaman ','Kaca ','ページ ')+(p>9?p-9:p)+(p>9?' · PDF '+p:'');
  const tr=(id,jv,ja)=>lx(id,jv,ja);
  function syncBar(){caption.textContent=tr('Latihan terkait materi','Latihan sing cocog karo materi','教材に関連する練習');button.textContent=tr('Buka soal terkait →','Bukak soal sing cocog →','関連問題を開く →');button.disabled=!currentPage();}
  syncBar();
  document.addEventListener('tg2-language',syncBar);
  document.addEventListener('change',e=>{if(e.target.id==='mSel')syncBar();});
  const mo=new MutationObserver(syncBar);mo.observe(box,{childList:true});
  function examRunning(){
   try{if(typeof bab!=='undefined'&&bab.mode==='q')return true;}catch(_){}
   try{if(typeof exam!=='undefined'&&exam.mode==='q'&&!exam.submitted)return true;}catch(_){}
   return Object.values(state).some(s=>s.run&&!s.run.done);
  }
  let indexCache=null,privateSeen=null,building=null,indexGeneration=0;
  document.addEventListener('tg2-language',()=>{indexCache=null;});
  function banks(){
   const rows=[];
   // V1 banks already contain the original chapter/simulation collections. Include newer normal banks as well.
   const addNormal=(source,kind)=>{for(const [num,qs] of Object.entries(source||{}))if(Array.isArray(qs))rows.push({key:'normal',kind,title:kind==='chapter'?tr('Bab ','Bab ','第')+num:tr('Paket ujian ','Paket ujian ','試験セット ')+num,chapter:kind==='chapter'?Number(num):null,questions:qs});};
   try{if(typeof SOAL_BANK!=='undefined')addNormal(SOAL_BANK,'chapter');}catch(_){}
   try{if(typeof UJIAN!=='undefined')addNormal(UJIAN,'simulation');}catch(_){}
   for(const [key,items] of [['public',pub],['private',privateOK?privateBanks:[]]])for(const b of items)if(Array.isArray(b.questions))rows.push({...b,key});
   if(calcBank)rows.push({...calcBank,key:'calculation',kind:'calculation'});
   return rows;
  }

  // PDF page IDs match mSel. Printed page numbers start nine pages later.
  const chapterOf=p=>p<10||p>147?0:p<30?1:p<62?2:p<94?3:p<120?4:p<142?5:6;
  const norm=s=>refNorm(s).toUpperCase().replace(/[・･‐‑–—−-]/gu,'');
  // Topic, applicable chapters, expressions in the Japanese prompt/lesson.
  // Specific concepts precede generic wording such as "quality" or "worker".
  const topics=[
   ['KYT · 危険予知','5',/危険予知|KYT|KY活動|KYミーティング|4ラウンド|ラウンド[1-4]|第?[1-4]ラウンド/],
   ['ヒヤリ・ハット','5',/ヒヤリハット|ハインリッヒ|ヒヤリと|ハッとした/],
   ['設備点検','45',/設備点検|始業点検|終了時点検|作業前の点検|定期点検|法定点検/],
   ['リスクアセスメント','5',/リスクアセスメント|リスク低減|リスクポイント|リスクレベル|リスクの見積|危険性[、とや]?有害性/],
   ['ヒューマンエラー','5',/ヒューマンエラー|場面行動本能|危険軽視|近道行動|省略行動|集団欠陥/],
   ['機械の安全','5',/フールプルーフ|フェールセーフ|安全カバー|インターロック|安全装置|危険源|挟まれ|巻き込まれ/],
   ['保護具','5',/保護具|防護具|安全靴|保護眼鏡/],
   ['熱中症','5',/熱中症|WBGT/],
   ['緊急対応','5',/緊急時|応急措置|応急手当|消火器|火災|非常口|避難経路/],
   ['OSHMS','5',/OSHMS|OHSAS|労働安全衛生マネジメント/],
   ['労働災害','5',/労働災害|休業災害|度数率|強度率/],
   ['HACCP','2',/HACCP|ハサップ|重要管理点|CCP|管理基準|モニタリング|フローダイアグラム|製造工程一覧図|改善措置|危害要因分析|7原則|12手順|記録と保存方法の設定/],
   ['危害要因','2',/危害要因|物理的危害|生物的危害|化学的危害|異物混入/],
   ['アレルゲン','23',/アレルゲン|アレルギー?|特定原材料/],
   ['食中毒','2',/食中毒|ノロウイルス|サルモネラ|カンピロバクター|黄色ブドウ|腸炎ビブリオ|ボツリヌス|ウェルシュ|アニサキス|ヒスタミン|寄生虫/],
   ['衛生管理','2',/手洗い|作業者の衛生|作業服|健康チェック|一般衛生管理|SSOP/],
   ['洗浄・殺菌','23',/洗浄|殺菌|洗剤|サニテーション|消毒/],
   ['5S','25',/5S|整理[、とや]?整頓/],
   ['トレーサビリティ','3',/トレ[ーイ]サビリティ|トレースバック|トレースフォワード|追跡可能性/],
   ['PDCA・SDCA','13',/PDCA|SDCA/],
   ['食品表示','3',/食品表示|消費期限|賞味期限|食品衛生法|計量法/],
   ['検査・校正','3',/抜取|官能検査|代理特性|ATP|校正|計量器|はかり/],
   ['標準偏差','34',/標準偏差|[3３]Σ|シグマ|分散/],
   ['ヒストグラム','3',/ヒストグラム|度数分布/],
   ['パレート図','3',/パレート図|累積比率/],
   ['散布図','3',/散布図|相関/],
   ['管理図','3',/管理図|管理限界|UCL|LCL/],
   ['特性要因図','3',/特性要因図|魚の骨/],
   ['グラフ','3',/円グラフ|帯グラフ|棒グラフ|折れ線グラフ|レーダーチャート|QCの?7/],
   ['品質管理','3',/品質管理|品質保証|品質規格/],
   ['歩留り','4',/歩留|ぶどまり|炊飯倍率/],
   ['ボトルネック','4',/ボトルネック|隘路/],
   ['人時生産性','4',/人時|工数|労働生産性/],
   ['稼働率','4',/稼働率|稼働表|負荷時間|停止時間|チョコ停|可動率/],
   ['原単位','4',/原単位/],
   ['原価','4',/原価|労務費|材料費|製造費|不良コスト/],
   ['設備管理','4',/設備管理|予防保全|事後保全|設備の保全|保全計画/],
   ['生産管理','4',/生産管理|生産計画|納期管理|進捗管理|出来高|標準時間|仕掛品/],
   ['食品ロス','46',/食品ロス|廃棄物|リサイクル/],
   ['環境対策','46',/排水|環境対策|二酸化炭素|CO2|省エネ/],
   ['ハラスメント','1',/ハラスメント|パワハラ|セクハラ/],
   ['教育・指導','1',/OJT|OFFJT|教育訓練|指導教育|技能教育|知識教育|部下の指導/],
   ['リーダーシップ','1',/リーダーシップ|コミュニケーション|職長の役割|職長の業務/],
   ['日本の生活','1',/日本の生活|交通ルール|在留資格|永住/],
   ['フードディフェンス','6',/フードディフェンス|食品防御/],
   ['サプライチェーン','6',/サプライチェーン/],
   ['認証規格','36',/ISO規格|ISO[0-9]{4,5}|第三者認証|FSSC22000|食品安全規格/],
   ['SDGs・ESG','6',/SDGS|ESG|デューデリジェンス|持続可能|社会的責任/]
  ];
  function pageContext(p){
   const jp=box.querySelector('.mtext')?.cloneNode(true);
   jp?.querySelectorAll('rt,rp,.am,button,script,style').forEach(n=>n.remove());
   const body=norm(jp?.textContent);
   const active=topics.filter(t=>t[2].test(body));
   // These spreads contain distinct sections. Keep them separate even if
   // text is missing from a table or an illustration.
   const focus=p===126?[0,2]:p===127?[0,1]:null;
   return {p,ch:chapterOf(p),body,active:focus?focus.map(i=>topics[i]):active,focus};
  }
  function practiceTopic(q,b,ctx,recorded){
   const {ch,body,active,focus}=ctx;
   const declared=[q.bab,q.chapter,b.kind==='chapter'?b.chapter:null].map(Number).filter(n=>Number.isInteger(n)&&n>=1&&n<=6);
   if(ch&&declared.some(n=>n!==ch))return null;
   // Original calculation questions carry a verified textbook-page scope and explicit topic.
   if(b.special==='calculation')return q.srcPages?.includes(ctx.p)&&q.calcTopic?q.calcTopic:null;
   const stem=norm(q.q)+' '+norm(q.figure?.title);
   const hits=topics.filter(t=>t[2].test(stem));
   // Never infer a different discipline from a distractor or the answer alone.
   if(ch&&hits.some(t=>(t[0]==='HACCP'||t===topics[0])&&!t[1].includes(String(ch))))return null;
   if(focus){
    if(hits.some(t=>t[0]==='HACCP'))return null;
    const match=active.find(t=>hits.includes(t));
    return match?match[0]:null;
   }
   const relevant=hits.filter(t=>!ch||t[1].includes(String(ch)));
   if(relevant.length){
    const main=relevant[0];
    if(active.includes(main))return main[0];
    // An explicit but unrelated subject overrides a noisy page reference.
    if(body||!recorded||!declared.length)return null;
   }
   if(hits.length&&!relevant.length)return null;
   // An answer mentioning a topic cannot put an unrelated prompt in that group.
   // Unclassified questions need an actual distinctive phrase in the lesson.
   const words=stem.match(/[\p{Script=Han}]{3,}|[ァ-ヶー]{4,}|[A-Z]{3,}/gu)||[];
   const common=/^(食品工場|作業者|作業場|製造現場|飲食料品製造業|管理者|責任者|食品製造|選択肢|具体的|最適切|作業中|作業前|従業員|テキスト|トレーニング|チーム|ポイント|ストーリー|メンバー)$/;
   if(words.some(w=>!common.test(w)&&body.includes(w))||
      (recorded&&declared.length&&!body))return 'page';
   return null;
  }

  function resolve(q,b){
   if(b.special==='calculation')return {kind:'recorded',pages:q.srcPages||[],exact:q.srcPages||[]};
   const stem=norm(q.q);
   if(topics[0][2].test(stem)&&!topics.find(t=>t[0]==='HACCP')[2].test(stem)){
    const recorded=Array.isArray(q.srcPages)?q.srcPages.map(Number):[];
    return {kind:'related',pages:[126,127],exact:recorded};
   }
   if(b.key==='private')return privateResolveReference(q,b.chapter);
   try{if(typeof tg2ResolveReference==='function'){const ref=tg2ResolveReference(q,b.chapter);if(ref?.kind==='recorded'||ref?.kind==='related')return ref;}}catch(_){}
   return privateResolveReference(q,b.chapter);
  }
  async function getIndex(){
   if(indexCache&&privateSeen===privateBanks)return indexCache;
   if(building)return building;
   const snapshot=privateBanks,gen=++indexGeneration;
   building=(async()=>{
    const result=new Map(),cache=new Map(),unique=new Map();
    let count=0;
    for(const b of banks())for(let i=0;i<b.questions.length;i++){
     const q=b.questions[i];if(!q||typeof q.q!=='string'||!Array.isArray(q.o)||!Number.isInteger(q.a)||q.a<0||q.a>=q.o.length)continue;
     const sig=JSON.stringify([b.key==='private',q.q,q.o[q.a],q.srcPages||[],q.bab||b.chapter,q.figure?.title||'']);
     let ref=cache.get(sig);if(!ref){ref=resolve(q,b);cache.set(sig,ref);}
     if(ref?.kind==='recorded'||ref?.kind==='related'){
      // Group equivalent questions within the same category/visibility, preserving all exact source locations.
      const fingerprint=JSON.stringify([b.key,b.kind,q.q,q.o.slice().sort(),q.o[q.a],q.figure||q.fig||null]);
      const source={title:b.title||b.bank_id||'',number:i+1};
      for(const p of new Set((ref.pages||[]).map(Number))){
       if(!Number.isInteger(p)||p<1||p>165)continue;
       const ch=chapterOf(p);
       if(ch&&[q.bab,q.chapter,b.kind==='chapter'?b.chapter:null].map(Number).some(n=>Number.isInteger(n)&&n>=1&&n<=6&&n!==ch))continue;
       const key=p+'|'+fingerprint;
       if(unique.has(key)){unique.get(key).sources.push(source);continue;}
       const entry={q,b,kind:ref.exact?.includes(p)?'recorded':ref.kind,sources:[source]};
       unique.set(key,entry);if(!result.has(p))result.set(p,[]);result.get(p).push(entry);
      }
     }
     if(++count%40===0)await new Promise(r=>setTimeout(r,0));
    }
    for(const list of result.values())list.sort((a,b)=>Number(b.kind==='recorded')-Number(a.kind==='recorded'));
    if(gen===indexGeneration){indexCache=result;privateSeen=snapshot;}
    return result;
   })().finally(()=>{building=null;});
   return building;
  }
  function sourceName(entry){
   if(entry.b.key==='calculation')return calcMenu();
   const label=entry.b.key==='private'?tr('V1 Pribadi','V1 Pribadi','V1 個人用'):entry.b.key==='public'?tr('V1 Publik','V1 Publik','V1 共通'):'';
   return (label?label+' · ':'')+(entry.b.kind==='chapter'&&entry.b.key==='public'?tr('Soal Bab','Soal Bab','章別問題'):entry.b.kind==='simulation'?tr('Simulasi','Simulasi','模擬試験'):tr('Soal Bab','Soal Bab','章別問題'));
  }
  const sourceText=s=>s.title+' · '+tr('No. ','No. ','第 ')+s.number;
  button.addEventListener('click',async()=>{
   if(examRunning()){alert(tr('Selesaikan atau keluar dari ujian yang sedang berjalan sebelum membuka latihan materi.','Rampungna utawa metu saka ujian sing lagi mlaku dhisik.','実施中の試験を終了してから教材練習を開いてください。'));return;}
   const p=currentPage();if(!p||document.getElementById('tg2-practice-dialog'))return;
   const ctx=pageContext(p);
   const dialog=document.createElement('dialog');dialog.id='tg2-practice-dialog';dialog.setAttribute('aria-label',tr('Soal terkait materi','Soal sing cocog karo materi','関連問題'));
   document.body.append(dialog);
   let closed=false;dialog.addEventListener('close',()=>{closed=true;dialog.remove();button.focus();},{once:true});
   dialog.addEventListener('cancel',()=>{closed=true;});
   const close=tr('Kembali ke materi','Bali neng materi','教材に戻る');
   const head=()=>'<div class="mp-row"><strong>'+esc((ctx.ch?tr('Bab ','Bab ','第')+ctx.ch+(lang()==='ja'?'章':'')+' · ':'')+pageName(p))+'</strong><button type="button" class="chip" data-mp="close">← '+esc(close)+'</button></div>';
   dialog.innerHTML=head()+'<p role="status">'+esc(tr('Mencari soal berdasarkan referensi halaman…','Nggoleki soal adhedhasar referensi kaca…','ページ参照から関連問題を検索中…'))+'</p>';
   dialog.showModal();
   let all=[],category='chapter',access='all',limit=30,selected=null,choice=null,visible=[];
   let topic='',choices=[];
   const topicLabel=t=>t==='page'?tr('Lainnya di halaman ini','Liyane ing kaca iki','その他の関連問題'):t;
   function topicMenu(){
    if(!choices.length)return '';
    return '<div class="mp-row" style="margin:12px 0;justify-content:flex-start"><strong>'+esc(tr('Topik','Topik','テーマ'))+'</strong>'+choices.map((t,i)=>'<button type="button" class="chip" data-mp-topic="'+i+'" aria-pressed="'+(topic===t)+'">'+esc(topicLabel(t))+'</button>').join('')+'</div>';
   }
   const filtered=()=>all.filter(e=>e.topic===topic&&(access==='all'||e.b.key===access));
   function resetCategory(){const rows=filtered();if(!rows.some(e=>e.b.kind===category))category=rows[0]?.b.kind||'chapter';limit=30;}
   function render(){
    if(closed)return;
    if(examRunning()){dialog.close();return;}
    if(selected){
     const e=selected,q=e.q,checked=choice!==null;
     const others=e.sources.slice(1);
     let figure='';if(e.b.key==='normal'&&typeof q.fig==='string')figure='<div class="qfig">'+q.fig+'</div>';else figure=figHTML(q.figure);
     let explanation='';if(checked){explanation=tt(q,'e')||q.ex?.id||q.e||'';if(e.b.key==='normal'){try{if(typeof expl==='function')explanation=expl(q,(e.b.kind==='chapter'?'b':'u')+String(e.b.title).match(/\d+$/)?.[0])||explanation;}catch(_){}}}
     dialog.innerHTML=head()+'<div class="mp-row"><button type="button" class="chip" data-mp="list">← '+esc(tr('Daftar soal','Dhaptar soal','問題一覧'))+'</button><small class="mp-muted">'+esc(sourceName(e))+'</small></div><h2>'+esc(sourceText(e.sources[0]))+'</h2>'+(others.length?'<details><summary>'+esc(tr('Juga ada di ','Uga ana ing ','他の出題元 ')+others.length)+'</summary><p>'+others.map(s=>esc(sourceText(s))).join('<br>')+'</p></details>':'')+figure+'<p class="mp-question" translate="no">'+esc(q.q)+'</p><div class="mp-list">'+q.o.map((o,k)=>'<button type="button" class="mp-item '+(checked&&k===q.a?'mp-correct':checked&&k===choice?'mp-wrong':'')+'" data-mp-answer="'+k+'" '+(checked?'disabled':'')+'><span translate="no">'+String.fromCharCode(65+k)+'. '+esc(o)+'</span></button>').join('')+'</div>'+(checked?'<div class="mp-result" role="status"><strong>'+esc(choice===q.a?tr('Benar!','Bener!','正解！'):tr('Belum tepat.','Durung pas.','不正解。'))+'</strong><p>'+esc(tr('Kunci: ','Kunci: ','正解: ')+String.fromCharCode(65+q.a)+'. '+q.o[q.a])+'</p>'+(explanation?'<p>'+esc(explanation)+'</p>':'')+'</div>':'')+'<div class="mp-row"><button class="chip" type="button" data-mp="prev" '+(visible.indexOf(e)<=0?'disabled':'')+'>'+esc(tr('Soal sebelumnya','Soal sadurunge','前の問題'))+'</button><button class="btn" type="button" data-mp="next" '+(visible.indexOf(e)>=visible.length-1?'disabled':'')+'>'+esc(tr('Soal berikutnya','Soal sabanjure','次の問題'))+'</button></div>';
     return;
    }
    const matches=filtered();
    visible=matches.filter(e=>e.b.kind===category);
    dialog.innerHTML=head()+'<h2>'+esc(tr('Soal terkait halaman ini','Soal sing cocog karo kaca iki','このページの関連問題'))+'</h2><p class="mp-muted">'+esc(tr('Latihan bebas tanpa timer; tidak mengubah hasil ujian. Saran topik bukan rujukan pasti.','Latihan bebas tanpa timer; ora ngowahi asil ujian. Saran topik dudu rujukan pasti.','時間制限なし。試験結果には影響しません。提案は確定参照ではありません。'))+'</p>'+topicMenu()+(privateStatus?'<p class="mp-muted" role="status">'+esc(privateStatus)+'</p>':'')+'<div class="mp-row"><button type="button" class="chip" data-mp-kind="chapter" aria-pressed="'+(category==='chapter')+'">'+esc(tr('Soal Bab','Soal Bab','章別問題'))+' ('+matches.filter(e=>e.b.kind==='chapter').length+')</button><button type="button" class="chip" data-mp-kind="simulation" aria-pressed="'+(category==='simulation')+'">'+esc(tr('Simulasi Ujian','Simulasi Ujian','模擬試験'))+' ('+matches.filter(e=>e.b.kind==='simulation').length+')</button>'+(calcBank?'<button type="button" class="chip" data-mp-kind="calculation" aria-pressed="'+(category==='calculation')+'">'+esc(calcMenu())+' ('+matches.filter(e=>e.b.kind==='calculation').length+')</button>':'')+'</div><div class="mp-row"><label>'+esc(tr('Sumber','Sumber','出題元'))+' <select data-mp-access>'+[['all',tr('Semua','Kabeh','すべて')],['normal',tr('Bank reguler','Bank reguler','通常問題')],['public','V1 '+tr('Publik','Publik','共通')],...(calcBank?[['calculation',calcMenu()]]:[]),...(privateOK?[['private','V1 '+tr('Pribadi','Pribadi','個人用')]]:[])].map(([k,t])=>'<option value="'+k+'" '+(access===k?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label><small class="mp-muted">'+visible.length+' '+esc(tr('soal','soal','問'))+'</small></div><div class="mp-list">'+visible.slice(0,limit).map((e,i)=>'<button type="button" class="mp-item" data-mp-item="'+i+'"><strong>'+esc(sourceText(e.sources[0]))+'</strong><span class="mp-muted">'+esc(sourceName(e)+' · '+(e.kind==='recorded'?tr('Rujukan tercatat','Rujukan kacathet','登録済み参照'):tr('Saran topik','Saran topik','関連提案'))+(e.sources.length>1?' · +'+(e.sources.length-1):''))+'</span><span translate="no">'+esc(e.q.q.length>140?e.q.q.slice(0,140)+'…':e.q.q)+'</span></button>').join('')+'</div>'+(visible.length>limit?'<button type="button" class="chip" data-mp="more">'+esc(tr('Tampilkan lebih banyak','Tampilke liyane','さらに表示'))+'</button>':'')+(!visible.length?'<p role="status">'+esc(tr('Belum ada soal dengan referensi halaman ini untuk pilihan tersebut.','Durung ana soal kanthi referensi kaca iki ing pilihan mau.','この条件ではページに関連する問題がありません。'))+'</p>':'');
   }
   dialog.addEventListener('change',e=>{if(e.target.matches('[data-mp-access]')){access=e.target.value;resetCategory();render();}});
   dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||!dialog.contains(b))return;
    if(b.dataset.mp==='close'){dialog.close();return;}
    if(examRunning()){dialog.close();return;}
    if(b.dataset.mpTopic!==undefined){topic=choices[Number(b.dataset.mpTopic)];resetCategory();render();dialog.scrollTop=0;}
    else if(b.dataset.mpKind){category=b.dataset.mpKind;limit=30;render();}
    else if(b.dataset.mpItem!==undefined){selected=visible[Number(b.dataset.mpItem)];choice=null;render();dialog.scrollTop=0;}
    else if(b.dataset.mpAnswer!==undefined&&selected&&choice===null){choice=Number(b.dataset.mpAnswer);render();}
    else if(b.dataset.mp==='list'){selected=null;choice=null;render();dialog.scrollTop=0;}
    else if(b.dataset.mp==='more'){limit+=30;const y=dialog.scrollTop;render();dialog.scrollTop=y;}
    else if(b.dataset.mp==='prev'||b.dataset.mp==='next'){const next=visible[visible.indexOf(selected)+(b.dataset.mp==='next'?1:-1)];if(next){selected=next;choice=null;render();dialog.scrollTop=0;}}
   });
   try{
    if(privateOK&&(!privateBanks.length||privateLoading))await loadPrivate();
    if(closed)return;
    const candidates=(await getIndex()).get(p)||[];
    all=candidates.map(e=>({...e,topic:practiceTopic(e.q,e.b,ctx,e.kind==='recorded')})).filter(e=>e.topic);
    choices=[...new Set(all.map(e=>e.topic))];
    if(ctx.focus&&!choices.includes(topics[0][0]))choices.unshift(topics[0][0]);
    const rank=t=>t==='page'?1e6:ctx.active.indexOf(topics.find(x=>x[0]===t));
    choices.sort((a,b)=>ctx.focus?rank(a)-rank(b):a==='page'?1:b==='page'?-1:all.filter(e=>e.topic===b).length-all.filter(e=>e.topic===a).length);
    topic=choices[0]||'';
    resetCategory();
    render();
   }catch(err){console.warn('Material practice lookup failed',err);if(!closed)dialog.innerHTML=head()+'<p role="alert">'+esc(tr('Soal tidak dapat dimuat. Tutup dan coba lagi.','Soal ora bisa dimuat. Tutup lan coba maneh.','問題を読み込めません。再度お試しください。'))+'</p>';}
  });
 }
 try{installMaterialPractice();if(!document.getElementById('tg2-material-practice')){const observer=new MutationObserver(()=>{if(!document.getElementById('matBox'))return;observer.disconnect();installMaterialPractice();});observer.observe(main,{childList:true,subtree:true});}}catch(err){console.warn('Material practice setup failed',err);}

 document.addEventListener('tg2-language',()=>{for(const key of ['public','private','calculation']){const b=nav.querySelector('[data-tab="v1-'+key+'"] span');if(b){b.textContent=menuLabel(key);render(key);}}const sel=nav.querySelector('[aria-selected=true]');if(sel?.dataset.tab?.startsWith('v1-'))document.querySelector('#crumb').textContent='TG2 / '+sel.textContent.trim();});
};
})();
