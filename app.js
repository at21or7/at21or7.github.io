'use strict';
(function(){
const app=document.getElementById('app'),data=window.QUIZ_DATA,Engine=window.QuizEngine,History=window.StudyHistory;
let historyRoundId=null,Weak=null;
const Coverage={};
const examLabel=type=>type==='karimen'?'仮免':'本免';
const weakConfig={label:"苦手問題の復習",pass:null,minutes:0};
const config=type=>type==="weak_review"?weakConfig:Engine.TYPES[type];
const state={screen:'home',type:null,mode:'exam',round:[],answers:new Map(),pos:0,retry:false,finished:true,deadline:0,timer:null,submitted:false,failedImages:new Set(),feedback:false,drawMethod:'priority',coverageSaveFailed:new Set()};
const ANALYTICS_ACTIVE=true;
const GA_ID='G-SXPTJ0D324';
const SVG={
 wrong:'<svg viewBox="0 0 100 85" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="20" y="13" width="58" height="61" rx="7" fill="#bad5ef"/><rect x="14" y="9" width="58" height="61" rx="7" fill="#fff" stroke="#285991" stroke-width="1.9"/><path d="m24 24 4 4 7-8m-11 18 4 4 7-8m-11 18 4 4 7-8" fill="none" stroke="#229879" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M41 24h20M41 38h20M41 52h20" stroke="#93adc3" stroke-width="2.4" stroke-linecap="round"/><circle cx="72" cy="60" r="17" fill="#f5b938" stroke="#fff" stroke-width="3"/><path d="M72 52v10" stroke="#fff" stroke-width="3.8" stroke-linecap="square"/><circle cx="72" cy="66.5" r="1.8" fill="#fff"/></svg>',
 bike:'<svg viewBox="0 0 100 85" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><circle cx="23" cy="62" r="15" fill="#34445a"/><circle cx="78" cy="62" r="15" fill="#34445a"/><circle cx="23" cy="62" r="8" fill="#b5c5d7"/><circle cx="78" cy="62" r="8" fill="#b5c5d7"/><path d="M23 62 38 40h28L60 62H23Z" fill="none" stroke="#64748b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 39Q46 27 65 36L59 47H40Z" fill="#2872bf"/><path d="M20 36H39L43 41H23Z" fill="#24354d"/><rect x="40" y="47" width="18" height="12" rx="2" fill="#71849a"/><path d="m61 62 9-30m0 0 8 30" fill="none" stroke="#64748b" stroke-width="5" stroke-linejoin="round"/><path d="M52 21h10l8 10" fill="none" stroke="#34445a" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="71" y="32" width="12" height="8" rx="3" fill="#f6bd4a"/></svg>',
 sign:'<svg viewBox="0 0 100 85" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M26 45v31M72 48v28" fill="none" stroke="#8494a4" stroke-width="5"/><path d="M10 77h77" stroke="#bfc9d9" stroke-width="2.5" stroke-linecap="round"/><circle cx="26" cy="30" r="21" fill="#fff" stroke="#dc3c42" stroke-width="5"/><text x="26" y="37" font-family="Arial, sans-serif" font-weight="700" font-size="22" text-anchor="middle" fill="#254578">40</text><path d="M48 15h48L72 53Z" fill="#d93640" stroke="#fff" stroke-width="2.3" stroke-linejoin="round"/><text x="72" y="31" font-family="Hiragino Kaku Gothic ProN, Yu Gothic, Meiryo, sans-serif" font-weight="700" font-size="10" fill="#fff" text-anchor="middle">止まれ</text></svg>',
 hazard:'<svg viewBox="0 0 140 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="8" y="24" width="124" height="59" rx="11" fill="#fff" stroke="#285f9f" stroke-width="2.8"/><path d="M55 27h29l44 53H12Z" fill="#79889a"/><path d="M69 28v6m0 7v6m0 7v6m0 7v6" stroke="#fff" stroke-width="3.2" stroke-dasharray="3 2"/><path d="M41 50h11m7 0h11m7 0h9m-52 7h11m7 0h11m7 0h11m7 0h7" stroke="#fff" stroke-width="3.5" stroke-linecap="butt"/><rect x="47" y="64" width="25" height="14" rx="5" fill="#2c72b9"/><rect x="51" y="67" width="17" height="4" rx="2" fill="#d7efff"/><ellipse cx="91" cy="46" rx="8" ry="15" fill="#f5ca68" opacity=".22"/><g fill="#34445a" stroke="#34445a" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="91" cy="39" rx="4.6" ry="3.4" stroke="none"/><path d="M91 44v9m0-7-9 5m9-5 9 5m-9 2-7 7m7-7 7 7" fill="none" stroke-width="3.1"/></g><ellipse cx="91" cy="46" rx="26" ry="17" fill="#f5bf4d" fill-opacity=".2" stroke="#dc961d" stroke-width="4"/><path d="m112 59 19 13" stroke="#dc961d" stroke-width="6.5" stroke-linecap="round"/></svg>',
 exam:'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="20" height="24" rx="3"/><path d="M12 10h8M12 15h8m-8 5 2 2 6-6"/></svg>',
};
function el(tag,text,cls,parent){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined&&text!==null)n.textContent=text;if(parent)parent.append(n);return n}
function btn(text,fn,cls,parent){const b=el('button',text,cls,parent);b.type='button';b.addEventListener('click',fn);return b}
function icon(name,cls,parent){const s=el('span',null,cls,parent);s.innerHTML=SVG[name];s.setAttribute('aria-hidden','true');return s}
function clear(screen,scroll=true){state.screen=screen;app.replaceChildren();document.querySelector('.answer-dock')?.remove();document.body.classList.toggle('quiz-open',screen==='quiz');if(scroll){app.scrollTop=0;window.scrollTo(0,0);}}
function announce(title){document.title=title+'｜村上中央自動車学校';}
function analyticsInit(){if(!ANALYTICS_ACTIVE)return;window.dataLayer=window.dataLayer||[];window.gtag=function(){window.dataLayer.push(arguments)};const scr=document.createElement('script');scr.async=true;scr.src='https://www.googletagmanager.com/gtag/js?id='+GA_ID;document.head.append(scr);window.gtag('js',new Date());window.gtag('config',GA_ID);}
function track(name,params){if(ANALYTICS_ACTIVE&&typeof window.gtag==='function')window.gtag('event',name,params);}
function stopTimer(){clearInterval(state.timer);state.timer=null;}
function home(force=false){if(!force&&state.screen==='quiz'&&!state.finished&&!confirm('現在の試験を終了して問題メニューに戻りますか？採点結果は保存されません。仮免・本免問題の回答済み進捗は残ります。'))return;stopTimer();state.finished=true;clear('home');announce('学科試験対策アプリ');const h=el('div',null,'home-head',app);const copy=el('div',null,null,h);el('h1','学科試験対策アプリ',null,copy);el('p','村上中央自動車学校',null,copy);
 if(History)History.appendHome(app,showHistory,History.checkStorage());
 if(Weak)appendWeakHome();
 const title=el('h2','分野別学習','section-title',app),grid=el('div',null,'study-grid',app);
 const practice=[
 ['recommended','間違いやすい問題','ランダム50問','wrong'],
 ['motorcycle','二輪車問題','50問','bike'],
 ['signs_markings','標識・標示','ランダム50問','sign'],
 ['hazard_prediction','危険予測イラスト','25場面・75問','hazard']];
 for(const [type,name,desc,symbol] of practice){const b=btn(null,()=>open(type),'study-card'+(type==='hazard_prediction'?' study-hazard':''),grid);b.dataset.quizType=type;icon(symbol,'icon-wrap '+symbol,b);const label=el('span',null,'label',b);el('span',name,'card-name',label);el('span',desc,'card-desc',label);el('span','›','card-arrow',b).setAttribute('aria-hidden','true');}
 const exam=el('section',null,'exam-section',app);el('h2','模擬試験','section-title',exam);const exams=el('div',null,'exam-grid',exam);
 for(const [type,label,n,min,pass,max] of [['karimen','仮免模擬試験',50,30,45,50],['honmen','本免模擬試験',105,50,90,100]]){const b=btn(null,()=>open(type),'exam-card '+type,exams);b.dataset.quizType=type;const t=el('span',null,'exam-top',b);icon('exam','exam-symbol',t);el('span',label,'exam-name',t);el('span','›','exam-arrow',t).setAttribute('aria-hidden','true');const stats=el('span',null,'exam-stats',b);for(const [l,v,u]of [['問題数',n,'問'],['制限時間',min,'分'],['合格点',pass,' / '+max+'点']]){const st=el('span',null,'stat',stats);el('span',l,'stat-label',st);el('strong',v,null,st);el('small',u,null,st);}if(Coverage[type])appendCoverage(b,type,true);}
 
}
function appendCoverage(parent,type,compact=false,failed=false){
 const label=examLabel(type),c=Coverage[type].read(),box=el(compact?'span':'div',null,compact?'coverage-mini':'coverage-panel',parent);
 if(!c.ok||failed){el(compact?'span':'p',label+'学習進捗を'+(failed?'保存':'表示')+'できません。ブラウザの保存設定や空き容量をご確認ください。'+(!c.ok?' 未回答優先は利用できないため、通常ランダム出題になります。':''),'coverage-warning',box);if(!c.ok)return;}
 const row=el('span',null,'coverage-row',box);el('span',label+'学習進捗',null,row);
 el('strong',c.count+' / '+c.total+'問',null,row);
 const bar=el('progress',null,'coverage-bar',box);bar.max=c.total;bar.value=c.count;bar.setAttribute('aria-label',label+'問題の回答済み数');
 if(!compact)el('p',c.remaining===0?'全問学習済み！ 次回は通常のランダム出題です。':'未回答 '+c.remaining+'問　｜　'+Math.floor(c.count/c.total*100)+'%','coverage-meta',box);
}
function appendDrawChoice(panel,type,available=true){
 const field=el('fieldset',null,'coverage-choice',panel);el('legend','出題方法',null,field);
 for(const [value,label,desc] of [['priority','未回答問題を優先','全'+Engine.TYPES[type].pool+'問を効率よく学習'],['random','通常ランダム','本番に近いランダム出題']]){
  const lab=el('label',null,'coverage-option',field),input=el('input',null,null,lab);input.type='radio';input.name='exam-draw';input.value=value;input.checked=state.drawMethod===value;input.disabled=value==='priority'&&!available;
  input.addEventListener('change',()=>{if(input.checked)state.drawMethod=value;});
  const copy=el('span',null,null,lab);el('strong',label,null,copy);el('small',desc,null,copy);
 }
}
function appendWeakHome(){
 const w=Weak.read(),b=btn(null,showWeak,'history-home-card weak-home-card'+(w.ok&&w.total&&!w.active.length?' weak-done':''),app);b.dataset.action='weak-review';
 const mark=el('span',null,'history-icon',b);mark.setAttribute('aria-hidden','true');mark.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="16" cy="16" r="12"/><circle cx="16" cy="16" r="7"/><circle cx="16" cy="16" r="2"/></svg>';
 const c=el('span',null,'history-home-copy',b);el('strong','苦手問題の復習',null,c);
 el('small',!w.ok?'ブラウザの保存状態を確認':w.active.length?'未克服の問題 '+w.active.length+'問':w.total?'すべての苦手問題を克服しました！':'過去に間違えた問題を自動抽出',null,c);
 el('span','›','history-arrow',b).setAttribute('aria-hidden','true');
}
function showWeak(){
 stopTimer();state.finished=true;clear('weak');announce(weakConfig.label);
 const top=el('div',null,'view-top',app);btn('‹ 問題メニュー',()=>home(true),'back-btn',top);el('span','個別復習','view-label',top);
 const p=el('section',null,'panel setup weak-panel',app);el('h1','苦手問題の復習',null,p);
 const w=Weak.read();
 if(!w.ok){el('p','苦手問題を読み込めません。ブラウザの保存設定をご確認ください。','notice',p);return;}
 el('p','未克服の問題','lead',p);const n=el('p',w.active.length,'weak-count',p);el('small','問',null,n);
 el('p','克服した問題：'+w.mastered+'問','lead',p);
 if(w.active.length){
  const startWeak=limit=>{const latest=Weak.read();if(!latest.ok){alert('苦手問題を読み込めません。');return;}const subset=Weak.pick(latest.active,limit);if(!subset.length){showWeak();return;}start('weak_review','study',subset);};
  btn('苦手問題を復習する（最大30問）',()=>startWeak(30),'primary full weak-start',p);
  btn('間違いの多い問題から（最大10問）',()=>startWeak(10),'secondary full',p);
  el('p','危険予測は場面ごとに3問出題します。','history-help',p);
 }else{el('p',w.total?'すべての苦手問題を克服しました！':'学習を採点すると、実際に間違えた問題が自動で登録されます。','notice',p);btn('問題メニューへ',()=>home(true),'primary full',p);}
 el('p','採点した学習で3回連続正解すると克服となります。再び間違えると再登録されます。未回答は登録せず、画像エラーのある回は記録を更新しません。','history-help',p);
 el('p','苦手問題の復習結果は通常の得点・合格履歴には含めません。このブラウザ内に保存します。過去の学習記録からは現在の教材と一致する誤答のみ引き継ぎます。過去の正解回数は引き継げません。','history-help',p);
 if(w.total)btn('苦手問題の記録をリセット',()=>{if(confirm('苦手問題と克服の記録を削除しますか？マイ学習記録は残ります。')){if(!Weak.reset().ok){alert('リセットできませんでした。');return;}showWeak();}},'weak-reset',p);
}
function showHistory(){if(!History)return;stopTimer();state.finished=true;clear('history');announce('マイ学習記録');History.render(app,{onHome:()=>home(true),data,engine:Engine});}
function open(type){state.type=type;state.drawMethod='priority';state.finished=true;stopTimer();clear('setup');const cfg=Engine.TYPES[type];announce(cfg.label);track('quiz_select',{quiz_type:type});
 const v=el('div',null,'view-top',app);btn('‹ 問題メニュー',()=>home(true),'back-btn',v);el('span',type==='karimen'||type==='honmen'?'模擬試験':'分野別学習','view-label',v);
 const panel=el('section',null,'panel setup',app);el('h1',cfg.label,null,panel);
 let desc=type==='honmen'?'本番形式の問題で学習します。':type==='karimen'?'仮免学科試験の本番形式で練習します。':type==='hazard_prediction'?'イラストごとに3問の○×問題を解きます。':'ランダムに問題を出題します。';
 el('p',desc,'lead',panel);
 const storage=History?History.checkStorage():{ok:true};
 if(History){const saved=History.read();History.appendStorageWarning(panel,storage);if(storage.ok&&!saved.ok)History.appendStorageWarning(panel,saved,'学習記録を読み込めません');}
 const stats=el('div',null,'setup-stats',panel);const max=type==='honmen'?100:type==='hazard_prediction'?50:50;let st=[['設問数',cfg.count+'問'],[cfg.minutes?'制限時間':'満点',cfg.minutes?cfg.minutes+'分':max+'点'],[cfg.pass===null?'場面数':'合格点',cfg.pass===null?'25場面':cfg.pass+(cfg.minutes?' / '+max:'')+'点']];for(const [l,v] of st){const s=el('div',null,'setup-stat',stats);el('small',l,null,s);el('strong',v,null,s);}
 if(type==='honmen')el('p','文章・標識標示90問 × 1点 ＋ 危険予測5場面 × 2点（各場面3問すべて正解で2点）＝100点満点。','',panel);
 if(type==='honmen'||type==='karimen'){
  if(Coverage[type]){const available=storage.ok&&Coverage[type].read().ok;if(!available)state.drawMethod='random';appendCoverage(panel,type);appendDrawChoice(panel,type,available);if(!available)el('p','学習進捗を利用できないため、通常ランダム出題になります。','coverage-warning',panel);el('p','回答した'+examLabel(type)+'問題を正誤に関係なく記録します。'+(type==='honmen'?'分野別学習の共通問題も含み、':'')+'このブラウザ内に保存します。全問学習後は通常ランダムに切り替わります。','history-help',panel);el('p','以前の学習履歴からは確認できる誤答のみ引き継ぎます。過去の正解問題は記録されていないため対象外です。','history-help',panel);}
  else el('p',examLabel(type)+cfg.pool+'問の問題プールから、文章・標識標示'+(type==='honmen'?90:50)+'問を毎回ランダムに抽選します。','notice',panel);
 }else if(type==='recommended'){el('p','100問の問題プールから毎回50問を抽選します。','notice',panel);}
 else if(type==='signs_markings'){el('p',Engine.pool(data,type).filter(q=>q.enabled===true).length+'問の問題プールから毎回50問を抽選します。','notice',panel);}
 else if(type==='hazard_prediction'){el('p','1場面の3問を全て正解すると2点、1問でも間違えると0点です。',null,panel);}
 const b=btn(cfg.minutes?'模擬試験を開始（'+cfg.minutes+'分）':'テストを開始',()=>start(type,'exam'),'primary full'+(type==='honmen'?' green':''),panel);b.dataset.action='start-exam';const s=btn('学習モードを開始（解答ごとに解説）',()=>start(type,'study'),'secondary full',panel);s.style.marginTop='10px';s.dataset.action='start-study';
}
function start(type,mode,subset=null){
 stopTimer();
 try{
  const c=!subset&&state.drawMethod==='priority'&&Coverage[type]&&(!History||History.checkStorage().ok)?Coverage[type].read():null;
  state.round=subset||Engine.round(data,type,Math.random,c?.ok?c.seen:null);
 }catch(e){alert(e.message);return}
 historyRoundId=History?History.id():null;
 state.type=type;state.mode=mode;state.retry=!!subset;state.answers=new Map();state.pos=0;state.finished=false;state.submitted=false;state.failedImages=new Set();state.feedback=false;state.coverageSaveFailed=new Set();
 const min=config(type).minutes;state.deadline=!state.retry&&mode==='exam'&&min?Date.now()+min*60000:0;
 renderQuestion();if(state.deadline){state.timer=setInterval(updateTimer,250);updateTimer();}
}
function updateTimer(){if(state.finished||!state.deadline)return;const remain=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));const t=document.getElementById('timer');if(t){t.textContent='残り '+String(Math.floor(remain/60)).padStart(2,'0')+':'+String(remain%60).padStart(2,'0');t.classList.toggle('urgent',remain<60);}if(remain===0)finish(true);}
function status(q){if(!state.answers.has(q.id))return '未回答';return '回答済み';}
function picture(q,parent,active){
 if(!q.image)return;
 const img=el('img',null,q.kind==='hazard'?'hazard-image':'q-image',parent);img.alt=q.kind==='hazard'?'危険予測の状況イラスト':'問題の標識・標示等の画像';img.decoding='async';if(!active)img.loading='lazy';img.referrerPolicy='no-referrer';
 const info=el('div','画像を読み込んでいます…','image-state',parent);if(active)active(false);
 img.onload=()=>{if(active&&!img.isConnected)return;info.remove();if(active){state.failedImages.delete(q.id);active(true);}};
 img.onerror=()=>{if(active&&!img.isConnected)return;if(active)state.failedImages.add(q.id);info.replaceChildren();info.className='image-state image-fail';el('p','画像を読み込めません。画像を確認できない問題は解答せず、再読み込みしてください。',null,info);btn('画像を再読み込み',()=>{info.textContent='再読み込み中…';if(active)active(false);img.src=q.image+(q.image.includes('?')?'&':'?')+'retry='+Date.now();},'secondary',info);if(active)active(false);};
 img.src=q.image;
}
function selectAnswer(val,q){
 if(state.finished||state.screen!=='quiz'||state.round[state.pos]?.id!==q.id)return;
 const learn=state.mode==='study'||state.retry;if(learn&&state.answers.has(q.id))return;
 state.answers.set(q.id,val);
 for(const [type,progress] of Object.entries(Coverage)){if(progress.includes(q)&&!progress.record(q).ok)state.coverageSaveFailed.add(type);}
 if(learn){renderQuestion(false);}
 else if(state.pos<state.round.length-1){state.pos++;renderQuestion();}
 else {renderQuestion(false);}
}
function jump(pos){if(pos<0||pos>=state.round.length)return;state.pos=pos;renderQuestion();}
function renderQuestion(scroll=true){
 const previousScroll=scroll?0:app.scrollTop;clear('quiz',scroll);const q=state.round[state.pos],cfg=config(state.type),learn=state.mode==='study'||state.retry,answered=state.answers.size;
 const v=el('div',null,'view-top',app);el('span',cfg.label,'view-label',v);btn('終了・メニューに戻る',()=>home(),'back-btn',v);
 const p=el('section',null,'panel question-panel',app);const meta=el('div',null,'quiz-meta',p);el('strong',state.type==='weak_review'?'苦手問題の復習':state.retry?'誤答再テスト':learn?'学習モード':'テストモード',null,meta);if(state.deadline){const tm=el('span','残り --:--','time',meta);tm.id='timer';}
 const pw=el('div',null,'progress-wrap',p),progress=el('progress',null,null,pw);progress.max=state.round.length;progress.value=answered;progress.setAttribute('aria-label','回答済み');el('span',answered+' / '+state.round.length+' 回答済み',null,pw);
 el('p','第 '+(state.pos+1)+' 問 / '+state.round.length+' 問'+(q.kind==='hazard'?'　場面 '+q.sceneNumber+'・小問 '+q.itemNumber+'/3':''),'question-no',p);
 const main=el('div',null,null,p);if(q.kind==='hazard')el('p',q.scenePrompt,'scene-prompt',main);
 el('p',q.q,'question-text',main);
 const choiceButtons=[];let imageReady=!q.image;
 const refresh=()=>{for(const b of choiceButtons)b.disabled=!imageReady||(learn&&state.answers.has(q.id));};
 picture(q,p,ok=>{imageReady=ok;refresh();});
 if(learn&&state.answers.has(q.id)){const ok=state.answers.get(q.id)===q.a,box=el('div',null,'feedback '+(ok?'good':'bad'),p);el('h3',ok?'正解！':'不正解　正解：'+(q.a?'○':'×'),null,box);el('p',q.e,null,box);}
 const nav=el('div',null,'nav-bar',p);
 const prev=btn('‹ 前の問題',()=>jump(state.pos-1),'nav-btn',nav);prev.disabled=state.pos===0;
 const select=el('select',null,null,nav);select.setAttribute('aria-label','問題番号へ移動');for(let i=0;i<state.round.length;i++){const item=state.round[i],o=el('option',(i+1)+'問目（'+status(item)+'）',null,select);o.value=String(i);}select.value=String(state.pos);select.addEventListener('change',()=>jump(Number(select.value)));
 const next=btn(state.pos===state.round.length-1?'結果を見る':'次の問題 ›',()=>state.pos===state.round.length-1?finish(false):jump(state.pos+1),'nav-btn',nav);next.dataset.action='next';
 if(state.pos===state.round.length-1||answered===state.round.length){const f=btn('採点する',()=>finish(false),'primary full',p);f.dataset.action='finish';f.style.marginTop='16px';}
 const dock=el('div',null,'answer-dock',document.body);const inner=el('div',null,'dock-inner',dock);
 for(const val of [true,false]){const b=btn(null,()=>selectAnswer(val,q),'answer-btn',inner);b.dataset.answer=val?'true':'false';b.append(document.createTextNode(val?'○':'×'));el('span',val?'正しい':'誤り',null,b);b.setAttribute('aria-label',val?'○：正しい':'×：誤り');b.setAttribute('aria-pressed',String(state.answers.get(q.id)===val));if(state.answers.get(q.id)===val){b.classList.add('selected');if(learn)b.classList.add(val===q.a?'good':'bad');}choiceButtons.push(b)}
 refresh();updateTimer();if(!scroll)app.scrollTop=previousScroll;
}
function finish(timedOut=false){
 if(state.finished)return;
 const remain=state.round.length-state.answers.size;
 if(!timedOut&&remain>0&&!confirm('未回答が'+remain+'問あります。採点しますか？'))return;
 state.finished=true;stopTimer();const grade=Engine.evaluate(state.round,state.answers),hasImageErrors=state.failedImages.size>0,cfg=config(state.type),valid=remain===0&&!hasImageErrors;
 let pass=state.retry?grade.score===grade.max:cfg.pass===null?null:grade.score>=cfg.pass;
 // Retests and invalid image sessions must never inflate completion/pass metrics.
 if(!state.retry&&!state.submitted&&!hasImageErrors&&(valid||timedOut)){
  state.submitted=true;
  const params={quiz_type:state.type,score:grade.score,max_score:grade.max,mode:state.mode,answered_count:grade.answered,total_questions:state.round.length,timed_out:timedOut};
  if(!valid){if(timedOut)track('quiz_timeout',params);}
  else if(state.type==='hazard_prediction')track('hazard_quiz_complete',{...params,quiz_type:'hazard',quiz_mode:state.mode,scene_count:grade.sceneCount});
  else{track('quiz_complete',params);if(pass)track('quiz_pass',params);}
 }
 clear('result');const result=el('section',null,'panel result',app);el('h1','採点結果',null,result);const summary=el('div',null,'result-summary',result);
 const label=hasImageErrors?'画像未表示あり・参考結果':state.retry?(pass?'復習クリア':'もう一度復習しましょう'):pass===null?'学習結果':pass?'合格':'不合格';el('h2',label,hasImageErrors?'fail':pass===true?'pass':pass===false?'fail':'',summary);
 const score=el('p',null,'score',summary);score.append(document.createTextNode(grade.score));el('small',' / '+grade.max+'点',null,score);el('p','正答数 '+grade.correctItems+' / '+state.round.length+'問　｜　得点率 '+Math.round(grade.score/grade.max*100)+'%','result-meta',summary);
 if(!state.retry&&cfg.pass!==null)el('p','合格ライン '+cfg.pass+'点'+(!pass?'　あと'+(cfg.pass-grade.score)+'点':''),'result-meta',summary);
 if(timedOut)el('p','制限時間に達したため採点しました。','notice',summary);
 if(remain)el('p','未回答 '+remain+'問は不正解として採点しています。','notice',summary);
 if(hasImageErrors)el('p','表示できなかった画像があるため、この結果は参考です。通信環境を確認して最初からやり直してください。','notice',summary);
 if(grade.sceneCount){const rr=el('div',null,'result-results',result);if(grade.textCount){const x=el('div',null,null,rr);el('span','文章・標識標示',null,x);el('strong',grade.textPoints+' / '+grade.textCount+'点',null,x);}const y=el('div',null,null,rr);el('span','危険予測（'+grade.sceneCorrect+'/'+grade.sceneCount+'場面正解）',null,y);el('strong',grade.scenePoints+' / '+(grade.sceneCount*2)+'点',null,y);}
 for(const [type,progress] of Object.entries(Coverage)){if(state.type===type||state.round.some(q=>progress.includes(q)&&state.answers.has(q.id)))appendCoverage(result,type,false,state.coverageSaveFailed.has(type));}
 if(Weak){
  const w=Weak.record({id:historyRoundId,round:state.round,answers:state.answers,imageError:hasImageErrors});
  const wb=el('div',null,'history-result '+(w.ok?'':'history-save-warning'),result);
  el('span',w.ok?(hasImageErrors?'画像エラーのため苦手問題の記録は更新していません':'苦手問題：未克服 '+w.active.length+'問　｜　克服 '+w.mastered+'問'):'苦手問題の記録を保存できませんでした。',null,wb).setAttribute('role','status');
  btn('苦手問題の復習を見る ›',showWeak,'history-link',wb);
 }
 if(History&&state.type!=='weak_review'){
  const saved=History.record({id:historyRoundId,type:state.type,mode:state.mode,retry:state.retry,round:state.round,answers:state.answers,grade,timedOut,imageError:hasImageErrors,passLine:cfg.pass});
  History.showResult(result,saved,showHistory);
 }
 const subset=Engine.retryItems(state.round,grade);
 const addResultActions=position=>{
  const actions=el('div',null,'button-row',result);actions.dataset.position=position;
  if(subset.length){const r=btn('間違えた問題を再テスト（'+subset.length+'問）',()=>start(state.type,'study',subset),'primary',actions);r.dataset.action='retry';}
  const n=btn(state.type==='weak_review'?'苦手問題の復習メニュー':'新しい問題に挑戦',()=>state.type==='weak_review'?showWeak():start(state.type,state.retry?'exam':state.mode),'secondary',actions);n.dataset.action='new-round';
  const m=btn('問題メニューに戻る',()=>home(true),'secondary',actions);m.dataset.action='menu';
 };
 addResultActions('top');
 const details=el('section',null,'result-details',result);el('h2','解説',null,details);const sceneWrong=new Set(grade.wrongScenes);
 for(let i=0;i<state.round.length;i++){const q=state.round[i],val=state.answers.get(q.id),ok=val===q.a,box=el('details',null,'review-item',details);box.open=!ok;const title=el('summary','第'+(i+1)+'問'+(q.kind==='hazard'?'（場面'+q.sceneNumber+'・小問'+q.itemNumber+'）':'')+'　'+(ok?'○ 正解':val===undefined?'未回答':'× 不正解'),ok?'good-text':'bad-text',box);if(q.kind==='hazard'){el('p',q.scenePrompt,'scene-prompt',box);if(sceneWrong.has(q.sceneId))el('p','この場面は3問全正解していないため0点です。','bad-text',box);}
 el('p',q.q,'review-q',box);if(q.image)picture(q,box);el('p','あなたの回答：'+(val===undefined?'未回答':val?'○':'×')+'　／　正解：'+(q.a?'○':'×'),ok?'review-answer good-text':'review-answer bad-text',box);el('p','解説：'+q.e,null,box);
 }
 addResultActions('bottom');
}
document.getElementById('home-link').addEventListener('click',()=>home());
try{Engine.validateData(data);if(window.HonmenProgress&&History){Coverage.honmen=window.HonmenProgress.make(data,History);if(window.HonmenProgress.makeKarimen)Coverage.karimen=window.HonmenProgress.makeKarimen(data,History);}if(window.WeakReview&&History)Weak=window.WeakReview.make(data,Engine,History);analyticsInit();home(true);}catch(e){clear('error');el('h1','問題データを読み込めませんでした',null,app);el('p',e.message,null,app);}
})();
