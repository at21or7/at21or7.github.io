/* 本免700問・仮免300問の回答済み進捗。各試験のブラウザ内保存を独立して管理。 */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.HonmenProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
'use strict';
const KEY='murakami-ds:honmen-progress:v1',KARIMEN_KEY='murakami-ds:karimen-progress:v1',VERSION=1;
const validHash=x=>typeof x==='string'&&/^[0-9a-f]{8}$/.test(x);
function makeFor(type,data,History,storageGetter=()=>root.localStorage){
 const key=type==='karimen'?KARIMEN_KEY:KEY;
 const label=type==='karimen'?'仮免':'本免';
 const get=typeof storageGetter==='function'?storageGetter:()=>storageGetter;
 const questions=data[type].filter(q=>q.enabled===true);
 const byId=new Map(questions.map(q=>[q.id,q])),hashes=new Map(questions.map(q=>[q.id,History.questionHash(q)]));
 const compatible=(id,hash)=>hashes.get(id)===hash||History.isCompatibleQuestionHash(byId.get(id),hash,data.historyCompatibility);
 function seed(){
  const records=Object.create(null);
  // 従来は誤答IDのみ保存していたため、確認できる回答済み誤答だけを引き継ぐ。
  const h=History.read();
  if(h.ok)for(const r of h.records){if(r.imageError)continue;for(const [id,answer,hash] of r.wrong){
   if(answer!==null&&byId.has(id)&&compatible(id,hash))records[id]=hashes.get(id);
  }}
  return records;
 }
 function parse(raw){
  if(raw===null)return seed();
  const d=JSON.parse(raw);
  if(!d||d.version!==VERSION||!d.records||typeof d.records!=='object'||Array.isArray(d.records))throw Error(label+'学習進捗の形式が不正です。');
  const records=Object.create(null);
  for(const [id,hash] of Object.entries(d.records)){if(!validHash(hash))throw Error(label+'学習進捗の形式が不正です。');records[id]=hash;}
  return records;
 }
 function summarize(records){
  const seen=new Set();
  for(const [id,hash] of Object.entries(records)){if(byId.has(id)&&compatible(id,hash))seen.add(id);}
  return {ok:true,seen,count:seen.size,total:questions.length,remaining:questions.length-seen.size};
 }
 function failure(e){return {ok:false,seen:new Set(),count:0,total:questions.length,remaining:questions.length,error:String(e.message||e)};}
 return {
  read(){try{return summarize(parse(get().getItem(key)));}catch(e){return failure(e);}},
  includes(q){return !!q&&byId.has(q.id);},
  record(q){
   if(!q||!byId.has(q.id))return {ok:true,ignored:true};
   try{
    const hash=History.questionHash(q);
    if(hash!==hashes.get(q.id))return {ok:true,ignored:true};
    const storage=get(),raw=storage.getItem(key),records=parse(raw);
    if(raw!==null&&records[q.id]===hash)return {ok:true};
    records[q.id]=hash;
    const value=JSON.stringify({version:VERSION,records});storage.setItem(key,value);
    if(storage.getItem(key)!==value)throw Error(label+'学習進捗の保存内容を確認できません。');
    return {ok:true};
   }catch(e){return failure(e);}
  }
 };
}
function make(data,History,storageGetter){return makeFor('honmen',data,History,storageGetter);}
function makeKarimen(data,History,storageGetter){return makeFor('karimen',data,History,storageGetter);}
return {KEY,KARIMEN_KEY,make,makeKarimen};
});
