/* 村上中央自動車学校　マイ学習記録 v1
   履歴はこのブラウザの localStorage のみに保存。外部への送信なし。 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.StudyHistory=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const KEY='murakami-ds:study-history:v1', LIMIT=300, VERSION=1;
const TYPES={
 karimen:'仮免模擬試験',honmen:'本免模擬試験',recommended:'間違いやすい問題',
 motorcycle:'二輪車問題',signs_markings:'標識・標示',hazard_prediction:'危険予測イラスト'
};
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
function questionHash(q){
 // 教材が変わった場合に過去の誤答と異なる問題を表示しないための照合値
 let hash=2166136261;
 const str=JSON.stringify([q.q,q.a,q.e,q.image||'',q.scenePrompt||'']);
 for(let i=0;i<str.length;i++){hash^=str.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return (hash>>>0).toString(16).padStart(8,'0');
}
// 正誤・画像を変えずに校正した教材だけ、公開時に承認済みの旧照合値を受け入れる。
function isCompatibleQuestionHash(q,savedHash,compatibility){
 if(!q||typeof savedHash!=='string')return false;
 const current=questionHash(q);
 if(savedHash===current)return true;
 if(!compatibility||!Object.prototype.hasOwnProperty.call(compatibility,q.id))return false;
 const pair=compatibility[q.id];
 return Array.isArray(pair)&&pair.length===2&&pair[0]===savedHash&&pair[1]===current;
}
function id(){
 try{if(root.crypto?.randomUUID)return root.crypto.randomUUID();}catch(_){}
 return Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)+'-'+Math.random().toString(36).slice(2);
}
// 本番の保存キーには触れず、現在のブラウザで実際に書き込めるか確認する。
function storageFailure(e){
 const name=e?.name;
 const code=name==='QuotaExceededError'||name==='NS_ERROR_DOM_QUOTA_REACHED'?'quota':name==='SecurityError'||name==='NotAllowedError'?'blocked':name==='StorageVerificationError'?'verify':'unknown';
 return {ok:false,code,error:String(e?.message||e)};
}
function writeVerified(storage,key,value){
 storage.setItem(key,value);
 if(storage.getItem(key)!==value){const e=Error('保存内容を確認できません。');e.name='StorageVerificationError';throw e;}
}
function checkStorage(getStorage=()=>root.localStorage){
 let storage,key,attempted=false;
 try{
  storage=getStorage();
  key='murakami-ds:storage-probe:'+id();
  if(storage.getItem(key)!==null)throw Error('確認用キーが重複しています。');
  attempted=true;
  writeVerified(storage,key,'1');
  storage.removeItem(key);
  if(storage.getItem(key)!==null)throw Error('確認用データを削除できません。');
  attempted=false;
  return {ok:true};
 }catch(e){
  if(attempted){try{storage.removeItem(key);}catch(_){}}
  return storageFailure(e);
 }
}
function storageHelp(status){
 if(status.code==='quota')return 'ブラウザの保存容量が不足しているか、書き込みが制限されています。通常モードで開き、保存設定や空き容量をご確認ください。';
 if(status.code==='blocked')return 'ブラウザの保存設定が制限されています。SafariまたはGoogle Chromeの通常モードで開いてください。';
 if(status.code==='verify')return '保存した内容を確認できません。SafariまたはGoogle Chromeの通常モードで開いてください。';
 return 'ブラウザの保存設定をご確認ください。既存の記録は自動で削除しません。';
}
function appendStorageWarning(parent,status,title='学習記録を保存できません'){
 if(status.ok)return;
 const box=el('div',null,'storage-warning',parent);box.setAttribute('role','status');
 el('strong',title,null,box);el('p',storageHelp(status),null,box);
 el('p','問題の学習は引き続き可能です。',null,box);
}
function normalize(rec){
 if(!rec||typeof rec.id!=='string'||rec.id.length>100||!int(rec.date,0,8640000000000000)||!Object.prototype.hasOwnProperty.call(TYPES,rec.type)||!['test','study','retry'].includes(rec.mode)||!int(rec.max,1,105)||!int(rec.score,0,rec.max)||!int(rec.total,1,105)||!int(rec.answered,0,rec.total)||!int(rec.correct,0,rec.answered)||typeof rec.timedOut!=='boolean'||typeof rec.imageError!=='boolean'||!(rec.passLine===null||int(rec.passLine,1,rec.max))||!Array.isArray(rec.wrong)||rec.wrong.length!==rec.total-rec.correct)throw Error('学習記録の形式が不正です。');
 const seen=new Set();
 const wrong=rec.wrong.map(w=>{if(!Array.isArray(w)||w.length!==3||typeof w[0]!=='string'||w[0].length>100||seen.has(w[0])||![true,false,null].includes(w[1])||typeof w[2]!=='string'||!(/^[0-9a-f]{8}$/).test(w[2]))throw Error('誤答記録の形式が不正です。');seen.add(w[0]);return [w[0],w[1],w[2]];});
 return {id:rec.id,date:rec.date,type:rec.type,mode:rec.mode,score:rec.score,max:rec.max,total:rec.total,answered:rec.answered,correct:rec.correct,timedOut:rec.timedOut,imageError:rec.imageError,passLine:rec.passLine,wrong};
}
function valid(r){return !r.imageError&&r.answered===r.total;}
function eligible(r){return r.mode==='test'&&r.passLine!==null&&valid(r);}
function passed(r){return eligible(r)&&r.score>=r.passLine;}
function parse(text){
 if(text===null)return [];
 const d=JSON.parse(text);if(!d||d.version!==VERSION||!Array.isArray(d.records)||d.records.length>LIMIT)throw Error('学習記録の形式が不正です。');
 const seen=new Set();return d.records.map(r=>{let n=normalize(r);if(seen.has(n.id))throw Error('学習記録が重複しています。');seen.add(n.id);return n;}).sort((a,b)=>b.date-a.date);
}
function createStore(storageGetter){
 const get=typeof storageGetter==='function'?storageGetter:()=>storageGetter;
 return {
  read(){try{return {ok:true,records:parse(get().getItem(KEY))};}catch(e){return {...storageFailure(e),records:[]}}},
  save(record){
   try{
    const rec=normalize(record),storage=get(),items=parse(storage.getItem(KEY));
    if(items.some(r=>r.id===rec.id))return {ok:true,duplicate:true};
    const records=[rec,...items].sort((a,b)=>b.date-a.date).slice(0,LIMIT);
    writeVerified(storage,KEY,JSON.stringify({version:VERSION,records}));
    return {ok:true,records};
   }catch(e){return storageFailure(e);}
  },
  clear(){try{get().removeItem(KEY);return {ok:true};}catch(e){return {ok:false,error:String(e.message||e)}}}
 };
}
const store=createStore(()=>root.localStorage);
function makeRecord({id:roundId,date=Date.now(),type,mode,retry=false,round,answers,grade,timedOut=false,imageError=false,passLine=null}){
 const wrong=round.filter(q=>answers.get(q.id)!==q.a).map(q=>[q.id,answers.has(q.id)?answers.get(q.id):null,questionHash(q)]);
 return normalize({id:roundId,date,type,mode:retry?'retry':mode==='study'?'study':'test',score:grade.score,max:grade.max,total:round.length,answered:grade.answered,correct:grade.correctItems,timedOut:!!timedOut,imageError:!!imageError,passLine:retry?null:passLine,wrong});
}
function summarize(records){
 const tests=records.filter(eligible),passes=tests.filter(passed).length;
 return {total:records.length,tests:tests.length,passes,rate:tests.length?Math.round(passes/tests.length*100):null,studied:records.filter(valid).length};
}
function typeSummary(records,type){
 const a=records.filter(r=>r.type===type),complete=a.filter(r=>valid(r)&&r.mode!=='retry');
 const tests=a.filter(eligible);
 return {total:a.length,tests:tests.length,passes:tests.filter(passed).length,best:complete.length?Math.max(...complete.map(r=>r.score/r.max*100)):null,average:complete.length?Math.round(complete.reduce((s,r)=>s+r.correct/r.total,0)/complete.length*100):null};
}
function record(payload){try{return store.save(makeRecord(payload));}catch(e){return {ok:false,error:String(e.message||e)}}}
function modeName(r){return r.mode==='retry'?'誤答再テスト':r.mode==='study'?'学習モード':r.type==='karimen'||r.type==='honmen'?'模擬試験':'テスト';}
function outcome(r){
 if(r.imageError)return ['画像未表示・参考','neutral'];
 if(!valid(r))return [r.timedOut?'時間切れ・参考':'未回答あり・参考','neutral'];
 if(eligible(r))return passed(r)?['合格','pass']:['不合格','fail'];
 if(r.mode==='retry')return r.score===r.max?['復習クリア','pass']:['復習結果','neutral'];
 return ['学習結果','neutral'];
}
const dateFormat=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
function formatDate(t){return dateFormat.format(new Date(t));}
function el(tag,txt,cls,parent){const n=root.document.createElement(tag);if(cls)n.className=cls;if(txt!==null&&txt!==undefined)n.textContent=txt;if(parent)parent.append(n);return n;}
function btn(txt,fn,cls,parent){const n=el('button',txt,cls,parent);n.type='button';n.addEventListener('click',fn);return n;}
function appendHome(parent,onOpen,status=checkStorage()){
 const b=btn(null,onOpen,'history-home-card',parent);b.dataset.action='history';b.setAttribute('aria-label','マイ学習記録を開く');
 const mark=el('span',null,'history-icon',b);mark.setAttribute('aria-hidden','true');
 for(const x of [10,17,24]){const line=el('i',null,null,mark);line.style.height=x+'px';}
 const copy=el('span',null,'history-home-copy',b);el('strong','マイ学習記録',null,copy);
 const saved=store.read();let desc='受験履歴・合格状況を確認';
 if(!saved.ok)desc='学習記録の読み込み状態を確認';
 else if(saved.records.length)desc='学習 '+saved.records.length+'回　｜　合格 '+summarize(saved.records).passes+'回';
 el('small',desc,null,copy);
 const available=status.ok&&saved.ok;
 el('small',available?'✓ 現在、保存可能':'⚠ 保存状態をご確認ください',available?'storage-ok':'storage-unavailable',copy);
 el('span','›','history-arrow',b).setAttribute('aria-hidden','true');
 if(!status.ok)appendStorageWarning(parent,status);
 else if(!saved.ok)appendStorageWarning(parent,saved,'学習記録を読み込めません');
}
function showResult(parent,save,onOpen){
 const box=el('div',null,'history-result '+(save.ok?'':'history-save-warning'),parent);
 const msg=el('span',save.ok?'✓ 学習記録を保存しました':'学習記録を保存できませんでした。'+storageHelp(save),null,box);msg.setAttribute('role','status');
 btn('マイ学習記録を見る ›',onOpen,'history-link',box);
}
function render(parent,{onHome,data,engine}){
 let category='all',mode='all',page=0,selected=null;
 const header=el('div',null,'view-top',parent);btn('‹ 問題メニュー',onHome,'back-btn',header);el('span','学習記録','view-label',header);
 const title=el('div',null,'history-heading',parent);el('h1','マイ学習記録',null,title);el('p','自分の学習状況を振り返りましょう。',null,title);
 const result=store.read();
 appendStorageWarning(parent,checkStorage());
 const container=el('div',null,'history-content',parent);
 function draw(){
  container.replaceChildren();
  if(!result.ok){const p=el('section',null,'panel history-empty',container);el('h2','学習記録を読み込めません',null,p);el('p','保存設定や記録の形式をご確認ください。既存のデータは自動で削除していません。',null,p);return;}
  let records=result.records;
  if(selected){drawDetail(records.find(r=>r.id===selected));return;}
  const stats=summarize(records),summary=el('section',null,'panel history-summary',container);
  el('h2','全体の記録',null,summary);
  const tiles=el('div',null,'history-stat-grid',summary);
  for(const [name,value,unit] of [['学習回数',stats.total,'回'],['合格回数',stats.passes,'回'],['合格率',stats.rate===null?'—':stats.rate,stats.rate===null?'':'%']]){
   const b=el('div',null,'history-stat',tiles);el('span',name,null,b);const val=el('strong',String(value),null,b);el('small',unit,null,val);
  }
  el('p','合格率：合否のある通常テスト '+stats.tests+'回を集計（全問回答・画像エラーなし）。学習モード・誤答再テスト・参考結果は含みません。','history-help',summary);
  const fields=el('section',null,'panel history-fields',container);el('h2','分野別の学習状況',null,fields);
  for(const [type,name] of Object.entries(TYPES)){
   const s=typeSummary(records,type),item=el('div',null,'history-field',fields),top=el('div',null,'history-field-top',item);
   el('strong',name,null,top);el('span',s.average===null?(s.total?'集計対象なし':'未学習'):s.average+'%','history-field-value',top);
   const progress=el('div',null,'history-progress',item);progress.setAttribute('role','progressbar');progress.setAttribute('aria-label',name+' 正答率');progress.setAttribute('aria-valuemin','0');progress.setAttribute('aria-valuemax','100');if(s.average!==null)progress.setAttribute('aria-valuenow',String(s.average));else progress.setAttribute('aria-valuetext','学習記録なし');const fill=el('span',null,null,progress);fill.style.width=(s.average||0)+'%';
   el('div','学習 '+s.total+'回'+(s.tests?'　｜　合格 '+s.passes+'/'+s.tests+'回':'')+(s.best!==null?'　｜　最高得点率 '+Math.round(s.best)+'%':''),'history-field-meta',item);
  }
  el('p','正答率は全問回答した通常テスト・学習モードの平均です。未回答・画像エラー・誤答再テストは除外します。','history-help',fields);
  const list=el('section',null,'panel history-list',container);el('h2','受験・学習履歴',null,list);
  const filters=el('div',null,'history-filters',list);
  function selectOptions(label,opts,value,onChange){
   const lab=el('label',label,null,filters),s=el('select',null,null,lab);for(const [k,v] of opts){const o=el('option',v,null,s);o.value=k;}s.value=value;s.addEventListener('change',()=>{onChange(s.value);page=0;draw();});return s;
  }
  selectOptions('分野',[['all','すべての分野'],...Object.entries(TYPES)],category,v=>category=v);
  selectOptions('モード',[['all','すべてのモード'],['test','通常テスト'],['study','学習モード'],['retry','誤答再テスト']],mode,v=>mode=v);
  const filtered=records.filter(r=>(category==='all'||r.type===category)&&(mode==='all'||r.mode===mode));
  if(!filtered.length){const empty=el('div',null,'history-empty',list);el('strong',records.length?'条件に合う履歴がありません':'まだ学習記録がありません',null,empty);el('p',records.length?'絞り込み条件を変更してください。':'テストや学習モードを最後まで進めて採点すると、自動でここに記録されます。',null,empty);if(!records.length)btn('問題メニューへ',onHome,'secondary',empty);}
  else{
   const n=20,offset=page*n;el('p',filtered.length+'件中 '+(offset+1)+'〜'+Math.min(offset+n,filtered.length)+'件','history-help',list);
   for(const r of filtered.slice(offset,offset+n)){
    const b=btn(null,()=>{selected=r.id;draw();root.scrollTo(0,0);},'history-entry',list);
    const left=el('span',null,'history-entry-left',b);el('strong',TYPES[r.type],null,left);el('small',formatDate(r.date)+'　'+modeName(r),null,left);
    const right=el('span',null,'history-entry-right',b);el('strong',r.score+' / '+r.max+'点',null,right);const [s,c]=outcome(r);el('span',s,'history-badge '+c,right);el('span','›','history-arrow',b).setAttribute('aria-hidden','true');
   }
   if(filtered.length>n){const p=el('div',null,'history-pages',list);btn('‹ 前へ',()=>{page--;draw();},'secondary',p).disabled=page===0;el('span',(page+1)+' / '+Math.ceil(filtered.length/n),null,p);btn('次へ ›',()=>{page++;draw();},'secondary',p).disabled=offset+n>=filtered.length;}
  }
  container.append(fields);
  const note=el('section',null,'panel history-settings',container);el('h2','保存について',null,note);
  el('p','このスマートフォン・ブラウザに直近'+LIMIT+'件を保存します。集計も保存されている記録が対象です。個人名や教習生番号の登録は不要です。学校側に学習履歴を送信する機能ではありません。ブラウザのデータ削除・機種変更等で履歴が失われることがあります。通常モードで同じブラウザを使用してください。プライベート・シークレットモードや旧アプリでは記録が残らない場合があります。最新版は https://at21or7.github.io/ です。','history-help',note);
  if(records.length)btn('すべての学習記録を削除',()=>{if(!root.confirm('このブラウザに保存した学習記録'+records.length+'件をすべて削除しますか？削除すると復元できません。'))return;const c=store.clear();if(!c.ok){root.alert('削除できませんでした。');return;}result.records=[];page=0;draw();},'history-delete',note);
 }
 function drawDetail(r){
  if(!r){selected=null;draw();return;}
  const p=el('section',null,'panel history-detail',container);btn('‹ 履歴一覧に戻る',()=>{selected=null;draw();root.scrollTo(0,0);},'back-btn',p);el('h2',TYPES[r.type],null,p);el('p',formatDate(r.date)+'　'+modeName(r),'history-help',p);
  const [s,c]=outcome(r),score=el('div',null,'history-detail-score',p);el('span',s,'history-badge '+c,score);el('strong',r.score+' / '+r.max+'点',null,score);el('p','正答 '+r.correct+' / '+r.total+'問　｜　回答 '+r.answered+'問',null,p);
  if(r.passLine!==null&&r.mode==='test')el('p','合格ライン '+r.passLine+'点','history-help',p);
  el('h3','間違えた問題・未回答（'+r.wrong.length+'問）',null,p);
  if(!r.wrong.length){el('p','間違えた問題はありません。',null,p);return;}
  let map=new Map();
  try{
   const items=r.type==='honmen'?data.honmen:r.type==='hazard_prediction'?[]:engine.pool(data,r.type);
   if(r.type==='honmen'||r.type==='hazard_prediction')for(const scene of data.hazard)for(const q of scene.items)map.set(q.id,{...q,image:scene.image,scenePrompt:scene.prompt,kind:'hazard'});
   for(const q of items)map.set(q.id,q);
  }catch(_){}
  for(const [qid,value,hash] of r.wrong){
   const q=map.get(qid),item=el('details',null,'review-item history-wrong',p);el('summary',qid+'　'+(value===null?'未回答':'× 不正解'),'bad-text',item);
   if(!q||!isCompatibleQuestionHash(q,hash,data.historyCompatibility)){el('p','教材が更新されたため、受験時の問題文を表示できません。問題ID：'+qid,null,item);continue;}
   if(questionHash(q)!==hash)el('p','校正後の問題文・解説を表示しています。受験時の得点・正誤判定は変更していません。','history-help',item);
   if(q.scenePrompt)el('p',q.scenePrompt,'scene-prompt',item);el('p',q.q,'review-q',item);
   if(q.image){const img=el('img',null,q.kind==='hazard'?'hazard-image':'q-image',item);img.src=q.image;img.alt='問題の画像';img.loading='lazy';}
   el('p','あなたの回答：'+(value===null?'未回答':value?'○':'×')+'　／　正解：'+(q.a?'○':'×'),'review-answer bad-text',item);
   el('p','解説：'+q.e,null,item);
  }
 }
 draw();
}
return {KEY,LIMIT,TYPES,checkStorage,storageHelp,appendStorageWarning,writeVerified,read:()=>store.read(),createStore,makeRecord,record,normalize,valid,eligible,passed,summarize,typeSummary,outcome,questionHash,isCompatibleQuestionHash,id,appendHome,showResult,render};
});
