/* 苦手問題の復習: 端末内の保存。通常の得点・合格記録とは分離。 */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.WeakReview=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const KEY='murakami-ds:weak-review:v1', VERSION=1, TARGET=3, MAX=30;
function catalog(data,engine){
 const out=new Map();
 for(const q of [...data.honmen,...data.karimen,...engine.pool(data,'signs_markings')]){
  if(q.enabled===true)out.set(q.id,{...q,kind:'text'});
 }
 for(const [i,s] of data.hazard.entries())for(const [j,q] of s.items.entries())
  out.set(q.id,{...q,kind:'hazard',image:s.image,sceneId:s.id,sceneTitle:s.title,scenePrompt:s.prompt,sceneNumber:i+1,itemNumber:j+1});
 return out;
}
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const blank=()=>({version:VERSION,entries:{},processed:[]});
function parse(raw){
 if(raw===null)return null;
 const d=JSON.parse(raw);
 if(!d||d.version!==VERSION||!d.entries||typeof d.entries!=='object'||Array.isArray(d.entries)||!Array.isArray(d.processed)||d.processed.length>500||d.processed.some(x=>typeof x!=='string'))throw Error('苦手問題の保存形式が不正です。');
 for(const [id,e] of Object.entries(d.entries)){
  if(!/^[A-Za-z0-9-]{1,100}$/.test(id)||!e||!(/^[0-9a-f]{8}$/).test(e.hash)||!Number.isSafeInteger(e.wrong)||e.wrong<1||!Number.isInteger(e.streak)||e.streak<0||e.streak>TARGET||!Number.isSafeInteger(e.last)||e.last<0)throw Error('苦手問題の保存形式が不正です。');
 }
 return d;
}
function note(d,q,value,hash,date){
 if(typeof value!=='boolean')return;
 const current=hash(q),previous=own(d.entries,q.id)?d.entries[q.id]:null;
 let e=previous?.hash===current?previous:null;
 if(value!==q.a){d.entries[q.id]={hash:current,wrong:(e?.wrong||0)+1,streak:0,last:date};}
 else if(e&&e.streak<TARGET){e.streak++;e.last=date;}
}
function createStore(getStorage,hash,compatible=(q,savedHash)=>hash(q)===savedHash){
 function save(storage,d){const value=JSON.stringify(d);storage.setItem(KEY,value);if(storage.getItem(KEY)!==value)throw Error('苦手問題の保存内容を確認できません。');}
 function readOrSeed(map,history){
  const storage=getStorage(),existing=parse(storage.getItem(KEY));
  if(existing!==null){
   // 校正で正誤条件が変わらないと確認した問題だけ照合値を引き継ぐ。
   // 読み込み時には端末の保存データを書き換えず、次回の採点保存時に反映する。
   for(const [id,entry] of Object.entries(existing.entries)){
    const q=map.get(id);
    if(q&&compatible(q,entry.hash))entry.hash=hash(q);
   }
   return {storage,d:existing};
  }
  const d=blank();
  // 旧履歴に正解した設問のIDは無い。実際に誤答した設問だけ引き継ぐ。
  if(history&&!history.ok)throw Error('既存の学習記録を読み込めません。');
  for(const r of [...(history?.records||[])].sort((a,b)=>a.date-b.date)){
   if(r.imageError)continue;
   for(const [id,value,savedHash] of r.wrong){
    const q=map.get(id);
    if(q&&typeof value==='boolean'&&value!==q.a&&compatible(q,savedHash))note(d,q,value,hash,r.date);
   }
  }
  d.processed=(history?.records||[]).slice(0,500).map(r=>r.id);
  save(storage,d);return {storage,d};
 }
 function view(d,map){
  const entries=Object.entries(d.entries).filter(([id,e])=>map.has(id)&&hash(map.get(id))===e.hash);
  const active=entries.filter(([,e])=>e.streak<TARGET).sort((a,b)=>b[1].wrong-a[1].wrong||a[1].streak-b[1].streak||a[1].last-b[1].last||a[0].localeCompare(b[0]));
  return {ok:true,active,mastered:entries.length-active.length,total:entries.length};
 }
 const failure=e=>({ok:false,active:[],mastered:0,total:0,error:String(e.message||e)});
 return {
  read(map,history){try{return view(readOrSeed(map,history).d,map);}catch(e){return failure(e);}},
  record(map,history,{id,round,answers,imageError=false,date=Date.now()}){
   try{
    if(typeof id!=='string'||!id)throw Error('復習記録IDが不正です。');
    const {storage,d}=readOrSeed(map,history);
    if(imageError||d.processed.includes(id))return view(d,map);
    const seen=new Set();
    for(const q of round){
     const current=map.get(q.id);
     if(!current||hash(current)!==hash(q)||seen.has(q.id))continue;
     seen.add(q.id);note(d,current,answers.get(q.id),hash,date);
    }
    d.processed=[id,...d.processed].slice(0,500);
    // 古い教材と一致しない記録を整理する。
    for(const [key,e] of Object.entries(d.entries))if(!map.has(key)||hash(map.get(key))!==e.hash)delete d.entries[key];
    save(storage,d);return view(d,map);
   }catch(e){return failure(e);}
  },
  reset(){try{save(getStorage(),blank());return {ok:true};}catch(e){return failure(e);}}
 };
}
function pick(map,active,limit=MAX){
 // 危険予測は1場面3問のまとまりを維持し、通常の場面採点を利用する。
 const out=[],seen=new Set(),scenes=new Set();let sceneNumber=0;
 for(const [id] of active){
  if(seen.has(id))continue;const q=map.get(id);if(!q)continue;
  if(q.kind==='hazard'){
   if(scenes.has(q.sceneId))continue;
   const group=[...map.values()].filter(v=>v.sceneId===q.sceneId).sort((a,b)=>a.itemNumber-b.itemNumber);
   if(group.length!==3||out.length+3>limit)continue;
   sceneNumber++;scenes.add(q.sceneId);for(const v of group){seen.add(v.id);out.push({...v,sceneNumber});}
  }else if(out.length<limit){seen.add(id);out.push(q);}
  if(out.length===limit)break;
 }
 return out;
}
function make(data,engine,history){
 const map=catalog(data,engine),store=createStore(()=>root.localStorage,history.questionHash,
  (q,savedHash)=>history.isCompatibleQuestionHash?history.isCompatibleQuestionHash(q,savedHash,data.historyCompatibility):history.questionHash(q)===savedHash);
 const previous=()=>history.read();
 return {read:()=>store.read(map,previous()),record:payload=>store.record(map,previous(),payload),reset:()=>store.reset(),pick:(active,limit)=>pick(map,active,limit)};
}
return {KEY,TARGET,MAX,catalog,createStore,pick,make};
});
